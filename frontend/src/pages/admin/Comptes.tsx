// Comptes professionnels : création, rôle, unités, droit à l'image, mot de passe.
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, messageErreur } from '../../api';
import { t } from '../../textes';
import { useSessionPro } from '../../session';
import { useOrganigramme } from '../../utils/organigramme';
import type { CompteProfessionnel, Role } from '../../types';
import { Bouton, Champ, MessageErreur, Saisie, Tag, classeSaisie } from '../../composants/ui';
import { IconeCameraBarree } from '../../composants/Icones';

interface Valeurs {
  identifiant: string;
  prenom: string;
  nom: string;
  mot_de_passe: string;
  role: Role;
  droit_image: boolean;
  actif: boolean;
  unite_ids: number[];
}

function Formulaire({ compte, onTermine }: { compte?: CompteProfessionnel; onTermine: () => void }) {
  const session = useSessionPro();
  const organigramme = useOrganigramme();
  const creation = !compte;
  const [valeurs, setValeurs] = useState<Valeurs>({
    identifiant: compte?.identifiant || '',
    prenom: compte?.prenom || '',
    nom: compte?.nom || '',
    mot_de_passe: '',
    role: compte?.role || 'encadrant',
    droit_image: compte?.droit_image ?? true,
    actif: compte?.actif ?? true,
    unite_ids: compte?.unite_ids || [],
  });
  const [erreur, setErreur] = useState('');
  const modifier = (c: Partial<Valeurs>) => setValeurs((v) => ({ ...v, ...c }));
  const roles: Role[] = ['encadrant', 'admin', ...(session.role === 'superadmin' ? (['superadmin'] as const) : [])];

  const enregistrer = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const corps: Partial<Valeurs> = { ...valeurs };
      if (!creation && !corps.mot_de_passe) delete corps.mot_de_passe;
      if (compte) await api(`/admin/professionnels/${compte.id}`, { methode: 'PUT', corps });
      else await api('/admin/professionnels', { methode: 'POST', corps });
      onTermine();
    } catch (err) {
      setErreur(messageErreur(err));
    }
  };

  const basculerUnite = (id: number) =>
    modifier({ unite_ids: valeurs.unite_ids.includes(id) ? valeurs.unite_ids.filter((u) => u !== id) : [...valeurs.unite_ids, id] });

  return (
    <form onSubmit={enregistrer} className="space-y-3 rounded-2xl bg-stone-50 p-3">
      {creation && (
        <Champ libelle={t('admin.comptes.identifiant')}>
          <Saisie value={valeurs.identifiant} onChange={(e) => modifier({ identifiant: e.target.value })} required />
        </Champ>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Champ libelle={t('admin.prenom')}>
          <Saisie value={valeurs.prenom} onChange={(e) => modifier({ prenom: e.target.value })} required />
        </Champ>
        <Champ libelle={t('admin.nom')}>
          <Saisie value={valeurs.nom} onChange={(e) => modifier({ nom: e.target.value })} required />
        </Champ>
      </div>
      <Champ libelle={creation ? t('admin.comptes.motDePasse') : t('admin.comptes.nouveauMotDePasse')} aide={t('admin.comptes.aideMotDePasse')}>
        <Saisie
          type="password"
          value={valeurs.mot_de_passe}
          onChange={(e) => modifier({ mot_de_passe: e.target.value })}
          required={creation}
          autoComplete="new-password"
        />
      </Champ>
      <Champ libelle={t('admin.comptes.role')}>
        <select className={classeSaisie} value={valeurs.role} onChange={(e) => modifier({ role: e.target.value as Role })}>
          {roles.map((r) => (
            <option key={r} value={r}>{t(`roles.${r}`)}</option>
          ))}
        </select>
      </Champ>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-primaire" checked={valeurs.droit_image} onChange={(e) => modifier({ droit_image: e.target.checked })} />
        {t('admin.droitImage')}
      </label>
      {!creation && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-primaire" checked={valeurs.actif} onChange={(e) => modifier({ actif: e.target.checked })} />
          {t('admin.comptes.actif')}
        </label>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer font-medium text-stone-700">{t('admin.comptes.unites', { n: valeurs.unite_ids.length })}</summary>
        <div className="mt-2 space-y-2">
          {organigramme.map((s) => (
            <fieldset key={s.id}>
              <legend className="text-xs font-semibold text-stone-500 uppercase">{s.nom}</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {s.unites.map((u) => (
                  <label key={u.id} className="flex items-center gap-1">
                    <input type="checkbox" className="accent-primaire" checked={valeurs.unite_ids.includes(u.id)} onChange={() => basculerUnite(u.id)} />
                    {u.nom}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </details>
      <MessageErreur>{erreur}</MessageErreur>
      <div className="grid grid-cols-2 gap-2">
        <Bouton variante="contour" onClick={onTermine}>{t('commun.annuler')}</Bouton>
        <Bouton type="submit">{t('commun.enregistrer')}</Bouton>
      </div>
    </form>
  );
}

export default function Comptes() {
  const [q, setQ] = useState('');
  const [comptes, setComptes] = useState<CompteProfessionnel[]>([]);
  const [ouvert, setOuvert] = useState<number | 'nouveau' | null>(null);
  const [erreur, setErreur] = useState('');

  const charger = useCallback(() => {
    api<CompteProfessionnel[]>(`/admin/professionnels?q=${encodeURIComponent(q)}`)
      .then(setComptes)
      .catch((e) => setErreur(messageErreur(e)));
  }, [q]);
  useEffect(() => {
    const minuteur = setTimeout(charger, 250);
    return () => clearTimeout(minuteur);
  }, [charger]);

  const terminer = () => {
    setOuvert(null);
    charger();
  };

  return (
    <div className="space-y-4">
      {ouvert === 'nouveau' ? (
        <Formulaire onTermine={terminer} />
      ) : (
        <Bouton className="w-full" onClick={() => setOuvert('nouveau')}>{t('admin.comptes.creer')}</Bouton>
      )}
      <Saisie value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('admin.rechercher')} />
      <MessageErreur>{erreur}</MessageErreur>
      <ul className="space-y-2">
        {comptes.map((c) => (
          <li key={c.id} className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-stone-100">
            <button type="button" className="flex w-full items-center gap-2 text-left" onClick={() => setOuvert(ouvert === c.id ? null : c.id)}>
              <div className="min-w-0 flex-1">
                <p className={`font-semibold ${c.actif ? 'text-stone-800' : 'text-stone-400 line-through'}`}>{c.prenom} {c.nom}</p>
                <p className="text-xs text-stone-500">{c.identifiant}</p>
              </div>
              {!c.droit_image && <IconeCameraBarree className="size-4 text-red-500" />}
              {!c.a_mot_de_passe && <Tag couleur="rouge">{t('admin.comptes.sansMotDePasse')}</Tag>}
              <Tag couleur={c.role === 'encadrant' ? 'stone' : 'primaire'}>{t(`roles.${c.role}`)}</Tag>
            </button>
            {ouvert === c.id && <Formulaire compte={c} onTermine={terminer} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
