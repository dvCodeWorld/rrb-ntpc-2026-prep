import { useCallback, useEffect, useState } from 'react';
import { loadPyqIndex } from './pyq';

/** Chromium's install prompt event (not in lib.dom). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface PwaState {
  /** the browser offers a one-tap install (Chrome / Edge / Android) */
  canInstall: boolean;
  /** iPhone / iPad Safari: no prompt exists, the user adds it from the Share sheet */
  iosHint: boolean;
  /** already running as an installed app */
  installed: boolean;
  install: () => Promise<void>;
  /** a new version has been downloaded and is waiting */
  updateReady: boolean;
  applyUpdate: () => void;
  dismissUpdate: () => void;
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari(): boolean {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return ios && /WebKit/.test(ua);
}

// set when the user taps "Reload" so the controllerchange of a first install does not reload the page
let updateRequested = false;

/**
 * Registers the service worker (production only) and tracks install / update state.
 * The worker (public/sw.js) precaches the app shell, so the app opens offline after the first visit.
 */
export function usePwa(): PwaState {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(() => isStandalone());
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const onController = () => {
      if (updateRequested) window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onController);

    let timer: number | undefined;
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .then((reg) => {
        const check = () => {
          // a waiting worker with no controller is the very first install: nothing to update
          if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
        };
        check();
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed') check();
          });
        });
        // long-lived installed apps: look for a new version now and then
        timer = window.setInterval(() => void reg.update().catch(() => undefined), 60 * 60 * 1000);
      })
      .catch(() => undefined); // offline support is optional; the app works without it
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onController);
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, []);

  const install = useCallback(async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null); // the event can only be used once
  }, [installEvent]);

  const applyUpdate = useCallback(() => {
    updateRequested = true;
    waiting?.postMessage('SKIP_WAITING');
  }, [waiting]);

  return {
    canInstall: !installed && installEvent !== null,
    iosHint: !installed && isIosSafari(),
    installed,
    install,
    updateReady: waiting !== null && !updateDismissed,
    applyUpdate,
    dismissUpdate: () => setUpdateDismissed(true),
  };
}

// ------------------------------------------------------------------ offline question bank
const OFFLINE_KEY = 'rrb_offline_bank_v1';

interface CacheProgress {
  done: number;
  total: number;
  failed: number;
  finished: boolean;
}

export interface OfflineBankState {
  /** a service worker controls the page (production build in a supporting browser) */
  available: boolean;
  /** ISO date of the last complete download, or null */
  savedAt: string | null;
  busy: boolean;
  progress: { done: number; total: number } | null;
  error: string | null;
  download: () => Promise<void>;
}

function readSavedAt(): string | null {
  try {
    return window.localStorage.getItem(OFFLINE_KEY);
  } catch {
    return null;
  }
}

/**
 * Downloads every previous-year question chunk (~23 MB) into the service worker's cache so any mock
 * works with no internet. Question images are not included: they are cached as they are viewed.
 */
export function useOfflineBank(): OfflineBankState {
  const [savedAt, setSavedAt] = useState<string | null>(() => readSavedAt());
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let alive = true;
    void navigator.serviceWorker.ready.then(() => {
      if (alive) setAvailable(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const download = useCallback(async () => {
    setBusy(true);
    setError(null);
    setProgress({ done: 0, total: 1 });
    try {
      const [index, reg] = await Promise.all([loadPyqIndex(), navigator.serviceWorker.ready]);
      const worker = reg.active;
      if (!worker) throw new Error('The offline helper is not running yet. Reload the page and try again.');
      const paths = [
        'index.json',
        'tags.json',
        ...index.chunks.map((c) => `c/${c}.json`),
        ...index.chunks.map((c) => `t/${c}.json`),
      ];
      const failed = await new Promise<number>((resolve, reject) => {
        const channel = new MessageChannel();
        const timer = window.setTimeout(() => reject(new Error('Timed out. Check your connection and try again.')), 10 * 60 * 1000);
        channel.port1.onmessage = (e: MessageEvent<CacheProgress>) => {
          setProgress({ done: e.data.done, total: e.data.total });
          if (e.data.finished) {
            window.clearTimeout(timer);
            resolve(e.data.failed);
          }
        };
        worker.postMessage({ type: 'CACHE_PYQ', paths }, [channel.port2]);
      });
      if (failed > 0) throw new Error(`${failed} files could not be downloaded. Check your connection and try again.`);
      const now = new Date().toISOString();
      try {
        window.localStorage.setItem(OFFLINE_KEY, now);
      } catch {
        /* private mode: the download still worked */
      }
      setSavedAt(now);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }, []);

  return { available, savedAt, busy, progress, error, download };
}
