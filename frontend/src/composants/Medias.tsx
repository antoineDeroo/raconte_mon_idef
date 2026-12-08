// Affichage des médias : image, lecteur vidéo / audio intégré, ou fichier à télécharger.
import { useRef, useState } from 'react';
import { t } from '../textes';
import type { Media } from '../types';
import { IconeFichier, IconeMusique, IconeTelecharger } from './Icones';

export function LecteurMedia({ media, className = '' }: { media: Media; className?: string }) {
  const { type, url, miniature, nom_original, titre } = media;
  if (type === 'image') {
    return <img src={url} alt={titre || nom_original || ''} loading="lazy" className={`w-full rounded-2xl bg-stone-100 object-contain ${className}`} />;
  }
  if (type === 'video') {
    return <video src={url} poster={miniature || undefined} controls playsInline preload="metadata" className={`w-full rounded-2xl bg-black ${className}`} />;
  }
  if (type === 'audio') {
    return (
      <div className={`flex flex-col gap-3 rounded-2xl bg-secondaire-clair p-4 ${className}`}>
        <div className="flex items-center gap-2 text-sm font-medium text-secondaire">
          <IconeMusique />
          <span className="truncate">{titre || nom_original}</span>
        </div>
        <audio src={url} controls preload="metadata" className="w-full" />
      </div>
    );
  }
  return (
    <a
      href={`${url}?telecharger=1`}
      className={`flex items-center gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-700 hover:bg-stone-100 ${className}`}
    >
      <IconeFichier className="size-8 text-stone-400" />
      <span className="flex-1 truncate">{nom_original}</span>
      <IconeTelecharger />
    </a>
  );
}

export function Miniature({ media, className = 'size-16' }: { media: Media; className?: string }) {
  if (media.type === 'image' || media.miniature) {
    return <img src={media.miniature || media.url} alt="" loading="lazy" className={`${className} rounded-xl bg-stone-100 object-cover`} />;
  }
  const Icone = media.type === 'audio' ? IconeMusique : IconeFichier;
  return (
    <div className={`${className} flex items-center justify-center rounded-xl bg-stone-100 text-stone-400`}>
      <Icone />
    </div>
  );
}

// Liste de médias : 2 affichés par défaut, bouton "Voir tout" / "Réduire" au-delà.
export function ListeMedias({ medias, nbInitial = 2 }: { medias: Media[]; nbInitial?: number }) {
  const [tout, setTout] = useState(false);
  const haut = useRef<HTMLDivElement>(null);
  const visibles = tout ? medias : medias.slice(0, nbInitial);
  if (!medias.length) return null;
  return (
    <div ref={haut} className="space-y-3">
      {visibles.map((m) => (
        <figure key={m.id} className="space-y-1">
          <LecteurMedia media={m} />
          {(m.titre || m.description) && (
            <figcaption className="px-1 text-sm text-stone-600">
              {m.titre && <span className="font-medium text-stone-800">{m.titre} </span>}
              {m.description}
            </figcaption>
          )}
        </figure>
      ))}
      {medias.length > nbInitial && (
        <button
          type="button"
          onClick={() => {
            if (tout) haut.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            setTout(!tout);
          }}
          className="w-full rounded-2xl border border-stone-200 py-2.5 text-sm font-semibold text-primaire hover:bg-primaire-clair"
        >
          {tout ? t('medias.reduire') : t('medias.voirTout', { n: medias.length })}
        </button>
      )}
    </div>
  );
}

interface ProprietesZoneAjout {
  onFichiers: (fichiers: File[]) => void;
  desactive?: boolean;
  accept?: string;
}

// Zone d'ajout de médias par glisser-déposer ou sélection de fichiers.
export function ZoneAjoutMedias({ onFichiers, desactive = false, accept }: ProprietesZoneAjout) {
  const [survol, setSurvol] = useState(false);
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setSurvol(true);
      }}
      onDragLeave={() => setSurvol(false)}
      onDrop={(e) => {
        e.preventDefault();
        setSurvol(false);
        if (!desactive && e.dataTransfer.files.length) onFichiers([...e.dataTransfer.files]);
      }}
      className={`flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition ${
        survol ? 'border-primaire bg-primaire-clair' : 'border-stone-300 bg-stone-50'
      } ${desactive ? 'pointer-events-none opacity-50' : ''}`}
    >
      <span className="text-sm font-semibold text-stone-700">{t('medias.ajouter')}</span>
      <span className="text-xs text-stone-500">{t('medias.glisserDeposer')}</span>
      <span className="mt-1 text-xs font-medium text-secondaire">{t('medias.ajoutPlusTard')}</span>
      <input
        type="file"
        multiple
        accept={accept}
        className="hidden"
        disabled={desactive}
        onChange={(e) => {
          if (e.target.files?.length) onFichiers([...e.target.files]);
          e.target.value = '';
        }}
      />
    </label>
  );
}
