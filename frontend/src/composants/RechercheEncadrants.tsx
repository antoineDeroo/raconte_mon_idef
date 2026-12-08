// Sélection d'encadrants par recherche. Les encadrants étant nombreux,
// aucune suggestion n'est affichée avant 3 caractères saisis.
import { useEffect, useState } from 'react';
import { api } from '../api';
import { t } from '../textes';
import type { Encadrant } from '../types';
import { IconeCameraBarree, IconeCroix, IconeRecherche } from './Icones';
import { classeSaisie } from './ui';

const MIN_CARACTERES = 3;

interface Proprietes {
  selection: Encadrant[];
  onChange: (selection: Encadrant[]) => void;
  multiple?: boolean;
}

export default function RechercheEncadrants({ selection, onChange, multiple = true }: Proprietes) {
  const [saisie, setSaisie] = useState('');
  const [suggestions, setSuggestions] = useState<Encadrant[]>([]);

  useEffect(() => {
    if (saisie.trim().length < MIN_CARACTERES) {
      setSuggestions([]);
      return;
    }
    const minuteur = setTimeout(() => {
      api<Encadrant[]>(`/encadrants?q=${encodeURIComponent(saisie.trim())}`)
        .then(setSuggestions)
        .catch(() => setSuggestions([]));
    }, 250);
    return () => clearTimeout(minuteur);
  }, [saisie]);

  const choisir = (encadrant: Encadrant) => {
    onChange(multiple ? [...selection.filter((e) => e.id !== encadrant.id), encadrant] : [encadrant]);
    setSaisie('');
  };
  const retirer = (id: number) => onChange(selection.filter((e) => e.id !== id));
  const nonChoisis = suggestions.filter((s) => !selection.some((e) => e.id === s.id));
  const masquerRecherche = !multiple && selection.length > 0;
  const longueur = saisie.trim().length;

  return (
    <div className="space-y-2">
      {selection.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {selection.map((e) => (
            <li key={e.id} className="flex items-center gap-1 rounded-full bg-secondaire-clair py-1 pr-1 pl-3 text-sm text-secondaire">
              {e.prenom} {e.nom}
              {e.droit_image === false && <IconeCameraBarree className="size-4" aria-label={t('commun.pasDeDroitImage')} />}
              <button type="button" onClick={() => retirer(e.id)} className="rounded-full p-1 hover:bg-white/60" aria-label={t('commun.retirer')}>
                <IconeCroix className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!masquerRecherche && (
        <div className="relative">
          <IconeRecherche className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
          <input
            className={`${classeSaisie} pl-9`}
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            placeholder={t('encadrants.rechercher')}
          />
          {longueur > 0 && longueur < MIN_CARACTERES && <p className="mt-1 text-xs text-stone-500">{t('encadrants.troisCaracteres')}</p>}
          {nonChoisis.length > 0 && (
            <ul className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-stone-200 bg-white shadow-lg">
              {nonChoisis.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => choisir(s)} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-stone-50">
                    {s.prenom} {s.nom}
                    {!s.droit_image && <IconeCameraBarree className="size-4 text-stone-400" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {longueur >= MIN_CARACTERES && suggestions.length === 0 && <p className="mt-1 text-xs text-stone-500">{t('encadrants.aucun')}</p>}
        </div>
      )}
    </div>
  );
}
