import { Router } from 'express';
import { requete, transaction } from '../db/index.js';
import { erreur } from '../utils/erreurs.js';
import { dateRequise, entier, entierRequis, listeEntiers, retouches, texte, texteRequis } from '../utils/validation.js';
import { authentifier, exigerAdmin, exigerPro, pro } from '../middleware/auth.js';
import { verifierAccesSouvenir, verifierSejoursModifiables, verifierSouvenirModifiable } from '../services/acces.js';
import { ajouterMedia, chargerSouvenirs, planifierCompression } from '../services/souvenirs.js';
import { supprimerMediaDefinitivement } from '../services/corbeille.js';
import { fichiersDuChamp, supprimerTemporaires, televersement } from '../utils/fichiers.js';
import type { LigneMedia } from '../types.js';

const router = Router();
router.use(authentifier);

// Création d'un événement (étape "Nouvel événement").
// structure_id = "idef" : souvenir commun à tout l'Idef.
router.post('/', exigerPro, async (req, res) => {
  const titre = texteRequis(req.body.titre, { max: 200, code: 'titre_requis' });
  const description = texte(req.body.description);
  const jour = dateRequise(req.body.date, { code: 'date_requise' });
  const encadrants = listeEntiers(req.body.encadrant_ids);
  if (!encadrants.length) throw erreur(400, 'encadrant_requis');
  const sejours = listeEntiers(req.body.sejour_ids);
  await verifierSejoursModifiables(req.utilisateur, sejours);

  const toutIdef = req.body.structure_id === 'idef';
  const structureId = toutIdef ? null : entier(req.body.structure_id);
  const uniteId = toutIdef ? null : entier(req.body.unite_id);

  const id = await transaction(async (client) => {
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO souvenirs (type, titre, description, date_souvenir, structure_id, cree_par)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [toutIdef ? 'idef' : 'groupe', titre, description, jour, structureId, pro(req).id],
    );
    const souvenirId = rows[0].id;
    if (uniteId) {
      await client.query('INSERT INTO souvenir_unites (souvenir_id, unite_id) VALUES ($1, $2)', [souvenirId, uniteId]);
    } else if (structureId) {
      // Structure choisie sans unité : toutes les unités de la structure sont concernées.
      await client.query(
        'INSERT INTO souvenir_unites (souvenir_id, unite_id) SELECT $1, id FROM unites WHERE structure_id = $2',
        [souvenirId, structureId],
      );
    }
    for (const e of encadrants) {
      await client.query('INSERT INTO souvenir_encadrants (souvenir_id, professionnel_id) VALUES ($1, $2)', [souvenirId, e]);
    }
    for (const s of sejours) {
      await client.query('INSERT INTO souvenir_sejours (souvenir_id, sejour_id) VALUES ($1, $2)', [souvenirId, s]);
    }
    return souvenirId;
  });
  res.status(201).json({ id });
});

router.get('/:id', async (req, res) => {
  await verifierAccesSouvenir(req.utilisateur, req.params.id);
  const [souvenir] = await chargerSouvenirs([Number(req.params.id)], { avecEnfants: req.utilisateur.type === 'pro' });
  if (!souvenir) throw erreur(404, 'introuvable');
  res.json(souvenir);
});

// Modification : uniquement les textes et les médias.
router.put('/:id', exigerPro, async (req, res) => {
  const id = Number(req.params.id);
  await verifierSouvenirModifiable(req.utilisateur, id);
  const medias: unknown[] = Array.isArray(req.body.medias) ? req.body.medias : [];
  await transaction(async (client) => {
    await client.query(
      `UPDATE souvenirs SET titre = COALESCE($2, titre), description = $3, modifie_le = now() WHERE id = $1`,
      [id, texte(req.body.titre, { max: 200 }), texte(req.body.description)],
    );
    for (const m of medias as { id: unknown; titre: unknown; description: unknown }[]) {
      await client.query(
        'UPDATE medias SET titre = $3, description = $4 WHERE id = $1 AND souvenir_id = $2',
        [entierRequis(m.id), id, texte(m.titre, { max: 200 }), texte(m.description)],
      );
    }
  });
  res.json((await chargerSouvenirs([id], { avecEnfants: true }))[0]);
});

// Suppression définitive d'un souvenir et de ses fichiers (admins).
router.delete('/:id', exigerAdmin, async (req, res) => {
  const { rows } = await requete<LigneMedia>('SELECT * FROM medias WHERE souvenir_id = $1', [req.params.id]);
  for (const m of rows) await supprimerMediaDefinitivement(m);
  await requete('DELETE FROM souvenirs WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// Ajout d'un média (un fichier par requête, pour suivre la progression de gros fichiers).
// Champs : fichier, original (copie non floutée d'une image retouchée), retouches (JSON),
//          titre, description, enfants (liste JSON d'ids de séjours tagués).
router.post(
  '/:id/medias',
  exigerPro,
  televersement.fields([{ name: 'fichier', maxCount: 1 }, { name: 'original', maxCount: 1 }]),
  async (req, res) => {
    const [fichier] = fichiersDuChamp(req, 'fichier');
    const [original] = fichiersDuChamp(req, 'original');
    try {
      if (!fichier) throw erreur(400, 'fichier_manquant');
      const souvenirId = Number(req.params.id);
      await verifierSouvenirModifiable(req.utilisateur, souvenirId);
      const sejourIds = listeEntiers(req.body.enfants);
      await verifierSejoursModifiables(req.utilisateur, sejourIds);
      const media = await transaction((client) =>
        ajouterMedia(client, {
          souvenirId,
          fichier,
          original,
          retouches: retouches(req.body.retouches),
          titre: texte(req.body.titre, { max: 200 }),
          description: texte(req.body.description),
          sejourIds,
          creePar: pro(req).id,
        }),
      );
      planifierCompression(media.id);
      res.status(201).json({ id: media.id });
    } finally {
      await supprimerTemporaires([fichier, original]);
    }
  },
);

export default router;
