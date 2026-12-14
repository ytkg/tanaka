const prefix = 'tanaka-pages-';
const version = prefix + 'v39';
const scope = self.registration.scope;
const urls = [
  './', './diary/', './notes/', './notes/collection.css?v=3', './shelf/', './shelf/checks.css?v=1', './profile/', './offline.html',
  './navigation.js?v=23', './home.js?v=18', './diary/diary.js?v=17', './diary/style.css?v=39', './motion.js?v=20', './assets/tanaka-portrait.png', './assets/tanaka-diary-cutout.png', './assets/tanaka-plant-cutout.png', './assets/tanaka-profile-cutout.png', './assets/tanaka-notes-cutout.png',
  './diary/index.json', './diary/images/2026-12-12.png', './pwa.js?v=9',
  './manifest.webmanifest?v=8', './icons/apple-touch-icon-home.png',
  './icons/icon-192-home.png', './icons/icon-512-home.png', './icons/icon-512-home-maskable.png'
].map(path => new URL(path, scope).href);
const offline = new URL('./offline.html', scope).href;
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    await cache.addAll(urls.map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== version).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope) || request.headers.has('range')) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    try {
      const response = request.mode === 'navigate'
        ? await fetch(request.url, {cache:'no-cache', credentials:'same-origin'})
        : await fetch(request);
      if (response.ok && response.type === 'basic') {
        try { await cache.put(request, response.clone()); } catch { /* Storage can be unavailable. */ }
      }
      return response;
    } catch {
      const saved = await cache.match(request);
      if (saved) return saved;
      if (request.mode === 'navigate') return await cache.match(offline) || Response.error();
      return Response.error();
    }
  })());
});
