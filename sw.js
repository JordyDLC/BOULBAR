/* Service worker: maakt de web-app offline bruikbaar.
   Bij elke nieuwe versie verandert VERSIE, waardoor de nieuwe bestanden worden opgehaald. */
const VERSIE = 'b06366599aa2';
const CACHE = `uren-toeslagen-${VERSIE}`;
const BESTANDEN = ["./", "app.css", "fonts.css", "fonts/inter-latin-400-normal.woff2", "fonts/inter-latin-500-normal.woff2", "fonts/inter-latin-600-normal.woff2", "fonts/inter-latin-700-normal.woff2", "fonts/inter-latin-800-normal.woff2", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "index.html", "jspdf/jspdf.umd.min.js", "manifest.webmanifest", "pdfjs/pdf.min.js", "pdfjs/pdf.worker.min.js", "privacy.html"];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(BESTANDEN.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('uren-toeslagen-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // De app zelf (index.html): eerst online de nieuwste versie, offline uit de cache
  const pad = new URL(req.url).pathname;
  const isApp = req.mode === 'navigate' || /\/(index\.html|app\.css|manifest\.webmanifest)$/.test(pad);
  if (isApp) {
    const sleutel = req.mode === 'navigate' ? 'index.html' : req;
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res.ok) { const kopie = res.clone(); caches.open(CACHE).then((c) => c.put(sleutel, kopie)); }
          return res;
        })
        .catch(() => caches.match(sleutel, { ignoreSearch: true }))
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).catch(() => (req.mode === 'navigate' ? caches.match('index.html') : Response.error()));
    })
  );
});

// Pushmelding van de BOULBAR-server (rooster gewijzigd), ook als de app dicht is
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { tekst: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(d.titel || 'BOULBAR', {
    body: d.tekst || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || 'rooster', renotify: true
  }));
});

// Tik op een melding: de app openen (of naar voren halen)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lijst) => {
    for (const c of lijst) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
