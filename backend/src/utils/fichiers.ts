import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { config } from '../config.js';
import { erreur } from './erreurs.js';
import type { TypeMedia } from '../types.js';

export type FichierTeleverse = Express.Multer.File;

export const racineMedias = path.resolve(config.dossierMedias);
export const dossierTemporaire = path.join(racineMedias, 'tmp');
fsSync.mkdirSync(dossierTemporaire, { recursive: true });

export function cheminAbsolu(cheminRelatif: string): string {
  const absolu = path.resolve(racineMedias, cheminRelatif);
  if (!absolu.startsWith(racineMedias + path.sep)) throw new Error('Chemin invalide');
  return absolu;
}

export function cheminRelatif(absolu: string): string {
  return path.relative(racineMedias, absolu);
}

export async function supprimerFichier(cheminRel: string | null | undefined): Promise<void> {
  if (!cheminRel) return;
  try {
    await fs.unlink(cheminAbsolu(cheminRel));
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT') console.error('Suppression impossible', cheminRel, (e as Error).message);
  }
}

export async function supprimerTemporaires(fichiers: (FichierTeleverse | undefined)[]): Promise<void> {
  await Promise.all(fichiers.map((f) => (f ? fs.unlink(f.path).catch(() => {}) : undefined)));
}

const extensionsParType: Record<Exclude<TypeMedia, 'autre'>, string[]> = {
  image: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif', 'bmp', 'tif', 'tiff', 'avif'],
  video: ['mp4', 'mov', 'avi', 'mkv', 'webm', 'm4v', '3gp', 'mpeg', 'mpg', 'wmv'],
  audio: ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus', 'wma', 'amr'],
};

export function typeMedia(mime: string | undefined, nomFichier: string | undefined): TypeMedia {
  const prefixe = (mime || '').split('/')[0];
  if ((prefixe === 'image' || prefixe === 'video' || prefixe === 'audio') && mime !== 'image/svg+xml') return prefixe;
  const extension = path.extname(nomFichier || '').slice(1).toLowerCase();
  for (const [type, extensions] of Object.entries(extensionsParType)) {
    if (extensions.includes(extension)) return type as TypeMedia;
  }
  return 'autre';
}

// multer décode les noms de fichiers en latin1 : on les remet en UTF-8.
export function nomOriginal(fichier: FichierTeleverse): string {
  return Buffer.from(fichier.originalname, 'latin1').toString('utf8');
}

// Déplace un fichier temporaire vers medias/AAAA/MM/<uuid>.<ext> et renvoie son chemin relatif.
export async function rangerFichier(cheminTemporaire: string, nom: string): Promise<string> {
  const maintenant = new Date();
  const dossier = path.join(
    racineMedias,
    String(maintenant.getFullYear()),
    String(maintenant.getMonth() + 1).padStart(2, '0'),
  );
  await fs.mkdir(dossier, { recursive: true });
  const extension = path.extname(nom || '').toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 10);
  const destination = path.join(dossier, `${crypto.randomUUID()}${extension}`);
  await fs.rename(cheminTemporaire, destination);
  return cheminRelatif(destination);
}

// Upload sur disque, limité à la plus grande des limites (vidéo) ;
// la limite propre à chaque type est vérifiée ensuite par verifierTaille().
export const televersement = multer({
  dest: dossierTemporaire,
  limits: { fileSize: Math.max(...Object.values(config.limites)) },
});

export async function verifierTaille(fichier: FichierTeleverse): Promise<TypeMedia> {
  const type = typeMedia(fichier.mimetype, fichier.originalname);
  if (fichier.size > config.limites[type]) {
    await fs.unlink(fichier.path).catch(() => {});
    throw erreur(413, 'fichier_trop_volumineux', { type, limiteMo: Math.round(config.limites[type] / 1024 / 1024) });
  }
  return type;
}

// Fichiers d'un champ donné d'un envoi multer `.fields(...)`.
export function fichiersDuChamp(req: Express.Request, champ: string): FichierTeleverse[] {
  const fichiers = req.files;
  if (!fichiers) return [];
  if (Array.isArray(fichiers)) return fichiers.filter((f) => f.fieldname === champ);
  return fichiers[champ] || [];
}
