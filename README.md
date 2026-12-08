# Raconte mon Idef

Application de souvenirs de l'Idef (Institut départemental de l'enfance et de la famille) : une sorte d'Instagram local, où les professionnels déposent photos, vidéos, sons et documents qui constituent les souvenirs des enfants accueillis.

- **Frontend** : React 19 + Vite + Tailwind CSS 4, en TypeScript (`frontend/`), pensé pour le téléphone
- **Backend** : Node.js 22 + Express 5, en TypeScript (`backend/`)
- **Base de données** : PostgreSQL 16
- **Conteneurs** : Docker Compose, deux environnements (dev et prod)

## Démarrage

Prérequis : Docker avec Docker Compose, et `make`.

### Développement

```bash
cp .env.dev.example .env.dev
make dev
```

- Application : http://localhost:5173 (rechargement à chaud)
- API : http://localhost:3000/api
- PostgreSQL : localhost:5433 (`PORT_DB`, 5432 étant souvent pris par un PostgreSQL local)

Avec `DONNEES_DEMO=true`, des comptes fictifs sont créés au premier démarrage :

| Compte | Identifiant | Mot de passe |
|---|---|---|
| Superadmin | `superadmin` | `superadmin` |
| Admin | `sophie.petit` | `demo1234` |
| Encadrant | `camille.martin` | `demo1234` |
| Enfant (Léa Dupont) | `DUP12032015` | — |
| Ancienne enfant, mère de Léa | `DUP20011990` | — |

### Production

```bash
cp .env.prod.example .env.prod   # puis remplacer toutes les valeurs
make prod
```

nginx sert le frontend compilé sur le port 80 et relaie `/api` vers le backend. Le HTTPS est à placer devant (reverse proxy ou équilibreur), avec `COOKIE_SECURISE=true`.

Les deux environnements utilisent des projets Compose distincts (`idef-dev`, `idef-prod`), avec leurs propres volumes : ils peuvent tourner sur la même machine. Chaque environnement sera rattaché plus tard à sa branche git.

### Autres commandes

```bash
make dev-logs                                   # journaux
make dev-psql                                   # console SQL
make import-silage ENV=prod FICHIER=export.csv  # import Sil'Age en ligne de commande
make qrcode ENV=prod                            # écrit qrcode.png (lien vers APP_URL)
```

### TypeScript

Tout le code est en TypeScript.

- **Backend** : en dev, `tsx watch` exécute directement les `.ts`. En prod, l'image Docker compile vers `backend/dist/` (`npm run build`) et lance `node dist/index.js`. Les scripts (`import-silage`, `qrcode`) passent par `npx tsx src/scripts/…` en dev et `node dist/scripts/…` en prod ; le `Makefile` choisit selon `ENV`.
- **Frontend** : Vite compile les `.tsx` ; `npm run build` vérifie d'abord les types.
- Vérification seule des types : `npm run verifier-types`, dans `backend/` comme dans `frontend/`.

## Organisation du code

```
backend/
  migrations/*.sql         schéma, appliqué automatiquement au démarrage
  src/
    index.ts               point d'entrée (migrations, données initiales, routes)
    types.ts               types partagés (lignes de base, retouches, utilisateur connecté)
    db/initialiser.ts      organigramme initial, superadmin, données de démo
    routes/                une route par ressource (auth, sejours, souvenirs, medias, admin…)
    services/enfants.ts    création des enfants et liens familiaux
    services/compression.ts  compression automatique des médias
    services/corbeille.ts  purge des médias supprimés depuis plus de 30 jours
    services/import-silage.ts
frontend/src/
  textes/fr.json           TOUS les textes affichés (modification et traduction)
  types.ts                 types des données échangées avec l'API
  pages/                   écrans (connexion, album, accueil pro, fiches, création, retouche, admin)
  composants/              éléments réutilisables
  utils/retouches.ts       rotation, rognage et flou des images (dans le navigateur)
```

## Points de fonctionnement

### Comptes et connexion

- **Enfants** : pas de mot de passe. L'identifiant est formé des 3 premières lettres du nom de famille et de la date de naissance `JJMMAAAA` (ex. `DUP12032015`). La saisie tolère minuscules, espaces et séparateurs (`Dup 12/03/2015`). Les tentatives sont limitées (30 par quart d'heure et par adresse IP), mais ces identifiants restent faciles à deviner : les données sont peu protégées, comme prévu par le cahier des charges.
- Un enfant a **une fiche par séjour**. Après connexion, il choisit la fiche à ouvrir dans un menu qui liste aussi les fiches de **sa mère, son père et ses enfants**.

### Liens familiaux

Les liens parent-enfant sont stockés **d'identifiant à identifiant**, dans la table `liens_familiaux` (`parent_id`, `enfant_id`, `role` = `mere` ou `pere`). Un enfant a au plus une mère et un père liés. Un lien se crée de deux façons :

- **par un admin**, dans Admin › Enfants › (un enfant) › Liens familiaux : recherche de la personne, puis choix du sens (« sa mère est… », « il est le père de… »…) ;
- **à l'import Sil'Age**, avec les colonnes `id_silage_pere` / `id_silage_mere`.

