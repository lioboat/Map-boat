// Basic offline cache for app shell (very light). Not guaranteed for tiles.
const CACHE = 'lacnav-v1';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './icon.png',
  './manifest.webmanifest'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // network-first for map tiles & CDN; cache-first for app shell
  if (ASSETS.includes(url.pathname.replace(/\/+/g,'/'))) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
  }
});
