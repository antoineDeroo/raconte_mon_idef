// Données initiales : organigramme, compte superadmin et (en dev) données de démonstration.
import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { requete, transaction } from './index.js';
import { cleRecherche } from '../utils/noms.js';
import { lierParent, trouverOuCreerEnfant } from '../services/enfants.js';

const ORGANIGRAMME: Record<string, string[]> = {
  Ame: ['Ecrin', 'Farandole', 'Phare'],
  Foyer: [
    'Equinoxe', 'Eclipse', 'Escale', 'Etape', 'Etincelle', 'Sas', 'Horizon', 'Coliou', 'Iris',
    'Passerelle', 'Oustal', 'Villa Tassin', 'Villa Rilleux', 'Villa Saint Priest',
  ],
  Pouponniere: ['Aarpe', 'Zephyr', 'Azur', 'Odyssee', 'Alizees'],
};

async function creerOrganigramme(): Promise<void> {
  const { rows } = await requete<{ n: number }>('SELECT COUNT(*) AS n FROM structures');
  if (rows[0].n > 0) return;
  await transaction(async (client) => {
    let ordreStructure = 0;
    for (const [structure, unites] of Object.entries(ORGANIGRAMME)) {
      const { rows: [s] } = await client.query<{ id: number }>(
        'INSERT INTO structures (nom, ordre) VALUES ($1, $2) RETURNING id',
        [structure, ++ordreStructure],
      );
      for (const [i, unite] of unites.entries()) {
        await client.query('INSERT INTO unites (structure_id, nom, ordre) VALUES ($1, $2, $3)', [s.id, unite, i + 1]);
      }
    }
  });
  console.log('Organigramme initial créé.');
}

async function creerSuperadmin(): Promise<void> {
  const { identifiant, motDePasse } = config.superadmin;
  if (!identifiant || !motDePasse) return;
  const { rows } = await requete("SELECT 1 FROM professionnels WHERE role = 'superadmin' LIMIT 1");
  if (rows.length) return;
  await requete(
    `INSERT INTO professionnels (identifiant, mot_de_passe, prenom, nom, role, cle_recherche)
     VALUES ($1, $2, 'Super', 'Admin', 'superadmin', $3) ON CONFLICT (identifiant) DO NOTHING`,
    [identifiant.toLowerCase(), await bcrypt.hash(motDePasse, 10), cleRecherche('Super', 'Admin')],
  );
  console.log(`Compte superadmin "${identifiant}" créé.`);
}

function ilYA(jours: number): string {
  const d = new Date();
  d.setDate(d.getDate() - jours);
  return d.toISOString().slice(0, 10);
}

interface EnfantDemo {
  prenom: string;
  nom: string;
  date_naissance: string;
  nom_mere?: string;
  arrivee: string;
  depart: string | null;
  // [unité, date d'arrivée dans l'unité]
  unites: [string, string][];
  droit_image: boolean;
}

async function creerDonneesDemo(): Promise<void> {
  const { rows } = await requete<{ n: number }>('SELECT COUNT(*) AS n FROM enfants');
  if (rows[0].n > 0) return;
  await transaction(async (client) => {
    const unite = async (nom: string) =>
      (await client.query<{ id: number }>('SELECT id FROM unites WHERE nom = $1', [nom])).rows[0].id;
    const motDePasse = await bcrypt.hash('demo1234', 10);
    for (const [identifiant, prenom, nom] of [
      ['camille.martin', 'Camille', 'Martin'],
      ['julien.bernard', 'Julien', 'Bernard'],
      ['sophie.petit', 'Sophie', 'Petit'],
    ]) {
      const { rows: [p] } = await client.query<{ id: number }>(
        `INSERT INTO professionnels (identifiant, mot_de_passe, prenom, nom, role, cle_recherche)
         VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (identifiant) DO UPDATE SET prenom = EXCLUDED.prenom RETURNING id`,
        [identifiant, motDePasse, prenom, nom, identifiant === 'sophie.petit' ? 'admin' : 'encadrant', cleRecherche(prenom, nom)],
      );
      await client.query('INSERT INTO professionnel_unites VALUES ($1, $2) ON CONFLICT DO NOTHING', [p.id, await unite('Escale')]);
    }

    const enfants: EnfantDemo[] = [
      { prenom: 'Léa', nom: 'Dupont', date_naissance: '2015-03-12', nom_mere: 'Marie Dupont', arrivee: ilYA(60), depart: null, unites: [['Escale', ilYA(60)]], droit_image: true },
      { prenom: 'Noah', nom: 'Moreau', date_naissance: '2012-07-01', arrivee: ilYA(400), depart: ilYA(200), unites: [['Sas', ilYA(400)], ['Iris', ilYA(300)]], droit_image: false },
      { prenom: 'Marie', nom: 'Dupont', date_naissance: '1990-01-20', arrivee: '2000-05-02', depart: '2004-09-30', unites: [['Etape', '2000-05-02']], droit_image: true },
    ];
    const ids: number[] = [];
    for (const e of enfants) {
      const enfantId = await trouverOuCreerEnfant(client, e);
      ids.push(enfantId);
      const { rows: [s] } = await client.query<{ id: number }>(
        'INSERT INTO sejours (enfant_id, date_arrivee, date_depart, droit_image) VALUES ($1, $2, $3, $4) RETURNING id',
        [enfantId, e.arrivee, e.depart, e.droit_image],
      );
      for (const [nomUnite, debut] of e.unites) {
        await client.query(
          'INSERT INTO sejour_unites (sejour_id, unite_id, date_debut) VALUES ($1, $2, $3)',
          [s.id, await unite(nomUnite), debut],
        );
      }
    }
    // Marie Dupont, ancienne enfant accueillie, est la mère de Léa.
    await lierParent(client, ids[2], ids[0], 'mere');
  });
  console.log('Données de démonstration créées (identifiants enfants : DUP12032015, MOR01072012, DUP20011990).');
}

export async function initialiser(): Promise<void> {
  await creerOrganigramme();
  await creerSuperadmin();
  if (config.donneesDemo) await creerDonneesDemo();
}
