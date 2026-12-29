// Both set by build.js: the version of exercises.js, and the page of every language.
const VERSION = '398507e7';
const PAGES = ['./', 'fr/', 'de/', 'en/', 'es/', 'it/'];
// Other projects on this origin share the cache storage, hence the prefix.
const PREFIX = 'rekenen-web-';
const CACHE = PREFIX + VERSION;
const FILES = [
  ...PAGES, ...PAGES.map(page => `${page}manifest.webmanifest`),
  `exercises.js?v=${VERSION}`, 'Viga-Regular.ttf', 'icon-192.png', 'icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(FILES.map(file => new Request(file, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(names => Promise.all(names
      .filter(name => name.startsWith(PREFIX) && name !== CACHE)
      .map(name => caches.delete(name))))
    .then(() => self.clients.claim()));
});

// Network first, so that an update is never hidden by the offline copy.
async function respond(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match(request) ?? (request.mode === 'navigate' && await cache.match(new URL('.', request.url)));
    if (saved) return saved;
    throw error;
  }
}

self.addEventListener('fetch', event => {
  const { method, url } = event.request;
  if (method === 'GET' && url.startsWith(self.registration.scope)) event.respondWith(respond(event.request));
});
