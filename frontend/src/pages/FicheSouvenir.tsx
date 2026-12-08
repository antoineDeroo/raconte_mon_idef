import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api, messageErreur, televerser } from '../api';
import { t } from '../textes';
import { formaterDate } from '../utils/dates';
import type { Media, Souvenir } from '../types';
import { titreSouvenir } from '../composants/CarteSouvenir';
import { LecteurMedia, ListeMedias, Miniature, ZoneAjoutMedias } from '../composants/Medias';
import { BarreProgression, Bouton, Champ, Entete, MessageErreur, PageEnAttente, Saisie, Tag, TitreSection, ZoneTexte } from '../composants/ui';
import { IconeCameraBarree, IconeCorbeille, IconeCrayon } from '../composants/Icones';

function Edition({ souvenir, onTermine }: { souvenir: Souvenir; onTermine: () => void }) {
  const naviguer = useNavigate();
  const [titre, setTitre] = useState(souvenir.titre || '');
  const [description, setDescription] = useState(souvenir.description || '');
  const [medias, setMedias] = useState<Media[]>(souvenir.medias);
  const [erreur, setErreur] = useState('');
  const titreModifiable = souvenir.type === 'groupe' || souvenir.type === 'idef';

  const modifierMedia = (id: number, changement: Partial<Media>) =>
    setMedias((ms) => ms.map((m) => (m.id === id ? { ...m, ...changement } : m)));

  const supprimer = async (id: number) => {
    if (!window.confirm(t('ficheSouvenir.confirmerSuppression'))) return;
    try {
      await api(`/medias/${id}`, { methode: 'DELETE' });
      setMedias((ms) => ms.filter((m) => m.id !== id));
    } catch (e) {
      setErreur(messageErreur(e));
    }
  };

  const enregistrer = async () => {
    if (titreModifiable && !titre.trim()) {
      setErreur(t('erreurs.titre_requis'));
      return false;
    }
    try {
      await api(`/souvenirs/${souvenir.id}`, {
        methode: 'PUT',
        corps: { titre, description, medias: medias.map((m) => ({ id: m.id, titre: m.titre, description: m.description })) },
      });
      return true;
    } catch (e) {
      setErreur(messageErreur(e));
      return false;
    }
  };

  // Les textes en cours de saisie sont enregistrés avant de partir retoucher une photo.
  const retoucher = async (mediaId: number) => {
    if (await enregistrer()) void naviguer(`/souvenirs/${souvenir.id}/medias/${mediaId}/retouches`);
  };

  return (
    <main className="space-y-5 px-5 pt-4 pb-12">
      {titreModifiable && (
        <Champ libelle={t('creation.titre')}>
          <Saisie value={titre} onChange={(e) => setTitre(e.target.value)} />
        </Champ>
      )}
      <Champ libelle={t('creation.description')}>
        <ZoneTexte value={description} onChange={(e) => setDescription(e.target.value)} />
      </Champ>
      <TitreSection compteur={medias.length}>{t('ficheSouvenir.lesSouvenirs')}</TitreSection>
      <ul className="space-y-4">
        {medias.map((m) => (
          <li key={m.id} className="space-y-2">
            <div className="flex gap-3">
              <Miniature media={m} className="size-20 shrink-0" />
              <div className="flex-1 space-y-2">
                <Saisie value={m.titre || ''} placeholder={t('creation.titreMedia')} onChange={(e) => modifierMedia(m.id, { titre: e.target.value })} />
                <Saisie
                  value={m.description || ''}
                  placeholder={t('creation.descriptionMedia')}
                  onChange={(e) => modifierMedia(m.id, { description: e.target.value })}
                />
              </div>
              <button type="button" onClick={() => supprimer(m.id)} className="self-start rounded-full p-2 text-red-500 hover:bg-red-50" aria-label={t('commun.supprimer')}>
                <IconeCorbeille />
              </button>
            </div>
            {m.type === 'image' && (
              <button type="button" onClick={() => retoucher(m.id)} className="flex items-center gap-1 text-sm font-semibold text-secondaire">
                <IconeCrayon className="size-4" />
                {t('ficheSouvenir.retoucher')}
              </button>
            )}
          </li>
        ))}
      </ul>
      <MessageErreur>{erreur}</MessageErreur>
      <div className="grid grid-cols-2 gap-3">
        <Bouton variante="contour" onClick={onTermine}>{t('commun.annuler')}</Bouton>
        <Bouton onClick={async () => (await enregistrer()) && onTermine()}>{t('commun.enregistrer')}</Bouton>
      </div>
    </main>
  );
}

