const CACHE_NAME = 'fitnotes-plus-v2-29-0';
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=2.29.0',
  './core.js?v=2.29.0',
  './timers.js?v=2.29.0',
  './workout.js?v=2.29.0',
  './library.js?v=2.29.0',
  './analytics.js?v=2.29.0',
  './sync.js?v=2.29.0',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('message', event => { if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Stale-while-revalidate with ignoreSearch fallback for reliable offline boot
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.url.includes('googleapis.com') || req.url.includes('accounts.google.com')) return;
  event.respondWith(
    caches.open(CACHE_NAME).then(cache =>
      cache.match(req).then(exact => exact || cache.match(req, { ignoreSearch: true })).then(cached => {
        const netPromise = fetch(req).then(res => {
          if (res && res.ok && res.type !== 'opaque') {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        }).catch(() => cached);
        if (cached) {
          event.waitUntil(netPromise.catch(() => {}));
          return cached;
        }
        return netPromise;
      })
    )
  );
});
