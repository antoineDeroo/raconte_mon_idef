import { Link } from 'react-router';
import { t, tn } from '../textes';
import { formaterDate } from '../utils/dates';
import type { Souvenir } from '../types';
import { ListeMedias, Miniature } from './Medias';
import { IconeChevron } from './Icones';

export function titreSouvenir(souvenir: Pick<Souvenir, 'type' | 'titre'>): string {
  if (souvenir.type === 'premier') return t('souvenir.titrePremier');
  if (souvenir.type === 'album_vie') return t('souvenir.titreAlbumVie');
  return souvenir.titre || '';
}

// Souvenir complet, tel qu'affiché dans l'album d'un enfant.
export function CarteSouvenir({ souvenir, lien }: { souvenir: Souvenir; lien?: string }) {
  const titre = titreSouvenir(souvenir);
  return (
    <article className="space-y-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-stone-100">
      <div>
        <p className="text-xs font-medium tracking-wide text-primaire uppercase">{formaterDate(souvenir.date)}</p>
        <h3 className="text-lg font-bold text-stone-800">
          {lien ? <Link to={lien} className="hover:underline">{titre}</Link> : titre}
        </h3>
        {souvenir.unites.length > 0 && souvenir.type === 'groupe' && (
          <p className="text-xs text-stone-500">{souvenir.unites.map((u) => u.nom).join(', ')}</p>
        )}
      </div>
      {souvenir.description && <p className="text-sm whitespace-pre-line text-stone-700">{souvenir.description}</p>}
      <ListeMedias medias={souvenir.medias} />
    </article>
  );
}

// Résumé d'un souvenir dans une liste de résultats.
export function ResumeSouvenir({ souvenir }: { souvenir: Souvenir }) {
  const premier = souvenir.medias.find((m) => m.type === 'image' || m.miniature) || souvenir.medias[0];
  return (
    <Link to={`/souvenirs/${souvenir.id}`} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-100 hover:ring-primaire/40">
      {premier ? <Miniature media={premier} /> : <div className="size-16 rounded-xl bg-primaire-clair" />}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-stone-800">{titreSouvenir(souvenir)}</p>
        <p className="text-xs text-stone-500">
          {formaterDate(souvenir.date)} · {tn('medias.compte', souvenir.medias.length)}
        </p>
        <p className="truncate text-xs text-stone-500">
          {souvenir.type === 'idef' ? t('selecteur.toutIdef') : souvenir.unites.map((u) => u.nom).join(', ')}
        </p>
      </div>
      <IconeChevron className="size-5 text-stone-300" />
    </Link>
  );
}
