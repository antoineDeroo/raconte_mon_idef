// Fonctions de normalisation des noms : sans accents, en majuscules.
import type { DonneesEnfant } from '../types.js';

export function sansAccents(texte: unknown): string {
  return String(texte ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// "Léa  Dupont-Martin" -> "LEA DUPONT MARTIN"
export function normaliserRecherche(texte: unknown): string {
  return sansAccents(texte)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

// "Léa Dupont-Martin" -> "LEADUPONTMARTIN"
export function normaliserCle(texte: unknown): string {
  return sansAccents(texte).toUpperCase().replace(/[^A-Z]/g, '');
}

export function cleRecherche(prenom: string, nom: string): string {
  return `${normaliserRecherche(`${prenom} ${nom}`)}|${normaliserRecherche(`${nom} ${prenom}`)}`;
}

// Identifiant de connexion d'un enfant : 3 premières lettres du nom + JJMMAAAA.
export function construireIdentifiant(nom: string, dateNaissance: string): string {
  const [annee, mois, jour] = String(dateNaissance).slice(0, 10).split('-');
  return `${normaliserCle(nom).slice(0, 3)}${jour}${mois}${annee}`;
}

// Accepte les saisies "dup12032015", "Dup 12/03/2015", "DUP-12-03-2015"…
export function normaliserSaisieIdentifiant(saisie: unknown): string {
  const texte = String(saisie ?? '');
  const premierChiffre = texte.search(/\d/);
  const partieNom = premierChiffre === -1 ? texte : texte.slice(0, premierChiffre);
  const chiffres = texte.replace(/\D/g, '');
  return `${normaliserCle(partieNom).slice(0, 3)}${chiffres}`;
}

// Champs calculés stockés avec chaque enfant. cle_pere / cle_mere ne servent qu'à
// suggérer des liens familiaux : les liens eux-mêmes sont stockés d'id à id.
export function clesEnfant({ prenom, nom, date_naissance, nom_pere, nom_mere }: DonneesEnfant) {
  return {
    identifiant: construireIdentifiant(nom, date_naissance),
    cle_recherche: cleRecherche(prenom, nom),
    cle_nom: normaliserCle(`${prenom}${nom}`),
    cle_nom_inverse: normaliserCle(`${nom}${prenom}`),
    cle_pere: normaliserCle(nom_pere) || null,
    cle_mere: normaliserCle(nom_mere) || null,
  };
}
