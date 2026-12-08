// Sélection d'enfants liés à un souvenir. La liste proposée dépend du contexte :
// enfants présents à la date choisie, dans l'unité (ou la structure) choisie.
import { useEffect, useState } from 'react';
import { api } from '../api';
import { t } from '../textes';
import type { EnfantSelection } from '../types';
import { TOUT_IDEF } from './SelecteurStructureUnite';
import { IconeCameraBarree, IconeRecherche } from './Icones';
import { classeSaisie } from './ui';

function LigneEnfant({ enfant, coche, onBasculer }: { enfant: EnfantSelection; coche: boolean; onBasculer: () => void }) {
  return (
    <li>
      <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-stone-50">
        <input type="checkbox" checked={coche} onChange={onBasculer} className="size-4 accent-primaire" />
        <span className="flex-1 text-sm text-stone-800">
          {enfant.prenom} {enfant.nom}
        </span>
        {enfant.unite_nom && <span className="text-xs text-stone-500">{enfant.unite_nom}</span>}
        {!enfant.droit_image && <IconeCameraBarree className="size-4 text-red-500" aria-label={t('commun.pasDeDroitImage')} />}
      </label>
    </li>
  );
}

interface Proprietes {
  selection: EnfantSelection[];
  onChange: (selection: EnfantSelection[]) => void;
  date: string;
  structure: string;
  unite: string;
}

export default function SelecteurEnfants({ selection, onChange, date, structure, unite }: Proprietes) {
  const [saisie, setSaisie] = useState('');
  const [enfants, setEnfants] = useState<EnfantSelection[]>([]);

  useEffect(() => {
    const parametres = new URLSearchParams();
    if (date) parametres.set('date', date);
    if (unite) parametres.set('unite', unite);
    else if (structure && structure !== TOUT_IDEF) parametres.set('structure', structure);
    if (saisie.trim()) parametres.set('q', saisie.trim());
    const minuteur = setTimeout(() => {
      api<EnfantSelection[]>(`/sejours?${parametres}`).then(setEnfants).catch(() => setEnfants([]));
    }, 200);
    return () => clearTimeout(minuteur);
  }, [date, structure, unite, saisie]);

  const estChoisi = (id: number) => selection.some((e) => e.sejour_id === id);
  const basculer = (enfant: EnfantSelection) =>
    onChange(estChoisi(enfant.sejour_id) ? selection.filter((e) => e.sejour_id !== enfant.sejour_id) : [...selection, enfant]);
  const autres = enfants.filter((e) => !estChoisi(e.sejour_id));

  return (
    <div className="space-y-2">
      <div className="relative">
        <IconeRecherche className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
        <input className={`${classeSaisie} pl-9`} value={saisie} onChange={(e) => setSaisie(e.target.value)} placeholder={t('enfants.rechercher')} />
      </div>
      <ul className="max-h-72 divide-y divide-stone-100 overflow-auto rounded-xl border border-stone-200">
        {selection.map((e) => (
          <LigneEnfant key={e.sejour_id} enfant={e} coche onBasculer={() => basculer(e)} />
        ))}
        {autres.map((e) => (
          <LigneEnfant key={e.sejour_id} enfant={e} coche={false} onBasculer={() => basculer(e)} />
        ))}
        {selection.length === 0 && autres.length === 0 && (
          <li className="px-3 py-4 text-center text-sm text-stone-500">{t('enfants.aucun')}</li>
        )}
      </ul>
      <p className="text-xs text-stone-500">{t('enfants.selectionnes', { n: selection.length })}</p>
    </div>
  );
}
