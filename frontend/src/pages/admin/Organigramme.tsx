// Édition de l'organigramme : structures et unités.
import { useCallback, useEffect, useState } from 'react';
import { api, messageErreur } from '../../api';
import { t } from '../../textes';
import { invaliderOrganigramme } from '../../utils/organigramme';
import type { Structure } from '../../types';
import { Bouton, MessageErreur, Saisie } from '../../composants/ui';
import { IconeCorbeille, IconePlus } from '../../composants/Icones';

// Champ renommable : enregistré quand on quitte le champ.
function NomModifiable({ valeur, onEnregistrer }: { valeur: string; onEnregistrer: (nom: string) => void }) {
  const [nom, setNom] = useState(valeur);
  useEffect(() => setNom(valeur), [valeur]);
  return (
    <input
      value={nom}
      onChange={(e) => setNom(e.target.value)}
      onBlur={() => nom.trim() && nom !== valeur && onEnregistrer(nom.trim())}
      className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 hover:border-stone-200 focus:border-primaire focus:bg-white focus:outline-none"
    />
  );
}

function Ajout({ placeholder, onAjouter }: { placeholder: string; onAjouter: (nom: string) => Promise<void> }) {
  const [nom, setNom] = useState('');
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (nom.trim()) void onAjouter(nom.trim()).then(() => setNom(''));
      }}
    >
      <Saisie value={nom} onChange={(e) => setNom(e.target.value)} placeholder={placeholder} />
      <Bouton type="submit" variante="secondaire" aria-label={t('commun.ajouter')}>
        <IconePlus />
      </Bouton>
    </form>
  );
}

export default function Organigramme() {
  const [structures, setStructures] = useState<Structure[]>([]);
  const [erreur, setErreur] = useState('');

  const charger = useCallback(() => {
    invaliderOrganigramme();
    api<Structure[]>('/organigramme').then(setStructures).catch((e) => setErreur(messageErreur(e)));
  }, []);
  useEffect(charger, [charger]);

  const action = async (chemin: string, methode: 'POST' | 'PUT' | 'DELETE', corps?: unknown) => {
    setErreur('');
    try {
      await api(chemin, { methode, corps });
    } catch (e) {
      setErreur(messageErreur(e));
    }
    charger();
  };
  const supprimer = (chemin: string) => {
    if (window.confirm(t('admin.confirmerSuppression'))) void action(chemin, 'DELETE');
  };

  return (
    <div className="space-y-4">
      <MessageErreur>{erreur}</MessageErreur>
      {structures.map((s) => (
        <section key={s.id} className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-stone-100">
          <div className="flex items-center gap-2 font-bold">
            <NomModifiable valeur={s.nom} onEnregistrer={(nom) => action(`/organigramme/structures/${s.id}`, 'PUT', { nom })} />
            <button type="button" onClick={() => supprimer(`/organigramme/structures/${s.id}`)} className="rounded-full p-2 text-red-500 hover:bg-red-50" aria-label={t('commun.supprimer')}>
              <IconeCorbeille className="size-4" />
            </button>
          </div>
          <ul className="space-y-1 pl-3">
            {s.unites.map((u) => (
              <li key={u.id} className="flex items-center gap-2 text-sm">
                <NomModifiable valeur={u.nom} onEnregistrer={(nom) => action(`/organigramme/unites/${u.id}`, 'PUT', { nom })} />
                <button type="button" onClick={() => supprimer(`/organigramme/unites/${u.id}`)} className="rounded-full p-2 text-red-500 hover:bg-red-50" aria-label={t('commun.supprimer')}>
                  <IconeCorbeille className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <Ajout placeholder={t('admin.nouvelleUnite')} onAjouter={(nom) => action('/organigramme/unites', 'POST', { nom, structure_id: s.id })} />
        </section>
      ))}
      <Ajout placeholder={t('admin.nouvelleStructure')} onAjouter={(nom) => action('/organigramme/structures', 'POST', { nom })} />
    </div>
  );
}
