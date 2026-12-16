const CACHE_NAME = 'fitnotes-plus-v2-18-0';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './core.js',
  './timers.js',
  './workout.js',
  './library.js',
  './analytics.js',
  './sync.js',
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

// Stale-while-revalidate: instant offline/gym open from cache + background update
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.url.includes('googleapis.com') || req.url.includes('accounts.google.com')) return;
  event.respondWith(
    caches.open(CACHE_NAME).then(cache =>
      cache.match(req).then(cached => {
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
