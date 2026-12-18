// Nur öffentliche App-Dateien. Keine Firebase-Anfragen, privaten Daten oder Bilder der Kompendien.
const PREFIX = 'noerdliche-lande-shell-';
const CACHE = PREFIX + '0.7.2';
const root = new URL('./', self.location.href);
const url = path => new URL(path, root).href;
const files = ['index.html','style.css?v=072','app.js?v=072','model.js?v=072','firebase.js?v=072','config.js?v=072','catalog.js?v=072','catalog-model.js?v=072','tools.js?v=072','tools-model.js?v=072','loot.js?v=072','loot-model.js?v=072','weather.js?v=072','weather-model.js?v=072','travel.js?v=072','travel-model.js?v=072','coach-model.js?v=072','travel-spec.js?v=072','world.js?v=072','world-model.js?v=072','map-template.js?v=072','pwa.js?v=072','manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png','icon-maskable.png'];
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
