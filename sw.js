// Nur öffentliche App-Dateien. Keine Firebase-Anfragen, privaten Daten oder Bilder der Kompendien.
const PREFIX = 'noerdliche-lande-shell-';
const CACHE = PREFIX + '0.6.0';
const root = new URL('./', self.location.href);
const url = path => new URL(path, root).href;
const files = ['index.html','style.css?v=060','app.js?v=060','model.js?v=060','firebase.js?v=060','config.js?v=060','catalog.js?v=060','catalog-model.js?v=060','tools.js?v=060','tools-model.js?v=060','loot.js?v=060','loot-model.js?v=060','weather.js?v=060','weather-model.js?v=060','world.js?v=060','world-model.js?v=060','map-template.js?v=060','pwa.js?v=060','manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png','icon-maskable.png'];
const allowed = new Set(files.map(url));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(files.map(path => new Request(url(path), {cache:'reload'})))));
});
// Neue Version erst aktivieren, wenn die bisherige nicht mehr benutzt wird.
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const target = new URL(req.url);
  if (target.origin !== root.origin) return;
  if (req.mode === 'navigate' && (target.pathname === root.pathname || target.pathname === root.pathname + 'index.html')) {
    event.respondWith(fetch(req).catch(async () => (await (await caches.open(CACHE)).match(url('index.html'))) || Response.error()));
  } else if (allowed.has(req.url)) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(req)).then(hit => hit || fetch(req)));
  }
});
