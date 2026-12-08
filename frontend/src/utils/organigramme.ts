import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Structure } from '../types';

let cache: Promise<Structure[]> | null = null;

export function invaliderOrganigramme(): void {
  cache = null;
}

// Organigramme (structures et unités), chargé une seule fois.
export function useOrganigramme(): Structure[] {
  const [organigramme, setOrganigramme] = useState<Structure[]>([]);
  useEffect(() => {
    let actif = true;
    if (!cache) {
      cache = api<Structure[]>('/organigramme').catch(() => {
        cache = null;
        return [];
      });
    }
    void cache.then((o) => actif && setOrganigramme(o));
    return () => {
      actif = false;
    };
  }, []);
  return organigramme;
}
