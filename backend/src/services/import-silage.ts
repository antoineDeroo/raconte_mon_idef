// Import ponctuel des comptes exportés de Sil'Age (aucune API disponible).
//
// FORMAT PROVISOIRE, à ajuster quand l'export réel de Sil'Age sera connu.
// CSV séparé par des points-virgules, encodé en UTF-8, avec une ligne d'en-tête :
//
//   type;id_silage;nom;prenom;date_naissance;unites;date_arrivee;date_depart;nom_pere;nom_mere;id_silage_pere;id_silage_mere;identifiant
//
//   type           : "enfant" ou "adulte"
//   dates          : JJ/MM/AAAA ou AAAA-MM-JJ
//   unites         : liste séparée par "|" ; pour un enfant, chaque unité peut porter sa date
//                    d'arrivée : "Escale@01/02/2024|Iris@15/03/2024"
//   id_silage_pere : (facultatif) id Sil'Age du père, s'il a lui-même été accueilli ;
//   id_silage_mere   le lien familial est alors créé automatiquement, d'id à id
//                    (y compris si le parent est importé plus tard)
//   identifiant    : (adultes) identifiant de connexion ; à défaut "prenom.nom"
//
// Sans id Sil'Age des parents, les noms du père et de la mère servent seulement à
// SUGGÉRER des liens, qu'un admin confirme dans l'onglet Enfants.
// Les comptes adultes importés n'ont pas de mot de passe : un admin doit en définir un.
// L'import ne supprime rien : les comptes déjà présents sont mis à jour, les autres créés.
// Il faut donc s'attendre à une désynchronisation progressive avec Sil'Age.
import { parse } from 'csv-parse/sync';
import { transaction, type Client } from '../db/index.js';
import { cleRecherche, normaliserCle, sansAccents } from '../utils/noms.js';
import { trouverOuCreerEnfant } from './enfants.js';

export interface RapportImport {
  enfants: number;
  sejours_crees: number;
  adultes: number;
  liens_crees: number;
  erreurs: { ligne: number; message: string }[];
}

type LigneCsv = Record<string, string | undefined>;

function convertirDate(valeur: string | undefined): string | null {
  const v = (valeur || '').trim();
  if (!v) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) throw new Error(`date illisible "${v}"`);
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

function lireUnites(valeur: string | undefined) {
  return (valeur || '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [nom, dateDebut] = s.split('@');
      return { nom: nom.trim(), date: convertirDate(dateDebut) };
    });
}

// Crée les liens familiaux déclarés par id Sil'Age dont les deux personnes sont connues.
async function lierParIdSilage(client: Client): Promise<number> {
  const { rowCount } = await client.query(
    `INSERT INTO liens_familiaux (parent_id, enfant_id, role)
     SELECT p.id, e.id, r.role
     FROM enfants e
     CROSS JOIN LATERAL (VALUES ('pere', e.id_silage_pere), ('mere', e.id_silage_mere)) AS r(role, id_parent)
     JOIN enfants p ON p.id_silage = r.id_parent AND p.id <> e.id
     WHERE r.id_parent IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM liens_familiaux l WHERE l.enfant_id = e.id AND l.role = r.role)
       AND NOT EXISTS (SELECT 1 FROM liens_familiaux l WHERE l.enfant_id = e.id AND l.parent_id = p.id)`,
  );
  return rowCount ?? 0;
}

