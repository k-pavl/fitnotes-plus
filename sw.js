const CACHE_NAME = 'fitnotes-plus-v2-5-clean';
const ASSETS = ['./', './index.html', './manifest.json', './icon.svg'];

let swReadyTimer = null;
let swOvertimeTimer = null;

function clearSwTimers() {
  if (swReadyTimer) { clearTimeout(swReadyTimer); swReadyTimer = null; }
  if (swOvertimeTimer) { clearTimeout(swOvertimeTimer); swOvertimeTimer = null; }
}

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

self.addEventListener('message', event => {
  const msg = event.data || {};
  if (msg.type === 'CANCEL_REST') {
    clearSwTimers();
    return;
  }
  if (msg.type === 'SCHEDULE_REST') {
    clearSwTimers();
    const now = Date.now();
    const ex = msg.exerciseName || 'tu rutina';
    const readyDelay = Math.max(0, (msg.readyAt || now) - now);
    const overDelay = Math.max(0, (msg.overtimeAt || now) - now);
    if (readyDelay > 0 && readyDelay < 1800000) {
      swReadyTimer = setTimeout(() => {
        self.registration.showNotification('✓ Descanso cumplido', {
          body: `Listo para la siguiente serie de ${ex}.`,
          tag: 'fitnotes-timer',
          renotify: true,
          vibrate: [180, 90, 180]
        }).catch(() => {});
      }, readyDelay);
    }
    if (overDelay > readyDelay && overDelay < 1800000) {
      swOvertimeTimer = setTimeout(() => {
        self.registration.showNotification('⚠️ ¡Te colgaste en el descanso!', {
          body: `${ex}: ya te pasaste del tiempo de descanso. Volvé a entrenar.`,
          tag: 'fitnotes-overtime',
          renotify: true,
          requireInteraction: true,
          vibrate: [300, 120, 300, 120, 450]
        }).catch(() => {});
      }, overDelay);
    }
  }
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const client of list) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('./index.html');
    })
  );
});
