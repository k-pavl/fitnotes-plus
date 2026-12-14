const CACHE_NAME = 'fitnotes-plus-v2-15-2';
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
  './icon-05.svg',
  './icon-05-192.png',
  './icon-05-512.png',
  './icon-02.svg',
  './icon-02-192.png',
  './icon-02-512.png'
];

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

// Network-first so future GitHub Pages updates arrive automatically without touching IndexedDB
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.url.includes('googleapis.com') || req.url.includes('accounts.google.com')) return;
  event.respondWith(
    fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE_NAME).then(c => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req))
  );
});
