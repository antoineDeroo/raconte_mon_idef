// Retouches d'image faites dans le navigateur avant l'envoi : rotation, rognage centré, zones floutées.
// Le flou est appliqué dans les pixels de l'image envoyée et affichée ; la copie non floutée
// est envoyée à part et n'est accessible qu'aux professionnels, pour pouvoir changer le flou plus tard.
//
// Repères : les zones de flou sont exprimées dans l'image pivotée NON rognée,
//   x, y ∈ [0, 1] (centre), r = rayon relatif au plus petit côté.
import type { Cadrage, ElementMedia, Retouches, ZoneFlou } from '../types';

export const RETOUCHES_INITIALES: Retouches = { rotation: 0, cadrage: 'original', zones: [], intensite: 60 };

export function aDesRetouches(r: Retouches): boolean {
  return r.rotation % 360 !== 0 || r.cadrage !== 'original' || r.zones.length > 0;
}

const cacheImages = new Map<string, Promise<HTMLImageElement>>();

export function chargerImage(url: string): Promise<HTMLImageElement> {
  let promesse = cacheImages.get(url);
  if (!promesse) {
    promesse = new Promise((resoudre, rejeter) => {
      const img = new Image();
      img.onload = () => resoudre(img);
      img.onerror = rejeter;
      img.src = url;
    });
    promesse.catch(() => cacheImages.delete(url));
    cacheImages.set(url, promesse);
  }
  return promesse;
}

export function dimensionsPivotees(img: HTMLImageElement, rotation: number): { l: number; h: number } {
  const quart = (((rotation / 90) % 4) + 4) % 4;
  return quart % 2 ? { l: img.naturalHeight, h: img.naturalWidth } : { l: img.naturalWidth, h: img.naturalHeight };
}

export interface Cadre {
  x: number;
  y: number;
  l: number;
  h: number;
}

// Cadre centré dans l'image pivotée.
export function cadre(l: number, h: number, cadrage: Cadrage): Cadre {
  let ratio: number | null = null;
  if (cadrage === 'carre') ratio = 1;
  if (cadrage === '4:3') ratio = l >= h ? 4 / 3 : 3 / 4;
  if (!ratio) return { x: 0, y: 0, l, h };
  let cl = l;
  let ch = l / ratio;
  if (ch > h) {
    ch = h;
    cl = h * ratio;
  }
  return { x: (l - cl) / 2, y: (h - ch) / 2, l: cl, h: ch };
}

// Rotation de 90° dans le sens horaire d'une zone.
export function pivoterZone(zone: ZoneFlou): ZoneFlou {
  return { ...zone, x: 1 - zone.y, y: zone.x };
}

function contexte(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');
  return ctx;
}

function dessinerPivotee(img: HTMLImageElement, rotation: number): HTMLCanvasElement {
  const { l, h } = dimensionsPivotees(img, rotation);
  const canvas = document.createElement('canvas');
  canvas.width = l;
  canvas.height = h;
  const ctx = contexte(canvas);
  ctx.translate(l / 2, h / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  return canvas;
}

// Rayon de flou (en px de l'image) selon l'intensité (0-100) et la taille de la zone.
export function rayonFlou(rayonZonePx: number, intensite: number): number {
  return Math.max(2, (rayonZonePx * (0.1 + intensite / 100)) / 2);
}

function flouter(canvas: HTMLCanvasElement, zones: ZoneFlou[], intensite: number): void {
  const ctx = contexte(canvas);
  const cote = Math.min(canvas.width, canvas.height);
  const filtreDisponible = typeof ctx.filter === 'string';
  for (const zone of zones) {
    const cx = zone.x * canvas.width;
    const cy = zone.y * canvas.height;
    const r = zone.r * cote;
    const flou = rayonFlou(r, intensite);
    // Copie de la région (avec une marge) floutée, puis recollée dans un masque circulaire.
    const marge = flou * 2;
    const x0 = Math.max(0, Math.floor(cx - r - marge));
    const y0 = Math.max(0, Math.floor(cy - r - marge));
    const x1 = Math.min(canvas.width, Math.ceil(cx + r + marge));
    const y1 = Math.min(canvas.height, Math.ceil(cy + r + marge));
    const l = x1 - x0;
    const h = y1 - y0;
    if (l <= 0 || h <= 0) continue;

    const region = document.createElement('canvas');
    region.width = l;
    region.height = h;
    const rctx = contexte(region);
    if (filtreDisponible) {
      rctx.filter = `blur(${flou}px)`;
      rctx.drawImage(canvas, x0, y0, l, h, 0, 0, l, h);
    } else {
      // Navigateurs sans ctx.filter : réduction puis agrandissement (flou par pixellisation lissée).
      const facteur = Math.max(2, flou / 2);
      const petit = document.createElement('canvas');
      petit.width = Math.max(1, Math.round(l / facteur));
      petit.height = Math.max(1, Math.round(h / facteur));
      contexte(petit).drawImage(canvas, x0, y0, l, h, 0, 0, petit.width, petit.height);
      rctx.imageSmoothingEnabled = true;
      rctx.imageSmoothingQuality = 'high';
      rctx.drawImage(petit, 0, 0, l, h);
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(region, x0, y0);
    ctx.restore();
  }
}

// Rend l'image retouchée. `avecFlou: false` sert à l'aperçu (le flou y est simulé en CSS).
export async function rendreImage(url: string, retouches: Retouches, { avecFlou = true } = {}): Promise<HTMLCanvasElement> {
  const img = await chargerImage(url);
  const pivotee = dessinerPivotee(img, retouches.rotation);
  if (avecFlou && retouches.zones.length) flouter(pivotee, retouches.zones, retouches.intensite);
  const c = cadre(pivotee.width, pivotee.height, retouches.cadrage);
  const sortie = document.createElement('canvas');
  sortie.width = Math.round(c.l);
  sortie.height = Math.round(c.h);
  contexte(sortie).drawImage(pivotee, c.x, c.y, c.l, c.h, 0, 0, sortie.width, sortie.height);
  return sortie;
}

export function canvasVersBlob(canvas: HTMLCanvasElement, type = 'image/jpeg', qualite = 0.92): Promise<Blob> {
  return new Promise((resoudre, rejeter) =>
    canvas.toBlob((blob) => (blob ? resoudre(blob) : rejeter(new Error('Conversion impossible'))), type, qualite),
  );
}

// Image retouchée, en JPEG.
export async function imageRetouchee(element: Pick<ElementMedia, 'url' | 'nom' | 'retouches'>): Promise<File> {
  const blob = await canvasVersBlob(await rendreImage(element.url, element.retouches));
  return new File([blob], `${element.nom.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' });
}

// Fichier final d'un élément local : l'original s'il n'a pas été retouché, sinon l'image rendue.
export async function fichierFinal(element: ElementMedia): Promise<File> {
  if (!element.fichier) throw new Error('Fichier local absent');
  if (element.type !== 'image' || !aDesRetouches(element.retouches)) return element.fichier;
  return imageRetouchee(element);
}
