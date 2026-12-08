// Étape 2 : retouche des médias (carrousel, rognage, flou, rotation).
import { useRef, useState, type PointerEvent } from 'react';
import { t } from '../../textes';
import type { ElementMedia, Retouches } from '../../types';
import { Bouton } from '../../composants/ui';
import { IconePartager, IconeRetour, IconeTelecharger } from '../../composants/Icones';
import { RETOUCHES_INITIALES, fichierFinal } from '../../utils/retouches';
import EditeurImage from './EditeurImage';
import PanneauRetouches, { type Onglet } from './PanneauRetouches';
import { LecteurLocal, MiniatureLocale } from './ApercuLocal';

function telechargerFichier(blob: Blob, nom: string) {
  const url = URL.createObjectURL(blob);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nom;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function nomsUniques(fichiers: File[]): string[] {
  const vus = new Map<string, number>();
  return fichiers.map((f) => {
    const n = vus.get(f.name) || 0;
    vus.set(f.name, n + 1);
    return n ? f.name.replace(/(\.[^.]+)?$/, ` (${n})$1`) : f.name;
  });
}

interface Proprietes {
  elements: ElementMedia[];
  onModifier: (id: number, changement: Partial<ElementMedia>) => void;
  onRetour: () => void;
  onSuivant: () => void;
}

interface Glisse {
  x: number;
  scroll: number;
  deplace: boolean;
}

export default function EtapeEdition({ elements, onModifier, onRetour, onSuivant }: Proprietes) {
  const [index, setIndex] = useState(0);
  const [onglet, setOnglet] = useState<Onglet>('flouter');
  const [zoneSelectionnee, setZoneSelectionnee] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const carrousel = useRef<HTMLDivElement>(null);
  const glisse = useRef<Glisse | null>(null);
  const dernierGlisser = useRef(0);

  const element = elements[Math.min(index, elements.length - 1)]!;
  const estImage = element.type === 'image';
  const modifierRetouches = (retouches: Retouches) => onModifier(element.id, { retouches });

  const allerA = (i: number) => {
    const c = carrousel.current;
    c?.scrollTo({ left: i * c.clientWidth, behavior: 'smooth' });
  };

  const surDefilement = () => {
    const c = carrousel.current;
    if (!c) return;
    const i = Math.round(c.scrollLeft / c.clientWidth);
    if (i !== index) {
      setIndex(i);
      setZoneSelectionnee(null);
    }
  };

  // Glisser à la souris (au doigt, le défilement natif suffit).
  const debutGlisser = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !carrousel.current) return;
    glisse.current = { x: e.clientX, scroll: carrousel.current.scrollLeft, deplace: false };
  };
  const glisser = (e: PointerEvent<HTMLDivElement>) => {
    const g = glisse.current;
    const c = carrousel.current;
    if (!g || !c) return;
    const dx = e.clientX - g.x;
    if (Math.abs(dx) > 6 && !g.deplace) {
      g.deplace = true;
      c.style.scrollSnapType = 'none';
    }
    if (g.deplace) c.scrollLeft = g.scroll - dx;
  };
  const finGlisser = () => {
    const g = glisse.current;
    const c = carrousel.current;
    glisse.current = null;
    if (!g?.deplace || !c) return;
    dernierGlisser.current = Date.now();
    allerA(Math.round(c.scrollLeft / c.clientWidth));
    setTimeout(() => (c.style.scrollSnapType = ''), 400);
  };

  const reinitialiser = () => {
    modifierRetouches(RETOUCHES_INITIALES);
    setZoneSelectionnee(null);
  };

  const partager = async () => {
    const fichier = await fichierFinal(element);
    if (navigator.canShare?.({ files: [fichier] })) {
      await navigator.share({ files: [fichier], title: element.titre }).catch(() => {});
    } else {
      telechargerFichier(fichier, fichier.name);
    }
  };

  // Un seul média : le fichier ; plusieurs : une archive zip.
  const telechargerAlbum = async () => {
    setOccupe(true);
    try {
      const fichiers = await Promise.all(elements.map(fichierFinal));
      if (fichiers.length === 1) {
        telechargerFichier(fichiers[0]!, fichiers[0]!.name);
        return;
      }
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      nomsUniques(fichiers).forEach((nom, i) => zip.file(nom, fichiers[i]!));
      telechargerFichier(await zip.generateAsync({ type: 'blob' }), `${t('edition.nomArchive')}.zip`);
    } finally {
      setOccupe(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-stone-100 bg-white/95 px-3 py-2 backdrop-blur">
        <button type="button" onClick={onRetour} className="rounded-full p-2 hover:bg-stone-100" aria-label={t('commun.precedent')}>
          <IconeRetour className="size-6" />
        </button>
        <input
          value={element.titre}
          onChange={(e) => onModifier(element.id, { titre: e.target.value })}
          aria-label={t('edition.titreMedia')}
          className="min-w-0 flex-1 rounded-lg border border-transparent px-2 py-1 font-semibold text-stone-800 hover:border-stone-200 focus:border-primaire focus:outline-none"
        />
        <button type="button" onClick={partager} className="rounded-full p-2 hover:bg-stone-100" aria-label={t('edition.partager')}>
          <IconePartager />
        </button>
      </header>

      <main className="space-y-4 px-4 pt-4 pb-12">
        <Bouton className="w-full" onClick={onSuivant}>
          {t('commun.enregistrer')}
        </Bouton>

        <div
          ref={carrousel}
          onScroll={surDefilement}
          onPointerDown={debutGlisser}
          onPointerMove={glisser}
          onPointerUp={finGlisser}
          onPointerLeave={finGlisser}
          className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
        >
          {elements.map((el, i) => (
            <div key={el.id} className="w-full shrink-0 snap-center px-1">
              {el.type === 'image' ? (
                <EditeurImage
                  element={el}
                  modeFlou={onglet === 'flouter' && i === index}
                  zoneSelectionnee={zoneSelectionnee}
                  onSelectionnerZone={setZoneSelectionnee}
                  onChangerRetouches={(retouches) => onModifier(el.id, { retouches })}
                  ignorerClic={() => Date.now() - dernierGlisser.current < 300}
                />
              ) : (
                <LecteurLocal element={el} />
              )}
            </div>
          ))}
        </div>

        {elements.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {elements.map((el, i) => (
              <button
                key={el.id}
                type="button"
                onClick={() => allerA(i)}
                className={`size-14 shrink-0 overflow-hidden rounded-lg ${i === index ? 'ring-2 ring-primaire ring-offset-2' : 'opacity-60'}`}
              >
                <MiniatureLocale element={el} />
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Bouton variante="contour" onClick={telechargerAlbum} disabled={occupe}>
            <IconeTelecharger />
            {t('edition.telechargerAlbum')}
          </Bouton>
          <Bouton variante="contour" onClick={reinitialiser} disabled={!estImage}>
            {t('edition.reinitialiser')}
          </Bouton>
        </div>

        {estImage && (
          <PanneauRetouches
            retouches={element.retouches}
            onChange={modifierRetouches}
            onglet={onglet}
            onOnglet={setOnglet}
            zoneSelectionnee={zoneSelectionnee}
            onSelectionnerZone={setZoneSelectionnee}
          />
        )}
      </main>
    </>
  );
}
