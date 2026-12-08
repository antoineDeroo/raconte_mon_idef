import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api, messageErreur, televerser } from '../api';
import { t, tn } from '../textes';
import { estAdmin, useSessionPro } from '../session';
import { formaterDate, formaterDuree } from '../utils/dates';
import type { FicheEnfant as DonneesFiche } from '../types';
import { BarreProgression, Bouton, Entete, MessageErreur, PageEnAttente, Tag, TitreSection } from '../composants/ui';
import { IconeCamera, IconeCameraBarree, IconeCrayon, IconeLivre, IconePlus } from '../composants/Icones';

function Parcours({ fiche }: { fiche: DonneesFiche }) {
  const etapes = [
    { cle: 'arrivee', date: fiche.date_arrivee, libelle: t('ficheEnfant.arrivee') },
    ...fiche.parcours.map((p) => ({
      cle: `u${p.id}`,
      date: p.date_debut,
      libelle: t('ficheEnfant.uniteParcours', { unite: p.unite, structure: p.structure }),
    })),
    ...(fiche.date_depart ? [{ cle: 'depart', date: fiche.date_depart, libelle: t('ficheEnfant.depart') }] : []),
  ];
  return (
    <ol className="relative ml-3 space-y-5 border-l-2 border-primaire-clair pl-6">
      {etapes.map((e) => (
        <li key={e.cle} className="relative">
          <span className="absolute top-1 -left-[33px] size-4 rounded-full border-4 border-white bg-primaire shadow" />
          <p className="text-xs font-medium text-primaire">{formaterDate(e.date)}</p>
          <p className="text-sm font-semibold text-stone-800">{e.libelle}</p>
        </li>
      ))}
    </ol>
  );
}

