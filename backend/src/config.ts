const Mo = 1024 * 1024;
const env = process.env.NODE_ENV || 'development';
const enProduction = env === 'production';

function nombre(nom: string, defaut: number): number {
  const valeur = Number(process.env[nom]);
  return Number.isFinite(valeur) && valeur > 0 ? valeur : defaut;
}

const jwtSecret = process.env.JWT_SECRET || (enProduction ? '' : 'secret_de_dev');
if (!jwtSecret) {
  throw new Error('JWT_SECRET doit être défini en production');
}

export const config = {
  env,
  enProduction,
  port: nombre('PORT', 3000),
  databaseUrl: process.env.DATABASE_URL || 'postgres://idef:idef_dev@localhost:5432/idef',
  jwtSecret,
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  cookieSecurise: process.env.COOKIE_SECURISE === 'true',
  dossierMedias: process.env.DOSSIER_MEDIAS || './donnees/medias',
  donneesDemo: process.env.DONNEES_DEMO === 'true',

  limites: {
    image: nombre('LIMITE_IMAGE_MO', 20) * Mo,
    video: nombre('LIMITE_VIDEO_MO', 5120) * Mo,
    audio: nombre('LIMITE_AUDIO_MO', 1024) * Mo,
    autre: nombre('LIMITE_AUTRE_MO', 1024) * Mo,
  },

  // Les médias supprimés restent restaurables pendant cette durée.
  corbeilleJours: nombre('CORBEILLE_JOURS', 30),
  // Au-delà de ce délai après le départ, seul un admin peut modifier le dossier d'un enfant.
  delaiVerrouillageDossierJours: 30,

  compression: {
    imageCoteMax: 2560,
    imageQualite: 80,
    miniatureCote: 480,
    videoCoteMax: 1280,
    videoCrf: 28,
    audioDebit: '96k',
  },

  superadmin: {
    identifiant: process.env.SUPERADMIN_IDENTIFIANT || '',
    motDePasse: process.env.SUPERADMIN_MOT_DE_PASSE || '',
  },
};