export async function importerSilage(contenuCsv: string): Promise<RapportImport> {
  const lignes: LigneCsv[] = parse(contenuCsv, {
    columns: (entetes: string[]) => entetes.map((e) => sansAccents(e).trim().toLowerCase()),
    delimiter: ';',
    skip_empty_lines: true,
    trim: true,
    bom: true,
  });
  const rapport: RapportImport = { enfants: 0, sejours_crees: 0, adultes: 0, liens_crees: 0, erreurs: [] };

  await transaction(async (client) => {
    const { rows: unites } = await client.query<{ id: number; nom: string }>('SELECT id, nom FROM unites');
    const uniteParNom = new Map(unites.map((u) => [normaliserCle(u.nom), u.id]));
    const trouverUnite = (nom: string) => uniteParNom.get(normaliserCle(nom));

    for (const [index, ligne] of lignes.entries()) {
      const numero = index + 2;
      await client.query('SAVEPOINT ligne');
      try {
        const type = (ligne.type || '').toLowerCase();
        if (!ligne.nom || !ligne.prenom) throw new Error('nom ou prénom manquant');
        const unitesLigne = lireUnites(ligne.unites);
        const inconnues = unitesLigne.filter((u) => !trouverUnite(u.nom)).map((u) => u.nom);
        if (inconnues.length) rapport.erreurs.push({ ligne: numero, message: `unité(s) inconnue(s) : ${inconnues.join(', ')}` });

        if (type === 'enfant') {
          const dateNaissance = convertirDate(ligne.date_naissance);
          if (!dateNaissance) throw new Error('date de naissance manquante');
          const arrivee = convertirDate(ligne.date_arrivee) || unitesLigne.find((u) => u.date)?.date;
          if (!arrivee) throw new Error("date d'arrivée manquante");
          const depart = convertirDate(ligne.date_depart);
          const enfantId = await trouverOuCreerEnfant(client, {
            prenom: ligne.prenom,
            nom: ligne.nom,
            date_naissance: dateNaissance,
            nom_pere: ligne.nom_pere,
            nom_mere: ligne.nom_mere,
            id_silage: ligne.id_silage || null,
            id_silage_pere: ligne.id_silage_pere || undefined,
            id_silage_mere: ligne.id_silage_mere || undefined,
          });

          let { rows } = await client.query<{ id: number }>(
            'SELECT id FROM sejours WHERE enfant_id = $1 AND date_arrivee = $2',
            [enfantId, arrivee],
          );
          let sejourId = rows[0]?.id;
          if (sejourId) {
            await client.query('UPDATE sejours SET date_depart = $2 WHERE id = $1', [sejourId, depart]);
          } else {
            ({ rows } = await client.query<{ id: number }>(
              'INSERT INTO sejours (enfant_id, date_arrivee, date_depart) VALUES ($1, $2, $3) RETURNING id',
              [enfantId, arrivee, depart],
            ));
            sejourId = rows[0].id;
            rapport.sejours_crees++;
          }
          for (const u of unitesLigne) {
            const uniteId = trouverUnite(u.nom);
            if (!uniteId) continue;
            const dateDebut = u.date || arrivee;
            await client.query(
              `INSERT INTO sejour_unites (sejour_id, unite_id, date_debut)
               SELECT $1, $2, $3::date WHERE NOT EXISTS (
                 SELECT 1 FROM sejour_unites WHERE sejour_id = $1 AND unite_id = $2 AND date_debut = $3::date)`,
              [sejourId, uniteId, dateDebut],
            );
          }
          rapport.enfants++;
        } else if (type === 'adulte') {
          const identifiant = (ligne.identifiant || `${normaliserCle(ligne.prenom)}.${normaliserCle(ligne.nom)}`).toLowerCase();
          const { rows } = await client.query<{ id: number }>(
            `INSERT INTO professionnels (identifiant, prenom, nom, id_silage, cle_recherche)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (identifiant) DO UPDATE SET prenom = EXCLUDED.prenom, nom = EXCLUDED.nom,
               cle_recherche = EXCLUDED.cle_recherche, id_silage = COALESCE(EXCLUDED.id_silage, professionnels.id_silage)
             RETURNING id`,
            [identifiant, ligne.prenom, ligne.nom, ligne.id_silage || null, cleRecherche(ligne.prenom, ligne.nom)],
          );
          for (const u of unitesLigne) {
            const uniteId = trouverUnite(u.nom);
            if (uniteId) {
              await client.query(
                'INSERT INTO professionnel_unites (professionnel_id, unite_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
                [rows[0].id, uniteId],
              );
            }
          }
          rapport.adultes++;
        } else {
          throw new Error(`type inconnu "${ligne.type}"`);
        }
        await client.query('RELEASE SAVEPOINT ligne');
      } catch (e) {
        await client.query('ROLLBACK TO SAVEPOINT ligne');
        rapport.erreurs.push({ ligne: numero, message: (e as Error).message });
      }
    }
    rapport.liens_crees = await lierParIdSilage(client);
  });
  return rapport;
}