interface Envoi {
  index: number;
  total: number;
  progression: number;
}

export default function FicheSouvenir() {
  const { id } = useParams();
  const [souvenir, setSouvenir] = useState<Souvenir | null>(null);
  const [edition, setEdition] = useState(false);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState<Envoi | null>(null);

  const charger = useCallback(() => {
    api<Souvenir>(`/souvenirs/${id}`).then(setSouvenir).catch((e) => setErreur(messageErreur(e)));
  }, [id]);
  useEffect(charger, [charger]);

  const ajouterMedias = async (fichiers: File[]) => {
    setErreur('');
    try {
      for (const [i, fichier] of fichiers.entries()) {
        setEnvoi({ index: i + 1, total: fichiers.length, progression: 0 });
        const formulaire = new FormData();
        formulaire.append('fichier', fichier);
        await televerser(`/souvenirs/${id}/medias`, formulaire, (p) => setEnvoi((e) => e && { ...e, progression: p }));
      }
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnvoi(null);
      charger();
    }
  };

  if (!souvenir) return <PageEnAttente titre={t('ficheSouvenir.titre')} erreur={erreur} />;

  if (edition) {
    return (
      <>
        <Entete titre={t('ficheSouvenir.modifier')} retour={() => setEdition(false)} />
        <Edition
          souvenir={souvenir}
          onTermine={() => {
            setEdition(false);
            charger();
          }}
        />
      </>
    );
  }

  const photo = souvenir.medias.find((m) => m.type === 'image');
  return (
    <>
      <Entete
        titre={t('ficheSouvenir.titre')}
        droite={
          <Bouton variante="secondaire" className="px-3 py-2" onClick={() => setEdition(true)}>
            <IconeCrayon className="size-4" />
            {t('ficheSouvenir.modifier')}
          </Bouton>
        }
      />
      <main className="space-y-5 px-5 pt-4 pb-12">
        <h1 className="text-2xl font-extrabold text-stone-800">{titreSouvenir(souvenir)}</h1>
        {photo && <LecteurMedia media={photo} className="max-h-96" />}
        <p className="text-sm font-semibold text-primaire">{formaterDate(souvenir.date)}</p>

        {souvenir.encadrants.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{t('ficheSouvenir.encadrants')}</p>
            <div className="flex flex-wrap gap-2">
              {souvenir.encadrants.map((e) => (
                <Tag key={e.id} couleur="secondaire">
                  {e.prenom} {e.nom}
                  {!e.droit_image && <IconeCameraBarree className="size-3.5" />}
                </Tag>
              ))}
            </div>
          </div>
        )}

        {(souvenir.unites.length > 0 || souvenir.type === 'idef') && (
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{t('ficheSouvenir.unites')}</p>
            <div className="flex flex-wrap gap-2">
              {souvenir.type === 'idef' ? (
                <Tag couleur="primaire">{t('selecteur.toutIdef')}</Tag>
              ) : (
                souvenir.unites.map((u) => <Tag key={u.id}>{u.nom}</Tag>)
              )}
            </div>
          </div>
        )}

        {souvenir.enfants && souvenir.enfants.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{t('ficheSouvenir.enfants')}</p>
            <div className="flex flex-wrap gap-2">
              {souvenir.enfants.map((e) => (
                <Tag key={e.sejour_id}>
                  {e.prenom} {e.nom}
                  {!e.droit_image && <IconeCameraBarree className="size-3.5 text-red-500" />}
                </Tag>
              ))}
            </div>
          </div>
        )}

        {souvenir.plan && <img src={souvenir.plan.url} alt={t('premier.plan')} className="w-full rounded-2xl" />}
        {souvenir.description && <p className="whitespace-pre-line text-stone-700">{souvenir.description}</p>}

        <TitreSection compteur={souvenir.medias.length}>{t('ficheSouvenir.lesSouvenirs')}</TitreSection>
        <ListeMedias medias={souvenir.medias} />

        <MessageErreur>{erreur}</MessageErreur>
        {envoi ? (
          <div className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-stone-100">
            <p className="text-sm text-stone-600">{t('creation.envoiEnCours', { index: envoi.index, total: envoi.total })}</p>
            <BarreProgression valeur={envoi.progression} />
          </div>
        ) : (
          <ZoneAjoutMedias onFichiers={ajouterMedias} />
        )}
      </main>
    </>
  );
}
