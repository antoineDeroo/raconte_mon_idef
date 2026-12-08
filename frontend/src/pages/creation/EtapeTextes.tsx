// Étape 3 : "Nouvel événement" — textes, encadrants, enfants, puis envoi.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { api, messageErreur, televerser } from '../../api';
import { t, tn } from '../../textes';
import { aujourdHui } from '../../utils/dates';
import { aDesRetouches, fichierFinal } from '../../utils/retouches';
import type { ElementMedia, EnfantSelection, Encadrant, FicheEnfant } from '../../types';
import SelecteurStructureUnite, { type Lieu } from '../../composants/SelecteurStructureUnite';
import RechercheEncadrants from '../../composants/RechercheEncadrants';
import SelecteurEnfants from '../../composants/SelecteurEnfants';
import { BarreProgression, Bouton, Champ, Entete, MessageErreur, Saisie, TitreSection, ZoneTexte } from '../../composants/ui';
import { IconeTag } from '../../composants/Icones';
import { MiniatureLocale } from './ApercuLocal';

interface Proprietes {
  elements: ElementMedia[];
  onModifier: (id: number, changement: Partial<ElementMedia>) => void;
  sejourId: string | null;
  onRetour: () => void;
}

interface Envoi {
  index: number;
  total: number;
  progression: number;
}

// Corps d'envoi d'un média. Pour une photo retouchée, on joint aussi l'original non flouté
// et les réglages, afin de pouvoir changer le flou plus tard.
async function formulaireMedia(el: ElementMedia): Promise<FormData> {
  const formulaire = new FormData();
  formulaire.append('titre', el.titre);
  formulaire.append('description', el.description);
  formulaire.append('enfants', JSON.stringify(el.enfants.map((e) => e.sejour_id)));
  formulaire.append('fichier', await fichierFinal(el));
  if (el.type === 'image' && el.fichier && aDesRetouches(el.retouches)) {
    formulaire.append('original', el.fichier);
    formulaire.append('retouches', JSON.stringify(el.retouches));
  }
  return formulaire;
}

export default function EtapeTextes({ elements, onModifier, sejourId, onRetour }: Proprietes) {
  const naviguer = useNavigate();
  const [lieu, setLieu] = useState<Lieu>({ structure: '', unite: '' });
  const [titre, setTitre] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(aujourdHui());
  const [encadrants, setEncadrants] = useState<Encadrant[]>([]);
  const [enfants, setEnfants] = useState<EnfantSelection[]>([]);
  const [tagOuvert, setTagOuvert] = useState<number | null>(null);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState<Envoi | null>(null);

  // Venant d'une fiche enfant : l'enfant est présélectionné.
  useEffect(() => {
    if (!sejourId) return;
    api<FicheEnfant>(`/sejours/${sejourId}`)
      .then((f) =>
        setEnfants([{ sejour_id: f.id, prenom: f.prenom, nom: f.nom, droit_image: f.droit_image, unite_nom: f.parcours.at(-1)?.unite }]),
      )
      .catch(() => {});
  }, [sejourId]);

  const creer = async () => {
    setErreur('');
    if (!titre.trim()) return setErreur(t('erreurs.titre_requis'));
    if (!date) return setErreur(t('erreurs.date_requise'));
    if (!encadrants.length) return setErreur(t('erreurs.encadrant_requis'));

    let souvenirId: number;
    try {
      setEnvoi({ index: 0, total: elements.length, progression: 0 });
      ({ id: souvenirId } = await api<{ id: number }>('/souvenirs', {
        methode: 'POST',
        corps: {
          titre,
          description,
          date,
          structure_id: lieu.structure || null,
          unite_id: lieu.unite || null,
          encadrant_ids: encadrants.map((e) => e.id),
          sejour_ids: enfants.map((e) => e.sejour_id),
        },
      }));
    } catch (e) {
      setEnvoi(null);
      return setErreur(messageErreur(e));
    }

    try {
      for (const [i, el] of elements.entries()) {
        setEnvoi({ index: i + 1, total: elements.length, progression: 0 });
        await televerser(`/souvenirs/${souvenirId}/medias`, await formulaireMedia(el), (p) =>
          setEnvoi((v) => v && { ...v, progression: p }),
        );
      }
    } catch (e) {
      // Le souvenir existe déjà : les médias manquants pourront être ajoutés depuis sa fiche.
      window.alert(`${messageErreur(e)}\n${t('creation.envoiIncomplet')}`);
    }
    void naviguer(`/souvenirs/${souvenirId}`, { replace: true });
  };

  return (
    <>
      <Entete titre={t('creation.nouvelEvenement')} retour={onRetour} />
      <main className="space-y-5 px-5 pt-4 pb-12">
        <h1 className="text-2xl font-extrabold text-stone-800">{t('creation.nouvelEvenement')}</h1>

        <SelecteurStructureUnite structure={lieu.structure} unite={lieu.unite} onChange={setLieu} />

        <Champ libelle={t('creation.titre')}>
          <Saisie value={titre} onChange={(e) => setTitre(e.target.value)} placeholder={t('creation.placeholderTitre')} required />
        </Champ>
        <Champ libelle={t('creation.description')}>
          <ZoneTexte value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('creation.placeholderDescription')} />
        </Champ>
        <Champ libelle={t('creation.date')}>
          <Saisie type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Champ>

        <section className="space-y-2">
          <TitreSection>{t('creation.encadrants')}</TitreSection>
          <RechercheEncadrants selection={encadrants} onChange={setEncadrants} />
        </section>

        <section className="space-y-2">
          <TitreSection>{t('creation.enfants')}</TitreSection>
          <SelecteurEnfants selection={enfants} onChange={setEnfants} date={date} structure={lieu.structure} unite={lieu.unite} />
        </section>

        {elements.length > 0 && (
          <section className="space-y-3">
            <TitreSection compteur={elements.length}>{t('creation.medias')}</TitreSection>
            <ul className="space-y-4">
              {elements.map((el) => (
                <li key={el.id} className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-stone-100">
                  <div className="flex gap-3">
                    <div className="size-20 shrink-0 overflow-hidden rounded-xl">
                      <MiniatureLocale element={el} />
                    </div>
                    <div className="flex-1 space-y-2">
                      <p className="truncate text-sm font-semibold text-stone-800">{el.titre}</p>
                      <Saisie
                        value={el.description}
                        onChange={(e) => onModifier(el.id, { description: e.target.value })}
                        placeholder={t('creation.descriptionMedia')}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTagOuvert(tagOuvert === el.id ? null : el.id)}
                    className="flex items-center gap-1 text-sm font-semibold text-secondaire"
                  >
                    <IconeTag className="size-4" />
                    {t('creation.taguerEnfants')}
                    {el.enfants.length > 0 && ` · ${tn('creation.enfantsTagues', el.enfants.length)}`}
                  </button>
                  {tagOuvert === el.id && (
                    <SelecteurEnfants
                      selection={el.enfants}
                      onChange={(liste) => onModifier(el.id, { enfants: liste })}
                      date={date}
                      structure={lieu.structure}
                      unite={lieu.unite}
                    />
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <MessageErreur>{erreur}</MessageErreur>
        {envoi ? (
          <div className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-stone-100">
            <p className="text-sm text-stone-600">
              {envoi.index === 0 ? t('creation.creationEnCours') : t('creation.envoiEnCours', { index: envoi.index, total: envoi.total })}
            </p>
            <BarreProgression valeur={envoi.progression} />
          </div>
        ) : (
          <Bouton className="w-full" onClick={creer}>
            {t('creation.creer')}
          </Bouton>
        )}
      </main>
    </>
  );
}
