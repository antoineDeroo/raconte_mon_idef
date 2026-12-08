import type { Executeur } from '../db/index.js';
import { erreur } from '../utils/erreurs.js';
import { clesEnfant } from '../utils/noms.js';
import type { DonneesEnfant, RoleParent } from '../types.js';

const CHAMPS = ['prenom', 'nom', 'date_naissance', 'nom_pere', 'nom_mere', 'id_silage', 'id_silage_pere', 'id_silage_mere'] as const;

// Crée un enfant, ou met à jour l'existant (même id Sil'Age, ou même prénom, nom et date de naissance).
export async function trouverOuCreerEnfant(client: Executeur, donnees: DonneesEnfant): Promise<number> {
  const cles = clesEnfant(donnees);
  if (donnees.id_silage) {
    const { rows } = await client.query<{ id: number }>('SELECT id FROM enfants WHERE id_silage = $1', [donnees.id_silage]);
    if (rows.length) {
      await mettreAJourEnfant(client, rows[0].id, donnees);
      return rows[0].id;
    }
  }
  const { rows: existants } = await client.query<{ id: number }>(
    'SELECT id FROM enfants WHERE cle_nom = $1 AND date_naissance = $2 LIMIT 1',
    [cles.cle_nom, donnees.date_naissance],
  );
  if (existants.length) {
    await mettreAJourEnfant(client, existants[0].id, donnees);
    return existants[0].id;
  }
  const { rows } = await client.query<{ id: number }>(
    `INSERT INTO enfants (prenom, nom, date_naissance, nom_pere, nom_mere, id_silage, id_silage_pere, id_silage_mere,
                          identifiant, cle_recherche, cle_nom, cle_nom_inverse, cle_pere, cle_mere)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING id`,
    [
      donnees.prenom, donnees.nom, donnees.date_naissance, donnees.nom_pere || null, donnees.nom_mere || null,
      donnees.id_silage || null, donnees.id_silage_pere || null, donnees.id_silage_mere || null,
      cles.identifiant, cles.cle_recherche, cles.cle_nom, cles.cle_nom_inverse, cles.cle_pere, cles.cle_mere,
    ],
  );
  return rows[0].id;
}

// Les champs absents (undefined) ou vides sont laissés tels quels ; null efface la valeur.
export async function mettreAJourEnfant(client: Executeur, id: number, donnees: Partial<DonneesEnfant>): Promise<void> {
  const { rows } = await client.query<DonneesEnfant>('SELECT * FROM enfants WHERE id = $1', [id]);
  if (!rows.length) throw erreur(404, 'introuvable');
  const fusion: DonneesEnfant = { ...rows[0] };
  for (const champ of CHAMPS) {
    const valeur = donnees[champ];
    if (valeur !== undefined && valeur !== '') (fusion as unknown as Record<string, unknown>)[champ] = valeur;
  }
  const cles = clesEnfant(fusion);
  await client.query(
    `UPDATE enfants SET prenom = $2, nom = $3, date_naissance = $4, nom_pere = $5, nom_mere = $6, id_silage = $7,
       id_silage_pere = $8, id_silage_mere = $9, identifiant = $10, cle_recherche = $11, cle_nom = $12,
       cle_nom_inverse = $13, cle_pere = $14, cle_mere = $15
     WHERE id = $1`,
    [
      id, fusion.prenom, fusion.nom, fusion.date_naissance, fusion.nom_pere ?? null, fusion.nom_mere ?? null,
      fusion.id_silage ?? null, fusion.id_silage_pere ?? null, fusion.id_silage_mere ?? null,
      cles.identifiant, cles.cle_recherche, cles.cle_nom, cles.cle_nom_inverse, cles.cle_pere, cles.cle_mere,
    ],
  );
}

// --- Liens familiaux (d'id à id) ---

