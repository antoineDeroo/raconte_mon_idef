// Deux menus liés : "Structure" (dont "Tout l'Idef") puis "Unité" de cette structure.
// Avec "Tout l'Idef", le menu Unité est grisé : toutes les unités sont sélectionnées.
import type { SelectHTMLAttributes } from 'react';
import { t } from '../textes';
import { useOrganigramme } from '../utils/organigramme';
import { Champ, classeSaisie } from './ui';

export const TOUT_IDEF = 'idef';

// Valeurs des menus : identifiants sous forme de texte, '' si rien n'est choisi.
export interface Lieu {
  structure: string;
  unite: string;
}

export default function SelecteurStructureUnite({ structure, unite, onChange }: Lieu & { onChange: (lieu: Lieu) => void }) {
  const organigramme = useOrganigramme();
  const structureChoisie = organigramme.find((s) => String(s.id) === structure);

  return (
    <div className="grid grid-cols-2 gap-3">
      <Champ libelle={t('selecteur.structure')}>
        <select className={classeSaisie} value={structure} onChange={(e) => onChange({ structure: e.target.value, unite: '' })}>
          <option value="">{t('selecteur.choisir')}</option>
          <option value={TOUT_IDEF}>{t('selecteur.toutIdef')}</option>
          {organigramme.map((s) => (
            <option key={s.id} value={s.id}>{s.nom}</option>
          ))}
        </select>
      </Champ>
      <Champ libelle={t('selecteur.unite')}>
        <select
          className={classeSaisie}
          value={structure === TOUT_IDEF ? '' : unite}
          disabled={!structureChoisie}
          onChange={(e) => onChange({ structure, unite: e.target.value })}
        >
          <option value="">{structure === TOUT_IDEF ? t('selecteur.toutesUnites') : t('selecteur.choisir')}</option>
          {structureChoisie?.unites.map((u) => (
            <option key={u.id} value={u.id}>{u.nom}</option>
          ))}
        </select>
      </Champ>
    </div>
  );
}

type ProprietesSelectUnite = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'> & {
  valeur: string;
  onChange: (uniteId: string) => void;
};

// Menu simple d'unité, regroupé par structure (pages d'administration).
export function SelectUnite({ valeur, onChange, ...props }: ProprietesSelectUnite) {
  const organigramme = useOrganigramme();
  return (
    <select className={classeSaisie} value={valeur} onChange={(e) => onChange(e.target.value)} {...props}>
      <option value="">{t('selecteur.choisirUnite')}</option>
      {organigramme.map((s) => (
        <optgroup key={s.id} label={s.nom}>
          {s.unites.map((u) => (
            <option key={u.id} value={u.id}>{u.nom}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
