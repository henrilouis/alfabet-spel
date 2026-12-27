// Offline support: save the app, serve it from the network first so updates show
// up right away, and use what was saved when there is no network.
// vite.config.ts puts the list of files and the version in when it builds.
declare const APP_FILES: string[];
declare const APP_VERSION: string;
declare const self: ServiceWorkerGlobalScope;

const APP = `alfabet-${APP_VERSION}`;
// Recordings never change for the same file name, so they stay across versions.
const VOICE = 'alfabet-stem';

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(APP)
      .then((cache) => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(removeOldVersions().then(() => self.clients.claim()));
});

async function removeOldVersions() {
  const names = await caches.keys();
  await Promise.all(names.filter((n) => n !== APP && n !== VOICE).map((n) => caches.delete(n)));
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const isClip = /\/audio\/[0-9a-f]+\.mp3$/.test(new URL(request.url).pathname);
  e.respondWith(isClip ? savedFirst(request) : networkFirst(request));
});

// ignoreVary: some servers say a file depends on who asks for it, but ours don't.
async function savedFirst(request: Request): Promise<Response> {
  const cache = await caches.open(VOICE);
  return (await cache.match(request, { ignoreVary: true })) ?? fetchAndSave(request, cache);
}

async function networkFirst(request: Request): Promise<Response> {
  const cache = await caches.open(APP);
  try {
    return await fetchAndSave(request, cache);
  } catch (err) {
    const saved = await cache.match(request, { ignoreVary: true });
    if (saved) return saved;
    throw err;
  }
}

// A part of a file (status 206) can't be saved.
async function fetchAndSave(request: Request, cache: Cache): Promise<Response> {
  const response = await fetch(request, { cache: 'no-cache' });
  if (response.status === 200) await cache.put(request, response.clone());
  return response;
}