export async function lierParent(client: Executeur, parentId: number, enfantId: number, role: RoleParent): Promise<void> {
  if (parentId === enfantId) throw erreur(400, 'lien_invalide');
  // Un enfant n'a qu'un père et qu'une mère : le nouveau lien remplace l'ancien.
  await client.query('DELETE FROM liens_familiaux WHERE enfant_id = $1 AND (role = $2 OR parent_id = $3)', [enfantId, role, parentId]);
  await client.query(
    'INSERT INTO liens_familiaux (parent_id, enfant_id, role) VALUES ($1, $2, $3)',
    [parentId, enfantId, role],
  );
}

export interface PersonneLiee {
  id: number;
  prenom: string;
  nom: string;
  date_naissance: string;
  role: RoleParent;
}

// Liens enregistrés d'un enfant, et suggestions tirées des noms du père et de la mère
// (à confirmer par un admin : deux homonymes ne doivent pas être liés par erreur).
export async function chargerLiens(client: Executeur, enfantId: number) {
  const { rows: [enfant] } = await client.query<{ cle_nom: string; cle_nom_inverse: string; cle_pere: string | null; cle_mere: string | null; nom_pere: string | null; nom_mere: string | null }>(
    'SELECT cle_nom, cle_nom_inverse, cle_pere, cle_mere, nom_pere, nom_mere FROM enfants WHERE id = $1',
    [enfantId],
  );
  if (!enfant) throw erreur(404, 'introuvable');
  const [parents, enfants, suggestionsParents, suggestionsEnfants] = await Promise.all([
    client.query<PersonneLiee>(
      `SELECT e.id, e.prenom, e.nom, e.date_naissance, l.role FROM liens_familiaux l
       JOIN enfants e ON e.id = l.parent_id WHERE l.enfant_id = $1 ORDER BY l.role DESC`,
      [enfantId],
    ),
    client.query<PersonneLiee>(
      `SELECT e.id, e.prenom, e.nom, e.date_naissance, l.role FROM liens_familiaux l
       JOIN enfants e ON e.id = l.enfant_id WHERE l.parent_id = $1 ORDER BY e.date_naissance`,
      [enfantId],
    ),
    // Parents possibles : personnes dont le nom correspond au nom du père / de la mère.
    client.query<PersonneLiee>(
      `SELECT e.id, e.prenom, e.nom, e.date_naissance,
              CASE WHEN $2::text IN (e.cle_nom, e.cle_nom_inverse) THEN 'mere' ELSE 'pere' END AS role
       FROM enfants e
       WHERE e.id <> $1 AND ($2::text IN (e.cle_nom, e.cle_nom_inverse) OR $3::text IN (e.cle_nom, e.cle_nom_inverse))
         AND NOT EXISTS (SELECT 1 FROM liens_familiaux l WHERE l.parent_id = e.id AND l.enfant_id = $1)
       LIMIT 10`,
      [enfantId, enfant.cle_mere, enfant.cle_pere],
    ),
    // Enfants possibles : personnes dont le père ou la mère porte le nom de cet enfant.
    client.query<PersonneLiee>(
      `SELECT e.id, e.prenom, e.nom, e.date_naissance,
              CASE WHEN e.cle_mere IN ($2, $3) THEN 'mere' ELSE 'pere' END AS role
       FROM enfants e
       WHERE e.id <> $1 AND (e.cle_mere IN ($2, $3) OR e.cle_pere IN ($2, $3))
         AND NOT EXISTS (SELECT 1 FROM liens_familiaux l WHERE l.parent_id = $1 AND l.enfant_id = e.id)
       LIMIT 10`,
      [enfantId, enfant.cle_nom, enfant.cle_nom_inverse],
    ),
  ]);
  return {
    nom_pere: enfant.nom_pere,
    nom_mere: enfant.nom_mere,
    parents: parents.rows,
    enfants: enfants.rows,
    suggestions_parents: suggestionsParents.rows,
    suggestions_enfants: suggestionsEnfants.rows,
  };
}

