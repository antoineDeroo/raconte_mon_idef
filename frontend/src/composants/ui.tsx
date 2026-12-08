// Petits composants d'interface partagés.
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { useNavigate } from 'react-router';
import { t } from '../textes';
import { useSession } from '../session';
import { IconeDeconnexion, IconeRetour } from './Icones';

const stylesBouton = {
  primaire: 'bg-primaire text-white hover:bg-primaire-fonce disabled:bg-stone-300',
  secondaire: 'bg-secondaire-clair text-secondaire hover:bg-secondaire/20 disabled:opacity-50',
  contour: 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-50',
  danger: 'border border-red-200 bg-white text-red-600 hover:bg-red-50 disabled:opacity-50',
  discret: 'text-stone-600 hover:bg-stone-100 disabled:opacity-50',
};

type ProprietesBouton = ButtonHTMLAttributes<HTMLButtonElement> & { variante?: keyof typeof stylesBouton };

export function Bouton({ variante = 'primaire', className = '', type = 'button', ...props }: ProprietesBouton) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition disabled:cursor-not-allowed ${stylesBouton[variante]} ${className}`}
      {...props}
    />
  );
}

const couleursTag = {
  stone: 'bg-stone-100 text-stone-700',
  vert: 'bg-emerald-50 text-emerald-700',
  rouge: 'bg-red-50 text-red-700',
  primaire: 'bg-primaire-clair text-primaire-fonce',
  secondaire: 'bg-secondaire-clair text-secondaire',
};

interface ProprietesTag {
  couleur?: keyof typeof couleursTag;
  children: ReactNode;
  onClick?: () => void;
}

export function Tag({ couleur = 'stone', children, onClick }: ProprietesTag) {
  const classe = `inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${couleursTag[couleur]}`;
  return onClick ? (
    <button type="button" className={classe} onClick={onClick}>{children}</button>
  ) : (
    <span className={classe}>{children}</span>
  );
}

export function Champ({ libelle, aide, children }: { libelle?: string; aide?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      {libelle && <span className="text-sm font-medium text-stone-700">{libelle}</span>}
      {children}
      {aide && <span className="block text-xs text-stone-500">{aide}</span>}
    </label>
  );
}

export const classeSaisie =
  'w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base text-stone-800 placeholder:text-stone-400 focus:border-primaire focus:ring-2 focus:ring-primaire/20 focus:outline-none disabled:bg-stone-100 disabled:text-stone-400';

export function Saisie(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={classeSaisie} {...props} />;
}

export function ZoneTexte(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={4} className={classeSaisie} {...props} />;
}

export function MessageErreur({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{children}</p>;
}

export function Chargement() {
  return (
    <div className="flex justify-center py-16" aria-label={t('commun.chargement')}>
      <div className="size-8 animate-spin rounded-full border-4 border-primaire-clair border-t-primaire" />
    </div>
  );
}

interface ProprietesEntete {
  titre?: string;
  // false : pas de bouton retour ; chaîne : chemin ; fonction : action ; absent : page précédente.
  retour?: false | string | (() => void);
  droite?: ReactNode;
  children?: ReactNode;
}

export function Entete({ titre, retour, droite, children }: ProprietesEntete) {
  const naviguer = useNavigate();
  const revenir = () => {
    if (typeof retour === 'function') retour();
    else if (typeof retour === 'string') void naviguer(retour);
    else void naviguer(-1);
  };
  return (
    <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-stone-100 bg-white/95 px-3 py-2 backdrop-blur">
      {retour !== false && (
        <button type="button" onClick={revenir} className="rounded-full p-2 text-stone-700 hover:bg-stone-100" aria-label={t('commun.precedent')}>
          <IconeRetour className="size-6" />
        </button>
      )}
      <div className="min-w-0 flex-1">
        {children || <h1 className="truncate text-base font-semibold text-stone-800">{titre}</h1>}
      </div>
      {droite}
    </header>
  );
}

// En-tête + erreur ou chargement, le temps qu'une page charge ses données.
export function PageEnAttente({ titre, erreur }: { titre: string; erreur?: string }) {
  return (
    <>
      <Entete titre={titre} />
      {erreur ? <div className="p-5"><MessageErreur>{erreur}</MessageErreur></div> : <Chargement />}
    </>
  );
}

export function BoutonDeconnexion() {
  const { deconnecter } = useSession();
  const naviguer = useNavigate();
  return (
    <Bouton
      variante="discret"
      className="px-3 py-2"
      onClick={async () => {
        await deconnecter();
        void naviguer('/connexion', { replace: true });
      }}
    >
      <IconeDeconnexion />
      {t('commun.deconnexion')}
    </Bouton>
  );
}

export function TitreSection({ children, compteur }: { children: ReactNode; compteur?: number }) {
  return (
    <h2 className="flex items-baseline gap-2 text-lg font-bold text-stone-800">
      {children}
      {compteur !== undefined && <span className="text-sm font-medium text-stone-400">· {compteur}</span>}
    </h2>
  );
}

export function BarreProgression({ valeur }: { valeur: number }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200">
      <div className="h-full rounded-full bg-primaire transition-all" style={{ width: `${Math.round(valeur * 100)}%` }} />
    </div>
  );
}
