// Fonctionnalités réservées aux admins (et superadmins).
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { config } from '../config.js';
import { pool, requete, transaction, type Client } from '../db/index.js';
import { erreur } from '../utils/erreurs.js';
import { booleen, date, dateRequise, entierRequis, listeEntiers, texte, texteRequis } from '../utils/validation.js';
import { cleRecherche, normaliserRecherche } from '../utils/noms.js';
import { authentifier, estSuperadmin, exigerAdmin, exigerSuperadmin, pro } from '../middleware/auth.js';
import { chargerLiens, lierParent, mettreAJourEnfant, trouverOuCreerEnfant } from '../services/enfants.js';
import { supprimerMediaDefinitivement } from '../services/corbeille.js';
import { serialiserMedia } from '../services/souvenirs.js';
import { importerSilage } from '../services/import-silage.js';
import { supprimerFichier } from '../utils/fichiers.js';
import type { LigneMedia, LigneSejour, Role, RoleParent, Utilisateur } from '../types.js';

const router = Router();
router.use(authentifier, exigerAdmin);

// --- Comptes professionnels ---

router.get('/professionnels', async (req, res) => {
  const q = normaliserRecherche(req.query.q);
  const { rows } = await requete(
    `SELECT p.id, p.identifiant, p.prenom, p.nom, p.role, p.droit_image, p.actif,
            p.mot_de_passe IS NOT NULL AS a_mot_de_passe,
            COALESCE(array_agg(pu.unite_id) FILTER (WHERE pu.unite_id IS NOT NULL), '{}') AS unite_ids
     FROM professionnels p LEFT JOIN professionnel_unites pu ON pu.professionnel_id = p.id
     WHERE $1 = '' OR p.cle_recherche LIKE '%' || $1 || '%' OR lower(p.identifiant) LIKE '%' || lower($1) || '%'
     GROUP BY p.id ORDER BY p.nom, p.prenom LIMIT 100`,
    [q],
  );
  res.json(rows);
});

function verifierRole(utilisateur: Utilisateur, role: unknown): Role {
  if (role !== 'encadrant' && role !== 'admin' && role !== 'superadmin') throw erreur(400, 'requete_invalide');
  if (role === 'superadmin' && !estSuperadmin(utilisateur)) throw erreur(403, 'acces_refuse');
  return role;
}

async function enregistrerUnites(client: Client, proId: number, uniteIds: number[]): Promise<void> {
  await client.query('DELETE FROM professionnel_unites WHERE professionnel_id = $1', [proId]);
  for (const u of uniteIds) {
    await client.query('INSERT INTO professionnel_unites (professionnel_id, unite_id) VALUES ($1, $2)', [proId, u]);
  }
}

router.post('/professionnels', async (req, res) => {
  const identifiant = texteRequis(req.body.identifiant, { max: 100 }).toLowerCase();
  const prenom = texteRequis(req.body.prenom, { max: 100 });
  const nom = texteRequis(req.body.nom, { max: 100 });
  const motDePasse = String(req.body.mot_de_passe || '');
  if (motDePasse.length < 8) throw erreur(400, 'mot_de_passe_trop_court');
  const role = verifierRole(req.utilisateur, req.body.role || 'encadrant');
  const id = await transaction(async (client) => {
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO professionnels (identifiant, mot_de_passe, prenom, nom, role, droit_image, cle_recherche)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [identifiant, await bcrypt.hash(motDePasse, 10), prenom, nom, role, req.body.droit_image !== false, cleRecherche(prenom, nom)],
    );
    await enregistrerUnites(client, rows[0].id, listeEntiers(req.body.unite_ids));
    return rows[0].id;
  });
  res.status(201).json({ id });
});

