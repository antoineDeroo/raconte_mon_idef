// Enfants et séjours : création, identité, dates, droit à l'image, changements d'unité, liens familiaux.
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { api, messageErreur } from '../../api';
import { t } from '../../textes';
import { aujourdHui, formaterDate } from '../../utils/dates';
import { useOrganigramme } from '../../utils/organigramme';
import type { LiensFamiliaux, PersonneLiee, RoleParent, SejourAdmin } from '../../types';
import { SelectUnite } from '../../composants/SelecteurStructureUnite';
import { Bouton, Champ, MessageErreur, Saisie, Tag, classeSaisie } from '../../composants/ui';
import { IconeCorbeille, IconeCroix } from '../../composants/Icones';

type Methode = 'POST' | 'PUT' | 'DELETE';

function NouvelEnfant({ onTermine }: { onTermine: () => void }) {
  const [v, setV] = useState({
    prenom: '',
    nom: '',
    date_naissance: '',
    nom_pere: '',
    nom_mere: '',
    date_arrivee: aujourdHui(),
    unite_id: '',
    droit_image: false,
  });
  const [erreur, setErreur] = useState('');
  const modifier = (c: Partial<typeof v>) => setV((x) => ({ ...x, ...c }));
  const enregistrer = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api('/admin/enfants', { methode: 'POST', corps: v });
      onTermine();
    } catch (err) {
      setErreur(messageErreur(err));
    }
  };
  return (
    <form onSubmit={enregistrer} className="space-y-3 rounded-2xl bg-white p-3 ring-1 ring-stone-100">
      <div className="grid grid-cols-2 gap-2">
        <Champ libelle={t('admin.prenom')}><Saisie value={v.prenom} onChange={(e) => modifier({ prenom: e.target.value })} required /></Champ>
        <Champ libelle={t('admin.nom')}><Saisie value={v.nom} onChange={(e) => modifier({ nom: e.target.value })} required /></Champ>
      </div>
      <Champ libelle={t('admin.enfants.dateNaissance')}>
        <Saisie type="date" value={v.date_naissance} onChange={(e) => modifier({ date_naissance: e.target.value })} required />
      </Champ>
      <div className="grid grid-cols-2 gap-2">
        <Champ libelle={t('admin.enfants.nomPere')}>
          <Saisie value={v.nom_pere} onChange={(e) => modifier({ nom_pere: e.target.value })} placeholder={t('admin.enfants.placeholderParent')} />
        </Champ>
        <Champ libelle={t('admin.enfants.nomMere')}>
          <Saisie value={v.nom_mere} onChange={(e) => modifier({ nom_mere: e.target.value })} placeholder={t('admin.enfants.placeholderParent')} />
        </Champ>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Champ libelle={t('admin.enfants.dateArrivee')}>
          <Saisie type="date" value={v.date_arrivee} onChange={(e) => modifier({ date_arrivee: e.target.value })} required />
        </Champ>
        <Champ libelle={t('selecteur.unite')}><SelectUnite valeur={v.unite_id} onChange={(unite_id) => modifier({ unite_id })} required /></Champ>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-primaire" checked={v.droit_image} onChange={(e) => modifier({ droit_image: e.target.checked })} />
        {t('admin.droitImage')}
      </label>
      <MessageErreur>{erreur}</MessageErreur>
      <div className="grid grid-cols-2 gap-2">
        <Bouton variante="contour" onClick={onTermine}>{t('commun.annuler')}</Bouton>
        <Bouton type="submit">{t('commun.enregistrer')}</Bouton>
      </div>
    </form>
  );
}

// Sens du lien ajouté à la main, vu depuis l'enfant affiché.
type SensLien = 'mere' | 'pere' | 'enfant_mere' | 'enfant_pere';
const SENS: SensLien[] = ['mere', 'pere', 'enfant_mere', 'enfant_pere'];

function nomPersonne(p: PersonneLiee) {
  return `${p.prenom} ${p.nom} (${formaterDate(p.date_naissance)})`;
}

