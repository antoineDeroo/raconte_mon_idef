import { useState } from 'react';
import { messageErreur, televerser } from '../../api';
import { t } from '../../textes';
import type { RapportImport } from '../../types';
import { Bouton, MessageErreur } from '../../composants/ui';

const EXEMPLE = [
  'type;id_silage;nom;prenom;date_naissance;unites;date_arrivee;date_depart;nom_pere;nom_mere;id_silage_pere;id_silage_mere;identifiant',
  'enfant;1234;Dupont;Léa;12/03/2015;Escale@01/02/2024|Iris@15/03/2024;01/02/2024;;Paul Dupont;Marie Dupont;;1200;',
  'enfant;1200;Dupont;Marie;04/06/1998;Escale;10/09/2010;01/07/2016;;;;;',
  'adulte;88;Martin;Camille;;Escale|Iris;;;;;;;camille.martin',
].join('\n');

export default function ImportSilage() {
  const [fichier, setFichier] = useState<File | null>(null);
  const [rapport, setRapport] = useState<RapportImport | null>(null);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const importer = async () => {
    if (!fichier) return;
    setErreur('');
    setRapport(null);
    setEnvoi(true);
    const formulaire = new FormData();
    formulaire.append('fichier', fichier);
    try {
      setRapport(await televerser<RapportImport>('/admin/import-silage', formulaire));
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="space-y-4 text-sm">
      <p className="text-stone-600">{t('admin.import.explication')}</p>
      <p className="text-stone-600">{t('admin.import.explicationLiens')}</p>
      <pre className="overflow-x-auto rounded-xl bg-stone-800 p-3 text-xs text-stone-100">{EXEMPLE}</pre>
      <input type="file" accept=".csv,text/csv" onChange={(e) => setFichier(e.target.files?.[0] || null)} className="block w-full text-sm" />
      <Bouton className="w-full" disabled={!fichier || envoi} onClick={importer}>{t('admin.import.importer')}</Bouton>
      <MessageErreur>{erreur}</MessageErreur>
      {rapport && (
        <div className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-stone-100">
          <p>
            {t('admin.import.rapport', {
              enfants: rapport.enfants,
              sejours_crees: rapport.sejours_crees,
              adultes: rapport.adultes,
              liens_crees: rapport.liens_crees,
            })}
          </p>
          {rapport.erreurs.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-red-700">
              {rapport.erreurs.map((e, i) => (
                <li key={i}>{t('admin.import.erreurLigne', e)}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
