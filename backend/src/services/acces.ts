import { config } from '../config.js';
import { pool, requete, type Executeur } from '../db/index.js';
import { erreur } from '../utils/erreurs.js';
import { estAdmin, estPro } from '../middleware/auth.js';
import type { LienFiche, LigneMedia, Utilisateur } from '../types.js';

export interface FicheAccessible {
  sejour_id: number;
  lien: LienFiche;
  prenom: string;
  nom: string;
  date_arrivee: string;
  date_depart: string | null;
}

// Fiches (séjours) qu'un enfant connecté peut ouvrir : les siennes, celles de ses
// parents et celles de ses enfants, d'après les liens familiaux enregistrés (id à id).
export async function fichesAccessibles(enfantIds: number[]): Promise<FicheAccessible[]> {
  const { rows } = await requete<FicheAccessible>(
    `WITH moi AS (SELECT unnest($1::int[]) AS id),
     proches AS (
       SELECT id AS enfant_id, 'moi'::text AS lien FROM moi
       UNION
       SELECT l.parent_id, l.role FROM liens_familiaux l JOIN moi ON l.enfant_id = moi.id
       UNION
       SELECT l.enfant_id, 'enfant' FROM liens_familiaux l JOIN moi ON l.parent_id = moi.id
     )
     SELECT DISTINCT ON (s.id)
       s.id AS sejour_id, p.lien, e.prenom, e.nom, s.date_arrivee, s.date_depart
     FROM proches p
     JOIN enfants e ON e.id = p.enfant_id
     JOIN sejours s ON s.enfant_id = e.id
     ORDER BY s.id, (p.lien = 'moi') DESC`,
    [enfantIds],
  );
  const ordre: Record<LienFiche, number> = { moi: 0, mere: 1, pere: 2, enfant: 3 };
  return rows.sort((a, b) => ordre[a.lien] - ordre[b.lien] || b.date_arrivee.localeCompare(a.date_arrivee));
}

async function sejoursAccessibles(utilisateur: Utilisateur): Promise<number[]> {
  if (utilisateur.type !== 'enfant') return [];
  return (await fichesAccessibles(utilisateur.enfantIds)).map((f) => f.sejour_id);
}

export async function verifierAccesSejour(utilisateur: Utilisateur, sejourId: number | string): Promise<void> {
  if (estPro(utilisateur)) return;
  if (!(await sejoursAccessibles(utilisateur)).includes(Number(sejourId))) {
    throw erreur(403, 'acces_refuse');
  }
}

// Condition SQL "le souvenir s (alias) concerne l'un des séjours $2".
const CONDITION_SOUVENIR = `(
  EXISTS (SELECT 1 FROM souvenir_sejours ss WHERE ss.souvenir_id = s.id AND ss.sejour_id = ANY($2::int[]))
  OR (s.type = 'idef' AND EXISTS (
    SELECT 1 FROM sejours j WHERE j.id = ANY($2::int[])
      AND s.date_souvenir BETWEEN j.date_arrivee AND COALESCE(j.date_depart, CURRENT_DATE)))
)`;

export async function verifierAccesSouvenir(utilisateur: Utilisateur, souvenirId: number | string): Promise<void> {
  if (estPro(utilisateur)) return;
  const sejours = await sejoursAccessibles(utilisateur);
  const { rows } = await requete(
    `SELECT 1 FROM souvenirs s WHERE s.id = $1 AND (${CONDITION_SOUVENIR}
       OR EXISTS (SELECT 1 FROM medias m JOIN media_enfants me ON me.media_id = m.id
                  WHERE m.souvenir_id = s.id AND me.sejour_id = ANY($2::int[])))`,
    [souvenirId, sejours],
  );
  if (!rows.length) throw erreur(403, 'acces_refuse');
}

export async function verifierAccesMedia(utilisateur: Utilisateur, media: LigneMedia): Promise<void> {
  if (media.supprime_le && !estAdmin(utilisateur)) throw erreur(404, 'introuvable');
  if (estPro(utilisateur)) return;
  const sejours = await sejoursAccessibles(utilisateur);
  const { rows } = await requete(
    `SELECT 1 FROM medias m JOIN souvenirs s ON s.id = m.souvenir_id
     WHERE m.id = $1 AND (${CONDITION_SOUVENIR}
       OR EXISTS (SELECT 1 FROM media_enfants me WHERE me.media_id = m.id AND me.sejour_id = ANY($2::int[])))`,
    [media.id, sejours],
  );
  if (!rows.length) throw erreur(403, 'acces_refuse');
}

// Un dossier est verrouillé un mois après le départ : seuls les admins peuvent encore le modifier.
export function dossierVerrouille(sejour: { date_depart: string | null }): boolean {
  if (!sejour.date_depart) return false;
  const limite = new Date(sejour.date_depart);
  limite.setDate(limite.getDate() + config.delaiVerrouillageDossierJours);
  return limite < new Date();
}

export async function verifierSejoursModifiables(
  utilisateur: Utilisateur,
  sejourIds: number[],
  executeur: Executeur = pool,
): Promise<void> {
  if (!sejourIds.length) return;
  const { rows } = await executeur.query<{ id: number; date_depart: string | null }>(
    'SELECT id, date_depart FROM sejours WHERE id = ANY($1::int[])',
    [sejourIds],
  );
  if (rows.length !== sejourIds.length) throw erreur(404, 'introuvable');
  if (estAdmin(utilisateur)) return;
  if (rows.some(dossierVerrouille)) throw erreur(403, 'dossier_verrouille');
}

// Le premier souvenir et l'album de vie font partie du dossier personnel de l'enfant :
// les modifier est soumis au verrouillage du dossier.
export async function verifierSouvenirModifiable(utilisateur: Utilisateur, souvenirId: number): Promise<void> {
  const { rows } = await requete<{ type: string; sejour_id: number | null }>(
    `SELECT s.type, ss.sejour_id FROM souvenirs s
     LEFT JOIN souvenir_sejours ss ON ss.souvenir_id = s.id WHERE s.id = $1`,
    [souvenirId],
  );
  if (!rows.length) throw erreur(404, 'introuvable');
  if (rows[0].type === 'premier' || rows[0].type === 'album_vie') {
    await verifierSejoursModifiables(
      utilisateur,
      rows.map((r) => r.sejour_id).filter((id): id is number => id !== null),
    );
  }
}
