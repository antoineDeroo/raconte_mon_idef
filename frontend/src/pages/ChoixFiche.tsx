// Menu intermédiaire de l'enfant : choix du séjour (une fiche par séjour),
// ou des fiches de sa mère, de son père ou de ses enfants.
import { Link, Navigate } from 'react-router';
import { t } from '../textes';
import { useSessionEnfant } from '../session';
import { formaterPeriode } from '../utils/dates';
import type { Fiche } from '../types';
import { BoutonDeconnexion } from '../composants/ui';
import { IconeChevron } from '../composants/Icones';

function libelleFiche(fiche: Fiche) {
  const periode = formaterPeriode(fiche.date_arrivee, fiche.date_depart);
  if (fiche.lien === 'moi') return { titre: t('fiches.monSejour'), sousTitre: periode };
  return { titre: t(`fiches.${fiche.lien}`, { prenom: fiche.prenom, nom: fiche.nom }), sousTitre: periode };
}

export default function ChoixFiche() {
  const { fiches } = useSessionEnfant();
  if (fiches.length === 1) return <Navigate to={`/album/${fiches[0].sejour_id}`} replace />;

  return (
    <main className="space-y-6 px-5 py-6">
      <div className="flex justify-end">
        <BoutonDeconnexion />
      </div>
      <div>
        <h1 className="text-2xl font-extrabold text-stone-800">{t('fiches.titre')}</h1>
        <p className="text-stone-500">{t('fiches.consigne')}</p>
      </div>
      <ul className="space-y-3">
        {fiches.map((fiche) => {
          const { titre, sousTitre } = libelleFiche(fiche);
          return (
            <li key={fiche.sejour_id}>
              <Link
                to={`/album/${fiche.sejour_id}`}
                className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-100 hover:ring-primaire/40"
              >
                <div className="flex-1">
                  <p className="font-semibold text-stone-800">{titre}</p>
                  <p className="text-sm text-stone-500">{sousTitre}</p>
                </div>
                <IconeChevron className="text-stone-300" />
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
