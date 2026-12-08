// Aperçu d'une image avec ses retouches. En mode "flouter", un appui sur l'image
// ajoute une zone de flou circulaire, que l'on peut ensuite déplacer au doigt ou à la souris.
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { t } from '../../textes';
import { canvasVersBlob, cadre, dimensionsPivotees, chargerImage, rayonFlou, rendreImage, type Cadre } from '../../utils/retouches';
import type { ElementMedia, Retouches, ZoneFlou } from '../../types';

export const TAILLE_ZONE_DEFAUT = 0.12;

interface Geometrie {
  l: number;
  h: number;
  cadre: Cadre;
}

interface Proprietes {
  element: Pick<ElementMedia, 'url' | 'nom' | 'retouches'>;
  modeFlou: boolean;
  zoneSelectionnee: string | null;
  onSelectionnerZone: (id: string | null) => void;
  onChangerRetouches: (retouches: Retouches) => void;
  ignorerClic?: () => boolean;
}

export default function EditeurImage({ element, modeFlou, zoneSelectionnee, onSelectionnerZone, onChangerRetouches, ignorerClic }: Proprietes) {
  const { retouches } = element;
  const [apercu, setApercu] = useState<string | null>(null);
  const [geometrie, setGeometrie] = useState<Geometrie | null>(null);
  const [largeurAffichee, setLargeurAffichee] = useState(1);
  // Format que le navigateur ne sait pas afficher (ex : HEIC hors Safari) : pas de retouche possible.
  const [echec, setEchec] = useState(false);
  const conteneur = useRef<HTMLDivElement>(null);
  const deplacement = useRef<string | null>(null);

  // Largeur affichée, pour convertir l'intensité du flou en pixels d'écran.
  useEffect(() => {
    if (!conteneur.current) return;
    const observateur = new ResizeObserver(([entree]) => setLargeurAffichee(entree?.contentRect.width || 1));
    observateur.observe(conteneur.current);
    return () => observateur.disconnect();
  }, [apercu]);

  // Aperçu pivoté + rogné (sans flou : il est simulé en CSS au-dessus).
  useEffect(() => {
    let actif = true;
    let urlApercu: string | null = null;
    (async () => {
      const img = await chargerImage(element.url);
      const { l, h } = dimensionsPivotees(img, retouches.rotation);
      const canvas = await rendreImage(element.url, retouches, { avecFlou: false });
      const blob = await canvasVersBlob(canvas, 'image/jpeg', 0.85);
      if (!actif) return;
      urlApercu = URL.createObjectURL(blob);
      setApercu(urlApercu);
      setGeometrie({ l, h, cadre: cadre(l, h, retouches.cadrage) });
    })().catch(() => actif && setEchec(true));
    return () => {
      actif = false;
      if (urlApercu) URL.revokeObjectURL(urlApercu);
    };
    // Le flou n'entre pas dans l'aperçu : seuls l'image, la rotation et le cadrage comptent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [element.url, retouches.rotation, retouches.cadrage]);

  // Position d'un pointeur -> coordonnées relatives à l'image pivotée non rognée.
  const versImage = (clientX: number, clientY: number) => {
    if (!conteneur.current || !geometrie) return { x: 0.5, y: 0.5 };
    const rect = conteneur.current.getBoundingClientRect();
    const px = (clientX - rect.left) / rect.width;
    const py = (clientY - rect.top) / rect.height;
    const { l, h, cadre: c } = geometrie;
    return {
      x: Math.min(1, Math.max(0, (c.x + px * c.l) / l)),
      y: Math.min(1, Math.max(0, (c.y + py * c.h) / h)),
    };
  };

  const modifierZones = (zones: ZoneFlou[]) => onChangerRetouches({ ...retouches, zones });

  const ajouterZone = (e: MouseEvent<HTMLDivElement>) => {
    if (!modeFlou || !geometrie || ignorerClic?.()) return;
    const { x, y } = versImage(e.clientX, e.clientY);
    const zone: ZoneFlou = { id: `${Date.now()}-${Math.random()}`, x, y, r: TAILLE_ZONE_DEFAUT };
    modifierZones([...retouches.zones, zone]);
    onSelectionnerZone(zone.id);
  };

  const debutDeplacement = (e: PointerEvent<HTMLDivElement>, zone: ZoneFlou) => {
    if (!modeFlou) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    onSelectionnerZone(zone.id);
    deplacement.current = zone.id;
  };
  const deplacer = (e: PointerEvent<HTMLDivElement>) => {
    if (deplacement.current === null) return;
    e.stopPropagation();
    const { x, y } = versImage(e.clientX, e.clientY);
    modifierZones(retouches.zones.map((z) => (z.id === deplacement.current ? { ...z, x, y } : z)));
  };
  const finDeplacement = (e: PointerEvent<HTMLDivElement>) => {
    if (deplacement.current === null) return;
    e.stopPropagation();
    deplacement.current = null;
  };

  if (echec) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-2xl bg-stone-200 p-6 text-center text-sm text-stone-600">
        {t('edition.apercuImpossible', { nom: element.nom })}
      </div>
    );
  }
  if (!apercu || !geometrie) return <div className="aspect-square w-full animate-pulse rounded-2xl bg-stone-200" />;

  const { l, h, cadre: c } = geometrie;
  const cote = Math.min(l, h);
  const echelle = largeurAffichee / c.l;

  return (
    <div
      ref={conteneur}
      onClick={ajouterZone}
      className={`relative w-full overflow-hidden rounded-2xl bg-stone-900 select-none ${modeFlou ? 'cursor-crosshair' : ''}`}
      style={{ aspectRatio: `${c.l} / ${c.h}` }}
    >
      <img src={apercu} alt="" draggable={false} className="pointer-events-none size-full object-contain" />
      {retouches.zones.map((z) => {
        const diametre = (2 * z.r * cote) / c.l;
        const flouPx = rayonFlou(z.r * cote, retouches.intensite) * echelle;
        const selectionnee = z.id === zoneSelectionnee && modeFlou;
        return (
          <div
            key={z.id}
            onPointerDown={(e) => debutDeplacement(e, z)}
            onPointerMove={deplacer}
            onPointerUp={finDeplacement}
            onPointerCancel={finDeplacement}
            onClick={(e) => e.stopPropagation()}
            className={`absolute aspect-square -translate-x-1/2 -translate-y-1/2 touch-none rounded-full ${
              modeFlou ? 'cursor-move' : 'pointer-events-none'
            } ${selectionnee ? 'ring-2 ring-white ring-offset-2 ring-offset-primaire' : modeFlou ? 'ring-1 ring-white/70' : ''}`}
            style={{
              left: `${((z.x * l - c.x) / c.l) * 100}%`,
              top: `${((z.y * h - c.y) / c.h) * 100}%`,
              width: `${diametre * 100}%`,
              backdropFilter: `blur(${flouPx}px)`,
              WebkitBackdropFilter: `blur(${flouPx}px)`,
            }}
          />
        );
      })}
    </div>
  );
}
