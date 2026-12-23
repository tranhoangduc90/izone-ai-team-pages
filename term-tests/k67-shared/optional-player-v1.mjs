// Only versioned public scripts. Never observe exam API calls, audio bytes or credentials.
export const playerScripts = [
  [
    "../k67-shared/public-audio.js?audioStatus=20261111-audio-status-v1&rev=20261026-term1-replay1&journal=20261024-startup-v2&resilience=20261027-v1&audio=20261028-part-rescue-v1&diagnostics=20261105-v2&k67rev=20261017-pages-v1",
    "9276d58ce2fe43c10b283c4bde9f329562c61d792f591fed35044ebe34fddf16"
  ],
  [
    "../../shared/audio/transport.mjs?v=20261026-term1-replay1&journal=20261024-startup-v2&resilience=20261027-v1&audio=20261028-part-rescue-v1",
    "a7a4cb95e2fb1fe0bdb9911af1901ad8142d8c384975a639c7fec27c07625901"
  ],
  [
    "../../shared/audio/chunks.mjs?v=20261028-part-rescue-v1",
    "6796d41d2da64a33b5981fb16a612535770d61ab24bfda755309fb0beb5f941c"
  ]
];

export function installOptionalPlayer(scope) {
  const expected = new Map(playerScripts.map(([path, hash]) => [new URL(path,scope.location.href).href,hash]));
  const cacheName = 'k67-player-v1:' + scope.registration.scope;
  async function valid(response, url) {
    if (response?.status !== 200 || response.redirected || response.url !== url ||
        !/^(?:text|application)\/javascript(?:;|$)/i.test(response.headers.get('content-type')) ||
        /(?:no-store|private)/i.test(response.headers.get('cache-control') || '')) return false;
    const bytes = await response.clone().arrayBuffer();
    const hash = await scope.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hash), n=>n.toString(16).padStart(2,'0')).join('') === expected.get(url);
  }
  scope.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET' || req.destination !== 'script' || !expected.has(req.url) ||
        req.headers.has('range') || req.headers.has('authorization') || req.cache === 'no-store') return;
    const network = scope.fetch(req);
    // Register cloning first, before the network response can be consumed by the client.
    event.waitUntil(network.then(async response => {
      const copy = response.clone();
      if (await valid(copy, req.url)) await (await scope.caches.open(cacheName)).put(req, copy);
    }).catch(()=>{}));
    event.respondWith(network.catch(async failure => {
      try {
        const cached = await scope.caches.match(req,{cacheName});
        if (await valid(cached, req.url)) return cached;
      } catch { /* Preserve the native failure and recovery UI. */ }
      throw failure;
    }));
  });
}
