// Types des données échangées avec l'API.

export type Role = 'encadrant' | 'admin' | 'superadmin';
export type TypeMedia = 'image' | 'video' | 'audio' | 'autre';
export type TypeSouvenir = 'groupe' | 'idef' | 'premier' | 'album_vie';
export type RoleParent = 'pere' | 'mere';
export type LienFiche = 'moi' | RoleParent | 'enfant';

export interface Fiche {
  sejour_id: number;
  lien: LienFiche;
  prenom: string;
  nom: string;
  date_arrivee: string;
  date_depart: string | null;
}

export interface SessionPro {
  type: 'pro';
  id: number;
  prenom: string;
  nom: string;
  role: Role;
}

export interface SessionEnfant {
  type: 'enfant';
  fiches: Fiche[];
}

export type Session = SessionPro | SessionEnfant;

export type Cadrage = 'original' | 'carre' | '4:3';

export interface ZoneFlou {
  id: string;
  // Centre, relatif à l'image pivotée non rognée (0 à 1).
  x: number;
  y: number;
  // Rayon, relatif au plus petit côté.
  r: number;
}

export interface Retouches {
  rotation: number;
  cadrage: Cadrage;
  zones: ZoneFlou[];
  intensite: number;
}

export interface Media {
  id: number;
  souvenir_id: number;
  titre: string | null;
  description: string | null;
  nom_original: string;
  type: TypeMedia;
  mime: string;
  taille: number;
  url: string;
  miniature: string | null;
  // Image source des retouches (copie non floutée), réservée aux professionnels.
  original: string | null;
  retouches: Retouches | null;
  compression: string;
  enfants?: number[];
}

export interface Encadrant {
  id: number;
  prenom: string;
  nom: string;
  droit_image: boolean;
}

export interface Unite {
  id: number;
  nom: string;
  structure_id?: number;
  ordre?: number;
}

export interface Structure {
  id: number;
  nom: string;
  ordre: number;
  unites: Unite[];
}

// Enfant (séjour) sélectionnable dans un souvenir.
export interface EnfantSelection {
  sejour_id: number;
  prenom: string;
  nom: string;
  droit_image: boolean;
  unite_nom?: string | null;
}

export interface Plan {
  id: number;
  url: string;
  mime?: string;
}

export interface Souvenir {
  id: number;
  type: TypeSouvenir;
  titre: string | null;
  description: string | null;
  date: string;
  structure: { id: number; nom: string | null } | null;
  plan: Plan | null;
  unites: Unite[];
  encadrants: Encadrant[];
  medias: Media[];
  enfants?: EnfantSelection[];
}

export interface Album {
  sejour: { id: number; prenom: string; nom: string; date_arrivee: string; date_depart: string | null };
  premier: Souvenir | null;
  personnels: Souvenir[];
  groupe: Souvenir[];
  idef: Souvenir[];
}

export interface EtapeParcours {
  id: number;
  date_debut: string;
  unite: string;
  structure: string;
}

export interface FicheEnfant {
  id: number;
  enfant_id: number;
  prenom: string;
  nom: string;
  date_naissance: string;
  date_arrivee: string;
  date_depart: string | null;
  a_l_idef: boolean;
  droit_image: boolean;
  photo: string | null;
  nb_medias: number;
  parcours: EtapeParcours[];
  premier_souvenir_id: number | null;
  album_vie_id: number | null;
  verrouille: boolean;
  modifiable: boolean;
}

export interface ResultatEnfant {
  id: number;
  prenom: string;
  nom: string;
  date_naissance: string;
  date_arrivee: string;
  date_depart: string | null;
  droit_image: boolean;
  unite: string | null;
  photo: string | null;
}

export type ResultatsRecherche =
  | { type: 'enfants'; resultats: ResultatEnfant[] }
  | { type: 'souvenirs'; resultats: Souvenir[] };

// --- Administration ---

export interface CompteProfessionnel {
  id: number;
  identifiant: string;
  prenom: string;
  nom: string;
  role: Role;
  droit_image: boolean;
  actif: boolean;
  a_mot_de_passe: boolean;
  unite_ids: number[];
}

export interface SejourAdmin {
  sejour_id: number;
  enfant_id: number;
  prenom: string;
  nom: string;
  date_naissance: string;
  identifiant: string;
  nom_pere: string | null;
  nom_mere: string | null;
  date_arrivee: string;
  date_depart: string | null;
  droit_image: boolean;
  parcours: { id: number; unite_id: number; date_debut: string }[];
}

export interface PersonneLiee {
  id: number;
  prenom: string;
  nom: string;
  date_naissance: string;
  role: RoleParent;
}

export interface LiensFamiliaux {
  nom_pere: string | null;
  nom_mere: string | null;
  parents: PersonneLiee[];
  enfants: PersonneLiee[];
  suggestions_parents: PersonneLiee[];
  suggestions_enfants: PersonneLiee[];
}

export interface MediaCorbeille extends Media {
  souvenir_titre: string | null;
  souvenir_type: TypeSouvenir;
  supprime_le: string;
  suppression_definitive_le: string;
  supprime_par: string | null;
}

export interface RapportImport {
  enfants: number;
  sejours_crees: number;
  adultes: number;
  liens_crees: number;
  erreurs: { ligne: number; message: string }[];
}

// --- Création de souvenir (fichiers locaux, pas encore envoyés) ---

export interface ElementMedia {
  id: number;
  // Fichier choisi sur l'appareil (null pour un média déjà envoyé que l'on retouche).
  fichier: File | null;
  nom: string;
  url: string;
  type: TypeMedia;
  titre: string;
  description: string;
  enfants: EnfantSelection[];
  retouches: Retouches;
}
