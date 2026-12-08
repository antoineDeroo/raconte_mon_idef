import { t, type Variables } from './textes';

export class ErreurApi extends Error {
  constructor(
    public code: string,
    public statut: number,
    public details?: Variables,
  ) {
    super(code);
  }
}

interface OptionsApi {
  methode?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  corps?: unknown;
  formulaire?: FormData;
}

export async function api<T = unknown>(chemin: string, { methode = 'GET', corps, formulaire }: OptionsApi = {}): Promise<T> {
  let reponse: Response;
  try {
    reponse = await fetch(`/api${chemin}`, {
      method: methode,
      headers: corps !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: corps !== undefined ? JSON.stringify(corps) : formulaire,
      credentials: 'same-origin',
    });
  } catch {
    throw new ErreurApi('reseau', 0);
  }
  const donnees = reponse.headers.get('content-type')?.includes('json') ? await reponse.json() : null;
  if (!reponse.ok) throw new ErreurApi(donnees?.erreur || 'erreur_serveur', reponse.status, donnees?.details);
  return donnees as T;
}

// Envoi de fichier avec suivi de progression (fetch ne le permet pas).
export function televerser<T = unknown>(
  chemin: string,
  formulaire: FormData,
  surProgression?: (avancement: number) => void,
): Promise<T> {
  return new Promise((resoudre, rejeter) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api${chemin}`);
    xhr.responseType = 'json';
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) surProgression?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resoudre(xhr.response as T);
      else rejeter(new ErreurApi(xhr.response?.erreur || 'erreur_serveur', xhr.status, xhr.response?.details));
    };
    xhr.onerror = () => rejeter(new ErreurApi('reseau', 0));
    xhr.send(formulaire);
  });
}

export function messageErreur(erreur: unknown): string {
  const e = erreur instanceof ErreurApi ? erreur : null;
  const code = e?.code || 'erreur_serveur';
  const texte = t(`erreurs.${code}`, e?.details || {});
  return texte === `erreurs.${code}` ? t('erreurs.erreur_serveur') : texte;
}
