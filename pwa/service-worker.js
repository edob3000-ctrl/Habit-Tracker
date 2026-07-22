/* Habit Tracker – Service Worker
 * Strategie:
 *  - App-Shell (HTML/JS/CSS/Icons): Cache-First (offline installierbar)
 *  - API-Aufrufe an Google Apps Script: Network-First mit Fallback auf Queue
 *  Version bei jeder Änderung hochzählen, damit alte Caches gelöscht werden.
 */
const CACHE = 'habit-tracker-v1';
const SHELL = [
  './',
  './index.html',
  './support.js',
  './pwa/app-sync.js',
  './pwa/manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);

  // Google Apps Script API: immer zuerst Netzwerk versuchen
  if (url.hostname.includes('script.google.com')) {
    e.respondWith(
      fetch(e.request).catch(() =>
        new Response(JSON.stringify({ ok: false, offline: true }), {
          headers: { 'Content-Type': 'application/json' }
        })
      )
    );
    return;
  }

  // App-Shell: Cache-First
  e.respondWith(
    caches.match(e.request).then((hit) =>
      hit ||
      fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match('./index.html'))
    )
  );
});

// Optional: Web-Push (später). Registrierung + VAPID-Key nötig.
self.addEventListener('push', (e) => {
  const data = (() => { try { return e.data.json(); } catch (_) { return {}; } })();
  const title = data.title || 'Habit Tracker';
  e.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || 'Zeit fürs Tracking 👀',
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
      data: data.url || './'
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow(e.notification.data || './'));
});
