// Création d'un souvenir en trois étapes : choix des médias, retouches, textes.
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { RETOUCHES_INITIALES } from '../../utils/retouches';
import type { ElementMedia, TypeMedia } from '../../types';
import EtapeSelection from './EtapeSelection';
import EtapeEdition from './EtapeEdition';
import EtapeTextes from './EtapeTextes';

type Etape = 'selection' | 'edition' | 'textes';

function typeFichier(fichier: File): TypeMedia {
  const prefixe = (fichier.type || '').split('/')[0];
  if ((prefixe === 'image' || prefixe === 'video' || prefixe === 'audio') && fichier.type !== 'image/svg+xml') return prefixe;
  return 'autre';
}

let compteur = 0;

export default function CreationSouvenir() {
  const [parametres] = useSearchParams();
  const sejourId = parametres.get('sejour');
  const [etape, setEtape] = useState<Etape>('selection');
  const [elements, setElements] = useState<ElementMedia[]>([]);
  const urls = useRef<string[]>([]);

  // Libère les aperçus locaux en quittant la page.
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const ajouterFichiers = (fichiers: File[]) => {
    const nouveaux = fichiers.map((fichier): ElementMedia => {
      const url = URL.createObjectURL(fichier);
      urls.current.push(url);
      return {
        id: ++compteur,
        fichier,
        nom: fichier.name,
        url,
        type: typeFichier(fichier),
        titre: fichier.name.replace(/\.[^.]+$/, ''),
        description: '',
        enfants: [],
        retouches: RETOUCHES_INITIALES,
      };
    });
    setElements((els) => [...els, ...nouveaux]);
  };

  const modifierElement = (id: number, changement: Partial<ElementMedia>) =>
    setElements((els) => els.map((e) => (e.id === id ? { ...e, ...changement } : e)));

  const retirerElement = (id: number) => setElements((els) => els.filter((e) => e.id !== id));

  if (etape === 'selection') {
    return (
      <EtapeSelection
        elements={elements}
        onAjouter={ajouterFichiers}
        onRetirer={retirerElement}
        onContinuer={() => setEtape(elements.length ? 'edition' : 'textes')}
      />
    );
  }
  if (etape === 'edition') {
    return (
      <EtapeEdition
        elements={elements}
        onModifier={modifierElement}
        onRetour={() => setEtape('selection')}
        onSuivant={() => setEtape('textes')}
      />
    );
  }
  return (
    <EtapeTextes
      elements={elements}
      onModifier={modifierElement}
      sejourId={sejourId}
      onRetour={() => setEtape(elements.length ? 'edition' : 'selection')}
    />
  );
}
