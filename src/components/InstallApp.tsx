import React, { useState } from 'react';
import { CircleCheck, Download, HardDriveDownload, LoaderCircle, RefreshCw, Share, X } from 'lucide-react';
import { useOfflineBank, type PwaState } from '../utils/pwa';

/** "Install" button for the header: one tap on Chrome/Edge/Android, a how-to on iPhone/iPad. */
export const InstallButton: React.FC<{ pwa: PwaState }> = ({ pwa }) => {
  const [help, setHelp] = useState(false);
  if (!pwa.canInstall && !pwa.iosHint) return null;
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => (pwa.canInstall ? void pwa.install() : setHelp((v) => !v))}
        title="Install this app on your device (works offline)"
        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Install app</span>
      </button>
      {help && (
        <div
          role="dialog"
          className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700 shadow-lg"
        >
          <button
            type="button"
            aria-label="Close"
            onClick={() => setHelp(false)}
            className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <p className="pr-4 font-bold text-slate-900">Add to Home Screen</p>
          <p className="mt-1">
            Tap <Share className="mx-0.5 inline h-3.5 w-3.5 align-text-bottom" /> <strong>Share</strong> in Safari,
            then <strong>Add to Home Screen</strong>. The app then opens full screen and works offline.
          </p>
        </div>
      )}
    </div>
  );
};

/** Bottom toast shown when a new version has been downloaded. */
export const UpdateToast: React.FC<{ pwa: PwaState }> = ({ pwa }) => {
  if (!pwa.updateReady) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl"
    >
      <RefreshCw className="h-4 w-4 shrink-0 text-indigo-300" />
      <span className="min-w-0 flex-1">A new version of the app is ready.</span>
      <button
        type="button"
        onClick={pwa.applyUpdate}
        className="shrink-0 rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-bold hover:bg-indigo-400"
      >
        Reload
      </button>
      <button
        type="button"
        aria-label="Later"
        onClick={pwa.dismissUpdate}
        className="shrink-0 text-slate-400 hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

/** Dashboard card: save all question data for offline use (the app shell is cached automatically). */
export const OfflineBankCard: React.FC = () => {
  const bank = useOfflineBank();
  if (!bank.available) return null;
  const pct = bank.progress ? Math.min(100, Math.round((bank.progress.done / Math.max(1, bank.progress.total)) * 100)) : 0;
  const saved = bank.savedAt
    ? new Date(bank.savedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : null;
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <HardDriveDownload className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-900">Study offline</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
            The app itself already works without internet. Save the 49,000+ previous-year questions too (about 23 MB — best
            on Wi-Fi) so every mock works offline. Question images load once and are kept as you view them.
          </p>
          {saved && !bank.busy && (
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CircleCheck className="h-3.5 w-3.5" /> Saved on {saved}
            </p>
          )}
          {bank.error && <p className="mt-1 text-xs font-medium text-rose-700">{bank.error}</p>}
        </div>
      </div>
      <button
        type="button"
        disabled={bank.busy}
        onClick={() => void bank.download()}
        className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:opacity-60"
      >
        {bank.busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        {bank.busy ? `Saving… ${pct}%` : saved ? 'Update offline copy' : 'Save questions offline'}
      </button>
    </section>
  );
};
