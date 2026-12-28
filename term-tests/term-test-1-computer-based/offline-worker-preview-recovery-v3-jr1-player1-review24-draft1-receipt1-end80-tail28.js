import {journalRecorderCache} from '../term-test-1-k56-computer-based/journal-recorder-cache-v1.mjs';
import { ASSETS, ASSET_HASHES, ASSET_BUILD_ID } from './offline-assets-preview-recovery-v3-jr1-player1-review24-draft1-receipt1-end80-tail28.mjs';

const build='term1-k67-cbt-shell-v1';
const base=new URL('./',self.location.href);
const cacheName=build+'-parallel-'+ASSET_BUILD_ID;
const entry='index-preview-recovery-v3-jr1-player1-review24-draft1-receipt1-end80-tail28.html';
const assetsByPath=new Set(ASSETS.map(asset=>new URL(asset,base).pathname));
const url=asset=>new URL(asset,base);

async function verify(response,asset) {
  if (!response?.ok) throw Error('Thiếu tài nguyên '+asset);
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer()));
  const digest=Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
  if (digest!==ASSET_HASHES[asset]) throw Error('Tài nguyên chưa khớp bản bài thi '+asset);
  return response;
}

const journal=journalRecorderCache({assets:ASSETS,assetBuildId:ASSET_BUILD_ID,url,verify});

self.addEventListener('install', event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  const required=journal.requiredAssets;
  for (let index=0;index<required.length;index+=6) {
    await Promise.all(required.slice(index,index+6).map(async asset=>{
      const request=url(asset);
      request.searchParams.set('examBuild',ASSET_BUILD_ID);
      const response=await verify(await fetch(request,{cache:'reload'}),asset);
      await cache.put(url(asset),response);
    }));
  }
  // Defer activation until the requesting page checks other open exams.
})()));

self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message',event=>{
  const port=event.ports[0];
  if (event.data?.type==='ACTIVATE') {
    event.waitUntil((async()=>{
      const others=(await self.clients.matchAll({type:'window',includeUncontrolled:true}))
        .filter(c=>c.id!==event.source?.id&&c.url.startsWith(base.href));
      // Two tabs running this same version may still open in parallel.
      // A previous version never receives a forced controller change.
      const compatible=await Promise.all(others.map(client=>new Promise(resolve=>{
        const channel=new MessageChannel();
        const done=ok=>{clearTimeout(timer);channel.port1.close();resolve(ok);};
        const timer=setTimeout(()=>done(false),1200);
        channel.port1.onmessage=e=>done(e.data?.version===1);
        try {client.postMessage({type:'PREVIEW_SHELL_COMPATIBLE'},[channel.port2]);}
        catch {done(false);}
      })));
      if(compatible.some(ok=>!ok)){
        port?.postMessage({ok:false,error:'Bài đang mở ở tab khác. Hãy giữ tab đang làm.'});
        return;
      }
      await self.skipWaiting();
      port?.postMessage({ok:true});
    })());
  }
  if (event.data?.type==='PREPARE') event.waitUntil((async()=>{
    try {
      const cache=await caches.open(cacheName);
      for (const asset of journal.requiredAssets) await verify(await cache.match(url(asset)),asset);
      port?.postMessage({ok:true,build,assetBuildId:ASSET_BUILD_ID});
    } catch (error) { port?.postMessage({ok:false,error:error.message}); }
  })());
});

self.addEventListener('fetch',event=>{
  const {request}=event;
  const target=new URL(request.url);
  if (request.method!=='GET' || target.origin!==base.origin) return;
  const navigation=request.mode==='navigate' && target.pathname.startsWith(base.pathname);
  if (!navigation && !assetsByPath.has(target.pathname)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    if (navigation) {
      try {
        const online=await fetch(request,{cache:'no-store',signal:AbortSignal.timeout(4000)});
        if (online.ok) return online;
      } catch { /* A verified document is ready for offline reload. */ }
      return await cache.match(url(entry)) || Response.error();
    }
    const cached=await cache.match(request,{ignoreSearch:true});
    if(cached)return cached;
    if(journal.handles(target.pathname))return (await journal.get(cache)) ?? new Response(null,{status:503});
    return fetch(request);
  })());
});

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

installOptionalPlayer(self);
