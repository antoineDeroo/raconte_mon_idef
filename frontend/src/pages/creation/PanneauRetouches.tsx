// Onglets de retouche d'une image : Rogner, Flouter, Pivoter.
// Utilisé à la création d'un souvenir et pour retoucher plus tard une photo déjà envoyée.
import { t } from '../../textes';
import { pivoterZone } from '../../utils/retouches';
import type { Cadrage, Retouches } from '../../types';
import { Bouton } from '../../composants/ui';
import { IconePivoter } from '../../composants/Icones';

export type Onglet = 'rogner' | 'flouter' | 'pivoter';

const ONGLETS: Onglet[] = ['rogner', 'flouter', 'pivoter'];
const CADRAGES: { valeur: Cadrage; cle: string }[] = [
  { valeur: 'original', cle: 'original' },
  { valeur: 'carre', cle: 'carre' },
  { valeur: '4:3', cle: 'quatreTiers' },
];

export function pivoter(r: Retouches): Retouches {
  return { ...r, rotation: (r.rotation + 90) % 360, zones: r.zones.map(pivoterZone) };
}

interface Proprietes {
  retouches: Retouches;
  onChange: (retouches: Retouches) => void;
  onglet: Onglet;
  onOnglet: (onglet: Onglet) => void;
  zoneSelectionnee: string | null;
  onSelectionnerZone: (id: string | null) => void;
}

export default function PanneauRetouches({ retouches: r, onChange, onglet, onOnglet, zoneSelectionnee, onSelectionnerZone }: Proprietes) {
  const zone = r.zones.find((z) => z.id === zoneSelectionnee);

  // Choisir l'onglet "Pivoter" compte comme un appui sur le bouton.
  const choisirOnglet = (o: Onglet) => {
    if (o === 'pivoter' && onglet !== 'pivoter') onChange(pivoter(r));
    onOnglet(o);
  };

  return (
    <section className="space-y-4">
      <div className="flex gap-1 rounded-2xl bg-stone-200/70 p-1">
        {ONGLETS.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => choisirOnglet(o)}
            className={`flex-1 rounded-xl py-2 text-sm font-semibold transition ${onglet === o ? 'bg-white text-primaire shadow-sm' : 'text-stone-500'}`}
          >
            {t(`edition.onglets.${o}`)}
          </button>
        ))}
      </div>

      {onglet === 'rogner' && (
        <div className="space-y-3">
          <h2 className="font-bold text-stone-800">{t('edition.rogner.titre')}</h2>
          <p className="text-sm text-stone-500">{t('edition.rogner.consigne')}</p>
          <div className="grid grid-cols-3 gap-2">
            {CADRAGES.map(({ valeur, cle }) => (
              <Bouton key={valeur} variante={r.cadrage === valeur ? 'primaire' : 'contour'} onClick={() => onChange({ ...r, cadrage: valeur })}>
                {t(`edition.rogner.${cle}`)}
              </Bouton>
            ))}
          </div>
        </div>
      )}

      {onglet === 'flouter' && (
        <div className="space-y-3">
          <h2 className="font-bold text-stone-800">{t('edition.flouter.titre')}</h2>
          <p className="text-sm text-stone-500">
            {t('edition.flouter.consigne')}
            <br />
            {t('edition.flouter.deplacer')}
          </p>
          <label className="block space-y-1">
            <span className="text-sm font-medium text-stone-700">{t('edition.flouter.intensite')}</span>
            <input
              type="range"
              min="0"
              max="100"
              value={r.intensite}
              onChange={(e) => onChange({ ...r, intensite: Number(e.target.value) })}
              className="w-full accent-primaire"
            />
          </label>
          {zone && (
            <label className="block space-y-1">
              <span className="text-sm font-medium text-stone-700">{t('edition.flouter.taille')}</span>
              <input
                type="range"
                min="0.03"
                max="0.45"
                step="0.01"
                value={zone.r}
                onChange={(e) =>
                  onChange({ ...r, zones: r.zones.map((z) => (z.id === zone.id ? { ...z, r: Number(e.target.value) } : z)) })
                }
                className="w-full accent-primaire"
              />
            </label>
          )}
          <Bouton
            variante="danger"
            className="w-full"
            disabled={!zone}
            onClick={() => {
              if (!zone) return;
              onChange({ ...r, zones: r.zones.filter((z) => z.id !== zone.id) });
              onSelectionnerZone(null);
            }}
          >
            {t('edition.flouter.supprimer')}
          </Bouton>
        </div>
      )}

      {onglet === 'pivoter' && (
        <div className="space-y-3">
          <h2 className="font-bold text-stone-800">{t('edition.pivoter.titre')}</h2>
          <p className="text-sm text-stone-500">{t('edition.pivoter.consigne', { angle: r.rotation })}</p>
          <Bouton variante="secondaire" className="w-full" onClick={() => onChange(pivoter(r))}>
            <IconePivoter />
            {t('edition.pivoter.bouton')}
          </Bouton>
        </div>
      )}
    </section>
  );
}
