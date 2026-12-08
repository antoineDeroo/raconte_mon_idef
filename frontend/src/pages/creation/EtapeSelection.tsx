// Étape 1 : choix des médias. Sur téléphone, l'explorateur de fichiers s'ouvre directement.
import { useEffect, useRef } from 'react';
import { t, tn } from '../../textes';
import type { ElementMedia } from '../../types';
import { Bouton, Entete } from '../../composants/ui';
import { IconeCroix, IconePlus } from '../../composants/Icones';
import { MiniatureLocale } from './ApercuLocal';

const estTelephone = () => window.matchMedia('(pointer: coarse)').matches;

interface Proprietes {
  elements: ElementMedia[];
  onAjouter: (fichiers: File[]) => void;
  onRetirer: (id: number) => void;
  onContinuer: () => void;
}

export default function EtapeSelection({ elements, onAjouter, onRetirer, onContinuer }: Proprietes) {
  const entree = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Le navigateur peut refuser l'ouverture automatique : le bouton reste alors disponible.
    if (estTelephone() && elements.length === 0) entree.current?.click();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <Entete titre={t('creation.selectionTitre')} />
      <main className="space-y-5 px-5 pt-4 pb-12">
        <input
          ref={entree}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) onAjouter([...e.target.files]);
            e.target.value = '';
          }}
        />

        {elements.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-3xl border-2 border-dashed border-stone-300 px-6 py-12 text-center">
            <p className="text-stone-600">{t('creation.selectionConsigne')}</p>
            <Bouton onClick={() => entree.current?.click()}>
              <IconePlus />
              {t('creation.choisirFichiers')}
            </Bouton>
          </div>
        ) : (
          <>
            <p className="text-lg font-bold text-stone-800">{tn('creation.mediasChoisis', elements.length)}</p>
            <ul className="grid grid-cols-3 gap-2">
              {elements.map((el) => (
                <li key={el.id} className="relative aspect-square overflow-hidden rounded-xl">
                  <MiniatureLocale element={el} />
                  <button
                    type="button"
                    onClick={() => onRetirer(el.id)}
                    className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white"
                    aria-label={t('commun.retirer')}
                  >
                    <IconeCroix className="size-4" />
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => entree.current?.click()}
                  className="flex aspect-square w-full items-center justify-center rounded-xl border-2 border-dashed border-stone-300 text-stone-400 hover:border-primaire hover:text-primaire"
                  aria-label={t('creation.ajouterFichiers')}
                >
                  <IconePlus className="size-8" />
                </button>
              </li>
            </ul>
            <Bouton className="w-full" onClick={onContinuer}>
              {t('creation.continuer')}
            </Bouton>
          </>
        )}

        {elements.length === 0 && (
          <button type="button" onClick={onContinuer} className="w-full text-center text-sm font-medium text-stone-500 underline">
            {t('creation.continuerSansMedia')}
          </button>
        )}
      </main>
    </>
  );
}
