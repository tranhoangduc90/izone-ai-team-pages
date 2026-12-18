// Only the visible client asking for this verified release may activate it.
// A sibling tab editing an existing exam always keeps its current worker.
self.addEventListener('message',event=>{
 const scope=new URL(self.registration.scope);
 if(event.data?.type!=='REQUEST_SHELL_ACTIVATION'||!event.source?.url?.startsWith(scope.href))return;
 event.waitUntil((async()=>{
   const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
   if(windows.some(client=>client.id!==event.source.id&&client.url.startsWith(scope.href)))return;
   await self.skipWaiting();
 })());
});
importScripts('../substitute-skill-shared/legacy-demo-worker.js');
const IMAGE_PREVIOUS_CACHE='ic2311-listening-retake-shell-20261110-k56-picker-v1-20261111-audio-status-v1-20261112-submission-reconciliation-20261114-retake-log-v1-20261116-listening-report-v1-20261118-parity12-preview-20261125-v1-listening-recovery-20261125-v2-journey-20261127-v1-journal-cloud-v1-lobby-v1-close-v1';
const IMAGES_CACHE=IMAGE_PREVIOUS_CACHE+'-listening-images-v2';
const BEFORE_PACING=IMAGES_CACHE+'-preview-recovery-v3';
const CACHE=BEFORE_PACING+'-jr2';
const PREVIOUS_CACHES=[BEFORE_PACING,IMAGES_CACHE+'-preview-recovery-v1',IMAGES_CACHE,IMAGE_PREVIOUS_CACHE,"ic2311-listening-retake-shell-20261110-k56-picker-v1-20261111-audio-status-v1-20261112-submission-reconciliation-20261114-retake-log-v1-20261116-listening-report-v1-20261118-parity12-preview-20261125-v1-listening-recovery-20261125-v2-journey-20261127-v1-journal-cloud-v1-lobby-v1","ic2311-listening-retake-shell-20261110-k56-picker-v1-20261111-audio-status-v1-20261112-submission-reconciliation-20261114-retake-log-v1-20261116-listening-report-v1-20261118-parity12-preview-20261125-v1-listening-recovery-20261125-v2-journey-20261127-v1-journal-cloud-v1","ic2311-listening-retake-shell-20261110-k56-picker-v1-20261111-audio-status-v1-20261112-submission-reconciliation-20261114-retake-log-v1-20261116-listening-report-v1-20261118-parity12-preview-20261125-v1-listening-recovery-20261125-v2-journey-20261127-v1","ic2311-listening-retake-shell-20261110-k56-picker-v1-20261111-audio-status-v1-20261112-submission-reconciliation-20261114-retake-log-v1-20261116-listening-report-v1-20261118-parity12-preview-20261125-v1-listening-recovery-20261125-v2",'ic2311-listening-retake-shell-20261110-k56-picker-v1-20261111-audio-status-v1-20261112-submission-reconciliation-20261114-retake-log-v1-20261116-listening-report-v1-20261118-parity12-preview-20261125-v1-listening-recovery-20261125-v1','ic2311-listening-retake-shell-20261110-k56-picker-v1-20261111-audio-status-v1-20261112-submission-reconciliation-20261114-retake-log-v1-20261116-listening-report-v1-20261118-parity12-preview-20261125-v1','ic2311-listening-retake-shell-20261110-k56-picker-v1-20261111-audio-status-v1-20261112-submission-reconciliation-20261114-retake-log-v1-20261116-listening-report-v1-20261118-parity12','ic2311-listening-retake-shell-20261110-k56-picker-v1-20261111-audio-status-v1-20261112-submission-reconciliation-20261114-retake-log-v1-20261116-listening-report-v1','ic2311-listening-retake-shell-20261110-k56-picker-v1-20261111-audio-status-v1-20261112-submission-reconciliation-20261114-retake-log-v1','ic2311-listening-retake-shell-20261110-k56-picker-v1-20261111-audio-status-v1-20261112-submission-reconciliation','ic2311-listening-retake-shell-20261110-k56-picker-v1-20261111-audio-status-v1','ic2311-listening-retake-shell-20261110-k56-picker-v1'];
const shell=new URL('./',self.location.href);
const project=new URL('../../',shell);
const preparedMarker=new URL('offline-sw-audio-status-v1.js?shell-prepared=1',shell);
const isStatic=url=>url.origin===shell.origin&&url.pathname.startsWith(project.pathname)&&
 /\.(?:m?js|css|png|svg|woff2?|webp)$/.test(url.pathname)&&!url.pathname.includes('/api/');
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([
  new URL("../substitute-skill-shared/legacy-demo-offline-jr2.mjs",shell).href,
  new URL("../substitute-skill-shared/offline-jr2.mjs",shell).href,

  new URL("../shared/exam-journal/pacing-classes-v1.mjs",shell).href,
  new URL("../shared/exam-journal/recorder-classes-v1.mjs",shell).href,
  new URL("../substitute-shared/substitute-legacy-browser-cloud-v1-jr1.mjs",shell).href,
  new URL("../substitute-skill-shared/legacy-demo-entry-preview-recovery-v3-jr2.mjs",shell).href,
  new URL("../substitute-skill-shared/legacy-demo-offline-preview-recovery-v3-jr2.mjs",shell).href,
  new URL("../substitute-skill-shared/listening-journal-report-v1-jr1.mjs",shell).href,
  new URL("../substitute-skill-shared/listening-journal-v1-jr1.mjs",shell).href,
  new URL("../substitute-skill-shared/objective-controller-jr2.mjs",shell).href,
  new URL("../substitute-skill-shared/objective-controller-jr2.mjs?v=roster-picker-20261122",shell).href,
  new URL("../substitute-skill-shared/objective-controller-preview-recovery-v3-jr2.mjs",shell).href,
  new URL("../substitute-skill-shared/submission-journal-v1-jr1.mjs",shell).href,
  new URL("telemetry-journal-cloud-v1-jr1.mjs",shell).href,
  new URL("telemetry-journal-cloud-v1-jr1.mjs?v=sitting-release-20261122",shell).href,

  new Request(shell.href,{cache:'reload'}),
  new URL('../shared/preview-recovery-v3.mjs',shell).href,
  new URL('../ic2311-listening-retake-substitute1-k56/submission-reconciliation-preview-recovery-v3.mjs',shell).href,
  new URL('audio-listening-preview-recovery-v3.mjs',shell).href,
  new URL('../shared/sample-play-preview-recovery-v3.mjs',shell).href,
  new URL('../substitute-shared/alias-preview-recovery-v3.mjs',shell).href,
  new URL('app-journey-preview-recovery-v3-jr2.mjs',shell).href,
  new URL('boot-journey-preview-recovery-v3-jr2.js',shell).href,
  new URL('../substitute-skill-shared/listening-map-retry-v1.mjs',shell).href,
  new URL('../shared/listening-required-images-v1.mjs',shell).href
 ])));
});
self.addEventListener('activate',event=>{event.waitUntil(self.clients.claim());});
self.addEventListener('message',event=>{
 if(event.data?.type!=='PREPARE_LISTENING_SHELL'||!event.ports?.[0]||!Array.isArray(event.data.urls))return;
 const urls=[...new Set(event.data.urls)].slice(0,96).filter(value=>{
  try{return isStatic(new URL(value));}catch{return false;}
 });
 event.waitUntil(caches.open(CACHE).then(async cache=>{
  const results=await Promise.allSettled(urls.map(async url=>{if(!await cache.match(url))await cache.add(new Request(url,{cache:'reload'}));}));
  const ok=urls.length>0&&results.every(result=>result.status==='fulfilled');
  if(ok)await cache.put(preparedMarker,new Response('ready'));
  event.ports[0].postMessage({ok});
 }).catch(()=>event.ports[0].postMessage({ok:false})));
});
function legacyFetch(event){
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==shell.origin)return;
 const entry=request.mode==='navigate'&&(url.pathname===shell.pathname||url.pathname===shell.pathname+'index.html');
 if(!entry&&!isStatic(url))return;
 event.respondWith(fetch(request).catch(async error=>{
  const cache=await caches.open(CACHE);
  if(entry&&!await cache.match(preparedMarker)){
   for(const cacheName of PREVIOUS_CACHES){
    if(((cacheName===BEFORE_PACING||cacheName===PREVIOUS_CACHES[1])||cacheName===IMAGES_CACHE)&&!await caches.match(preparedMarker,{cacheName}))continue;
    const previousEntry=await caches.match(shell.href,{cacheName});
    if(previousEntry)return previousEntry;
   }
  }
  const cached=await cache.match(entry?shell.href:request);
  if(cached)return cached;
  // Match the exact original asset URL for tabs opened before the update.
  if(!entry){
   for(const cacheName of PREVIOUS_CACHES){
    const previous=await caches.match(request,{cacheName});
    if(previous)return previous;
   }
  }
  throw error;
 }));
}

self.addEventListener('fetch',event=>self.routeSubstituteDemoFetch(event,legacyFetch));
