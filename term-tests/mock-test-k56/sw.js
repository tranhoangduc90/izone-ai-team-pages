const cacheName = 'mock-k56-shell-v11:' + self.registration.scope;
const assets = ['./', './style.css', './reference.css', './app.mjs?v=11', './questions.mjs', './result.mjs',
  './config.mjs', './source-sans.woff2', './logo.png', './favicon.svg'].map(path => new URL(path, self.registration.scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !assets.includes(event.request.url)) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const response = await caches.match(event.request.url, { cacheName });
    return response ?? Response.error();
  }));
});