Les champs « nom du père » / « nom de la mère » ne créent **aucun lien**. Comparés sans accents ni espaces, dans les deux ordres, ils servent seulement à afficher des **suggestions** dans la fiche admin, qu'un admin confirme d'un clic. Deux homonymes ne peuvent donc plus être liés par erreur.
- **Professionnels** : identifiant et mot de passe. Rôles : `encadrant`, `admin`, `superadmin`.

### Droits

| Action | Encadrant | Admin | Superadmin |
|---|---|---|---|
| Créer et modifier des souvenirs, ajouter des médias, mettre à la corbeille | ✓ | ✓ | ✓ |
| Modifier le dossier d'un enfant parti depuis plus d'un mois | | ✓ | ✓ |
| Modifier le droit à l'image (enfants et professionnels) | | ✓ | ✓ |
| Restaurer un média de la corbeille | | ✓ | ✓ |
| Créer des comptes, gérer enfants et séjours, éditer l'organigramme, importer Sil'Age | | ✓ | ✓ |
| Créer des superadmins, supprimer définitivement (comptes, séjours, médias) | | | ✓ |

### Souvenirs

Types de souvenir : `groupe` (une ou plusieurs unités), `idef` (structure « Tout l'Idef »), `premier` (premier souvenir d'un séjour) et `album_vie` (scan de l'album de vie papier).

La page de l'enfant affiche, dans l'ordre :

1. son premier souvenir ;
2. ses souvenirs personnels : l'album de vie, et les médias sur lesquels il est tagué ;
3. « Et pendant ce temps, à l'Idef… » ;
4. les souvenirs de groupe auxquels il est rattaché ;
5. les souvenirs « Tout l'Idef » datés pendant son séjour.

Un média tagué apparaît donc deux fois si l'enfant est aussi rattaché au souvenir (le client l'accepte).

### Plan de l'Idef

Seul le plan actif est proposé. Lorsqu'on le remplace, les anciennes versions ne sont conservées que tant qu'un premier souvenir les utilise encore.

### Médias et stockage

- Tous les types de fichiers sont acceptés. Limites par défaut : 20 Mo par image, 5 Go par vidéo, 1 Go pour l'audio et les autres fichiers (variables `LIMITE_*_MO`).
- **Compression automatique** en arrière-plan, un fichier à la fois :
  - images : redimensionnées à 2560 px maximum, converties en WebP, métadonnées EXIF (dont la géolocalisation) supprimées ;
  - vidéos : réencodées en H.264, 1280 px maximum ;
  - audio : réencodé en AAC 96 kb/s.

  L'original n'est remplacé que si la version compressée est plus légère, sauf pour les images, dont le réencodage est systématique pour supprimer la géolocalisation.
- Les retouches (flou, rotation, rognage) sont calculées dans le navigateur. Pour une photo retouchée, deux fichiers sont envoyés :
  - la version retouchée, la seule montrée aux enfants ;
  - une **copie non floutée** (`medias.chemin_original`), accompagnée des réglages (`medias.retouches` : zones de flou, intensité, cadrage, rotation).

  Depuis la fiche d'un souvenir (Modifier › Retoucher), un professionnel rouvre l'éditeur sur la copie non floutée, avec les zones existantes, et peut changer le flou à tout moment. La copie non floutée n'est servie qu'aux professionnels (`GET /api/medias/:id/original`) ; elle est elle aussi compressée, sans EXIF, et effacée avec le média.

  **Coût en place** : chaque photo retouchée est stockée deux fois, soit environ ×2 pour ces photos. Pour revenir en arrière, il suffit que le frontend n'envoie plus le champ `original` (dans `pages/creation/EtapeTextes.tsx`), puis de supprimer les fichiers `chemin_original` existants.
- La **corbeille** conserve les médias supprimés pendant 30 jours (`CORBEILLE_JOURS`), puis les efface définitivement.

### Import Sil'Age

Sil'Age ne propose pas d'API : l'import se fait ponctuellement, par fichier CSV, depuis l'onglet Admin › Import Sil'Age ou avec `make import-silage`. Il crée ou met à jour les comptes, sans jamais en supprimer, ce qui entraîne une désynchronisation progressive avec Sil'Age. **Le format CSV est provisoire**, en attendant l'export réel ; il est décrit en tête de `backend/src/services/import-silage.ts`. Les colonnes `id_silage_pere` et `id_silage_mere` relient un enfant à un parent déjà connu (ancien enfant), par son id Sil'Age. Les comptes adultes importés n'ont pas de mot de passe : un admin doit en définir un.

### Textes et traductions

Tous les textes de l'interface se trouvent dans `frontend/src/textes/fr.json`. Le backend ne renvoie que des codes d'erreur, traduits par le frontend. Pour ajouter une langue :

1. copier `fr.json` en `en.json` (par exemple) et le traduire ;
2. l'enregistrer dans `frontend/src/textes/index.ts`.

Un sélecteur de langue apparaît alors sur la page de connexion. `npm run verifier-textes` (dans `frontend/`) signale les clés manquantes.
