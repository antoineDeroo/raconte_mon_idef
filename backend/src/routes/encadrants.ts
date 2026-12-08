import { Router } from 'express';
import { requete } from '../db/index.js';
import { normaliserRecherche } from '../utils/noms.js';
import { authentifier, exigerPro } from '../middleware/auth.js';

const router = Router();

// Les encadrants sont nombreux : pas de suggestion avant 3 caractères.
router.get('/', authentifier, exigerPro, async (req, res) => {
  const q = normaliserRecherche(req.query.q);
  if (q.length < 3) {
    res.json([]);
    return;
  }
  const { rows } = await requete(
    `SELECT id, prenom, nom, droit_image FROM professionnels
     WHERE actif AND cle_recherche LIKE $1 ORDER BY prenom, nom LIMIT 20`,
    [`%${q}%`],
  );
  res.json(rows);
});

export default router;
