import { useState, type ComponentType } from 'react';
import { t } from '../../textes';
import { Entete } from '../../composants/ui';
import Organigramme from './Organigramme';
import Comptes from './Comptes';
import Enfants from './Enfants';
import Corbeille from './Corbeille';
import ImportSilage from './ImportSilage';
import QrCode from './QrCode';

const ONGLETS = { enfants: Enfants, comptes: Comptes, organigramme: Organigramme, corbeille: Corbeille, import: ImportSilage, qrcode: QrCode } satisfies Record<
  string,
  ComponentType
>;
type Onglet = keyof typeof ONGLETS;

export default function Admin() {
  const [onglet, setOnglet] = useState<Onglet>('enfants');
  const Contenu = ONGLETS[onglet];
  return (
    <>
      <Entete titre={t('admin.titre')} retour="/accueil" />
      <nav className="flex gap-1 overflow-x-auto border-b border-stone-100 bg-white px-3 py-2">
        {(Object.keys(ONGLETS) as Onglet[]).map((cle) => (
          <button
            key={cle}
            type="button"
            onClick={() => setOnglet(cle)}
            className={`shrink-0 rounded-xl px-3 py-2 text-sm font-semibold ${
              onglet === cle ? 'bg-primaire-clair text-primaire-fonce' : 'text-stone-500 hover:bg-stone-100'
            }`}
          >
            {t(`admin.onglets.${cle}`)}
          </button>
        ))}
      </nav>
      <main className="px-4 pt-4 pb-12">
        <Contenu />
      </main>
    </>
  );
}
