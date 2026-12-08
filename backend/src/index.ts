import express from 'express';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { migrer } from './db/migrer.js';
import { initialiser } from './db/initialiser.js';
import { gestionnaireErreurs } from './utils/erreurs.js';
import { reprendreCompressions } from './services/compression.js';
import { demarrerPurgeCorbeille } from './services/corbeille.js';
import routesAuth from './routes/auth.js';
import routesOrganigramme from './routes/organigramme.js';
import routesEncadrants from './routes/encadrants.js';
import routesSejours from './routes/sejours.js';
import routesSouvenirs from './routes/souvenirs.js';
import routesMedias from './routes/medias.js';
import routesPlans from './routes/plans.js';
import routesRecherche from './routes/recherche.js';
import routesAdmin from './routes/admin.js';
import routesQrcode from './routes/qrcode.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/api/sante', (req, res) => {
  res.json({ ok: true });
});
app.use('/api/auth', routesAuth);
app.use('/api/organigramme', routesOrganigramme);
app.use('/api/encadrants', routesEncadrants);
app.use('/api/sejours', routesSejours);
app.use('/api/souvenirs', routesSouvenirs);
app.use('/api/medias', routesMedias);
app.use('/api/plans', routesPlans);
app.use('/api/recherche', routesRecherche);
app.use('/api/admin', routesAdmin);
app.use('/api', routesQrcode);
app.use('/api', (req, res) => {
  res.status(404).json({ erreur: 'introuvable' });
});
app.use(gestionnaireErreurs);

await migrer();
await initialiser();
void reprendreCompressions();
demarrerPurgeCorbeille();

const serveur = app.listen(config.port, () => {
  console.log(`API Raconte mon Idef démarrée sur le port ${config.port} (${config.env})`);
});
// Envoi de vidéos jusqu'à 5 Go : pas de délai d'expiration des requêtes.
serveur.requestTimeout = 0;
