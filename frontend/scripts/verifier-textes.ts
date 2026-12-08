// Vérifie que chaque clé de texte utilisée dans le code (t('…') / tn('…')) existe
// dans tous les fichiers de langue de src/textes/.
import fs from 'node:fs';
import path from 'node:path';

const racine = path.resolve(import.meta.dirname, '..', 'src');
const dossierTextes = path.join(racine, 'textes');

function fichiers(dossier: string): string[] {
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = path.join(dossier, e.name);
    return e.isDirectory() ? fichiers(chemin) : /\.tsx?$/.test(e.name) ? [chemin] : [];
  });
}

const cles = new Map<string, string>();
for (const fichier of fichiers(racine)) {
  const code = fs.readFileSync(fichier, 'utf8');
  for (const [, fonction, cle] of code.matchAll(/\b(tn?)\(\s*'([a-zA-Z0-9_.]+)'/g)) {
    const completes = fonction === 'tn' ? [`${cle}.un`, `${cle}.plusieurs`] : [cle];
    completes.forEach((c) => cles.set(c, path.relative(racine, fichier)));
  }
}

type Dictionnaire = { [cle: string]: string | Dictionnaire };
const chercher = (dico: Dictionnaire, cle: string) =>
  cle.split('.').reduce<string | Dictionnaire | undefined>((n, m) => (typeof n === 'object' ? n[m] : undefined), dico);

let manquants = 0;
for (const nomFichier of fs.readdirSync(dossierTextes).filter((f) => f.endsWith('.json'))) {
  const dico: Dictionnaire = JSON.parse(fs.readFileSync(path.join(dossierTextes, nomFichier), 'utf8'));
  for (const [cle, source] of cles) {
    if (typeof chercher(dico, cle) !== 'string') {
      console.log(`${nomFichier} : clé manquante "${cle}" (utilisée dans ${source})`);
      manquants++;
    }
  }
}
console.log(manquants ? `${manquants} texte(s) manquant(s).` : `Tous les textes sont présents (${cles.size} clés).`);
process.exit(manquants ? 1 : 0);
