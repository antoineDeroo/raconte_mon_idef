import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import type { Session, SessionEnfant, SessionPro } from './types';

interface ValeurSession {
  // undefined = chargement, null = non connecté
  session: Session | null | undefined;
  recharger: () => Promise<Session | null>;
  deconnecter: () => Promise<void>;
}

const ContexteSession = createContext<ValeurSession | null>(null);

export function FournisseurSession({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  const recharger = useCallback(async () => {
    try {
      const moi = await api<Session>('/auth/moi');
      setSession(moi);
      return moi;
    } catch {
      setSession(null);
      return null;
    }
  }, []);

  const deconnecter = useCallback(async () => {
    await api('/auth/deconnexion', { methode: 'POST' }).catch(() => {});
    setSession(null);
  }, []);

  useEffect(() => {
    void recharger();
  }, [recharger]);

  return (
    <ContexteSession.Provider value={{ session, recharger, deconnecter }}>{children}</ContexteSession.Provider>
  );
}

export function useSession(): ValeurSession {
  const valeur = useContext(ContexteSession);
  if (!valeur) throw new Error('useSession doit être utilisé dans FournisseurSession');
  return valeur;
}

// Session d'une page protégée (voir Protege dans App.tsx) : forcément connectée.
export function useSessionConnectee(): Session {
  const { session } = useSession();
  if (!session) throw new Error('Session absente');
  return session;
}

export function useSessionPro(): SessionPro {
  const session = useSessionConnectee();
  if (session.type !== 'pro') throw new Error('Session professionnelle attendue');
  return session;
}

export function useSessionEnfant(): SessionEnfant {
  const session = useSessionConnectee();
  if (session.type !== 'enfant') throw new Error('Session enfant attendue');
  return session;
}

export const estAdmin = (session: Session | null | undefined): boolean =>
  session?.type === 'pro' && (session.role === 'admin' || session.role === 'superadmin');
