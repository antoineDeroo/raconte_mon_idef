// Aperçu d'un fichier local (pas encore envoyé).
import type { ElementMedia } from '../../types';
import { IconeFichier, IconeMusique } from '../../composants/Icones';

export function MiniatureLocale({ element, className = 'size-full' }: { element: ElementMedia; className?: string }) {
  if (element.type === 'image') {
    return <img src={element.url} alt="" draggable={false} className={`${className} bg-stone-100 object-cover`} />;
  }
  if (element.type === 'video') {
    return <video src={`${element.url}#t=0.5`} muted playsInline preload="metadata" className={`${className} bg-black object-cover`} />;
  }
  const Icone = element.type === 'audio' ? IconeMusique : IconeFichier;
  return (
    <div className={`${className} flex flex-col items-center justify-center gap-1 bg-stone-100 p-1 text-stone-400`}>
      <Icone />
      <span className="w-full truncate text-center text-[10px]">{element.nom}</span>
    </div>
  );
}

export function LecteurLocal({ element }: { element: ElementMedia }) {
  if (element.type === 'video') {
    return <video src={element.url} controls playsInline className="max-h-[60vh] w-full rounded-2xl bg-black" />;
  }
  if (element.type === 'audio') {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-4 rounded-2xl bg-secondaire-clair p-6">
        <IconeMusique className="size-10 text-secondaire" />
        <audio src={element.url} controls className="w-full" />
      </div>
    );
  }
  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-2xl bg-stone-100 p-6 text-stone-500">
      <IconeFichier className="size-10" />
      <span className="max-w-full truncate text-sm">{element.nom}</span>
    </div>
  );
}
