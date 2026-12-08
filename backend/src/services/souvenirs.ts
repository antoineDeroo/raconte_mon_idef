import { requete, type Client } from '../db/index.js';
import { nomOriginal, rangerFichier, verifierTaille, type FichierTeleverse } from '../utils/fichiers.js';
import { erreur } from '../utils/erreurs.js';
import { planifierCompression } from './compression.js';
import type { LigneMedia, Retouches, TypeSouvenir } from '../types.js';

export function serialiserMedia(m: LigneMedia) {
  return {
    id: m.id,
    souvenir_id: m.souvenir_id,
    titre: m.titre,
    description: m.description,
    nom_original: m.nom_original,
    type: m.type_media,
    mime: m.mime,
    taille: m.taille,
    url: `/api/medias/${m.id}/fichier`,
    miniature: m.chemin_miniature ? `/api/medias/${m.id}/miniature` : null,
    // Image source des retouches (copie non floutée si elle existe). Réservée aux professionnels.
    original: m.type_media === 'image' ? `/api/medias/${m.id}/original` : null,
    retouches: m.retouches,
    compression: m.statut_compression,
  };
}

export type MediaSerialise = ReturnType<typeof serialiserMedia> & { enfants?: number[] };

interface OptionsChargement {
  mediasAutorises?: Set<number> | null;
  avecEnfants?: boolean;
}

function grouper<T extends Record<string, unknown>, K extends keyof T>(lignes: T[], cle: K): Map<T[K], Omit<T, K>[]> {
  const carte = new Map<T[K], Omit<T, K>[]>();
  for (const ligne of lignes) {
    const { [cle]: id, ...reste } = ligne;
    if (!carte.has(id)) carte.set(id, []);
    carte.get(id)!.push(reste);
  }
  return carte;
}

// Charge des souvenirs complets (unités, encadrants, médias), dans l'ordre des ids donnés.
// `mediasAutorises` (ids) : si fourni, seuls ces médias sont renvoyés.
export async function chargerSouvenirs(ids: number[], { mediasAutorises = null, avecEnfants = false }: OptionsChargement = {}) {
  if (!ids.length) return [];
  const vide = { rows: [] };
  const [souvenirs, unites, encadrants, medias, enfants, tags] = await Promise.all([
    requete<{
      id: number; type: TypeSouvenir; titre: string | null; description: string | null; date_souvenir: string;
      structure_id: number | null; structure_nom: string | null; plan_id: number | null;
    }>(
      `SELECT s.*, st.nom AS structure_nom FROM souvenirs s
       LEFT JOIN structures st ON st.id = s.structure_id WHERE s.id = ANY($1::int[])`,
      [ids],
    ),
    requete<{ souvenir_id: number; id: number; nom: string }>(
      `SELECT su.souvenir_id, u.id, u.nom FROM souvenir_unites su JOIN unites u ON u.id = su.unite_id
       WHERE su.souvenir_id = ANY($1::int[]) ORDER BY u.ordre, u.nom`,
      [ids],
    ),
    requete<{ souvenir_id: number; id: number; prenom: string; nom: string; droit_image: boolean }>(
      `SELECT se.souvenir_id, p.id, p.prenom, p.nom, p.droit_image FROM souvenir_encadrants se
       JOIN professionnels p ON p.id = se.professionnel_id
       WHERE se.souvenir_id = ANY($1::int[]) ORDER BY p.prenom, p.nom`,
      [ids],
    ),
    requete<LigneMedia>(
      `SELECT * FROM medias WHERE souvenir_id = ANY($1::int[]) AND supprime_le IS NULL ORDER BY ordre, id`,
      [ids],
    ),
    avecEnfants
      ? requete<{ souvenir_id: number; sejour_id: number; prenom: string; nom: string; droit_image: boolean }>(
          `SELECT ss.souvenir_id, s.id AS sejour_id, e.prenom, e.nom, s.droit_image
           FROM souvenir_sejours ss JOIN sejours s ON s.id = ss.sejour_id JOIN enfants e ON e.id = s.enfant_id
           WHERE ss.souvenir_id = ANY($1::int[]) ORDER BY e.prenom, e.nom`,
          [ids],
        )
      : vide,
    avecEnfants
      ? requete<{ media_id: number; sejour_id: number }>(
          `SELECT me.media_id, me.sejour_id FROM media_enfants me JOIN medias m ON m.id = me.media_id
           WHERE m.souvenir_id = ANY($1::int[])`,
          [ids],
        )
      : vide,
  ]);

  const unitesPar = grouper(unites.rows, 'souvenir_id');
  const encadrantsPar = grouper(encadrants.rows, 'souvenir_id');
  const enfantsPar = grouper(enfants.rows, 'souvenir_id');
  const tagsPar = grouper(tags.rows, 'media_id');
  const mediasPar = new Map<number, MediaSerialise[]>();
  for (const m of medias.rows) {
    if (mediasAutorises && !mediasAutorises.has(m.id)) continue;
    const media: MediaSerialise = serialiserMedia(m);
    if (avecEnfants) media.enfants = (tagsPar.get(m.id) || []).map((t) => t.sejour_id);
    if (!mediasPar.has(m.souvenir_id)) mediasPar.set(m.souvenir_id, []);
    mediasPar.get(m.souvenir_id)!.push(media);
  }

  const parId = new Map(
    souvenirs.rows.map((s) => [
      s.id,
      {
        id: s.id,
        type: s.type,
        titre: s.titre,
        description: s.description,
        date: s.date_souvenir,
        structure: s.structure_id ? { id: s.structure_id, nom: s.structure_nom } : null,
        plan: s.plan_id ? { id: s.plan_id, url: `/api/plans/${s.plan_id}/fichier` } : null,
        unites: unitesPar.get(s.id) || [],
        encadrants: encadrantsPar.get(s.id) || [],
        medias: mediasPar.get(s.id) || [],
        ...(avecEnfants ? { enfants: enfantsPar.get(s.id) || [] } : {}),
      },
    ]),
  );
  return ids.map((id) => parId.get(id)).filter((s) => s !== undefined);
}