router.put('/professionnels/:id', async (req, res) => {
  const { rows } = await requete<{
    id: number; prenom: string; nom: string; role: Role; droit_image: boolean; actif: boolean; mot_de_passe: string | null;
  }>('SELECT * FROM professionnels WHERE id = $1', [req.params.id]);
  const compte = rows[0];
  if (!compte) throw erreur(404, 'introuvable');
  if (compte.role === 'superadmin' && !estSuperadmin(req.utilisateur)) throw erreur(403, 'acces_refuse');
  const role = verifierRole(req.utilisateur, req.body.role ?? compte.role);
  const prenom = texte(req.body.prenom, { max: 100 }) ?? compte.prenom;
  const nom = texte(req.body.nom, { max: 100 }) ?? compte.nom;
  let motDePasse = compte.mot_de_passe;
  if (req.body.mot_de_passe) {
    if (String(req.body.mot_de_passe).length < 8) throw erreur(400, 'mot_de_passe_trop_court');
    motDePasse = await bcrypt.hash(String(req.body.mot_de_passe), 10);
  }
  await transaction(async (client) => {
    await client.query(
      `UPDATE professionnels SET prenom = $2, nom = $3, role = $4, droit_image = $5, actif = $6,
         mot_de_passe = $7, cle_recherche = $8 WHERE id = $1`,
      [
        compte.id, prenom, nom, role,
        req.body.droit_image === undefined ? compte.droit_image : booleen(req.body.droit_image),
        req.body.actif === undefined ? compte.actif : booleen(req.body.actif),
        motDePasse, cleRecherche(prenom, nom),
      ],
    );
    if (req.body.unite_ids !== undefined) await enregistrerUnites(client, compte.id, listeEntiers(req.body.unite_ids));
  });
  res.json({ ok: true });
});

