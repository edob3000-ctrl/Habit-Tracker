/* Habit Tracker – Service Worker (liegt im Stammordner → Scope = gesamte App)
 * Version bei jeder Änderung hochzählen, damit alte Caches gelöscht werden.
 */
const CACHE = 'habit-tracker-v2';
const SHELL = [
  './',
  './index.html',
  './support.js',
  './app-sync.js',
  './manifest.json',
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
  const req = e.request;
  const url = new URL(req.url);

  // Google Apps Script API: immer zuerst Netzwerk
  if (url.hostname.includes('script.google.com')) {
    e.respondWith(
      fetch(req).catch(() =>
        new Response(JSON.stringify({ ok: false, offline: true }), {
          headers: { 'Content-Type': 'application/json' }
        })
      )
    );
    return;
  }

  // Navigationen: Netzwerk zuerst, sonst gecachte index.html (SPA-Fallback)
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('./index.html')));
    return;
  }

  // Übrige App-Shell: Cache-First
  e.respondWith(
    caches.match(req).then((hit) =>
      hit ||
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      })
    )
  );
});

// Optional: Web-Push (später)
self.addEventListener('push', (e) => {
  const data = (() => { try { return e.data.json(); } catch (_) { return {}; } })();
  e.waitUntil(
    self.registration.showNotification(data.title || 'Habit Tracker', {
      body: data.body || 'Zeit fürs Tracking.',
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
