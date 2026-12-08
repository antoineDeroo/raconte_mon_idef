import { erreur } from './erreurs.js';
import type { Retouches } from '../types.js';

interface OptionsTexte {
  max?: number;
  code?: string;
}

export function texte(valeur: unknown, { max = 5000 }: OptionsTexte = {}): string | null {
  const t = typeof valeur === 'string' ? valeur.trim() : '';
  return t.slice(0, max) || null;
}

export function texteRequis(valeur: unknown, { max = 5000, code = 'champ_requis' }: OptionsTexte = {}): string {
  const t = texte(valeur, { max });
  if (!t) throw erreur(400, code);
  return t;
}

function estDate(valeur: unknown): valeur is string {
  return typeof valeur === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valeur) && !Number.isNaN(Date.parse(valeur));
}

export function date(valeur: unknown, { code = 'date_invalide' } = {}): string | null {
  if (!valeur) return null;
  if (!estDate(valeur)) throw erreur(400, code);
  return valeur;
}

export function dateRequise(valeur: unknown, { code = 'date_invalide' } = {}): string {
  const d = date(valeur, { code });
  if (!d) throw erreur(400, code);
  return d;
}

export function entier(valeur: unknown, { code = 'requete_invalide' } = {}): number | null {
  if (valeur === undefined || valeur === null || valeur === '') return null;
  const n = Number(valeur);
  if (!Number.isInteger(n)) throw erreur(400, code);
  return n;
}

export function entierRequis(valeur: unknown, { code = 'requete_invalide' } = {}): number {
  const n = entier(valeur, { code });
  if (n === null) throw erreur(400, code);
  return n;
}

export function listeEntiers(valeur: unknown): number[] {
  let liste: unknown = valeur;
  if (typeof valeur === 'string') {
    try {
      liste = JSON.parse(valeur);
    } catch {
      liste = valeur.split(',');
    }
  }
  if (!Array.isArray(liste)) return [];
  return [...new Set(liste.map(Number).filter(Number.isInteger))];
}

export function booleen(valeur: unknown): boolean {
  return valeur === true || valeur === 'true' || valeur === 1 || valeur === '1';
}

export function aujourdHui(): string {
  return new Date().toISOString().slice(0, 10);
}

const nombreEntre = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

// Retouches d'image envoyées par le navigateur (JSON). Renvoie null si absentes.
export function retouches(valeur: unknown): Retouches | null {
  if (valeur === undefined || valeur === null || valeur === '') return null;
  let r: unknown = valeur;
  if (typeof r === 'string') {
    try {
      r = JSON.parse(r);
    } catch {
      throw erreur(400, 'requete_invalide');
    }
  }
  const o = r as Partial<Retouches>;
  const valide =
    typeof o === 'object' &&
    o !== null &&
    [0, 90, 180, 270].includes(o.rotation as number) &&
    ['original', 'carre', '4:3'].includes(o.cadrage as string) &&
    nombreEntre(o.intensite, 0, 100) &&
    Array.isArray(o.zones) &&
    o.zones.every((z) => nombreEntre(z?.x, 0, 1) && nombreEntre(z?.y, 0, 1) && nombreEntre(z?.r, 0, 1));
  if (!valide) throw erreur(400, 'requete_invalide');
  return {
    rotation: o.rotation as number,
    cadrage: o.cadrage as Retouches['cadrage'],
    intensite: o.intensite as number,
    zones: o.zones!.map((z) => ({ id: String(z.id).slice(0, 64), x: z.x, y: z.y, r: z.r })),
  };
}
