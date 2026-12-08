import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { requete } from '../db/index.js';
import { erreur } from '../utils/erreurs.js';
import { normaliserSaisieIdentifiant } from '../utils/noms.js';
import { authentifier, fermerSession, ouvrirSession } from '../middleware/auth.js';
import { fichesAccessibles } from '../services/acces.js';

const router = Router();

// Les identifiants enfants sont faciles à deviner : on limite le nombre d'essais.
const limiteur = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { erreur: 'trop_de_tentatives' },
});

router.post('/enfant', limiteur, async (req, res) => {
  const identifiant = normaliserSaisieIdentifiant(req.body?.identifiant);
  if (!/^[A-Z]{1,3}\d{8}$/.test(identifiant)) throw erreur(400, 'identifiant_invalide');
  // Plusieurs personnes peuvent partager le même identifiant (homonymes nés le même jour) :
  // elles verront alors les fiches des unes et des autres dans le menu de sélection.
  const { rows } = await requete<{ id: number }>('SELECT id FROM enfants WHERE identifiant = $1', [identifiant]);
  if (!rows.length) throw erreur(401, 'identifiant_inconnu');
  ouvrirSession(res, { type: 'enfant', enfantIds: rows.map((r) => r.id) });
  res.json({ type: 'enfant' });
});

router.post('/pro', limiteur, async (req, res) => {
  const identifiant = String(req.body?.identifiant || '').trim().toLowerCase();
  const motDePasse = String(req.body?.mot_de_passe || '');
  const { rows } = await requete<{ id: number; mot_de_passe: string | null }>(
    'SELECT id, mot_de_passe FROM professionnels WHERE lower(identifiant) = $1 AND actif',
    [identifiant],
  );
  const pro = rows[0];
  if (!pro?.mot_de_passe || !(await bcrypt.compare(motDePasse, pro.mot_de_passe))) {
    throw erreur(401, 'identifiants_invalides');
  }
  ouvrirSession(res, { type: 'pro', id: pro.id });
  res.json({ type: 'pro' });
});

router.post('/deconnexion', (req, res) => {
  fermerSession(res);
  res.json({ ok: true });
});

router.get('/moi', authentifier, async (req, res) => {
  const u = req.utilisateur;
  if (u.type === 'pro') res.json(u);
  else res.json({ type: 'enfant', fiches: await fichesAccessibles(u.enfantIds) });
});

export default router;