interface NouveauMedia {
  souvenirId: number;
  fichier: FichierTeleverse;
  // Copie non floutée d'une image retouchée.
  original?: FichierTeleverse;
  retouches?: Retouches | null;
  titre?: string | null;
  description?: string | null;
  sejourIds?: number[];
  creePar: number;
}

// Enregistre un fichier téléversé (multer) comme média d'un souvenir.
// Penser à appeler planifierCompression(media.id) une fois la transaction validée.
export async function ajouterMedia(
  client: Client,
  { souvenirId, fichier, original, retouches = null, titre, description, sejourIds = [], creePar }: NouveauMedia,
): Promise<LigneMedia> {
  const type = await verifierTaille(fichier);
  if (original && (await verifierTaille(original)) !== 'image') throw erreur(400, 'image_invalide');
  const nom = nomOriginal(fichier);
  const chemin = await rangerFichier(fichier.path, nom);
  const cheminOriginal = original && type === 'image' ? await rangerFichier(original.path, nomOriginal(original)) : null;
  const { rows } = await client.query<LigneMedia>(
    `INSERT INTO medias (souvenir_id, titre, description, nom_original, type_media, mime, chemin,
                         taille_originale, taille, ordre, cree_par, chemin_original, retouches)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8,
             (SELECT COALESCE(MAX(ordre), 0) + 1 FROM medias WHERE souvenir_id = $1), $9, $10, $11)
     RETURNING *`,
    [
      souvenirId, titre || null, description || null, nom, type, fichier.mimetype || 'application/octet-stream',
      chemin, fichier.size, creePar, cheminOriginal, cheminOriginal ? retouches : null,
    ],
  );
  const media = rows[0];
  for (const sejourId of sejourIds) {
    await client.query('INSERT INTO media_enfants (media_id, sejour_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [media.id, sejourId]);
  }
  return media;
}

export { planifierCompression };
