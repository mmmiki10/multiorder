// MultiOrder Service Worker v2.0 (Atomic Core + Cache-First Versioned JS + Lie-Fi Timeout + Offline CDN Support)
const CACHE_VERSION = 'v58';
const SHELL_CACHE = `multiorder-shell-${CACHE_VERSION}`;
const CDN_CACHE = `multiorder-cdn-${CACHE_VERSION}`;

// Critical app shell: if any core file fails during install, abort update so existing working cache stays intact
const CORE_SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './app-config.js',
  './i18n.js',
  './tenant-engine.js',
  './billing-engine.js',
  './app-core.js',
  './app-features.js',
  './boris.js',
  './muse-upgrade.js'
];

// Secondary pages & icons: best-effort precache (won't block install if one fails)
const OPTIONAL_ASSETS = [
  './boris-offline.js',
  './mod-scanner.js',
  './mod-cards.js',
  './mod-map.js',
  './mod-guide.js',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './pricing.html',
  './terms.html',
  './privacy.html',
  './refund.html',
  './delete-account.html',
  './pages-common.css',
  './pages-lang.js'
];

// External static library CDNs safe to cache for true offline field resilience (NEVER cache Supabase API, geocoding, or map tiles)
const ALLOWED_CDN_HOSTS = new Set([
  'cdn.tailwindcss.com',
  'cdn.jsdelivr.net',
  'unpkg.com',
  'cdnjs.cloudflare.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
]);

function fetchWithTimeout(request, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('SW_FETCH_TIMEOUT')), timeoutMs);
    fetch(request)
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(async (cache) => {
      await cache.addAll(CORE_SHELL_ASSETS);
      await Promise.allSettled(OPTIONAL_ASSETS.map((url) => cache.add(url)));
      await self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL_CACHE, CDN_CACHE]);
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // 1) External static CDNs (Tailwind, Supabase SDK, Leaflet, Fonts) -> Stale-While-Revalidate
  if (url.origin !== self.location.origin) {
    if (!ALLOWED_CDN_HOSTS.has(url.hostname)) return;

    event.respondWith(
      caches.open(CDN_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetchWithTimeout(req, 5000)
          .then((res) => {
            if (res && (res.status === 200 || res.type === 'opaque')) {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }
        const netRes = await networkPromise;
        return netRes || new Response('', { status: 503, statusText: 'Offline CDN' });
      })
    );
    return;
  }

  // Never serve or cache server-side source files
  if (url.pathname.endsWith('.ts') || url.pathname.endsWith('.sql')) return;

  const isHtmlNavigation =
    req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html') ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html');

  // 2) Versioned same-origin JS/CSS assets (?v=multiorder-...) -> Cache-First (0ms load, zero double download)
  const isVersionedStatic =
    url.searchParams.has('v') &&
    (url.pathname.endsWith('.js') || url.pathname.endsWith('.css'));

  if (isVersionedStatic) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const exactCached = await cache.match(req);
        if (exactCached) return exactCached;

        try {
          const netRes = await fetchWithTimeout(req, 4500);
          if (netRes && netRes.status === 200 && netRes.type === 'basic') {
            cache.put(req, netRes.clone()).catch(() => {});
            cache.put(url.origin + url.pathname, netRes.clone()).catch(() => {});
          }
          return netRes;
        } catch (err) {
          const fallback = await cache.match(req, { ignoreSearch: true });
          if (fallback) return fallback;
          return new Response('', { status: 503, statusText: 'Offline' });
        }
      })
    );
    return;
  }

  // 3) HTML documents -> Network-First (revalidate HTTP cache) with 3s Lie-Fi timeout
  if (isHtmlNavigation) {
    const freshHtmlReq = new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' });
    event.respondWith(
      fetchWithTimeout(freshHtmlReq, 3000)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cached =
            (await caches.match(req)) ||
            (await caches.match(req, { ignoreSearch: true })) ||
            (await caches.match('./index.html', { ignoreSearch: true }));
          return cached || new Response('', { status: 503, statusText: 'Offline' });
        })
    );
    return;
  }

  // 4) Other same-origin static assets -> Network-First with 4s timeout
  event.respondWith(
    fetchWithTimeout(req, 4000)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cached =
          (await caches.match(req)) ||
          (await caches.match(req, { ignoreSearch: true }));
        return cached || new Response('', { status: 503, statusText: 'Offline' });
      })
  );
});
