// Plan de l'Idef, inclus dans chaque "premier souvenir".
// Seul le plan actif est proposé ; les anciennes versions ne sont gardées que tant
// qu'un premier souvenir y fait encore référence.
import { Router } from 'express';
import { requete, transaction } from '../db/index.js';
import { erreur } from '../utils/erreurs.js';
import {
  cheminAbsolu, nomOriginal, rangerFichier, supprimerFichier, supprimerTemporaires, televersement, verifierTaille,
} from '../utils/fichiers.js';
import { authentifier, exigerPro } from '../middleware/auth.js';

const router = Router();
router.use(authentifier);

interface LignePlan {
  id: number;
  chemin: string;
  mime: string;
  actif: boolean;
}

const serialiser = (p: LignePlan | undefined) => (p ? { id: p.id, url: `/api/plans/${p.id}/fichier`, mime: p.mime } : null);

router.get('/actuel', exigerPro, async (req, res) => {
  const { rows } = await requete<LignePlan>('SELECT * FROM plans WHERE actif ORDER BY id DESC LIMIT 1');
  res.json(serialiser(rows[0]));
});

router.get('/:id/fichier', async (req, res) => {
  const { rows } = await requete<LignePlan>('SELECT * FROM plans WHERE id = $1', [req.params.id]);
  if (!rows.length) throw erreur(404, 'introuvable');
  res.type(rows[0].mime);
  res.sendFile(cheminAbsolu(rows[0].chemin), { maxAge: '30d' });
});

router.post('/', exigerPro, televersement.single('fichier'), async (req, res) => {
  const fichier = req.file;
  if (!fichier) throw erreur(400, 'fichier_manquant');
  try {
    await verifierTaille(fichier);
    const chemin = await rangerFichier(fichier.path, nomOriginal(fichier));
    const plan = await transaction(async (client) => {
      await client.query('UPDATE plans SET actif = FALSE WHERE actif');
      const { rows } = await client.query<LignePlan>(
        'INSERT INTO plans (chemin, mime, actif) VALUES ($1, $2, TRUE) RETURNING *',
        [chemin, fichier.mimetype || 'application/octet-stream'],
      );
      return rows[0];
    });
    // Nettoyage des versions qui ne servent plus à aucun premier souvenir.
    const { rows: inutiles } = await requete<{ chemin: string }>(
      `DELETE FROM plans p WHERE NOT p.actif
       AND NOT EXISTS (SELECT 1 FROM souvenirs s WHERE s.plan_id = p.id) RETURNING chemin`,
    );
    for (const p of inutiles) await supprimerFichier(p.chemin);
    res.status(201).json(serialiser(plan));
  } finally {
    await supprimerTemporaires([fichier]);
  }
});

export default router;