// Liens parent-enfant, enregistrés d'identifiant à identifiant. Les noms du père et de la mère
// ne servent qu'à proposer des suggestions, qu'un admin confirme.
function LiensFamille({ enfantId }: { enfantId: number }) {
  const [liens, setLiens] = useState<LiensFamiliaux | null>(null);
  const [q, setQ] = useState('');
  const [resultats, setResultats] = useState<SejourAdmin[]>([]);
  const [sens, setSens] = useState<SensLien>('mere');
  const [erreur, setErreur] = useState('');

  const charger = useCallback(() => {
    api<LiensFamiliaux>(`/admin/enfants/${enfantId}/liens`).then(setLiens).catch((e) => setErreur(messageErreur(e)));
  }, [enfantId]);
  useEffect(charger, [charger]);

  useEffect(() => {
    if (q.trim().length < 2) {
      setResultats([]);
      return;
    }
    const minuteur = setTimeout(() => {
      api<SejourAdmin[]>(`/admin/enfants?q=${encodeURIComponent(q)}`)
        .then((liste) => {
          // Un même enfant peut avoir plusieurs séjours : une seule ligne par enfant.
          const vus = new Set<number>([enfantId]);
          setResultats(liste.filter((s) => !vus.has(s.enfant_id) && vus.add(s.enfant_id)));
        })
        .catch(() => setResultats([]));
    }, 250);
    return () => clearTimeout(minuteur);
  }, [q, enfantId]);

  const action = async (chemin: string, methode: Methode, corps?: unknown) => {
    setErreur('');
    try {
      await api(chemin, { methode, corps });
    } catch (e) {
      setErreur(messageErreur(e));
    }
    charger();
  };

  const lier = (parentId: number, filsId: number, role: RoleParent) =>
    action('/admin/liens', 'POST', { parent_id: parentId, enfant_id: filsId, role });

  const delier = (parentId: number, filsId: number) => {
    if (window.confirm(t('admin.liens.confirmerSuppression'))) void action(`/admin/liens/${parentId}/${filsId}`, 'DELETE');
  };

  const ajouter = async (autre: SejourAdmin) => {
    if (sens === 'mere' || sens === 'pere') await lier(autre.enfant_id, enfantId, sens);
    else await lier(enfantId, autre.enfant_id, sens === 'enfant_mere' ? 'mere' : 'pere');
    setQ('');
  };

  if (!liens) return <MessageErreur>{erreur}</MessageErreur>;

  const ligne = (p: PersonneLiee, libelle: string, action: { texte: string; onClick: () => void; danger?: boolean }) => (
    <li key={`${libelle}-${p.id}`} className="flex items-center gap-2">
      <span className="min-w-0 flex-1">
        <span className="text-xs text-stone-500">{libelle} · </span>
        {nomPersonne(p)}
      </span>
      {action.danger ? (
        <button type="button" onClick={action.onClick} className="rounded-full p-1.5 text-red-500 hover:bg-red-50" aria-label={action.texte}>
          <IconeCroix className="size-4" />
        </button>
      ) : (
        <Bouton variante="secondaire" className="px-3 py-1.5" onClick={action.onClick}>{action.texte}</Bouton>
      )}
    </li>
  );

  const suggestions = liens.suggestions_parents.length + liens.suggestions_enfants.length;

  return (
    <div className="space-y-2">
      <p className="font-semibold text-stone-700">{t('admin.liens.titre')}</p>
      {liens.parents.length + liens.enfants.length === 0 && <p className="text-xs text-stone-500">{t('admin.liens.aucun')}</p>}
      <ul className="space-y-1">
        {liens.parents.map((p) =>
          ligne(p, t(`admin.liens.role.${p.role}`), { texte: t('admin.liens.retirer'), danger: true, onClick: () => delier(p.id, enfantId) }),
        )}
        {liens.enfants.map((p) =>
          ligne(p, t(`admin.liens.enfantDe.${p.role}`), { texte: t('admin.liens.retirer'), danger: true, onClick: () => delier(enfantId, p.id) }),
        )}
      </ul>

      {suggestions > 0 && (
        <div className="space-y-1 rounded-xl bg-amber-50 p-2">
          <p className="text-xs text-amber-800">{t('admin.liens.suggestions')}</p>
          <ul className="space-y-1">
            {liens.suggestions_parents.map((p) =>
              ligne(p, t(`admin.liens.role.${p.role}`), { texte: t('admin.liens.confirmer'), onClick: () => void lier(p.id, enfantId, p.role) }),
            )}
            {liens.suggestions_enfants.map((p) =>
              ligne(p, t(`admin.liens.enfantDe.${p.role}`), { texte: t('admin.liens.confirmer'), onClick: () => void lier(enfantId, p.id, p.role) }),
            )}
          </ul>
        </div>
      )}

      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <select className={classeSaisie} value={sens} onChange={(e) => setSens(e.target.value as SensLien)} aria-label={t('admin.liens.sens')}>
            {SENS.map((s) => (
              <option key={s} value={s}>{t(`admin.liens.sensOptions.${s}`)}</option>
            ))}
          </select>
          <Saisie value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('admin.liens.rechercher')} />
        </div>
        {resultats.length > 0 && (
          <ul className="divide-y divide-stone-100 rounded-xl ring-1 ring-stone-200">
            {resultats.map((s) => (
              <li key={s.enfant_id}>
                <button type="button" onClick={() => ajouter(s)} className="w-full px-3 py-2 text-left hover:bg-stone-50">
                  {s.prenom} {s.nom} <span className="text-xs text-stone-500">({formaterDate(s.date_naissance)})</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <MessageErreur>{erreur}</MessageErreur>
    </div>
  );
}

function DetailSejour({ sejour, onModifie }: { sejour: SejourAdmin; onModifie: () => void }) {
  const organigramme = useOrganigramme();
  const [identite, setIdentite] = useState({
    prenom: sejour.prenom,
    nom: sejour.nom,
    date_naissance: sejour.date_naissance,
    nom_pere: sejour.nom_pere || '',
    nom_mere: sejour.nom_mere || '',
  });
  const [dates, setDates] = useState({ date_arrivee: sejour.date_arrivee, date_depart: sejour.date_depart || '' });
  const [mouvement, setMouvement] = useState({ unite_id: '', date_debut: aujourdHui() });
  const [erreur, setErreur] = useState('');
  const nomUnite = (id: number) => organigramme.flatMap((s) => s.unites).find((u) => u.id === id)?.nom || '?';

  const action = async (chemin: string, methode: Methode, corps?: unknown) => {
    setErreur('');
    try {
      await api(chemin, { methode, corps });
      onModifie();
    } catch (e) {
      setErreur(messageErreur(e));
    }
  };

  return (
    <div className="space-y-4 border-t border-stone-100 pt-3 text-sm">
      <p className="text-xs text-stone-500">{t('admin.enfants.identifiantConnexion', { identifiant: sejour.identifiant })}</p>
      <div className="grid grid-cols-2 gap-2">
        <Saisie value={identite.prenom} onChange={(e) => setIdentite({ ...identite, prenom: e.target.value })} aria-label={t('admin.prenom')} />
        <Saisie value={identite.nom} onChange={(e) => setIdentite({ ...identite, nom: e.target.value })} aria-label={t('admin.nom')} />
        <Saisie
          type="date"
          value={identite.date_naissance}
          onChange={(e) => setIdentite({ ...identite, date_naissance: e.target.value })}
          aria-label={t('admin.enfants.dateNaissance')}
        />
        <span />
        <Saisie value={identite.nom_pere} placeholder={t('admin.enfants.nomPere')} onChange={(e) => setIdentite({ ...identite, nom_pere: e.target.value })} />
        <Saisie value={identite.nom_mere} placeholder={t('admin.enfants.nomMere')} onChange={(e) => setIdentite({ ...identite, nom_mere: e.target.value })} />
      </div>
      <Bouton variante="secondaire" className="w-full" onClick={() => action(`/admin/enfants/${sejour.enfant_id}`, 'PUT', identite)}>
        {t('admin.enfants.enregistrerIdentite')}
      </Bouton>

      <LiensFamille enfantId={sejour.enfant_id} />

      <div className="grid grid-cols-2 gap-2">
        <Champ libelle={t('admin.enfants.dateArrivee')}>
          <Saisie type="date" value={dates.date_arrivee} onChange={(e) => setDates({ ...dates, date_arrivee: e.target.value })} />
        </Champ>
        <Champ libelle={t('admin.enfants.dateDepart')}>
          <Saisie type="date" value={dates.date_depart} onChange={(e) => setDates({ ...dates, date_depart: e.target.value })} />
        </Champ>
      </div>
      <Bouton
        variante="secondaire"
        className="w-full"
        onClick={() => action(`/admin/sejours/${sejour.sejour_id}`, 'PUT', { ...dates, date_depart: dates.date_depart || null })}
      >
        {t('admin.enfants.enregistrerDates')}
      </Bouton>

      <div className="space-y-2">
        <p className="font-semibold text-stone-700">{t('ficheEnfant.parcours')}</p>
        <ul className="space-y-1">
          {sejour.parcours.map((p) => (
            <li key={p.id} className="flex items-center gap-2">
              <span className="flex-1">{formaterDate(p.date_debut)} — {nomUnite(p.unite_id)}</span>
              <button
                type="button"
                onClick={() => window.confirm(t('admin.confirmerSuppression')) && action(`/admin/sejour-unites/${p.id}`, 'DELETE')}
                className="rounded-full p-1.5 text-red-500 hover:bg-red-50"
                aria-label={t('commun.supprimer')}
              >
                <IconeCorbeille className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        <div className="grid grid-cols-2 gap-2">
          <SelectUnite valeur={mouvement.unite_id} onChange={(unite_id) => setMouvement({ ...mouvement, unite_id })} />
          <Saisie type="date" value={mouvement.date_debut} onChange={(e) => setMouvement({ ...mouvement, date_debut: e.target.value })} />
        </div>
        <Bouton
          variante="contour"
          className="w-full"
          disabled={!mouvement.unite_id}
          onClick={() => action(`/admin/sejours/${sejour.sejour_id}/unites`, 'POST', mouvement)}
        >
          {t('admin.enfants.ajouterUnite')}
        </Bouton>
      </div>
      <MessageErreur>{erreur}</MessageErreur>
    </div>
  );
}

export default function Enfants() {
  const [q, setQ] = useState('');
  const [sejours, setSejours] = useState<SejourAdmin[]>([]);
  const [ouvert, setOuvert] = useState<number | null>(null);
  const [creation, setCreation] = useState(false);

  const charger = useCallback(() => {
    api<SejourAdmin[]>(`/admin/enfants?q=${encodeURIComponent(q)}`).then(setSejours).catch(() => setSejours([]));
  }, [q]);
  useEffect(() => {
    const minuteur = setTimeout(charger, 250);
    return () => clearTimeout(minuteur);
  }, [charger]);

  const basculerDroitImage = async (s: SejourAdmin) => {
    if (!window.confirm(t('ficheEnfant.confirmerDroitImage'))) return;
    await api(`/admin/sejours/${s.sejour_id}`, { methode: 'PUT', corps: { droit_image: !s.droit_image } });
    charger();
  };

  return (
    <div className="space-y-4">
      {creation ? (
        <NouvelEnfant
          onTermine={() => {
            setCreation(false);
            charger();
          }}
        />
      ) : (
        <Bouton className="w-full" onClick={() => setCreation(true)}>{t('admin.enfants.creer')}</Bouton>
      )}
      <Saisie value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('admin.rechercher')} />
      <ul className="space-y-2">
        {sejours.map((s) => (
          <li key={s.sejour_id} className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-stone-100">
            <div className="flex items-start gap-2">
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOuvert(ouvert === s.sejour_id ? null : s.sejour_id)}>
                <p className="font-semibold text-stone-800">{s.prenom} {s.nom}</p>
                <p className="text-xs text-stone-500">
                  {formaterDate(s.date_arrivee)} → {s.date_depart ? formaterDate(s.date_depart) : '…'}
                </p>
              </button>
              <Tag couleur={s.droit_image ? 'secondaire' : 'rouge'} onClick={() => void basculerDroitImage(s)}>
                {s.droit_image ? t('ficheEnfant.droitImage') : t('ficheEnfant.pasDroitImage')}
              </Tag>
            </div>
            <Link to={`/enfants/${s.sejour_id}`} className="text-xs font-semibold text-primaire">{t('admin.enfants.voirFiche')}</Link>
            {ouvert === s.sejour_id && <DetailSejour sejour={s} onModifie={charger} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
