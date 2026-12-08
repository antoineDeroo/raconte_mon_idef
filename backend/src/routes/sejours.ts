// Fiches enfants : une fiche par séjour à l'Idef.
import { Router } from 'express';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { requete, transaction } from '../db/index.js';
import { erreur } from '../utils/erreurs.js';
import { aujourdHui, date, entier, entierRequis, texte } from '../utils/validation.js';
import { normaliserRecherche } from '../utils/noms.js';
import { cheminAbsolu, racineMedias, supprimerFichier, supprimerTemporaires, televersement } from '../utils/fichiers.js';
import { authentifier, estAdmin, exigerPro, pro } from '../middleware/auth.js';
import { dossierVerrouille, verifierAccesSejour, verifierSejoursModifiables } from '../services/acces.js';
import { ajouterMedia, chargerSouvenirs, planifierCompression } from '../services/souvenirs.js';
import type { LigneMedia, LigneSejour } from '../types.js';

const router = Router();
router.use(authentifier);

// Unité de l'enfant à une date donnée ($1), à partir du parcours.
const UNITE_A_LA_DATE = `LEFT JOIN LATERAL (
  SELECT su.unite_id, u.nom AS unite_nom, u.structure_id
  FROM sejour_unites su JOIN unites u ON u.id = su.unite_id
  WHERE su.sejour_id = s.id
  ORDER BY (su.date_debut <= $1::date) DESC,
           CASE WHEN su.date_debut <= $1::date THEN su.date_debut END DESC NULLS LAST,
           su.date_debut, su.id DESC
  LIMIT 1
) uc ON TRUE`;

interface SejourComplet extends LigneSejour {
  prenom: string;
  nom: string;
  date_naissance: string;
}

async function chargerSejour(id: unknown): Promise<SejourComplet> {
  const { rows } = await requete<SejourComplet>(
    `SELECT s.*, e.prenom, e.nom, e.date_naissance
     FROM sejours s JOIN enfants e ON e.id = s.enfant_id WHERE s.id = $1`,
    [id],
  );
  if (!rows.length) throw erreur(404, 'introuvable');
  return rows[0];
}

async function souvenirDuSejour(sejourId: unknown, type: 'premier' | 'album_vie'): Promise<number | null> {
  const { rows } = await requete<{ id: number }>(
    `SELECT s.id FROM souvenirs s JOIN souvenir_sejours ss ON ss.souvenir_id = s.id
     WHERE ss.sejour_id = $1 AND s.type = $2 ORDER BY s.id LIMIT 1`,
    [sejourId, type],
  );
  return rows[0]?.id ?? null;
}

// Enfants présents à une date, pour la sélection des enfants d'un souvenir.
router.get('/', exigerPro, async (req, res) => {
  const jour = date(req.query.date) || aujourdHui();
  const conditions = ['s.date_arrivee <= $1::date', '(s.date_depart IS NULL OR s.date_depart >= $1::date)'];
  const parametres: unknown[] = [jour];
  const unite = entier(req.query.unite);
  const structure = entier(req.query.structure);
  const q = normaliserRecherche(req.query.q);
  if (unite) {
    parametres.push(unite);
    conditions.push(`uc.unite_id = $${parametres.length}`);
  } else if (structure) {
    parametres.push(structure);
    conditions.push(`uc.structure_id = $${parametres.length}`);
  }
  if (q) {
    parametres.push(`%${q}%`);
    conditions.push(`e.cle_recherche LIKE $${parametres.length}`);
  }
  const { rows } = await requete(
    `SELECT s.id AS sejour_id, e.prenom, e.nom, s.droit_image, uc.unite_nom
     FROM sejours s JOIN enfants e ON e.id = s.enfant_id ${UNITE_A_LA_DATE}
     WHERE ${conditions.join(' AND ')}
     ORDER BY e.prenom, e.nom LIMIT 200`,
    parametres,
  );
  res.json(rows);
});

