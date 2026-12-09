/* RRB NTPC & Station Master prep — service worker.
 *
 * Offline strategy (see docs/ARCHITECTURE.md "PWA"):
 *  - The app shell (index.html, every built JS/CSS chunk, icons, manifest) is precached at install.
 *    The build (vite.config.ts `pwaServiceWorker`) fills in BUILD_ID, DATA_ID and PRECACHE below.
 *  - Page loads are network-first (so a deploy shows up at once), falling back to the cached shell
 *    when offline or when the network takes more than 5 s.
 *  - Previous-year question data (/pyq/**) is cached as you use it, cache-first. DATA_ID is a hash of
 *    pyq/index.json, so rebuilding the bank starts a fresh cache and drops the old one.
 *  - "Save questions offline" (message CACHE_PYQ) downloads every question chunk up front.
 *  - Google Fonts (Inter, Noto Sans Devanagari) are cached stale-while-revalidate.
 *  - A new version waits until the page asks for it (message "SKIP_WAITING"), so lazy chunks of the
 *    version you are using are never deleted under you.
 */
const BUILD_ID = '__BUILD_ID__';
const DATA_ID = '__DATA_ID__';
const SHELL_CACHE = `rrb-shell-${BUILD_ID}`;
const DATA_CACHE = `rrb-pyq-${DATA_ID}`;
const FONT_CACHE = 'rrb-fonts-v1';
const PRECACHE = /*__PRECACHE__*/ [];

const scopeUrl = new URL(self.registration.scope);
const abs = (path) => new URL(path, scopeUrl).href;
const relPath = (u) => (u.pathname.startsWith(scopeUrl.pathname) ? u.pathname.slice(scopeUrl.pathname.length) : u.pathname);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((p) => new Request(abs(p), { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL_CACHE, DATA_CACHE, FONT_CACHE]);
      for (const name of await caches.keys()) {
        if (name.startsWith('rrb-') && !keep.has(name)) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  // "Save question bank offline": the page sends the pyq/ paths to fetch and gets progress back
  else if (event.data && event.data.type === 'CACHE_PYQ' && event.ports[0]) {
    event.waitUntil(cachePyq(event.data.paths, event.ports[0]));
  }
});

// Everything is keyed by URL. `ignoreVary` matters: some servers (e.g. `vite preview`) answer with
// `Vary: Origin`, and module-script requests carry an Origin header the precache request lacked.
const MATCH = { ignoreVary: true };

/** Fetch the given pyq/ files into the data cache (4 at a time). 404s are fine: not every chunk has a translation file. */
async function cachePyq(paths, port) {
  const cache = await caches.open(DATA_CACHE);
  const queue = paths.slice();
  let done = 0;
  let failed = 0;
  const worker = async () => {
    while (queue.length) {
      const request = abs(`pyq/${queue.shift()}`);
      try {
        if (!(await cache.match(request, MATCH))) {
          const res = await fetch(request);
          if (res.status === 200) await cache.put(request, res);
          else if (res.status !== 404) failed += 1;
        }
      } catch {
        failed += 1;
      }
      done += 1;
      port.postMessage({ done, total: paths.length, failed, finished: false });
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  port.postMessage({ done, total: paths.length, failed, finished: true });
}

async function putIfOk(cacheName, request, response) {
  // 200 only (never partial 206); opaque font responses are fine too
  if (response && (response.status === 200 || response.type === 'opaque')) {
    const cache = await caches.open(cacheName);
    await cache.put(request, response.clone());
  }
  return response;
}

async function cacheFirst(request, cacheName) {
  const hit = await caches.match(request, { cacheName, ...MATCH });
  if (hit) return hit;
  return putIfOk(cacheName, request, await fetch(request));
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request, MATCH);
  const refresh = fetch(request)
    .then((res) => putIfOk(cacheName, request, res))
    .catch(() => undefined);
  return hit ?? (await refresh) ?? Response.error();
}

async function navigate(request) {
  try {
    return await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000)),
    ]);
  } catch {
    const shell = await caches.match(abs('index.html'), { cacheName: SHELL_CACHE, ...MATCH });
    return shell ?? Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (request.mode === 'navigate') {
    event.respondWith(navigate(request));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(staleWhileRevalidate(request, FONT_CACHE));
    return;
  }
  if (url.origin !== self.location.origin) return;

  const path = relPath(url);
  if (path.startsWith('pyq/')) {
    event.respondWith(cacheFirst(request, DATA_CACHE));
  } else if (path.startsWith('assets/') || path.startsWith('icons/') || path === 'favicon.svg' || path === 'manifest.webmanifest') {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
  }
});
