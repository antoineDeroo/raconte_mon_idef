// Formulaire "Créer / modifier le premier souvenir" d'un enfant.
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api, messageErreur, televerser } from '../api';
import { t } from '../textes';
import type { Encadrant, Plan, Souvenir } from '../types';
import RechercheEncadrants from '../composants/RechercheEncadrants';
import { Bouton, Champ, Entete, MessageErreur, PageEnAttente, TitreSection, ZoneTexte } from '../composants/ui';

export default function PremierSouvenir() {
  const { sejourId } = useParams();
  const naviguer = useNavigate();
  const [pret, setPret] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [encadrants, setEncadrants] = useState<Encadrant[]>([]);
  const [description, setDescription] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const entreePlan = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.all([api<Souvenir | null>(`/sejours/${sejourId}/premier-souvenir`), api<Plan | null>('/plans/actuel')])
      .then(([existant, actuel]) => {
        // Un premier souvenir existant garde son plan ; un nouveau prend le plan actuel.
        setPlan(existant?.plan || actuel);
        setEncadrants(existant?.encadrants || []);
        setDescription(existant?.description || '');
        setPret(true);
      })
      .catch((e) => setErreur(messageErreur(e)));
  }, [sejourId]);

  // Le nouveau plan devient le plan proposé par défaut pour tous les nouveaux enfants.
  const changerPlan = async (fichier: File) => {
    const formulaire = new FormData();
    formulaire.append('fichier', fichier);
    try {
      setPlan(await televerser<Plan>('/plans', formulaire));
    } catch (e) {
      setErreur(messageErreur(e));
    }
  };

  const enregistrer = async () => {
    if (!encadrants.length) {
      setErreur(t('erreurs.encadrant_requis'));
      return;
    }
    setEnvoi(true);
    try {
      await api(`/sejours/${sejourId}/premier-souvenir`, {
        methode: 'PUT',
        corps: { encadrant_id: encadrants[0].id, description, plan_id: plan?.id ?? null },
      });
      void naviguer(`/enfants/${sejourId}`, { replace: true });
    } catch (e) {
      setErreur(messageErreur(e));
      setEnvoi(false);
    }
  };

  if (!pret) return <PageEnAttente titre={t('premier.titre')} erreur={erreur} />;

  const encadrant = encadrants[0];
  return (
    <>
      <Entete titre={t('premier.titre')} />
      <main className="space-y-6 px-5 pt-4 pb-12">
        <section className="space-y-3">
          <TitreSection>{t('premier.plan')}</TitreSection>
          {plan ? (
            <img src={plan.url} alt={t('premier.plan')} className="w-full rounded-2xl bg-stone-100" />
          ) : (
            <p className="rounded-2xl bg-stone-100 p-4 text-sm text-stone-500">{t('premier.aucunPlan')}</p>
          )}
          <Bouton variante="contour" className="w-full" onClick={() => entreePlan.current?.click()}>
            {plan ? t('premier.changerPlan') : t('premier.choisirPlan')}
          </Bouton>
          <p className="text-xs text-stone-500">{t('premier.aidePlan')}</p>
          <input
            ref={entreePlan}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const fichier = e.target.files?.[0];
              e.target.value = '';
              if (fichier) void changerPlan(fichier);
            }}
          />
        </section>

        <Champ libelle={t('premier.encadrantAccueil')}>
          <RechercheEncadrants selection={encadrants} onChange={setEncadrants} multiple={false} />
        </Champ>

        <Champ libelle={t('premier.description')}>
          <ZoneTexte value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('premier.placeholderDescription')} />
        </Champ>

        <section className="space-y-2 rounded-2xl bg-primaire-clair p-4">
          <p className="text-xs font-semibold tracking-wide text-primaire-fonce uppercase">{t('premier.apercu')}</p>
          <p className="font-medium text-stone-800">
            {t('album.phrasePremier', { encadrant: encadrant ? `${encadrant.prenom} ${encadrant.nom}` : '…' })}
          </p>
          {description && <p className="text-sm whitespace-pre-line text-stone-700">{description}</p>}
        </section>

        <MessageErreur>{erreur}</MessageErreur>
        <Bouton className="w-full" disabled={envoi} onClick={enregistrer}>
          {t('commun.enregistrer')}
        </Bouton>
      </main>
    </>
  );
}
