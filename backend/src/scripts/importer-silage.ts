// Import en ligne de commande d'un export CSV Sil'Age (format décrit dans services/import-silage.ts).
// Usage : tsx src/scripts/importer-silage.ts chemin/vers/export.csv      (dev)
//         node dist/scripts/importer-silage.js - < export.csv            (prod)
import fs from 'node:fs';
import { pool } from '../db/index.js';
import { importerSilage } from '../services/import-silage.js';

const source = process.argv[2];
if (!source) {
  console.error('Usage : importer-silage <fichier.csv | ->');
  process.exit(1);
}
const contenu = fs.readFileSync(source === '-' ? 0 : source, 'utf8');
const rapport = await importerSilage(contenu);
console.log(JSON.stringify(rapport, null, 2));
await pool.end();
