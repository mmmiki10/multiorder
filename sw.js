// MultiOrder Service Worker v1.5 (Network-First + Offline Shell for PWA & Google Play TWA)
const CACHE_NAME = 'multiorder-shell-v33';
const SHELL_ASSETS = [
  './',
  './index.html',
  './pricing.html',
  './terms.html',
  './privacy.html',
  './refund.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './app-config.js',
  './i18n.js',
  './tenant-engine.js',
  './billing-engine.js',
  './app-core.js',
  './app-features.js',
  './boris.js'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(SHELL_ASSETS.map((url) => cache.add(url)));
    }).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never intercept Supabase API, auth, or third-party tile/CDN traffic
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        // Match exact request first, then ignore query-string version tags (?v=multiorder-v29)
        const cached =
          (await caches.match(req)) ||
          (await caches.match(req, { ignoreSearch: true }));
        if (cached) return cached;
        // Only fall back to index.html for HTML document navigations — NEVER for JS/JSON/image assets
        if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
          const shellIndex = await caches.match('./index.html', { ignoreSearch: true });
          if (shellIndex) return shellIndex;
        }
        return new Response('', { status: 503, statusText: 'Offline' });
      })
  );
});
