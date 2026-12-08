import pg from 'pg';
import { config } from '../config.js';

// Les dates (type DATE) restent des chaînes 'AAAA-MM-JJ' : pas de décalage de fuseau horaire.
pg.types.setTypeParser(1082, (v: string) => v);
// Les BIGINT (COUNT, tailles de fichiers) deviennent des nombres.
pg.types.setTypeParser(20, (v: string) => Number(v));

export const pool = new pg.Pool({ connectionString: config.databaseUrl });

// Pool ou client de transaction : tous deux exécutent des requêtes.
export type Executeur = pg.Pool | pg.PoolClient;
export type Client = pg.PoolClient;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function requete<T extends pg.QueryResultRow = any>(texte: string, parametres?: unknown[]) {
  return pool.query<T>(texte, parametres);
}

export async function transaction<T>(fonction: (client: Client) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultat = await fonction(client);
    await client.query('COMMIT');
    return resultat;
  } catch (erreur) {
    await client.query('ROLLBACK');
    throw erreur;
  } finally {
    client.release();
  }
}