// Fiche enfant (vue professionnelle).
router.get('/:id', exigerPro, async (req, res) => {
  const s = await chargerSejour(req.params.id);
  const [parcours, nbMedias, premier, albumVie] = await Promise.all([
    requete(
      `SELECT su.id, su.date_debut, u.nom AS unite, st.nom AS structure
       FROM sejour_unites su JOIN unites u ON u.id = su.unite_id JOIN structures st ON st.id = u.structure_id
       WHERE su.sejour_id = $1 ORDER BY su.date_debut, su.id`,
      [s.id],
    ),
    requete<{ n: number }>(
      `SELECT COUNT(DISTINCT m.id) AS n FROM medias m JOIN souvenirs so ON so.id = m.souvenir_id
       WHERE m.supprime_le IS NULL AND (
         EXISTS (SELECT 1 FROM media_enfants me WHERE me.media_id = m.id AND me.sejour_id = $1)
         OR EXISTS (SELECT 1 FROM souvenir_sejours ss WHERE ss.souvenir_id = so.id AND ss.sejour_id = $1)
         OR (so.type = 'idef' AND so.date_souvenir BETWEEN $2 AND COALESCE($3, CURRENT_DATE)))`,
      [s.id, s.date_arrivee, s.date_depart],
    ),
    souvenirDuSejour(s.id, 'premier'),
    souvenirDuSejour(s.id, 'album_vie'),
  ]);
  const verrouille = dossierVerrouille(s);
  res.json({
    id: s.id,
    enfant_id: s.enfant_id,
    prenom: s.prenom,
    nom: s.nom,
    date_naissance: s.date_naissance,
    date_arrivee: s.date_arrivee,
    date_depart: s.date_depart,
    a_l_idef: !s.date_depart || s.date_depart >= aujourdHui(),
    droit_image: s.droit_image,
    photo: s.photo_chemin ? `/api/sejours/${s.id}/photo?v=${encodeURIComponent(path.basename(s.photo_chemin))}` : null,
    nb_medias: nbMedias.rows[0].n,
    parcours: parcours.rows,
    premier_souvenir_id: premier,
    album_vie_id: albumVie,
    verrouille,
    modifiable: !verrouille || estAdmin(req.utilisateur),
  });
});

// Album numérique : la page que voit l'enfant.
router.get('/:id/album', async (req, res) => {
  await verifierAccesSejour(req.utilisateur, req.params.id);
  const s = await chargerSejour(req.params.id);

  const [premierId, albumVieId, tagues, groupe, idef] = await Promise.all([
    souvenirDuSejour(s.id, 'premier'),
    souvenirDuSejour(s.id, 'album_vie'),
    requete<Pick<LigneMedia, 'id' | 'souvenir_id'>>(
      `SELECT m.id, m.souvenir_id FROM medias m JOIN media_enfants me ON me.media_id = m.id
       JOIN souvenirs so ON so.id = m.souvenir_id
       WHERE me.sejour_id = $1 AND m.supprime_le IS NULL ORDER BY so.date_souvenir DESC, so.id DESC`,
      [s.id],
    ),
    requete<{ id: number }>(
      `SELECT so.id FROM souvenirs so JOIN souvenir_sejours ss ON ss.souvenir_id = so.id
       WHERE ss.sejour_id = $1 AND so.type = 'groupe' ORDER BY so.date_souvenir DESC, so.id DESC`,
      [s.id],
    ),
    requete<{ id: number }>(
      `SELECT id FROM souvenirs WHERE type = 'idef'
       AND date_souvenir BETWEEN $1 AND COALESCE($2, CURRENT_DATE) ORDER BY date_souvenir DESC, id DESC`,
      [s.date_arrivee, s.date_depart],
    ),
  ]);

  const idsTagues = [...new Set(tagues.rows.map((r) => r.souvenir_id))];
  const [premier] = premierId ? await chargerSouvenirs([premierId]) : [null];
  const albumVie = albumVieId ? await chargerSouvenirs([albumVieId]) : [];
  const souvenirsTagues = await chargerSouvenirs(idsTagues, { mediasAutorises: new Set(tagues.rows.map((r) => r.id)) });

  res.json({
    sejour: {
      id: s.id,
      prenom: s.prenom,
      nom: s.nom,
      date_arrivee: s.date_arrivee,
      date_depart: s.date_depart,
    },
    premier: premier || null,
    personnels: [...albumVie, ...souvenirsTagues],
    groupe: await chargerSouvenirs(groupe.rows.map((r) => r.id)),
    idef: await chargerSouvenirs(idef.rows.map((r) => r.id)),
  });
});

// --- Photo de l'enfant ---

router.get('/:id/photo', async (req, res) => {
  await verifierAccesSejour(req.utilisateur, req.params.id);
  const s = await chargerSejour(req.params.id);
  if (!s.photo_chemin) throw erreur(404, 'introuvable');
  res.sendFile(cheminAbsolu(s.photo_chemin));
});

