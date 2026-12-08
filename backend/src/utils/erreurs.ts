import type { ErrorRequestHandler } from 'express';
import { config } from '../config.js';

export type DetailsErreur = Record<string, string | number>;

// Les erreurs renvoient un code (ex : "identifiant_inconnu") que le frontend traduit
// grâce à son fichier de textes : aucun texte affiché n'est écrit en dur côté serveur.
export class ErreurHttp extends Error {
  constructor(
    public statut: number,
    public code: string,
    public details?: DetailsErreur,
  ) {
    super(code);
  }
}

export const erreur = (statut: number, code: string, details?: DetailsErreur) => new ErreurHttp(statut, code, details);

export const gestionnaireErreurs: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ErreurHttp) {
    res.status(err.statut).json({ erreur: err.code, details: err.details });
  } else if (err?.code === 'LIMIT_FILE_SIZE') {
    const limiteMo = Math.round(Math.max(...Object.values(config.limites)) / 1024 / 1024);
    res.status(413).json({ erreur: 'fichier_trop_volumineux', details: { limiteMo } });
  } else if (err?.code === '23503') {
    res.status(409).json({ erreur: 'element_utilise' });
  } else if (err?.code === '23505') {
    res.status(409).json({ erreur: 'doublon' });
  } else if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ erreur: 'requete_invalide' });
  } else {
    console.error(err);
    res.status(500).json({ erreur: 'erreur_serveur' });
  }
};
