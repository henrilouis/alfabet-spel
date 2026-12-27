// Offline support: cache the app shell, serve from cache, update in the background.
const CACHE = 'alfabet-v33';
const PICTURES = [
  'aap', 'aardbei', 'ananas', 'anker', 'appel', 'auto', 'avocado', 'bal', 'ballon', 'banaan',
  'beer', 'bij', 'bloem', 'blok', 'boek', 'boom', 'boot', 'broccoli', 'brood', 'bus',
  'cactus', 'cadeau', 'circus', 'citroen', 'clown', 'computer', 'deur', 'dino', 'dolfijn', 'doos',
  'draak', 'druif', 'duif', 'duim', 'eekhoorn', 'eend', 'eenhoorn', 'egel', 'ei', 'emmer',
  'ezel', 'fee', 'fiets', 'flamingo', 'fles', 'frietjes', 'garnaal', 'geit', 'giraf', 'gitaar',
  'gorilla', 'haai', 'haan', 'hamer', 'hamster', 'hart', 'helikopter', 'hoed', 'hond', 'honing',
  'huis', 'iglo', 'inktvis', 'jas', 'jojo', 'jongen', 'jurk', 'kaars', 'kaas', 'kasteel',
  'kat', 'kers', 'kerstboom', 'kikker', 'kip', 'koala', 'koe', 'koekje', 'konijn', 'kreeft',
  'krokodil', 'kroon', 'lama', 'lamp', 'leeuw', 'lepel', 'lieveheersbeestje', 'lolly', 'luipaard', 'maan',
  'mand', 'mango', 'melk', 'mier', 'mug', 'muis', 'naald', 'nest', 'neus', 'neushoorn',
  'nijlpaard', 'ninja', 'olifant', 'oma', 'oog', 'opa', 'otter', 'paard', 'paddenstoel', 'pan',
  'panda', 'paraplu', 'pauw', 'peer', 'pet', 'pinda', 'pinguin', 'pizza', 'potlood', 'puzzel',
  'quad', 'radio', 'raket', 'rat', 'regenboog', 'ring', 'robot', 'roos', 'rugzak', 'rups',
  'schaap', 'schelp', 'schoen', 'school', 'sinaasappel', 'slak', 'slang', 'slee', 'sleutel', 'sneeuwpop',
  'sok', 'spin', 'step', 'ster', 'stoel', 'taart', 'tand', 'tas', 'telefoon', 'tent',
  'tijger', 'tomaat', 'tractor', 'trein', 'trommel', 'trompet', 'ufo', 'ui', 'uil', 'varken',
  'vis', 'vlag', 'vliegtuig', 'vlinder', 'voet', 'vogel', 'vork', 'vos', 'vulkaan', 'vuur',
  'walvis', 'watermeloen', 'wiel', 'wolf', 'wolk', 'worm', 'wortel', 'xylofoon', 'yoga', 'zaag',
  'zebra', 'zeehond', 'zeep', 'zon', 'zwaan',
].map((n) => `images/woorden/${n}.svg`);
const FILES = [
  './', 'index.html', 'css/style.css', 'js/app.js', 'js/data.js', 'js/speech.js', 'js/store.js', 'js/phrases.js', 'js/ui.js', 'js/random.js', 'js/plan.js', 'js/letters.js', 'js/sums.js', 'js/words.js', 'js/write.js', 'js/strokes.js', 'js/ink.js', 'js/draw.js', 'js/drawings.js', 'js/spell.js', 'js/math.js', 'js/build.js', 'js/models.js', 'js/bricks3d.js', 'js/vendor/three.js', 'js/sfx.js', 'audio/index.json',
  'manifest.webmanifest', 'fonts/andika-latin-400-normal.woff2', 'fonts/andika-latin-700-normal.woff2',
  'fonts/archivo-black-latin-400-normal.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...PICTURES,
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
