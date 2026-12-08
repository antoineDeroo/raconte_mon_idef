// Album numérique d'un enfant : la page qu'il voit en se connectant.
// Aussi accessible aux professionnels via "Voir l'album numérique".
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { api, messageErreur } from '../api';
import { t } from '../textes';
import { useSessionConnectee } from '../session';
import { formaterPeriode } from '../utils/dates';
import type { Album as DonneesAlbum, Souvenir } from '../types';
import { BoutonDeconnexion, Chargement, Entete, MessageErreur, TitreSection } from '../composants/ui';
import { CarteSouvenir } from '../composants/CarteSouvenir';

function PremierSouvenir({ souvenir }: { souvenir: Souvenir | null }) {
  if (!souvenir) {
    return <p className="rounded-3xl bg-white p-4 text-sm text-stone-500 ring-1 ring-stone-100">{t('album.premierAbsent')}</p>;
  }
  const encadrant = souvenir.encadrants[0];
  return (
    <article className="space-y-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-stone-100">
      {souvenir.plan && <img src={souvenir.plan.url} alt={t('premier.plan')} className="w-full rounded-2xl bg-stone-100" />}
      {encadrant && (
        <p className="font-medium text-stone-800">{t('album.phrasePremier', { encadrant: `${encadrant.prenom} ${encadrant.nom}` })}</p>
      )}
      {souvenir.description && <p className="text-sm whitespace-pre-line text-stone-700">{souvenir.description}</p>}
    </article>
  );
}

function Section({ titre, souvenirs, estPro }: { titre: string; souvenirs: Souvenir[]; estPro: boolean }) {
  return (
    <section className="space-y-3">
      <TitreSection compteur={souvenirs.length}>{titre}</TitreSection>
      {souvenirs.length === 0 && <p className="text-sm text-stone-500">{t('album.aucunSouvenir')}</p>}
      {souvenirs.map((s) => (
        <CarteSouvenir key={s.id} souvenir={s} lien={estPro ? `/souvenirs/${s.id}` : undefined} />
      ))}
    </section>
  );
}

export default function Album() {
  const { sejourId } = useParams();
  const session = useSessionConnectee();
  const [album, setAlbum] = useState<DonneesAlbum | null>(null);
  const [erreur, setErreur] = useState('');
  const estPro = session.type === 'pro';
  const plusieursFiches = session.type === 'enfant' && session.fiches.length > 1;

  useEffect(() => {
    api<DonneesAlbum>(`/sejours/${sejourId}/album`).then(setAlbum).catch((e) => setErreur(messageErreur(e)));
  }, [sejourId]);

  const entete =
    estPro || plusieursFiches ? (
      <Entete titre={t('album.titre')} retour={estPro ? undefined : '/fiches'} droite={!estPro && <BoutonDeconnexion />} />
    ) : (
      <div className="flex justify-end px-3 pt-3">
        <BoutonDeconnexion />
      </div>
    );

  if (!album) {
    return (
      <>
        {entete}
        {erreur ? <div className="p-5"><MessageErreur>{erreur}</MessageErreur></div> : <Chargement />}
      </>
    );
  }

  return (
    <>
      {entete}
      <main className="space-y-8 px-4 pt-2 pb-12">
        <div className="px-1">
          <h1 className="text-2xl font-extrabold text-stone-800">{t('album.bonjour', { prenom: album.sejour.prenom })}</h1>
          <p className="text-sm text-stone-500">{formaterPeriode(album.sejour.date_arrivee, album.sejour.date_depart)}</p>
        </div>

        <section className="space-y-3">
          <TitreSection>{t('album.monPremierSouvenir')}</TitreSection>
          <PremierSouvenir souvenir={album.premier} />
        </section>

        <Section titre={t('album.mesSouvenirs')} souvenirs={album.personnels} estPro={estPro} />

        <p className="py-2 text-center text-xl font-bold text-primaire italic">{t('album.pendantCeTemps')}</p>

        <Section titre={t('album.souvenirsGroupe')} souvenirs={album.groupe} estPro={estPro} />
        <Section titre={t('album.souvenirsIdef')} souvenirs={album.idef} estPro={estPro} />
      </main>
    </>
  );
}
