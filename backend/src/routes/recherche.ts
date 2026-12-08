// Recherche de l'accueil professionnel.
//  - nom renseigné : on cherche des fiches enfants (autres critères facultatifs)
//  - sinon : unité (ou "tout l'Idef") + période obligatoires, on cherche des souvenirs
import { Router } from 'express';
import { requete } from '../db/index.js';
import { erreur } from '../utils/erreurs.js';
import { date, entier } from '../utils/validation.js';
import { normaliserRecherche } from '../utils/noms.js';
import { authentifier, exigerPro } from '../middleware/auth.js';
import { chargerSouvenirs } from '../services/souvenirs.js';

const router = Router();
router.use(authentifier, exigerPro);

interface ResultatEnfant {
  id: number;
  prenom: string;
  nom: string;
  date_naissance: string;
  date_arrivee: string;
  date_depart: string | null;
  droit_image: boolean;
  a_photo: boolean;
  unite: string | null;
}

router.get('/', async (req, res) => {
  const nom = normaliserRecherche(req.query.nom);
  const toutIdef = req.query.structure === 'idef';
  const structure = toutIdef ? null : entier(req.query.structure);
  const unite = toutIdef ? null : entier(req.query.unite);
  const debut = date(req.query.debut);
  const fin = date(req.query.fin);

  if (nom) {
    const conditions = ['e.cle_recherche LIKE $1'];
    const parametres: unknown[] = [`%${nom}%`];
    const ajouter = (valeur: unknown, condition: string) => {
      parametres.push(valeur);
      conditions.push(condition.replace('?', `$${parametres.length}`));
    };
    if (unite) ajouter(unite, 'EXISTS (SELECT 1 FROM sejour_unites su WHERE su.sejour_id = s.id AND su.unite_id = ?)');
    else if (structure) {
      ajouter(structure, `EXISTS (SELECT 1 FROM sejour_unites su JOIN unites u ON u.id = su.unite_id
                               WHERE su.sejour_id = s.id AND u.structure_id = ?)`);
    }
    if (debut) ajouter(debut, '(s.date_depart IS NULL OR s.date_depart >= ?)');
    if (fin) ajouter(fin, 's.date_arrivee <= ?');
    const { rows } = await requete<ResultatEnfant>(
      `SELECT s.id, e.prenom, e.nom, e.date_naissance, s.date_arrivee, s.date_depart, s.droit_image,
              s.photo_chemin IS NOT NULL AS a_photo,
              (SELECT u.nom FROM sejour_unites su JOIN unites u ON u.id = su.unite_id
               WHERE su.sejour_id = s.id ORDER BY su.date_debut DESC, su.id DESC LIMIT 1) AS unite
       FROM sejours s JOIN enfants e ON e.id = s.enfant_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY e.nom, e.prenom, s.date_arrivee DESC LIMIT 100`,
      parametres,
    );
    res.json({
      type: 'enfants',
      resultats: rows.map(({ a_photo, ...r }) => ({ ...r, photo: a_photo ? `/api/sejours/${r.id}/photo` : null })),
    });
    return;
  }

  if ((!unite && !toutIdef) || !debut || !fin) throw erreur(400, 'criteres_recherche_incomplets');
  const { rows } = toutIdef
    ? await requete<{ id: number }>(
        `SELECT id FROM souvenirs WHERE type IN ('groupe', 'idef') AND date_souvenir BETWEEN $1 AND $2
         ORDER BY date_souvenir DESC, id DESC LIMIT 100`,
        [debut, fin],
      )
    : await requete<{ id: number }>(
        `SELECT s.id FROM souvenirs s WHERE s.date_souvenir BETWEEN $1 AND $2 AND (
           s.type = 'idef'
           OR (s.type = 'groupe' AND EXISTS (SELECT 1 FROM souvenir_unites su WHERE su.souvenir_id = s.id AND su.unite_id = $3)))
         ORDER BY s.date_souvenir DESC, s.id DESC LIMIT 100`,
        [debut, fin, unite],
      );
  res.json({ type: 'souvenirs', resultats: await chargerSouvenirs(rows.map((r) => r.id)) });
});

export default router;
