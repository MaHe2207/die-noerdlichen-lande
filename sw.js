// Nur öffentliche App-Dateien. Keine Firebase-Anfragen, privaten Daten oder Bilder der Kompendien.
const PREFIX = 'noerdliche-lande-shell-';
const CACHE = PREFIX + '0.9.2';
const root = new URL('./', self.location.href);
const url = path => new URL(path, root).href;
const files = ['gis-restore-model.js?v=092','restore-model.js?v=092','backup.js?v=092','backup-model.js?v=092','index.html','story.js?v=092','story-model.js?v=092','style.css?v=092','app.js?v=092','model.js?v=092','firebase.js?v=092','config.js?v=092','catalog.js?v=092','catalog-model.js?v=092','tools.js?v=092','tools-model.js?v=092','loot.js?v=092','loot-model.js?v=092','weather.js?v=092','weather-model.js?v=092','travel.js?v=092','travel-model.js?v=092','coach-model.js?v=092','travel-spec.js?v=092','world.js?v=092','world-model.js?v=092','map-template.js?v=092','pwa.js?v=092','manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png','icon-maskable.png'];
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
