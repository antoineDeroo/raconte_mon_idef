import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { api, messageErreur } from '../api';
import { changerLangue, langue, langues, nomLangue, t } from '../textes';
import { useSession } from '../session';
import { Bouton, Champ, MessageErreur, Saisie, classeSaisie } from '../composants/ui';
import { IconeCoeur } from '../composants/Icones';

type Mode = 'enfant' | 'pro';

export default function Connexion() {
  const [mode, setMode] = useState<Mode>('enfant');
  const [identifiant, setIdentifiant] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const { recharger } = useSession();
  const naviguer = useNavigate();

  const seConnecter = async (e: FormEvent) => {
    e.preventDefault();
    setErreur('');
    setEnvoi(true);
    try {
      if (mode === 'enfant') await api('/auth/enfant', { methode: 'POST', corps: { identifiant } });
      else await api('/auth/pro', { methode: 'POST', corps: { identifiant, mot_de_passe: motDePasse } });
      await recharger();
      void naviguer('/', { replace: true });
    } catch (err) {
      setErreur(messageErreur(err));
    } finally {
      setEnvoi(false);
    }
  };

  const onglet = (valeur: Mode, libelle: string) => (
    <button
      type="button"
      onClick={() => {
        setMode(valeur);
        setErreur('');
      }}
      className={`flex-1 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
        mode === valeur ? 'bg-white text-primaire shadow-sm' : 'text-stone-500'
      }`}
    >
      {libelle}
    </button>
  );

  return (
    <main className="flex min-h-dvh flex-col justify-center gap-8 px-6 py-10">
      <div className="space-y-3 text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-primaire text-white shadow-lg shadow-primaire/30">
          <IconeCoeur className="size-8" />
        </div>
        <h1 className="text-3xl font-extrabold text-stone-800">{t('app.nom')}</h1>
        <p className="text-stone-500">{t('connexion.accroche')}</p>
      </div>

      <div className="flex gap-1 rounded-2xl bg-stone-200/70 p-1">
        {onglet('enfant', t('connexion.ongletEnfant'))}
        {onglet('pro', t('connexion.ongletPro'))}
      </div>

      <form onSubmit={seConnecter} className="space-y-4">
        {mode === 'enfant' ? (
          <Champ libelle={t('connexion.identifiantEnfant')} aide={t('connexion.aideEnfant')}>
            <Saisie
              value={identifiant}
              onChange={(e) => setIdentifiant(e.target.value)}
              placeholder={t('connexion.exempleEnfant')}
              autoCapitalize="characters"
              autoComplete="username"
              required
            />
          </Champ>
        ) : (
          <>
            <Champ libelle={t('connexion.identifiant')}>
              <Saisie value={identifiant} onChange={(e) => setIdentifiant(e.target.value)} autoCapitalize="none" autoComplete="username" required />
            </Champ>
            <Champ libelle={t('connexion.motDePasse')}>
              <Saisie type="password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} autoComplete="current-password" required />
            </Champ>
          </>
        )}
        <MessageErreur>{erreur}</MessageErreur>
        <Bouton type="submit" className="w-full" disabled={envoi}>
          {t('connexion.seConnecter')}
        </Bouton>
      </form>

      {Object.keys(langues).length > 1 && (
        <select className={`${classeSaisie} mx-auto w-auto`} value={langue()} onChange={(e) => changerLangue(e.target.value)}>
          {Object.keys(langues).map((code) => (
            <option key={code} value={code}>{nomLangue(code)}</option>
          ))}
        </select>
      )}
    </main>
  );
}
