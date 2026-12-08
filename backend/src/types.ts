// Types partagés du backend.

export type Role = 'encadrant' | 'admin' | 'superadmin';

export interface UtilisateurPro {
  type: 'pro';
  id: number;
  prenom: string;
  nom: string;
  role: Role;
}

export interface UtilisateurEnfant {
  type: 'enfant';
  enfantIds: number[];
}

export type Utilisateur = UtilisateurPro | UtilisateurEnfant;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      // Renseigné par le middleware authentifier.
      utilisateur: Utilisateur;
    }
  }
}

export type TypeMedia = 'image' | 'video' | 'audio' | 'autre';
export type TypeSouvenir = 'groupe' | 'idef' | 'premier' | 'album_vie';
export type StatutCompression = 'en_attente' | 'en_cours' | 'termine' | 'ignore' | 'erreur';
export type RoleParent = 'pere' | 'mere';
export type LienFiche = 'moi' | RoleParent | 'enfant';

export interface ZoneFlou {
  id: string;
  x: number;
  y: number;
  r: number;
}

export interface Retouches {
  rotation: number;
  cadrage: 'original' | 'carre' | '4:3';
  zones: ZoneFlou[];
  intensite: number;
}

export interface LigneMedia {
  id: number;
  souvenir_id: number;
  titre: string | null;
  description: string | null;
  nom_original: string;
  type_media: TypeMedia;
  mime: string;
  chemin: string;
  chemin_miniature: string | null;
  chemin_original: string | null;
  retouches: Retouches | null;
  taille_originale: number;
  taille: number;
  statut_compression: StatutCompression;
  ordre: number;
  supprime_le: Date | null;
  supprime_par: number | null;
  cree_par: number | null;
  cree_le: Date;
}

export interface LigneSejour {
  id: number;
  enfant_id: number;
  date_arrivee: string;
  date_depart: string | null;
  droit_image: boolean;
  photo_chemin: string | null;
}

export interface DonneesEnfant {
  prenom: string;
  nom: string;
  date_naissance: string;
  nom_pere?: string | null;
  nom_mere?: string | null;
  id_silage?: string | null;
  id_silage_pere?: string | null;
  id_silage_mere?: string | null;
}
