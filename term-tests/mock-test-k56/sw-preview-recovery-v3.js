const cacheName = 'mock-k56-shell-v13:' + self.registration.scope;
const assets = ['./', './style.css', './reference.css', './app-preview-recovery-v3.mjs', '../shared/sample-play-preview-recovery-v3.mjs', '../shared/preview-recovery-v3.mjs', './questions.mjs', './result.mjs',
  './config.mjs', './source-sans.woff2', './logo.png', './favicon.svg'].map(path => new URL(path, self.registration.scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)));
});
self.addEventListener('fetch', event => {
  const url=new URL(event.request.url),scope=new URL(self.registration.scope);
  const entry=event.request.mode==='navigate'&&url.origin===scope.origin&&
    (url.pathname===scope.pathname||url.pathname===scope.pathname+'index.html');
  if (event.request.method !== 'GET' || (!entry&&!assets.includes(event.request.url))) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const response = await caches.match(entry?scope.href:event.request.url, { cacheName });
    return response ?? Response.error();
  }));
});
