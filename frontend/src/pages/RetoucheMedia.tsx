// Retouche d'une photo déjà envoyée : on repart de la copie non floutée conservée
// sur le serveur, avec les retouches précédentes, pour changer le flou, le cadrage ou l'orientation.
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api, messageErreur, televerser } from '../api';
import { t } from '../textes';
import { RETOUCHES_INITIALES, imageRetouchee } from '../utils/retouches';
import type { ElementMedia, Retouches, Souvenir } from '../types';
import { Bouton, Entete, MessageErreur, PageEnAttente } from '../composants/ui';
import EditeurImage from './creation/EditeurImage';
import PanneauRetouches, { type Onglet } from './creation/PanneauRetouches';

export default function RetoucheMedia() {
  const { id, mediaId } = useParams();
  const naviguer = useNavigate();
  const [element, setElement] = useState<ElementMedia | null>(null);
  const [onglet, setOnglet] = useState<Onglet>('flouter');
  const [zoneSelectionnee, setZoneSelectionnee] = useState<string | null>(null);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    api<Souvenir>(`/souvenirs/${id}`)
      .then((souvenir) => {
        const media = souvenir.medias.find((m) => String(m.id) === mediaId);
        if (!media || media.type !== 'image' || !media.original) throw new Error();
        setElement({
          id: media.id,
          fichier: null,
          nom: media.nom_original,
          url: media.original,
          type: 'image',
          titre: media.titre || '',
          description: media.description || '',
          enfants: [],
          retouches: media.retouches || RETOUCHES_INITIALES,
        });
      })
      .catch((e) => setErreur(messageErreur(e)));
  }, [id, mediaId]);

  if (!element) return <PageEnAttente titre={t('retouche.titre')} erreur={erreur} />;

  const modifier = (retouches: Retouches) => setElement({ ...element, retouches });

  const enregistrer = async () => {
    setEnvoi(true);
    setErreur('');
    try {
      const formulaire = new FormData();
      formulaire.append('retouches', JSON.stringify(element.retouches));
      formulaire.append('fichier', await imageRetouchee(element));
      await televerser(`/medias/${element.id}/retouches`, formulaire);
      void naviguer(`/souvenirs/${id}`, { replace: true });
    } catch (e) {
      setErreur(messageErreur(e));
      setEnvoi(false);
    }
  };

  return (
    <>
      <Entete titre={t('retouche.titre')} />
      <main className="space-y-4 px-4 pt-4 pb-12">
        <p className="text-sm text-stone-500">{t('retouche.explication')}</p>
        <EditeurImage
          element={element}
          modeFlou={onglet === 'flouter'}
          zoneSelectionnee={zoneSelectionnee}
          onSelectionnerZone={setZoneSelectionnee}
          onChangerRetouches={modifier}
        />
        <Bouton
          variante="contour"
          className="w-full"
          onClick={() => {
            modifier(RETOUCHES_INITIALES);
            setZoneSelectionnee(null);
          }}
        >
          {t('edition.reinitialiser')}
        </Bouton>
        <PanneauRetouches
          retouches={element.retouches}
          onChange={modifier}
          onglet={onglet}
          onOnglet={setOnglet}
          zoneSelectionnee={zoneSelectionnee}
          onSelectionnerZone={setZoneSelectionnee}
        />
        <MessageErreur>{erreur}</MessageErreur>
        <Bouton className="w-full" disabled={envoi} onClick={enregistrer}>
          {envoi ? t('retouche.enregistrement') : t('commun.enregistrer')}
        </Bouton>
      </main>
    </>
  );
}
