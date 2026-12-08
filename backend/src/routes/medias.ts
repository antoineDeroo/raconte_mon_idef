import { Router } from 'express';
import path from 'node:path';
import { requete } from '../db/index.js';
import { erreur } from '../utils/erreurs.js';
import { retouches as lireRetouches } from '../utils/validation.js';
import {
  cheminAbsolu, nomOriginal, rangerFichier, supprimerFichier, supprimerTemporaires, televersement, typeMedia, verifierTaille,
} from '../utils/fichiers.js';
import { authentifier, exigerPro } from '../middleware/auth.js';
import { verifierAccesMedia, verifierSouvenirModifiable } from '../services/acces.js';
import { planifierCompression, serialiserMedia } from '../services/souvenirs.js';
import type { LigneMedia } from '../types.js';

const router = Router();
router.use(authentifier);

async function chargerMedia(id: unknown): Promise<LigneMedia> {
  const { rows } = await requete<LigneMedia>('SELECT * FROM medias WHERE id = $1', [id]);
  if (!rows.length) throw erreur(404, 'introuvable');
  return rows[0];
}

// Nom de téléchargement : nom d'origine, avec l'extension du fichier réellement stocké (après compression).
function nomTelechargement(media: LigneMedia): string {
  const extension = path.extname(media.chemin);
  const base = path.basename(media.nom_original, path.extname(media.nom_original));
  return `${base}${extension}`;
}

// Fichier complet. sendFile gère les requêtes partielles (Range) : lecture vidéo/audio en continu.
router.get('/:id/fichier', async (req, res) => {
  const media = await chargerMedia(req.params.id);
  await verifierAccesMedia(req.utilisateur, media);
  res.type(media.mime);
  if (req.query.telecharger) res.attachment(nomTelechargement(media));
  res.sendFile(cheminAbsolu(media.chemin), { maxAge: '7d' });
});

router.get('/:id/miniature', async (req, res) => {
  const media = await chargerMedia(req.params.id);
  await verifierAccesMedia(req.utilisateur, media);
  if (!media.chemin_miniature) throw erreur(404, 'introuvable');
  res.sendFile(cheminAbsolu(media.chemin_miniature), { maxAge: '7d' });
});

// Image source des retouches : la copie NON floutée si elle existe, sinon le fichier lui-même.
// Réservée aux professionnels : les enfants ne doivent jamais voir les visages masqués.
router.get('/:id/original', exigerPro, async (req, res) => {
  const media = await chargerMedia(req.params.id);
  await verifierAccesMedia(req.utilisateur, media);
  if (media.type_media !== 'image') throw erreur(404, 'introuvable');
  res.setHeader('Cache-Control', 'private, no-store');
  res.sendFile(cheminAbsolu(media.chemin_original || media.chemin));
});

// Nouvelle version retouchée d'une image (flou, rotation, rognage modifiés).
// Champs : fichier (image rendue par le navigateur), retouches (JSON).
// La copie non floutée est conservée : si l'image n'avait jamais été retouchée,
// le fichier actuel devient cette copie.
router.post('/:id/retouches', exigerPro, televersement.single('fichier'), async (req, res) => {
  const fichier = req.file;
  try {
    if (!fichier) throw erreur(400, 'fichier_manquant');
    const media = await chargerMedia(req.params.id);
    if (media.supprime_le || media.type_media !== 'image') throw erreur(404, 'introuvable');
    await verifierSouvenirModifiable(req.utilisateur, media.souvenir_id);
    if ((await verifierTaille(fichier)) !== 'image' || typeMedia(fichier.mimetype, fichier.originalname) !== 'image') {
      throw erreur(400, 'image_invalide');
    }
    const r = lireRetouches(req.body.retouches);
    const chemin = await rangerFichier(fichier.path, nomOriginal(fichier));
    const cheminOriginal = media.chemin_original || media.chemin;
    await requete(
      `UPDATE medias SET chemin = $2, mime = $3, taille = $4, chemin_miniature = NULL,
         chemin_original = $5, retouches = $6, statut_compression = 'en_attente'
       WHERE id = $1`,
      [media.id, chemin, fichier.mimetype || 'image/jpeg', fichier.size, cheminOriginal, r],
    );
    if (media.chemin !== cheminOriginal) await supprimerFichier(media.chemin);
    await supprimerFichier(media.chemin_miniature);
    planifierCompression(media.id);
    res.json(serialiserMedia(await chargerMedia(media.id)));
  } finally {
    await supprimerTemporaires([fichier]);
  }
});

// Mise à la corbeille (restaurable par un admin pendant CORBEILLE_JOURS jours).
router.delete('/:id', exigerPro, async (req, res) => {
  const media = await chargerMedia(req.params.id);
  await verifierSouvenirModifiable(req.utilisateur, media.souvenir_id);
  await requete('UPDATE medias SET supprime_le = now(), supprime_par = $2 WHERE id = $1', [
    media.id,
    req.utilisateur.type === 'pro' ? req.utilisateur.id : null,
  ]);
  res.json({ ok: true });
});

export default router;
