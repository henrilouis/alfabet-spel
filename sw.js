// Offline support: cache the app shell, serve from cache, update in the background.
const CACHE = 'alfabet-v24';
const FILES = [
  './', 'index.html', 'css/style.css', 'js/app.js', 'js/data.js', 'js/speech.js', 'js/store.js', 'js/phrases.js', 'js/ui.js', 'js/write.js', 'js/strokes.js', 'js/spell.js', 'js/math.js', 'js/build.js', 'js/sfx.js', 'audio/index.json',
  'manifest.webmanifest', 'fonts/andika-latin-400-normal.woff2', 'fonts/andika-latin-700-normal.woff2',
  'fonts/archivo-black-latin-400-normal.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Network first, so updates show up right away; the cache is only for offline use.
// Recordings never change for the same file name, so those come from the cache first.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const isClip = /\/audio\/[0-9a-f]+\.mp3$/.test(new URL(e.request.url).pathname);
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(e.request);
      if (isClip && cached) return cached;
      try {
        const res = await fetch(e.request, { cache: 'no-cache' });
        if (res.ok) cache.put(e.request, res.clone());
        return res;
      } catch (err) {
        if (cached) return cached;
        throw err;
      }
    }),
  );
});
