// Nur öffentliche App-Dateien. Keine Firebase-Anfragen, privaten Daten oder Bilder der Kompendien.
const PREFIX = 'noerdliche-lande-shell-';
const CACHE = PREFIX + '0.9.1';
const root = new URL('./', self.location.href);
const url = path => new URL(path, root).href;
const files = ['restore-model.js?v=091','backup.js?v=091','backup-model.js?v=091','index.html','story.js?v=091','story-model.js?v=091','style.css?v=091','app.js?v=091','model.js?v=091','firebase.js?v=091','config.js?v=091','catalog.js?v=091','catalog-model.js?v=091','tools.js?v=091','tools-model.js?v=091','loot.js?v=091','loot-model.js?v=091','weather.js?v=091','weather-model.js?v=091','travel.js?v=091','travel-model.js?v=091','coach-model.js?v=091','travel-spec.js?v=091','world.js?v=091','world-model.js?v=091','map-template.js?v=091','pwa.js?v=091','manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png','icon-maskable.png'];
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
