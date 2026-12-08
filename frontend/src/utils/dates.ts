import { locale, t, tn } from '../textes';

export function aujourdHui(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// '2015-03-12' -> '12 mars 2015'
export function formaterDate(
  iso: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' },
): string {
  if (!iso) return '';
  const [a, m, j] = iso.slice(0, 10).split('-').map(Number);
  return new Intl.DateTimeFormat(locale(), options).format(new Date(a, m - 1, j));
}

// Durée lisible entre deux dates : "10 ans", "3 mois", "12 jours".
export function formaterDuree(debut: string, fin: string | null): string {
  const d1 = new Date(debut);
  const d2 = fin ? new Date(fin) : new Date();
  let mois = (d2.getFullYear() - d1.getFullYear()) * 12 + (d2.getMonth() - d1.getMonth());
  if (d2.getDate() < d1.getDate()) mois--;
  if (mois >= 12) return tn('duree.ans', Math.floor(mois / 12));
  if (mois >= 1) return tn('duree.mois', mois);
  const jours = Math.max(0, Math.round((d2.getTime() - d1.getTime()) / 86400000));
  return tn('duree.jours', jours);
}

export function formaterPeriode(debut: string, fin: string | null): string {
  return fin
    ? t('dates.periode', { debut: formaterDate(debut), fin: formaterDate(fin) })
    : t('dates.depuis', { debut: formaterDate(debut) });
}
