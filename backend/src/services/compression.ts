// Compression automatique des médias, exécutée en arrière-plan, un fichier à la fois.
//  - images : redimensionnées (2560 px max), converties en WebP, métadonnées (GPS…) supprimées ;
//             la copie non floutée (chemin_original) est compressée de la même façon
//  - vidéos : réencodées en H.264 (1280 px max sur le grand côté), métadonnées supprimées
//  - audio  : réencodé en AAC 96 kb/s
//  - autres : conservés tels quels
// Pour les vidéos et l'audio, l'original est gardé si la version compressée n'est pas plus légère.
import fs from 'node:fs/promises';
import { spawn } from 'node:child_process';
import sharp from 'sharp';
import { config } from '../config.js';
import { requete } from '../db/index.js';
import { cheminAbsolu, cheminRelatif } from '../utils/fichiers.js';
import type { LigneMedia, StatutCompression } from '../types.js';

const { compression: reglages } = config;
const file: number[] = [];
let enCours = false;

interface ResultatCompression {
  chemin?: string;
  mime?: string;
  taille?: number;
  miniature?: string | null;
  statut: StatutCompression;
}

export function planifierCompression(mediaId: number): void {
  file.push(mediaId);
  void traiterFile();
}

// Au démarrage : reprend les médias dont la compression a été interrompue.
export async function reprendreCompressions(): Promise<void> {
  const { rows } = await requete<{ id: number }>(
    "SELECT id FROM medias WHERE statut_compression IN ('en_attente', 'en_cours') ORDER BY id",
  );
  rows.forEach((r) => file.push(r.id));
  void traiterFile();
}

async function traiterFile(): Promise<void> {
  if (enCours) return;
  enCours = true;
  while (file.length) {
    const id = file.shift()!;
    try {
      await compresserMedia(id);
    } catch (e) {
      console.error(`Compression du média ${id} impossible :`, (e as Error).message);
      await requete("UPDATE medias SET statut_compression = 'erreur' WHERE id = $1", [id]).catch(() => {});
    }
  }
  enCours = false;
}

const sansExtension = (chemin: string) => chemin.replace(/\.[^./]+$/, '');

async function compresserMedia(id: number): Promise<void> {
  const { rows } = await requete<LigneMedia>('SELECT * FROM medias WHERE id = $1', [id]);
  const media = rows[0];
  if (!media || !['en_attente', 'en_cours'].includes(media.statut_compression)) return;
  await requete("UPDATE medias SET statut_compression = 'en_cours' WHERE id = $1", [id]);

  const source = cheminAbsolu(media.chemin);
  const base = sansExtension(source);
  let resultat: ResultatCompression;
  let cheminOriginal = media.chemin_original;
  if (media.type_media === 'image') {
    resultat = await compresserImage(source, base);
    // Copie non floutée : pas encore compressée si elle n'a pas l'extension .c.webp.
    if (cheminOriginal && !cheminOriginal.endsWith('.c.webp')) {
      const absolu = cheminAbsolu(cheminOriginal);
      const sortie = await convertirEnWebp(absolu, `${sansExtension(absolu)}.c.webp`);
      if (sortie) {
        await fs.unlink(absolu);
        cheminOriginal = cheminRelatif(sortie);
      }
    }
  } else if (media.type_media === 'video') resultat = await compresserVideo(source, base);
  else if (media.type_media === 'audio') resultat = await compresserAudio(source, base);
  else resultat = { statut: 'ignore' };

  await requete(
    `UPDATE medias SET
       chemin = COALESCE($2, chemin),
       mime = COALESCE($3, mime),
       taille = COALESCE($4, taille),
       chemin_miniature = COALESCE($5, chemin_miniature),
       statut_compression = $6,
       chemin_original = $7
     WHERE id = $1`,
    [id, resultat.chemin ?? null, resultat.mime ?? null, resultat.taille ?? null, resultat.miniature ?? null, resultat.statut, cheminOriginal],
  );
}

