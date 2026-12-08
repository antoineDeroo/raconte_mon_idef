// Icônes SVG en ligne (aucune dépendance externe).
import type { SVGProps } from 'react';

type ProprietesIcone = SVGProps<SVGSVGElement>;

function Icone({ children, className = 'size-5', ...props }: ProprietesIcone) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {children}
    </svg>
  );
}

export const IconeRetour = (p: ProprietesIcone) => <Icone {...p}><path d="M15 18l-6-6 6-6" /></Icone>;
export const IconePlus = (p: ProprietesIcone) => <Icone {...p}><path d="M12 5v14M5 12h14" /></Icone>;
export const IconeCroix = (p: ProprietesIcone) => <Icone {...p}><path d="M18 6L6 18M6 6l12 12" /></Icone>;
export const IconeRecherche = (p: ProprietesIcone) => <Icone {...p}><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></Icone>;
export const IconePartager = (p: ProprietesIcone) => (
  <Icone {...p}><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" /></Icone>
);
export const IconeTelecharger = (p: ProprietesIcone) => <Icone {...p}><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></Icone>;
export const IconeCorbeille = (p: ProprietesIcone) => (
  <Icone {...p}><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></Icone>
);
export const IconeCamera = (p: ProprietesIcone) => (
  <Icone {...p}><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></Icone>
);
export const IconeCameraBarree = (p: ProprietesIcone) => (
  <Icone {...p}>
    <path d="M1 1l22 22M21 21H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3m3-3h6l2 3h4a2 2 0 0 1 2 2v9.3M14.1 14.1A3 3 0 1 1 9.9 9.9" />
  </Icone>
);
export const IconeDeconnexion = (p: ProprietesIcone) => (
  <Icone {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></Icone>
);
export const IconeCrayon = (p: ProprietesIcone) => <Icone {...p}><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></Icone>;
export const IconePivoter = (p: ProprietesIcone) => <Icone {...p}><path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" /></Icone>;
export const IconeLivre = (p: ProprietesIcone) => (
  <Icone {...p}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></Icone>
);
export const IconeCoeur = (p: ProprietesIcone) => (
  <Icone {...p}><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z" /></Icone>
);
export const IconeFichier = (p: ProprietesIcone) => (
  <Icone {...p}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></Icone>
);
export const IconeMusique = (p: ProprietesIcone) => (
  <Icone {...p}><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></Icone>
);
export const IconeTag = (p: ProprietesIcone) => (
  <Icone {...p}><path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z" /><circle cx="7" cy="7" r="1" /></Icone>
);
export const IconeReglages = (p: ProprietesIcone) => (
  <Icone {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 1.2 14H1a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 7a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 2.6V2a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 19.4 9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 2z" /></Icone>
);
export const IconeChevron = (p: ProprietesIcone) => <Icone {...p}><path d="M9 18l6-6-6-6" /></Icone>;
