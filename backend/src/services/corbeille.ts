import { config } from '../config.js';
import { requete } from '../db/index.js';
import { supprimerFichier } from '../utils/fichiers.js';
import type { LigneMedia } from '../types.js';

type FichiersMedia = Pick<LigneMedia, 'id' | 'chemin' | 'chemin_miniature' | 'chemin_original'>;

export async function supprimerMediaDefinitivement(media: FichiersMedia): Promise<void> {
  await requete('DELETE FROM medias WHERE id = $1', [media.id]);
  await supprimerFichier(media.chemin);
  await supprimerFichier(media.chemin_miniature);
  await supprimerFichier(media.chemin_original);
}

// Supprime pour de bon les médias restés dans la corbeille plus de CORBEILLE_JOURS jours.
export async function viderCorbeille(): Promise<void> {
  const { rows } = await requete<FichiersMedia>(
    `SELECT id, chemin, chemin_miniature, chemin_original FROM medias
     WHERE supprime_le IS NOT NULL AND supprime_le < now() - make_interval(days => $1)`,
    [config.corbeilleJours],
  );
  for (const media of rows) await supprimerMediaDefinitivement(media);
  if (rows.length) console.log(`Corbeille : ${rows.length} média(s) supprimé(s) définitivement.`);
}

export function demarrerPurgeCorbeille(): void {
  const lancer = () => viderCorbeille().catch((e) => console.error('Purge de la corbeille :', e));
  void lancer();
  setInterval(lancer, 6 * 3600 * 1000).unref();
}