router.post('/:id/photo', exigerPro, televersement.single('fichier'), async (req, res) => {
  const fichier = req.file;
  if (!fichier) throw erreur(400, 'fichier_manquant');
  try {
    await verifierSejoursModifiables(req.utilisateur, [Number(req.params.id)]);
    const s = await chargerSejour(req.params.id);
    const dossier = path.join(racineMedias, 'photos');
    await fs.mkdir(dossier, { recursive: true });
    const destination = path.join(dossier, `${crypto.randomUUID()}.webp`);
    try {
      await sharp(fichier.path).rotate().resize(800, 800, { fit: 'cover' }).webp({ quality: 80 }).toFile(destination);
    } catch {
      throw erreur(400, 'image_invalide');
    }
    await requete('UPDATE sejours SET photo_chemin = $2 WHERE id = $1', [s.id, path.relative(racineMedias, destination)]);
    await supprimerFichier(s.photo_chemin);
  } finally {
    await supprimerTemporaires([fichier]);
  }
  res.json({ ok: true });
});

// --- Premier souvenir ---

router.get('/:id/premier-souvenir', exigerPro, async (req, res) => {
  const id = await souvenirDuSejour(req.params.id, 'premier');
  res.json(id ? (await chargerSouvenirs([id]))[0] : null);
});

router.put('/:id/premier-souvenir', exigerPro, async (req, res) => {
  const sejourId = Number(req.params.id);
  await verifierSejoursModifiables(req.utilisateur, [sejourId]);
  const s = await chargerSejour(sejourId);
  const encadrantId = entierRequis(req.body.encadrant_id, { code: 'encadrant_requis' });
  const description = texte(req.body.description);
  const planId = entier(req.body.plan_id);
  const existant = await souvenirDuSejour(sejourId, 'premier');

  const id = await transaction(async (client) => {
    let souvenirId = existant;
    if (souvenirId) {
      await client.query(
        'UPDATE souvenirs SET description = $2, plan_id = $3, modifie_le = now() WHERE id = $1',
        [souvenirId, description, planId],
      );
      await client.query('DELETE FROM souvenir_encadrants WHERE souvenir_id = $1', [souvenirId]);
    } else {
      const { rows } = await client.query<{ id: number }>(
        `INSERT INTO souvenirs (type, description, date_souvenir, plan_id, cree_par)
         VALUES ('premier', $1, $2, $3, $4) RETURNING id`,
        [description, s.date_arrivee, planId, pro(req).id],
      );
      souvenirId = rows[0].id;
      await client.query('INSERT INTO souvenir_sejours (souvenir_id, sejour_id) VALUES ($1, $2)', [souvenirId, sejourId]);
    }
    await client.query(
      'INSERT INTO souvenir_encadrants (souvenir_id, professionnel_id) VALUES ($1, $2)',
      [souvenirId, encadrantId],
    );
    return souvenirId;
  });
  res.json((await chargerSouvenirs([id]))[0]);
});

// --- Album de vie (scan de l'album papier) ---

router.post('/:id/album-vie', exigerPro, televersement.array('fichiers', 100), async (req, res) => {
  const fichiers = (req.files as Express.Multer.File[] | undefined) || [];
  const sejourId = Number(req.params.id);
  try {
    if (!fichiers.length) throw erreur(400, 'fichier_manquant');
    await verifierSejoursModifiables(req.utilisateur, [sejourId]);
    const s = await chargerSejour(sejourId);
    const auteur = pro(req).id;
    const medias = await transaction(async (client) => {
      let souvenirId = await souvenirDuSejour(sejourId, 'album_vie');
      if (!souvenirId) {
        const { rows } = await client.query<{ id: number }>(
          `INSERT INTO souvenirs (type, date_souvenir, cree_par) VALUES ('album_vie', $1, $2) RETURNING id`,
          [s.date_arrivee, auteur],
        );
        souvenirId = rows[0].id;
        await client.query('INSERT INTO souvenir_sejours (souvenir_id, sejour_id) VALUES ($1, $2)', [souvenirId, sejourId]);
      }
      const ajoutes: LigneMedia[] = [];
      for (const fichier of fichiers) {
        ajoutes.push(await ajouterMedia(client, { souvenirId, fichier, creePar: auteur }));
      }
      return ajoutes;
    });
    medias.forEach((m) => planifierCompression(m.id));
    res.status(201).json({ souvenir_id: medias[0].souvenir_id });
  } finally {
    await supprimerTemporaires(fichiers);
  }
});

export default router;
