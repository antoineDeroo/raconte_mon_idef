import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { requete } from '../db/index.js';
import { erreur } from '../utils/erreurs.js';
import type { Utilisateur, UtilisateurPro } from '../types.js';

export const NOM_COOKIE = 'session';
const DUREE_SESSION_MS = 30 * 24 * 3600 * 1000;

type ContenuJeton = { type: 'pro'; id: number } | { type: 'enfant'; enfantIds: number[] };

export function ouvrirSession(res: Response, contenu: ContenuJeton): void {
  const jeton = jwt.sign(contenu, config.jwtSecret, { expiresIn: Math.floor(DUREE_SESSION_MS / 1000) });
  res.cookie(NOM_COOKIE, jeton, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecurise,
    maxAge: DUREE_SESSION_MS,
  });
}

export function fermerSession(res: Response): void {
  res.clearCookie(NOM_COOKIE, { httpOnly: true, sameSite: 'lax', secure: config.cookieSecurise });
}

// Renseigne req.utilisateur :
//   { type: 'pro', id, prenom, nom, role }   pour un professionnel
//   { type: 'enfant', enfantIds: [..] }      pour un enfant (ou ancien enfant)
export async function authentifier(req: Request, res: Response, next: NextFunction): Promise<void> {
  const jeton: string | undefined = req.cookies?.[NOM_COOKIE];
  if (!jeton) return next(erreur(401, 'non_connecte'));
  let contenu: ContenuJeton;
  try {
    contenu = jwt.verify(jeton, config.jwtSecret) as ContenuJeton;
  } catch {
    return next(erreur(401, 'non_connecte'));
  }
  if (contenu.type === 'pro') {
    // Rôle relu à chaque requête : un changement de rôle ou une désactivation s'applique immédiatement.
    const { rows } = await requete<Omit<UtilisateurPro, 'type'>>(
      'SELECT id, prenom, nom, role FROM professionnels WHERE id = $1 AND actif',
      [contenu.id],
    );
    if (!rows.length) return next(erreur(401, 'non_connecte'));
    req.utilisateur = { type: 'pro', ...rows[0] };
  } else if (contenu.type === 'enfant' && Array.isArray(contenu.enfantIds)) {
    req.utilisateur = { type: 'enfant', enfantIds: contenu.enfantIds };
  } else {
    return next(erreur(401, 'non_connecte'));
  }
  next();
}

export const estPro = (u: Utilisateur | undefined): u is UtilisateurPro => u?.type === 'pro';
export const estAdmin = (u: Utilisateur | undefined): u is UtilisateurPro =>
  estPro(u) && (u.role === 'admin' || u.role === 'superadmin');
export const estSuperadmin = (u: Utilisateur | undefined): u is UtilisateurPro => estPro(u) && u.role === 'superadmin';

// Professionnel connecté (à utiliser derrière exigerPro).
export function pro(req: Request): UtilisateurPro {
  if (!estPro(req.utilisateur)) throw erreur(403, 'acces_refuse');
  return req.utilisateur;
}

export function exigerPro(req: Request, res: Response, next: NextFunction): void {
  next(estPro(req.utilisateur) ? undefined : erreur(403, 'acces_refuse'));
}

export function exigerAdmin(req: Request, res: Response, next: NextFunction): void {
  next(estAdmin(req.utilisateur) ? undefined : erreur(403, 'acces_refuse'));
}

export function exigerSuperadmin(req: Request, res: Response, next: NextFunction): void {
  next(estSuperadmin(req.utilisateur) ? undefined : erreur(403, 'acces_refuse'));
}
