import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { estAdmin, useSession } from './session';
import type { Session } from './types';
import { Chargement } from './composants/ui';
import Connexion from './pages/Connexion';
import ChoixFiche from './pages/ChoixFiche';
import Album from './pages/Album';
import AccueilPro from './pages/AccueilPro';
import FicheEnfant from './pages/FicheEnfant';
import PremierSouvenir from './pages/PremierSouvenir';
import FicheSouvenir from './pages/FicheSouvenir';
import RetoucheMedia from './pages/RetoucheMedia';
import CreationSouvenir from './pages/creation/CreationSouvenir';
import Admin from './pages/admin/Admin';

// Restreint une page à un type de compte.
function Protege({ type, admin = false, children }: { type?: Session['type']; admin?: boolean; children: ReactNode }) {
  const { session } = useSession();
  if (session === undefined) return <Chargement />;
  if (!session) return <Navigate to="/connexion" replace />;
  if (type && session.type !== type) return <Navigate to="/" replace />;
  if (admin && !estAdmin(session)) return <Navigate to="/" replace />;
  return children;
}

function Accueil() {
  const { session } = useSession();
  if (session === undefined) return <Chargement />;
  if (!session) return <Navigate to="/connexion" replace />;
  return <Navigate to={session.type === 'pro' ? '/accueil' : '/fiches'} replace />;
}

export default function App() {
  return (
    // Application pensée pour le téléphone : sur grand écran, la même colonne est centrée.
    <div className="min-h-dvh bg-stone-100 text-stone-800">
      <div className="mx-auto min-h-dvh max-w-md bg-stone-50 shadow-sm">
        <Routes>
          <Route path="/" element={<Accueil />} />
          <Route path="/connexion" element={<Connexion />} />
          <Route path="/fiches" element={<Protege type="enfant"><ChoixFiche /></Protege>} />
          <Route path="/album/:sejourId" element={<Protege><Album /></Protege>} />
          <Route path="/accueil" element={<Protege type="pro"><AccueilPro /></Protege>} />
          <Route path="/enfants/:sejourId" element={<Protege type="pro"><FicheEnfant /></Protege>} />
          <Route path="/enfants/:sejourId/premier-souvenir" element={<Protege type="pro"><PremierSouvenir /></Protege>} />
          <Route path="/souvenirs/nouveau" element={<Protege type="pro"><CreationSouvenir /></Protege>} />
          <Route path="/souvenirs/:id" element={<Protege type="pro"><FicheSouvenir /></Protege>} />
          <Route path="/souvenirs/:id/medias/:mediaId/retouches" element={<Protege type="pro"><RetoucheMedia /></Protege>} />
          <Route path="/admin" element={<Protege type="pro" admin><Admin /></Protege>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}
