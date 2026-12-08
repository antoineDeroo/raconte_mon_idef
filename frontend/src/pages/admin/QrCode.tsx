import { t } from '../../textes';

export default function QrCode() {
  return (
    <div className="space-y-4 text-center">
      <p className="text-sm text-stone-600">{t('admin.qrcode.explication')}</p>
      <img src="/api/qrcode.svg" alt={t('admin.qrcode.alt')} className="mx-auto w-64 rounded-2xl bg-white p-2 ring-1 ring-stone-100" />
      <div className="flex justify-center gap-3">
        <a href="/api/qrcode.png" download="qrcode-raconte-mon-idef.png" className="rounded-2xl bg-primaire px-4 py-3 text-sm font-semibold text-white">
          {t('admin.qrcode.png')}
        </a>
        <a href="/api/qrcode.svg" download="qrcode-raconte-mon-idef.svg" className="rounded-2xl border border-stone-300 px-4 py-3 text-sm font-semibold text-stone-700">
          {t('admin.qrcode.svg')}
        </a>
      </div>
    </div>
  );
}
