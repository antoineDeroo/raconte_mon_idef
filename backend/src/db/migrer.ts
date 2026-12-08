import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './index.js';

// backend/migrations, que le code tourne depuis src/ (dev) ou dist/ (prod).
const dossierMigrations = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'migrations');

async function attendreBase(tentatives = 30): Promise<void> {
  for (let i = 1; i <= tentatives; i++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (erreur) {
      if (i === tentatives) throw erreur;
      console.log(`Base de données indisponible, nouvelle tentative (${i}/${tentatives})…`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

// Applique dans l'ordre les fichiers SQL de migrations/ qui ne l'ont pas encore été.
export async function migrer(): Promise<void> {
  await attendreBase();
  await pool.query(`CREATE TABLE IF NOT EXISTS migrations (
    nom TEXT PRIMARY KEY,
    appliquee_le TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  const { rows } = await pool.query<{ nom: string }>('SELECT nom FROM migrations');
  const dejaAppliquees = new Set(rows.map((r) => r.nom));
  const fichiers = (await fs.readdir(dossierMigrations)).filter((f) => f.endsWith('.sql')).sort();

  for (const fichier of fichiers) {
    if (dejaAppliquees.has(fichier)) continue;
    const sql = await fs.readFile(path.join(dossierMigrations, fichier), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO migrations (nom) VALUES ($1)', [fichier]);
      await client.query('COMMIT');
      console.log(`Migration appliquée : ${fichier}`);
    } catch (erreur) {
      await client.query('ROLLBACK');
      throw erreur;
    } finally {
      client.release();
    }
  }
}
