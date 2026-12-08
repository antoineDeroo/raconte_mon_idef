import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api, messageErreur } from '../api';
import { t } from '../textes';
import { estAdmin, useSessionPro } from '../session';
import { formaterPeriode } from '../utils/dates';
import type { ResultatEnfant, ResultatsRecherche } from '../types';
import SelecteurStructureUnite, { TOUT_IDEF } from '../composants/SelecteurStructureUnite';
import { Bouton, BoutonDeconnexion, Champ, MessageErreur, Saisie, Tag, TitreSection } from '../composants/ui';
import { ResumeSouvenir } from '../composants/CarteSouvenir';
import { IconeChevron, IconePlus, IconeReglages } from '../composants/Icones';

function ResumeEnfant({ enfant }: { enfant: ResultatEnfant }) {
  return (
    <Link to={`/enfants/${enfant.id}`} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-100 hover:ring-primaire/40">
      {enfant.photo ? (
        <img src={enfant.photo} alt="" className="size-14 rounded-full object-cover" />
      ) : (
        <div className="flex size-14 items-center justify-center rounded-full bg-primaire-clair text-lg font-bold text-primaire">
          {enfant.prenom[0]}
          {enfant.nom[0]}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-stone-800">
          {enfant.prenom} {enfant.nom}
        </p>
        <p className="text-xs text-stone-500">{formaterPeriode(enfant.date_arrivee, enfant.date_depart)}</p>
        {enfant.unite && <Tag couleur="secondaire">{enfant.unite}</Tag>}
      </div>
      <IconeChevron className="text-stone-300" />
    </Link>
  );
}

interface Criteres {
  structure: string;
  unite: string;
  nom: string;
  debut: string;
  fin: string;
}

export default function AccueilPro() {
  const session = useSessionPro();
  const naviguer = useNavigate();
  // Les critères sont gardés dans l'URL : un retour arrière retrouve les résultats.
  const [parametres, setParametres] = useSearchParams();
  const [criteres, setCriteres] = useState<Criteres>({
    structure: parametres.get('structure') || '',
    unite: parametres.get('unite') || '',
    nom: parametres.get('nom') || '',
    debut: parametres.get('debut') || '',
    fin: parametres.get('fin') || '',
  });
  const [resultats, setResultats] = useState<ResultatsRecherche | null>(null);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(false);

  const modifier = (changement: Partial<Criteres>) => setCriteres((c) => ({ ...c, ...changement }));
  const rechercheParNom = criteres.nom.trim().length > 0;

  useEffect(() => {
    if (!parametres.toString()) return;
    setChargement(true);
    setErreur('');
    api<ResultatsRecherche>(`/recherche?${parametres}`)
      .then(setResultats)
      .catch((e) => setErreur(messageErreur(e)))
      .finally(() => setChargement(false));
  }, [parametres]);

  const rechercher = (e: FormEvent) => {
    e.preventDefault();
    if (!rechercheParNom) {
      const uniteOk = criteres.structure === TOUT_IDEF || criteres.unite;
      if (!uniteOk || !criteres.debut || !criteres.fin) {
        setErreur(t('accueilPro.criteresIncomplets'));
        return;
      }
    }
    const p = new URLSearchParams();
    Object.entries(criteres).forEach(([cle, valeur]) => valeur && p.set(cle, valeur.trim()));
    setParametres(p, { replace: true });
  };

  return (
    <main className="space-y-6 px-5 pt-3 pb-12">
      <div className="flex items-center justify-end gap-1">
        {estAdmin(session) && (
          <Link to="/admin" className="flex items-center gap-1 rounded-2xl px-3 py-2 text-sm font-semibold text-stone-600 hover:bg-stone-100">
            <IconeReglages />
            {t('accueilPro.administration')}
          </Link>
        )}
        <BoutonDeconnexion />
      </div>

      <div>
        <h1 className="text-3xl font-extrabold text-stone-800">{t('accueilPro.bonjour', { prenom: session.prenom })}</h1>
        <p className="mt-1 text-lg text-stone-500">{t('accueilPro.question')}</p>
      </div>

      <button
        type="button"
        onClick={() => void naviguer('/souvenirs/nouveau')}
        className="flex w-full items-center gap-4 rounded-3xl bg-primaire p-5 text-left text-white shadow-lg shadow-primaire/30 transition hover:bg-primaire-fonce"
      >
        <span className="flex size-12 items-center justify-center rounded-2xl bg-white/20">
          <IconePlus className="size-7" />
        </span>
        <span className="text-lg font-bold">{t('accueilPro.raconter')}</span>
      </button>

      <form onSubmit={rechercher} className="space-y-4 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-stone-100">
        <TitreSection>{t('accueilPro.rechercher')}</TitreSection>
        <SelecteurStructureUnite structure={criteres.structure} unite={criteres.unite} onChange={modifier} />
        <Champ libelle={t('accueilPro.nomEnfant')} aide={t('accueilPro.aideNom')}>
          <Saisie value={criteres.nom} onChange={(e) => modifier({ nom: e.target.value })} />
        </Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ libelle={t('accueilPro.debut')}>
            <Saisie type="date" value={criteres.debut} onChange={(e) => modifier({ debut: e.target.value })} />
          </Champ>
          <Champ libelle={t('accueilPro.fin')}>
            <Saisie type="date" value={criteres.fin} onChange={(e) => modifier({ fin: e.target.value })} />
          </Champ>
        </div>
        <MessageErreur>{erreur}</MessageErreur>
        <Bouton type="submit" className="w-full" disabled={chargement}>
          {t('accueilPro.boutonRechercher')}
        </Bouton>
      </form>

      {resultats && (
        <section className="space-y-3">
          <TitreSection compteur={resultats.resultats.length}>
            {resultats.type === 'enfants' ? t('accueilPro.resultatsEnfants') : t('accueilPro.resultatsSouvenirs')}
          </TitreSection>
          {resultats.resultats.length === 0 && <p className="text-sm text-stone-500">{t('accueilPro.aucunResultat')}</p>}
          {resultats.type === 'enfants'
            ? resultats.resultats.map((e) => <ResumeEnfant key={e.id} enfant={e} />)
            : resultats.resultats.map((s) => <ResumeSouvenir key={s.id} souvenir={s} />)}
        </section>
      )}
    </main>
  );
}