router.delete('/professionnels/:id', exigerSuperadmin, async (req, res) => {
  if (Number(req.params.id) === pro(req).id) throw erreur(400, 'requete_invalide');
  await requete('DELETE FROM professionnels WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// --- Enfants et séjours ---

router.get('/enfants', async (req, res) => {
  const q = normaliserRecherche(req.query.q);
  const { rows } = await requete(
    `SELECT s.id AS sejour_id, e.id AS enfant_id, e.prenom, e.nom, e.date_naissance, e.identifiant,
            e.nom_pere, e.nom_mere, s.date_arrivee, s.date_depart, s.droit_image,
            COALESCE(json_agg(json_build_object('id', su.id, 'unite_id', su.unite_id, 'date_debut', su.date_debut)
                     ORDER BY su.date_debut) FILTER (WHERE su.id IS NOT NULL), '[]') AS parcours
     FROM sejours s JOIN enfants e ON e.id = s.enfant_id
     LEFT JOIN sejour_unites su ON su.sejour_id = s.id
     WHERE $1 = '' OR e.cle_recherche LIKE '%' || $1 || '%'
     GROUP BY s.id, e.id ORDER BY e.nom, e.prenom, s.date_arrivee DESC LIMIT 100`,
    [q],
  );
  res.json(rows);
});

// Crée un enfant (ou réutilise sa fiche s'il existe déjà) et un nouveau séjour.
router.post('/enfants', async (req, res) => {
  const donnees = {
    prenom: texteRequis(req.body.prenom, { max: 100 }),
    nom: texteRequis(req.body.nom, { max: 100 }),
    date_naissance: dateRequise(req.body.date_naissance),
    nom_pere: texte(req.body.nom_pere, { max: 200 }),
    nom_mere: texte(req.body.nom_mere, { max: 200 }),
  };
  const arrivee = dateRequise(req.body.date_arrivee);
  const uniteId = entierRequis(req.body.unite_id, { code: 'unite_requise' });
  const sejourId = await transaction(async (client) => {
    const enfantId = await trouverOuCreerEnfant(client, donnees);
    const { rows } = await client.query<{ id: number }>(
      'INSERT INTO sejours (enfant_id, date_arrivee, droit_image) VALUES ($1, $2, $3) RETURNING id',
      [enfantId, arrivee, booleen(req.body.droit_image)],
    );
    await client.query('INSERT INTO sejour_unites (sejour_id, unite_id, date_debut) VALUES ($1, $2, $3)', [rows[0].id, uniteId, arrivee]);
    return rows[0].id;
  });
  res.status(201).json({ sejour_id: sejourId });
});

router.put('/enfants/:id', async (req, res) => {
  const facultatif = (valeur: unknown) => (valeur === undefined ? undefined : texte(valeur, { max: 200 }));
  await transaction((client) =>
    mettreAJourEnfant(client, Number(req.params.id), {
      prenom: texte(req.body.prenom, { max: 100 }) ?? undefined,
      nom: texte(req.body.nom, { max: 100 }) ?? undefined,
      date_naissance: date(req.body.date_naissance) ?? undefined,
      nom_pere: facultatif(req.body.nom_pere),
      nom_mere: facultatif(req.body.nom_mere),
    }),
  );
  res.json({ ok: true });
});

// --- Liens familiaux (d'id à id) ---

router.get('/enfants/:id/liens', async (req, res) => {
  res.json(await chargerLiens(pool, Number(req.params.id)));
});

// { parent_id, enfant_id, role: 'pere' | 'mere' }
router.post('/liens', async (req, res) => {
  const role = req.body.role;
  if (role !== 'pere' && role !== 'mere') throw erreur(400, 'requete_invalide');
  await transaction((client) =>
    lierParent(client, entierRequis(req.body.parent_id), entierRequis(req.body.enfant_id), role as RoleParent),
  );
  res.status(201).json({ ok: true });
});

router.delete('/liens/:parentId/:enfantId', async (req, res) => {
  await requete('DELETE FROM liens_familiaux WHERE parent_id = $1 AND enfant_id = $2', [req.params.parentId, req.params.enfantId]);
  res.json({ ok: true });
});

router.put('/sejours/:id', async (req, res) => {
  const { rows } = await requete<LigneSejour>('SELECT * FROM sejours WHERE id = $1', [req.params.id]);
  const s = rows[0];
  if (!s) throw erreur(404, 'introuvable');
  await requete(
    'UPDATE sejours SET date_arrivee = $2, date_depart = $3, droit_image = $4 WHERE id = $1',
    [
      s.id,
      date(req.body.date_arrivee) ?? s.date_arrivee,
      req.body.date_depart === undefined ? s.date_depart : date(req.body.date_depart),
      req.body.droit_image === undefined ? s.droit_image : booleen(req.body.droit_image),
    ],
  );
  res.json({ ok: true });
});

router.delete('/sejours/:id', exigerSuperadmin, async (req, res) => {
  const { rows } = await requete<{ photo_chemin: string | null }>('DELETE FROM sejours WHERE id = $1 RETURNING photo_chemin', [req.params.id]);
  if (rows[0]) await supprimerFichier(rows[0].photo_chemin);
  res.json({ ok: true });
});

// Changement d'unité (parcours).
router.post('/sejours/:id/unites', async (req, res) => {
  const uniteId = entierRequis(req.body.unite_id, { code: 'unite_requise' });
  const dateDebut = dateRequise(req.body.date_debut);
  const { rows } = await requete(
    'INSERT INTO sejour_unites (sejour_id, unite_id, date_debut) VALUES ($1, $2, $3) RETURNING id',
    [req.params.id, uniteId, dateDebut],
  );
  res.status(201).json(rows[0]);
});

router.delete('/sejour-unites/:id', async (req, res) => {
  await requete('DELETE FROM sejour_unites WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// --- Corbeille ---

interface LigneCorbeille extends LigneMedia {
  souvenir_titre: string | null;
  souvenir_type: string;
  suppression_definitive_le: Date;
  supprime_par_prenom: string | null;
  supprime_par_nom: string | null;
}

router.get('/corbeille', async (req, res) => {
  const { rows } = await requete<LigneCorbeille>(
    `SELECT m.*, s.titre AS souvenir_titre, s.type AS souvenir_type,
            m.supprime_le + make_interval(days => $1) AS suppression_definitive_le,
            p.prenom AS supprime_par_prenom, p.nom AS supprime_par_nom
     FROM medias m JOIN souvenirs s ON s.id = m.souvenir_id
     LEFT JOIN professionnels p ON p.id = m.supprime_par
     WHERE m.supprime_le IS NOT NULL ORDER BY m.supprime_le DESC LIMIT 500`,
    [config.corbeilleJours],
  );
  res.json(
    rows.map((m) => ({
      ...serialiserMedia(m),
      souvenir_titre: m.souvenir_titre,
      souvenir_type: m.souvenir_type,
      supprime_le: m.supprime_le,
      suppression_definitive_le: m.suppression_definitive_le,
      supprime_par: m.supprime_par_prenom ? `${m.supprime_par_prenom} ${m.supprime_par_nom}` : null,
    })),
  );
});

router.post('/corbeille/:id/restaurer', async (req, res) => {
  await requete('UPDATE medias SET supprime_le = NULL, supprime_par = NULL WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

router.delete('/corbeille/:id', exigerSuperadmin, async (req, res) => {
  const { rows } = await requete<LigneMedia>('SELECT * FROM medias WHERE id = $1 AND supprime_le IS NOT NULL', [req.params.id]);
  if (rows[0]) await supprimerMediaDefinitivement(rows[0]);
  res.json({ ok: true });
});

// --- Import Sil'Age ---

const televersementCsv = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

router.post('/import-silage', televersementCsv.single('fichier'), async (req, res) => {
  if (!req.file) throw erreur(400, 'fichier_manquant');
  try {
    res.json(await importerSilage(req.file.buffer.toString('utf8')));
  } catch (e) {
    throw erreur(400, 'csv_invalide', { message: (e as Error).message });
  }
});

export default router;
