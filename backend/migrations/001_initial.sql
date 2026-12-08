CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Organigramme ---------------------------------------------------------------

CREATE TABLE structures (
  id SERIAL PRIMARY KEY,
  nom TEXT NOT NULL UNIQUE,
  ordre INT NOT NULL DEFAULT 0
);

CREATE TABLE unites (
  id SERIAL PRIMARY KEY,
  structure_id INT NOT NULL REFERENCES structures(id) ON DELETE CASCADE,
  nom TEXT NOT NULL,
  ordre INT NOT NULL DEFAULT 0,
  UNIQUE (structure_id, nom)
);

-- Professionnels (encadrants, admins, superadmins) ----------------------------

CREATE TABLE professionnels (
  id SERIAL PRIMARY KEY,
  identifiant TEXT NOT NULL UNIQUE,
  -- NULL : compte importé de Sil'Age sans mot de passe, connexion impossible
  -- tant qu'un admin n'en a pas défini un.
  mot_de_passe TEXT,
  prenom TEXT NOT NULL,
  nom TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'encadrant' CHECK (role IN ('encadrant', 'admin', 'superadmin')),
  droit_image BOOLEAN NOT NULL DEFAULT TRUE,
  actif BOOLEAN NOT NULL DEFAULT TRUE,
  id_silage TEXT UNIQUE,
  -- "PRENOM NOM|NOM PRENOM" sans accents, pour la recherche.
  cle_recherche TEXT NOT NULL DEFAULT '',
  cree_le TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX professionnels_recherche_idx ON professionnels USING gin (cle_recherche gin_trgm_ops);

CREATE TABLE professionnel_unites (
  professionnel_id INT NOT NULL REFERENCES professionnels(id) ON DELETE CASCADE,
  unite_id INT NOT NULL REFERENCES unites(id) ON DELETE CASCADE,
  PRIMARY KEY (professionnel_id, unite_id)
);

-- Enfants et séjours ----------------------------------------------------------

-- Une personne accueillie. Elle peut avoir plusieurs séjours (une fiche enfant par séjour).
CREATE TABLE enfants (
  id SERIAL PRIMARY KEY,
  prenom TEXT NOT NULL,
  nom TEXT NOT NULL,
  date_naissance DATE NOT NULL,
  -- 3 premières lettres du nom + date de naissance JJMMAAAA, ex : DUP12032015
  identifiant TEXT NOT NULL,
  nom_pere TEXT,
  nom_mere TEXT,
  cle_recherche TEXT NOT NULL,
  -- Clés normalisées pour retrouver parents et enfants entre eux.
  cle_nom TEXT NOT NULL,
  cle_nom_inverse TEXT NOT NULL,
  cle_pere TEXT,
  cle_mere TEXT,
  id_silage TEXT UNIQUE,
  cree_le TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX enfants_identifiant_idx ON enfants (identifiant);
CREATE INDEX enfants_recherche_idx ON enfants USING gin (cle_recherche gin_trgm_ops);
CREATE INDEX enfants_cle_nom_idx ON enfants (cle_nom);
CREATE INDEX enfants_cle_nom_inverse_idx ON enfants (cle_nom_inverse);
CREATE INDEX enfants_cle_pere_idx ON enfants (cle_pere);
CREATE INDEX enfants_cle_mere_idx ON enfants (cle_mere);

CREATE TABLE sejours (
  id SERIAL PRIMARY KEY,
  enfant_id INT NOT NULL REFERENCES enfants(id) ON DELETE CASCADE,
  date_arrivee DATE NOT NULL,
  date_depart DATE,
  droit_image BOOLEAN NOT NULL DEFAULT FALSE,
  photo_chemin TEXT,
  cree_le TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sejours_enfant_idx ON sejours (enfant_id);
CREATE INDEX sejours_dates_idx ON sejours (date_arrivee, date_depart);

-- Parcours : chaque ligne est une arrivée dans une unité.
CREATE TABLE sejour_unites (
  id SERIAL PRIMARY KEY,
  sejour_id INT NOT NULL REFERENCES sejours(id) ON DELETE CASCADE,
  unite_id INT NOT NULL REFERENCES unites(id) ON DELETE RESTRICT,
  date_debut DATE NOT NULL
);
CREATE INDEX sejour_unites_sejour_idx ON sejour_unites (sejour_id, date_debut);
CREATE INDEX sejour_unites_unite_idx ON sejour_unites (unite_id);

-- Souvenirs et médias ---------------------------------------------------------

CREATE TABLE plans (
  id SERIAL PRIMARY KEY,
  chemin TEXT NOT NULL,
  mime TEXT NOT NULL,
  actif BOOLEAN NOT NULL DEFAULT FALSE,
  cree_le TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE souvenirs (
  id SERIAL PRIMARY KEY,
  -- groupe    : événement d'une ou plusieurs unités
  -- idef      : événement commun à tout l'Idef
  -- premier   : "mon premier souvenir" d'un séjour
  -- album_vie : scan de l'album de vie papier d'un séjour
  type TEXT NOT NULL CHECK (type IN ('groupe', 'idef', 'premier', 'album_vie')),
  titre TEXT,
  description TEXT,
  date_souvenir DATE NOT NULL,
  structure_id INT REFERENCES structures(id) ON DELETE SET NULL,
  plan_id INT REFERENCES plans(id) ON DELETE SET NULL,
  cree_par INT REFERENCES professionnels(id) ON DELETE SET NULL,
  cree_le TIMESTAMPTZ NOT NULL DEFAULT now(),
  modifie_le TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX souvenirs_type_date_idx ON souvenirs (type, date_souvenir);

CREATE TABLE souvenir_unites (
  souvenir_id INT NOT NULL REFERENCES souvenirs(id) ON DELETE CASCADE,
  unite_id INT NOT NULL REFERENCES unites(id) ON DELETE RESTRICT,
  PRIMARY KEY (souvenir_id, unite_id)
);
CREATE INDEX souvenir_unites_unite_idx ON souvenir_unites (unite_id);

CREATE TABLE souvenir_encadrants (
  souvenir_id INT NOT NULL REFERENCES souvenirs(id) ON DELETE CASCADE,
  professionnel_id INT NOT NULL REFERENCES professionnels(id) ON DELETE CASCADE,
  PRIMARY KEY (souvenir_id, professionnel_id)
);

CREATE TABLE souvenir_sejours (
  souvenir_id INT NOT NULL REFERENCES souvenirs(id) ON DELETE CASCADE,
  sejour_id INT NOT NULL REFERENCES sejours(id) ON DELETE CASCADE,
  PRIMARY KEY (souvenir_id, sejour_id)
);
CREATE INDEX souvenir_sejours_sejour_idx ON souvenir_sejours (sejour_id);

CREATE TABLE medias (
  id SERIAL PRIMARY KEY,
  souvenir_id INT NOT NULL REFERENCES souvenirs(id) ON DELETE CASCADE,
  titre TEXT,
  description TEXT,
  nom_original TEXT NOT NULL,
  type_media TEXT NOT NULL CHECK (type_media IN ('image', 'video', 'audio', 'autre')),
  mime TEXT NOT NULL,
  chemin TEXT NOT NULL,
  chemin_miniature TEXT,
  taille_originale BIGINT NOT NULL,
  taille BIGINT NOT NULL,
  statut_compression TEXT NOT NULL DEFAULT 'en_attente'
    CHECK (statut_compression IN ('en_attente', 'en_cours', 'termine', 'ignore', 'erreur')),
  ordre INT NOT NULL DEFAULT 0,
  -- Corbeille : le média est définitivement supprimé après CORBEILLE_JOURS jours.
  supprime_le TIMESTAMPTZ,
  supprime_par INT REFERENCES professionnels(id) ON DELETE SET NULL,
  cree_par INT REFERENCES professionnels(id) ON DELETE SET NULL,
  cree_le TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX medias_souvenir_idx ON medias (souvenir_id, ordre);
CREATE INDEX medias_corbeille_idx ON medias (supprime_le) WHERE supprime_le IS NOT NULL;

-- Enfants tagués sur un média : le média apparaît dans leurs souvenirs personnels.
CREATE TABLE media_enfants (
  media_id INT NOT NULL REFERENCES medias(id) ON DELETE CASCADE,
  sejour_id INT NOT NULL REFERENCES sejours(id) ON DELETE CASCADE,
  PRIMARY KEY (media_id, sejour_id)
);
CREATE INDEX media_enfants_sejour_idx ON media_enfants (sejour_id);
