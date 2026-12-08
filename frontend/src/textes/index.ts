// Tous les textes affichés sont dans les fichiers JSON de ce dossier (un par langue).
// Pour ajouter une langue : copier fr.json en <code>.json, le traduire, et l'ajouter à `langues`.
import fr from './fr.json';

type Dictionnaire = { [cle: string]: string | Dictionnaire };
export type Variables = Record<string, string | number | null | undefined>;

export const langues: Record<string, Dictionnaire> = { fr };
const LANGUE_PAR_DEFAUT = 'fr';

let langueCourante = localStorage.getItem('langue') || LANGUE_PAR_DEFAUT;
if (!langues[langueCourante]) langueCourante = LANGUE_PAR_DEFAUT;

export function langue(): string {
  return langueCourante;
}

export function changerLangue(code: string): void {
  if (!langues[code]) return;
  localStorage.setItem('langue', code);
  window.location.reload();
}

export function locale(): string {
  const valeur = langues[langueCourante]._locale;
  return typeof valeur === 'string' ? valeur : 'fr-FR';
}

export function nomLangue(code: string): string {
  const valeur = langues[code]?._nomLangue;
  return typeof valeur === 'string' ? valeur : code;
}

function chercher(dictionnaire: Dictionnaire | undefined, cle: string): string | undefined {
  let noeud: string | Dictionnaire | undefined = dictionnaire;
  for (const morceau of cle.split('.')) {
    noeud = typeof noeud === 'object' ? noeud[morceau] : undefined;
  }
  return typeof noeud === 'string' ? noeud : undefined;
}

// t('accueilPro.bonjour', { prenom: 'Léa' }) -> "Bonjour Léa"
export function t(cle: string, variables: Variables = {}): string {
  const valeur = chercher(langues[langueCourante], cle) ?? chercher(langues[LANGUE_PAR_DEFAUT], cle);
  if (valeur === undefined) {
    if (import.meta.env.DEV) console.warn(`Texte manquant : ${cle}`);
    return cle;
  }
  return valeur.replace(/\{(\w+)\}/g, (_, nom: string) => String(variables[nom] ?? ''));
}

// Accord singulier / pluriel : la clé doit contenir "un" et "plusieurs".
export function tn(cle: string, n: number, variables: Variables = {}): string {
  return t(`${cle}.${n > 1 ? 'plusieurs' : 'un'}`, { n, ...variables });
}