export default function FicheEnfant() {
  const { sejourId } = useParams();
  const session = useSessionPro();
  const naviguer = useNavigate();
  const [fiche, setFiche] = useState<DonneesFiche | null>(null);
  const [erreur, setErreur] = useState('');
  const [progression, setProgression] = useState<number | null>(null);
  const entreeAlbum = useRef<HTMLInputElement>(null);
  const entreePhoto = useRef<HTMLInputElement>(null);

  const charger = useCallback(() => {
    api<DonneesFiche>(`/sejours/${sejourId}`).then(setFiche).catch((e) => setErreur(messageErreur(e)));
  }, [sejourId]);
  useEffect(charger, [charger]);

  const envoyer = async (chemin: string, champ: string, fichiers: File[]) => {
    const formulaire = new FormData();
    fichiers.forEach((f) => formulaire.append(champ, f));
    setErreur('');
    setProgression(0);
    try {
      await televerser(chemin, formulaire, setProgression);
      charger();
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setProgression(null);
    }
  };

  if (!fiche) return <PageEnAttente titre={t('ficheEnfant.titre')} erreur={erreur} />;

  const basculerDroitImage = async () => {
    if (!window.confirm(t('ficheEnfant.confirmerDroitImage'))) return;
    await api(`/admin/sejours/${fiche.id}`, { methode: 'PUT', corps: { droit_image: !fiche.droit_image } });
    charger();
  };

  const nomComplet = `${fiche.prenom} ${fiche.nom}`;

  return (
    <>
      <Entete titre={t('ficheEnfant.titre')} />
      <main className="space-y-6 px-5 pt-4 pb-12">
        <div className="flex flex-col items-center gap-3 text-center">
          <button
            type="button"
            disabled={!fiche.modifiable}
            onClick={() => entreePhoto.current?.click()}
            className="group relative"
            aria-label={t('ficheEnfant.changerPhoto')}
          >
            {fiche.photo ? (
              <img src={fiche.photo} alt={nomComplet} className="size-32 rounded-full object-cover shadow-md ring-4 ring-white" />
            ) : (
              <div className="flex size-32 items-center justify-center rounded-full bg-primaire-clair text-4xl font-bold text-primaire shadow-md ring-4 ring-white">
                {fiche.prenom[0]}
                {fiche.nom[0]}
              </div>
            )}
            {fiche.modifiable && (
              <span className="absolute right-1 bottom-1 rounded-full bg-white p-2 text-stone-600 shadow">
                <IconeCamera className="size-4" />
              </span>
            )}
          </button>
          <input
            ref={entreePhoto}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const fichier = e.target.files?.[0];
              e.target.value = '';
              if (fichier) void envoyer(`/sejours/${fiche.id}/photo`, 'fichier', [fichier]);
            }}
          />
          <div>
            <h1 className="text-2xl font-extrabold text-stone-800">{nomComplet}</h1>
            <p className="text-stone-500">{t('ficheEnfant.neLe', { date: formaterDate(fiche.date_naissance) })}</p>
            <p className="mt-1 text-sm text-stone-600">
              {tn('ficheEnfant.medias', fiche.nb_medias)} · {t('ficheEnfant.duree', { duree: formaterDuree(fiche.date_arrivee, fiche.date_depart) })}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Tag couleur={fiche.a_l_idef ? 'vert' : 'stone'}>
              {fiche.a_l_idef ? t('ficheEnfant.enfantIdef') : t('ficheEnfant.ancienEnfant')}
            </Tag>
            <Tag couleur={fiche.droit_image ? 'secondaire' : 'rouge'} onClick={estAdmin(session) ? basculerDroitImage : undefined}>
              {fiche.droit_image ? <IconeCamera className="size-3.5" /> : <IconeCameraBarree className="size-3.5" />}
              {fiche.droit_image ? t('ficheEnfant.droitImage') : t('ficheEnfant.pasDroitImage')}
            </Tag>
          </div>
        </div>

        {fiche.verrouille && (
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {fiche.modifiable ? t('ficheEnfant.verrouilleAdmin') : t('ficheEnfant.verrouille')}
          </p>
        )}
        <MessageErreur>{erreur}</MessageErreur>
        {progression !== null && <BarreProgression valeur={progression} />}

        <div className="grid gap-3">
          <Bouton disabled={!fiche.modifiable} onClick={() => void naviguer(`/souvenirs/nouveau?sejour=${fiche.id}`)}>
            <IconePlus />
            {t('ficheEnfant.ajouterSouvenir')}
          </Bouton>
          <Bouton variante="secondaire" onClick={() => void naviguer(`/album/${fiche.id}`)}>
            <IconeLivre />
            {t('ficheEnfant.voirAlbum')}
          </Bouton>
          {fiche.album_vie_id ? (
            <Bouton variante="contour" onClick={() => void naviguer(`/souvenirs/${fiche.album_vie_id}`)}>
              <IconeCrayon />
              {t('ficheEnfant.modifierAlbumVie')}
            </Bouton>
          ) : (
            <Bouton variante="contour" disabled={!fiche.modifiable || progression !== null} onClick={() => entreeAlbum.current?.click()}>
              <IconeCamera />
              {t('ficheEnfant.scannerAlbumVie')}
            </Bouton>
          )}
          {/* Sans attribut "capture" : le téléphone propose l'appareil photo ou la galerie. */}
          <input
            ref={entreeAlbum}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              const fichiers = [...(e.target.files || [])];
              e.target.value = '';
              if (fichiers.length) void envoyer(`/sejours/${fiche.id}/album-vie`, 'fichiers', fichiers);
            }}
          />
          <Bouton variante="contour" disabled={!fiche.modifiable} onClick={() => void naviguer(`/enfants/${fiche.id}/premier-souvenir`)}>
            <IconeCrayon />
            {fiche.premier_souvenir_id ? t('ficheEnfant.modifierPremier') : t('ficheEnfant.raconterPremier')}
          </Bouton>
        </div>

        <section className="space-y-4">
          <TitreSection>{t('ficheEnfant.parcours')}</TitreSection>
          <Parcours fiche={fiche} />
        </section>
      </main>
    </>
  );
}