async function taille(chemin: string): Promise<number> {
  return (await fs.stat(chemin)).size;
}

// Remplace la source par la sortie si celle-ci est plus légère (ou si `toujours`).
async function garderLaPlusLegere(source: string, sortie: string, mime: string, toujours = false) {
  const tailleSortie = await taille(sortie);
  if (toujours || tailleSortie < (await taille(source))) {
    if (sortie !== source) await fs.unlink(source);
    return { chemin: cheminRelatif(sortie), mime, taille: tailleSortie };
  }
  await fs.unlink(sortie);
  return {};
}

// Conversion WebP redimensionnée ; null si le format n'est pas lisible (ex : certains HEIC).
async function convertirEnWebp(source: string, sortie: string): Promise<string | null> {
  try {
    const meta = await sharp(source).metadata();
    const animee = (meta.pages || 1) > 1;
    await sharp(source, { animated: animee })
      .rotate()
      .resize({ width: reglages.imageCoteMax, height: reglages.imageCoteMax, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: reglages.imageQualite })
      .toFile(sortie);
    return sortie;
  } catch (e) {
    await fs.unlink(sortie).catch(() => {});
    console.warn('Image non compressée :', (e as Error).message);
    return null;
  }
}

export async function compresserImage(source: string, base: string): Promise<ResultatCompression> {
  const sortie = await convertirEnWebp(source, `${base}.c.webp`);
  if (!sortie) return { statut: 'ignore' };
  const miniature = `${base}.min.webp`;
  await sharp(sortie)
    .resize({ width: reglages.miniatureCote, height: reglages.miniatureCote, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 70 })
    .toFile(miniature);
  // La version réencodée est toujours conservée : elle ne contient plus la géolocalisation.
  return { ...(await garderLaPlusLegere(source, sortie, 'image/webp', true)), miniature: cheminRelatif(miniature), statut: 'termine' };
}

function executer(commande: string, args: string[]): Promise<void> {
  return new Promise((resoudre, rejeter) => {
    const processus = spawn(commande, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let sortieErreur = '';
    processus.stderr.on('data', (d: Buffer) => {
      sortieErreur = (sortieErreur + d.toString()).slice(-4000);
    });
    processus.on('error', rejeter);
    processus.on('close', (code) => (code === 0 ? resoudre() : rejeter(new Error(sortieErreur))));
  });
}

async function compresserVideo(source: string, base: string): Promise<ResultatCompression> {
  const sortie = `${base}.c.mp4`;
  const miniature = `${base}.min.jpg`;
  const cote = reglages.videoCoteMax;
  await executer('ffmpeg', [
    '-y', '-i', source,
    '-map_metadata', '-1',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(reglages.videoCrf),
    '-vf', `scale='if(gte(iw,ih),trunc(min(${cote},iw)/2)*2,-2)':'if(gte(iw,ih),-2,trunc(min(${cote},ih)/2)*2)'`,
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart',
    sortie,
  ]);
  let cheminMiniature: string | null = null;
  try {
    await executer('ffmpeg', ['-y', '-i', sortie, '-vf', `thumbnail,scale=${reglages.miniatureCote}:-2`, '-frames:v', '1', miniature]);
    cheminMiniature = cheminRelatif(miniature);
  } catch {
    /* pas de miniature : le lecteur s'en passe */
  }
  return { ...(await garderLaPlusLegere(source, sortie, 'video/mp4')), miniature: cheminMiniature, statut: 'termine' };
}

async function compresserAudio(source: string, base: string): Promise<ResultatCompression> {
  const sortie = `${base}.c.m4a`;
  await executer('ffmpeg', ['-y', '-i', source, '-vn', '-map_metadata', '-1', '-c:a', 'aac', '-b:a', reglages.audioDebit, sortie]);
  return { ...(await garderLaPlusLegere(source, sortie, 'audio/mp4')), statut: 'termine' };
}
