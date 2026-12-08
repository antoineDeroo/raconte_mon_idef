import { Router } from 'express';
import { requete } from '../db/index.js';
import { erreur } from '../utils/erreurs.js';
import { entier, entierRequis, texteRequis } from '../utils/validation.js';
import { authentifier, exigerAdmin } from '../middleware/auth.js';

const router = Router();
router.use(authentifier);

interface Unite {
  id: number;
  structure_id: number;
  nom: string;
  ordre: number;
}

export async function chargerOrganigramme() {
  const [structures, unites] = await Promise.all([
    requete<{ id: number; nom: string; ordre: number }>('SELECT id, nom, ordre FROM structures ORDER BY ordre, nom'),
    requete<Unite>('SELECT id, structure_id, nom, ordre FROM unites ORDER BY ordre, nom'),
  ]);
  return structures.rows.map((s) => ({
    ...s,
    unites: unites.rows.filter((u) => u.structure_id === s.id),
  }));
}

router.get('/', async (req, res) => {
  res.json(await chargerOrganigramme());
});

// --- Édition (admins) ---

router.post('/structures', exigerAdmin, async (req, res) => {
  const nom = texteRequis(req.body.nom, { max: 100 });
  const { rows } = await requete(
    'INSERT INTO structures (nom, ordre) VALUES ($1, (SELECT COALESCE(MAX(ordre), 0) + 1 FROM structures)) RETURNING *',
    [nom],
  );
  res.status(201).json(rows[0]);
});

router.put('/structures/:id', exigerAdmin, async (req, res) => {
  const nom = texteRequis(req.body.nom, { max: 100 });
  const { rows } = await requete('UPDATE structures SET nom = $2 WHERE id = $1 RETURNING *', [req.params.id, nom]);
  if (!rows.length) throw erreur(404, 'introuvable');
  res.json(rows[0]);
});

router.delete('/structures/:id', exigerAdmin, async (req, res) => {
  await requete('DELETE FROM structures WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

router.post('/unites', exigerAdmin, async (req, res) => {
  const structureId = entierRequis(req.body.structure_id);
  const nom = texteRequis(req.body.nom, { max: 100 });
  const { rows } = await requete(
    `INSERT INTO unites (structure_id, nom, ordre)
     VALUES ($1, $2, (SELECT COALESCE(MAX(ordre), 0) + 1 FROM unites WHERE structure_id = $1)) RETURNING *`,
    [structureId, nom],
  );
  res.status(201).json(rows[0]);
});

router.put('/unites/:id', exigerAdmin, async (req, res) => {
  const nom = texteRequis(req.body.nom, { max: 100 });
  const structureId = entier(req.body.structure_id);
  const { rows } = await requete(
    'UPDATE unites SET nom = $2, structure_id = COALESCE($3, structure_id) WHERE id = $1 RETURNING *',
    [req.params.id, nom, structureId],
  );
  if (!rows.length) throw erreur(404, 'introuvable');
  res.json(rows[0]);
});

router.delete('/unites/:id', exigerAdmin, async (req, res) => {
  await requete('DELETE FROM unites WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

export default router;
