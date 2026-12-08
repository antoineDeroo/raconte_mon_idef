import { useCallback, useEffect, useState } from 'react';
import { api, messageErreur } from '../../api';
import { t } from '../../textes';
import { useSessionPro } from '../../session';
import { formaterDate } from '../../utils/dates';
import type { MediaCorbeille } from '../../types';
import { titreSouvenir } from '../../composants/CarteSouvenir';
import { Miniature } from '../../composants/Medias';
import { Bouton, MessageErreur } from '../../composants/ui';

export default function Corbeille() {
  const session = useSessionPro();
  const [medias, setMedias] = useState<MediaCorbeille[] | null>(null);
  const [erreur, setErreur] = useState('');

  const charger = useCallback(() => {
    api<MediaCorbeille[]>('/admin/corbeille').then(setMedias).catch((e) => setErreur(messageErreur(e)));
  }, []);
  useEffect(charger, [charger]);

  const action = async (chemin: string, methode: 'POST' | 'DELETE') => {
    try {
      await api(chemin, { methode });
    } catch (e) {
      setErreur(messageErreur(e));
    }
    charger();
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-stone-500">{t('admin.corbeille.explication')}</p>
      <MessageErreur>{erreur}</MessageErreur>
      {medias?.length === 0 && <p className="text-sm text-stone-500">{t('admin.corbeille.vide')}</p>}
      <ul className="space-y-2">
        {medias?.map((m) => (
          <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-stone-100">
            <Miniature media={m} />
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate font-semibold text-stone-800">{m.titre || m.nom_original}</p>
              <p className="truncate text-xs text-stone-500">{titreSouvenir({ type: m.souvenir_type, titre: m.souvenir_titre })}</p>
              <p className="text-xs text-stone-500">
                {t('admin.corbeille.supprimeLe', { date: formaterDate(m.supprime_le), par: m.supprime_par || '?' })}
              </p>
              <p className="text-xs text-red-600">{t('admin.corbeille.definitifLe', { date: formaterDate(m.suppression_definitive_le) })}</p>
            </div>
            <div className="flex flex-col gap-1">
              <Bouton variante="secondaire" className="px-3 py-2" onClick={() => action(`/admin/corbeille/${m.id}/restaurer`, 'POST')}>
                {t('admin.corbeille.restaurer')}
              </Bouton>
              {session.role === 'superadmin' && (
                <Bouton
                  variante="danger"
                  className="px-3 py-2"
                  onClick={() => window.confirm(t('admin.confirmerSuppression')) && action(`/admin/corbeille/${m.id}`, 'DELETE')}
                >
                  {t('commun.supprimer')}
                </Bouton>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
