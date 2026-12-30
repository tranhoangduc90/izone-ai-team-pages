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
const PREVIOUS_VERIFIED_CACHE='substitute-test-1-k56-verified-shell-journey-20261127-v2';
const LATEST_VERIFIED_CACHE='substitute-test-1-k56-verified-shell-journey-20261127-v3';
const PREVIOUS_LOBBY_CACHE='substitute-test-1-k56-verified-shell-result-trace-readback-20261201-v2';
const OLD_LOBBY_CACHE=PREVIOUS_LOBBY_CACHE+'-lobby-v1';
const IMAGE_PREVIOUS_CACHE=OLD_LOBBY_CACHE+'-close-v1';
const IMAGES_CACHE=IMAGE_PREVIOUS_CACHE+'-listening-images-v2';
const LAST_PREVIEW_CACHE=IMAGES_CACHE+'-preview-recovery-v1';
const PREVIEW_V3_CACHE=IMAGES_CACHE+'-preview-recovery-v3';
const PREVIEW_V4_CACHE=IMAGES_CACHE+'-preview-recovery-v4';
const PREVIEW_V5_CACHE=IMAGES_CACHE+'-preview-recovery-v5';
const PRE_SECTIONS_CACHE=IMAGES_CACHE+'-preview-recovery-v6'+'-recovery24';
const CACHE=PRE_SECTIONS_CACHE+'-sections-v1';
const RESULT_EMAIL_CACHE='substitute-test-1-k56-verified-shell-result-20261201-email-v1';
const RESULT_REVIEW_V1_CACHE='substitute-test-1-k56-verified-shell-result-20261201-v1';
const PRIOR_VERIFIED_CACHE='substitute-test-1-k56-verified-shell-t4-cloud-v1-media-review-audio-20261126-v1';
const PRIOR_MEDIA_CACHE='substitute-test-1-k56-shell-t4-cloud-v1-media-review-20261125-v5';
const LAST_RELEASE_CACHE='substitute-test-1-k56-shell-t4-cloud-v1';
const PREVIOUS_CACHE='substitute-test-1-k56-shell-t4-v1';
const LEGACY_CACHE='substitute-test-1-k56-shell-20261110-listening-observations-v1';
const STATIC=["../substitute-shared/listening-sections-v1.css","./","../../shared/izone-favicon.svg?v=20261105","../shared/exam-journal/bridge-audio-status-v1.mjs?v=20261024-startup-v2&resilience=20261027-v1&diagnostics=20261105-v2&eofLog=20261108-v1&continuity=20261110-listening-observations-v1","../substitute-k56-shared/styles.css?rev=20261003-writing-save-cas-v1","styles.css?v=20261030-reading-heading-scroll","demo-reset.css","layout-updates.css","../substitute-shared/brand.css?v=20261014-exam-source-v1&uiRestore=20261108-v2","../substitute-shared/exam-controls.css?v=20261031-reading-workspace-v1","../substitute-shared/exam-controls.js?v=20261031-reading-workspace-v1","../../shared/red-focus-glow.js?v=20261102-r1","../shared/cbt-audio-download-status.css?v=20261111-audio-status-v1","../substitute-shared/izone-logo-color.png","../shared/desktop-exam-guard.css?v=20261027-v1&resilience=20261027-v1","../shared/desktop-exam-guard.js?v=20261027-v1&resilience=20261027-v1","../shared/exam-clock.js?v=20261026-v1&resilience=20261027-v1","../substitute-k56-shared/config.js?v=20261018-identity-v1&ej=20261024-production-r1","../substitute-test-1-k56/test-config.js?v=20261014-exam-source-v1&journal=20261024-startup-v2&diagnostics=20261107-v3&eofLog=20261108-v1","content.js?v=20260914-audio","audio-loader-audio-status-v1.js?v=20261024-cf512-1&journal=20261024-startup-v2&resilience=20261027-v1&audio=20261111-audio-status-v1&diagnostics=20261105-v2","../substitute-shared/state.js?v=20261019-cleanup-real-classes-v1&recovery=20261026-v1&examGuard=20261028-v1&demoEntry=20261030-v1&selectiveReset=20261031-v1&offline=20261107-v2","../substitute-shared/exam-timing-t4-v1.js","../shared/cbt-audio-start-label.js?rev=20261109-preview-10s-v1","../substitute-shared/listening-flow-v1.css?v=20261117-start-scroll-v1","bootstrap-t4-cloud-v1.js","demo-reset.js?v=20261013-demo-reset-only-v2","../substitute-shared/native-exam-ui-fixed-order-v1.mjs","offline-submission-t4-v1-writing-v1.mjs","../substitute-shared/backup-export-t4-v1.mjs","../substitute-shared/listening-outbox-t4-v1-writing-v1.mjs","../substitute-shared/submission-recovery-t4-v1-writing-v1.mjs","../substitute-k56-shared/app-substitute1-k56-cloud-v1-writing-v1.js","../substitute-shared/exam-view-first-frame-v1.js","annotations.js","../substitute-shared/listening-report-v1.mjs","../substitute-shared/listening-report-maps-v1.mjs","../substitute-shared/listening-report-evidence-v1.mjs","../substitute-shared/listening-report-outbox-v1.mjs","../substitute-shared/listening-prepare-v1.mjs","../substitute-shared/audio-preparation-audio-status-v1.mjs?v=20261111-audio-status-v1","../../shared/audio/direct.mjs?v=20261111-audio-status-v1","../../shared/audio/catalog.mjs?v=20261107-r2-direct1","../../shared/audio/direct-cache.mjs?v=20261107-r2-direct1","../shared/writing-submission.mjs","../../shared/substitute-student-identity.js","../../shared/student-identity.js","../../shared/student-identity-migration.js","../../shared/teacher-entry.js","../../shared/master170/question-layout-v1.1.mjs","../shared/audio-source-choice-audio-status-v1.js?v=20261027-v1&audio=20261028-part-rescue-v1&status=20261111-audio-status-v1","../shared/cbt-audio-download-status.mjs?v=20261111-audio-status-v1","../../shared/audio/transport-audio-status-v1.mjs","../shared/exam-journal/outbox.mjs","../shared/exam-journal/recorder.mjs?v=20261109-term1-writing-v1","../shared/exam-journal/audio-delivery-audio-status-v1.mjs?v=20261111-audio-milestones-v2","../../recordings/assets/fonts/SourceSansPro-Regular.ttf","../../recordings/assets/fonts/SourceSansPro-Bold.ttf","annotations.js?v=20261018-identity-v1&recovery=20261026-v1","../../shared/substitute-student-identity.js?v=20261018-identity-v1","../shared/writing-submission.mjs?v=20261105-writing-submit-v1","../shared/exam-journal/bridge-substitute1-k56-cloud-v1.mjs","../../shared/audio/direct-audio-status-v1.mjs?v=20261111-audio-milestones-v2","../../shared/student-identity.js?v=20261018-identity-v1","../../shared/student-identity-migration.js?v=20261018-identity-v1","../../shared/audio/catalog.mjs?v=20261101-natural-dyes1","../../shared/audio/chunks-audio-status-v1.mjs?v=20261111-audio-milestones-v2","../../shared/audio/protocol.mjs","../../shared/audio/config.mjs?v=20261026-term1-replay1","../shared/exam-journal/audio-delivery.mjs?v=20261024-startup-v2","../shared/exam-journal/pilot-browser-dispatch-log-renewal-v1.mjs","../../shared/audio/exam-audio-milestones-audio-status-v1.mjs?v=20261111-audio-milestones-v2","../shared/exam-journal/k67-pilot-browser-transport-log-renewal-v1.mjs","../shared/exam-journal/k67-pilot-legacy-drain-log-renewal-v1.mjs","../shared/exam-journal/bootstrap-capture-audio-status-v1.mjs?v=20261111-audio-milestones-v2","../shared/exam-journal/sealed-batch-log-renewal-v1.mjs","../shared/exam-journal/k67-pilot-browser-policy.mjs","../shared/exam-journal/sealed-batch.mjs","../shared/exam-journal/bridge-audio-status-v1.mjs?v=20261024-startup-v2&resilience=20261027-v1&diagnostics=20261105-v2&miniAudio=20261108-v1&termEof=20261108-v1&termK56Audio=20261108-v1&audioStatus=20261111-audio-milestones-v2","bootstrap-listening-images-v2.js","../shared/listening-required-images-v1.mjs","../substitute-shared/listening-prepare-v2.mjs","bootstrap-preview-recovery-v6.js","bootstrap-prior-preview-recovery-v6.js","../shared/sample-play-preview-recovery-v3.mjs","../shared/preview-recovery-v3.mjs","../substitute-shared/media-entry-preview-recovery-v3.js","../substitute-shared/exam-view-release-player-preview-recovery-v2.js","../substitute-shared/exam-view-first-frame-compat-preview-recovery-v2.js"];
const SHELL=new URL('./',self.location.href);
const PINNED_ASSETS={"../substitute-shared/listening-sections-v1.css":"850e75296c19e17b8a696b9f56cd71e921b5da466b9b67b3f92577c87eb5e4a0","./":"ddb157b5523d5a247801ff6ba0263b87513774f6549810af852cb2f122037291","../substitute-shared/audio-lobby-20261127-v2.js":"39e8be8de68334ce0eb83deb560344b4abd36c25e4863b615a619ffc551ba5af","../substitute-shared/exam-view-release-player-v1.js":"1416f2ee48208c30cb5bb7ef9d10c0a1248e42b112b6269602c94480d8f3b910","../substitute-shared/exam-timing-t4-listening-clock-v1.js":"e8249c72955a9716ee6f9aea5bc1716828dc55018243643edb8a2346c5fc3066","../substitute-assignment-full/assignment-browser-journey-v2.mjs?v=preparation-recovery-20261125":"6eae9ca0746133b9260a36c74464bbc6aef5aada926c81807a8e5e42a98e22c0","../substitute-assignment-full/assignment-student-entry-journey-v2.mjs?v=preparation-recovery-20261125":"4067fcf09edbd76e99c3173d6e1ead29629127babce2110a52678bc283a92782","../substitute-k56-shared/app-substitute1-k56-result-readback-20261201-v2-writing-v1.js":"00c40afd700f2a26788aefe35c080535788451d36d1da4083a111096f33c84c2","../substitute-k56-shared/app-substitute1-k56-result-readback-20261201-v2-writing-v1.js?departure=20261125-v1":"00c40afd700f2a26788aefe35c080535788451d36d1da4083a111096f33c84c2","../substitute-shared/media-entry-audio-recovery-v1.js?v=audio-recovery-20261126":"6213db6636a3a17a39d1a4d4a6deb0cdcc36e2b771d5ea40617450ec02b4ade3","bootstrap-prior-journey-20261127-v3.js?v=journey-20261127-v3":"712a53693aa020f4877e7269eadc056f2d82644ccdfedffa505f1ca5905d919e","../substitute-assignment-full/public-sitting-status-result-20261201-v1-close-v1.mjs":"3408d2a1bfabc9acd942ed2f8ab5ba5ef3aab47aa3b74e00b9807d93d733a866","../substitute-shared/student-result-cbt-entry-20261201-email-v1.mjs":"4f9ad9e0c1fa6ce94f1571bdc40a24da04e884d4d12a72643da50f52c7c2873a","bootstrap-result-20261201-email-v1.js?v=result-20261201-email-v1":"f93c9b18a1ea1f45da1d067384b0528b6ba712cff0c6e413bc9937522c766651","../substitute-shared/student-result-lobby-20261201-email-v1.mjs":"17dc55c383b709470ed06312978a567845b26832ecf19d1c5aa3a69b094195ed","../substitute-shared/student-result-review-20261201-email-v1.mjs":"b170a704e15d47e8b9d057e7be70692a890b20c12c4b2f0931377f00f4b09e33","../substitute-shared/student-result-review-20261201-email-v1.css":"e40545a4502675effd04cab800e0b4303d407052e5a1338156461885bd16dff4","../substitute-shared/student-result-google-auth.mjs":"b67a9788d97f20336d5b5fde97979435a3a63e80a438fe0bc2955bbbd9bb7af1","../substitute-shared/feedback-renderer.js?rev=20261009-results-v2":"9944c57ea967218ad0be6fde126a54e9b6b522656c0913e96ebb1234b9dc6cb7","../substitute-shared/student-result-entry-20261201-email-v1.mjs":"31491ded89b42cc5fe5470808d60a3810afc5b3ac352e8c710a9dc273245d9cb","bootstrap-result-trace-readback-20261201-v2-close-v1.js":"dae4551ac584a9824799265ff5f486e58a00d19ae2011eef4ba390971aa01628","bootstrap-prior-result-trace-readback-20261201-v2.js?v=result-trace-readback-20261201-v2":"1914483dd4111d15006d6fd74469f219a798b6bb9f9a8ed05c748e1476ba47d1","../substitute-shared/lobby-steps-v2.css":"c57b38c3f690eed6383f4f2bab274c4aff1c87770a662f061239c0c34e4cc5d9","../substitute-shared/lobby-steps-v2.mjs":"638a2e34f09b83033614b3b4f4af5451c94373c9329dfdae80ab2d12fe284983","bootstrap-listening-images-v2.js":"16eb01185853f2555dad275dbbf6f4053315fb93cc48c4a5704841630f0a4e0b","../substitute-shared/listening-prepare-v2.mjs":"a0c61da9441765b480a4259335f7ba133e8bf1cc67be557e2f63c40e30fb517e","../shared/listening-required-images-v1.mjs":"57a430a4da50d3d75979687b2a8a3a2f8a6e139a095a4b1575025d0da70264b3","bootstrap-preview-recovery-v6.js":"b94d5a1e1622117cda03f80510ece3b42f9a173aee23d300af2af1332962e6a7","bootstrap-prior-preview-recovery-v6.js":"cb9b838307ab96eba2f79fe9db44075854ca4e740b99b1273d2e7ba6c9ff6d9a","../shared/sample-play-preview-recovery-v3.mjs":"d704b339f44db220c1e83ebb934290f50c45bfef64d7afe07d13133d51eea793","../shared/preview-recovery-v3.mjs":"6335ceb61324b938586e185cd80bb976fde87f4124cd5d66c0c78a5e2ab0217b","../substitute-shared/media-entry-preview-recovery-v3.js":"ef65e6acc6d9579a7d28c2a542ae9e584fccbd6ce88d94c51fd106061e4b7c9d","../substitute-shared/exam-view-release-player-preview-recovery-v2.js":"6b8740e649e2ade33ac60b7bb90afa11c04119d0d81f4f20ba4b046e161f1ee1","../substitute-shared/exam-view-first-frame-compat-preview-recovery-v2.js":"af83105752582418e2891fa9d521a54c2b5a90ce704160a2531d2b6ceb82f901","../substitute-shared/native-exam-ui-fixed-order-v1.mjs":"f86b7c97bfc9f088501f17bcab9c0beb566451fdb126944c6e5a911719ada365","../substitute-k56-shared/app-substitute1-k56-cloud-v1-writing-v1.js":"60b71e24dac53e85c8ab6afccc45516af95a38e0a0b5fd407f749aa2ed89980b","../substitute-shared/submission-recovery-t4-v1-writing-v1.mjs":"4e4d0ba87bd0b1428b6ebc951c2a59c0fee9cdb3ff0bf8fec33645852cdf3fca","../substitute-shared/listening-outbox-t4-v1-writing-v1.mjs":"2ffeb85612c82701b294d9ade2869d0ca3b25186ef3ae45126c43c8630e6b15f","./offline-submission-t4-v1-writing-v1.mjs":"7194424162cd42901aa5c8d71e86f6995028ff0522257073fbead16b7e38b3e2"};
const pinnedUrls=new Set(Object.keys(PINNED_ASSETS).map(path=>new URL(path,SHELL).href));
async function cacheVerifiedRelease(cache){
 for(const [path,expected] of Object.entries(PINNED_ASSETS)){
  const request=new Request(new URL(path,SHELL),{cache:'reload'});
  const response=await fetch(path==='./'?new Request(new URL('index-sections-v1.html',SHELL),{cache:'reload'}):request);
  if(!response.ok)throw Error('ASSET_UNAVAILABLE');
  const bytes=await response.clone().arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),byte=>byte.toString(16).padStart(2,'0')).join('');
  if(digest!==expected)throw Error('ASSET_MISMATCH');
  await cache.put(request,response);
 }
}
async function tellCacheDecision(event,outcome){
 try{
  const client=event.clientId?await self.clients.get(event.clientId):null;
  client?.postMessage({type:'SUBSTITUTE_SHELL_CACHE_DECISION',outcome,workerRevision:'run-check-20261127-v1'});
 }catch{}
}

self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(STATIC.map(path=>
  new Request(new URL(path,SHELL),{cache:'reload'})))).then(async()=>cacheVerifiedRelease(await caches.open(CACHE))));
});
self.addEventListener('activate',event=>{
 event.waitUntil(self.clients.claim());
});
self.addEventListener('message',event=>{
 if(event.data?.type!=='PRECACHE'||!Array.isArray(event.data.urls))return;
 const urls=event.data.urls.filter(value=>{try{const url=new URL(value,SHELL);return url.origin===SHELL.origin&&
  !/\/student\/result-review(?:\/(?:sign-in|email-code|email-session))?$/.test(url.pathname)&&!/\.(?:mp3|wav|m4a|enc)$/i.test(url.pathname);}catch{return false;}}).slice(0,80);
 event.waitUntil(caches.open(CACHE).then(async cache=>{
  const results=await Promise.allSettled(urls.map(async url=>{
   const request=new Request(new URL(url,SHELL),{cache:'reload'});
   if(!pinnedUrls.has(request.url))return cache.add(request);
   if(!await cache.match(request))throw Error('ASSET_UNAVAILABLE');
  }));
  event.source?.postMessage({type:'PRECACHE_RESULT',ok:results.every(result=>result.status==='fulfilled'),
   cached:results.filter(result=>result.status==='fulfilled').length,total:results.length});
 }));
});
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(url.origin!==SHELL.origin||event.request.method!=='GET'||/\.(?:mp3|wav|m4a|enc)$/i.test(url.pathname)
  ||/\/student\/result-review(?:\/(?:sign-in|email-code|email-session))?$/.test(url.pathname)||url.pathname.includes('/api/')||url.pathname.includes('/webhook/'))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  if(event.request.mode!=='navigate'&&pinnedUrls.has(url.href)){
   return (await cache.match(event.request))||Response.error();
  }
  const isEntryNavigation=event.request.mode==='navigate'&&
  (url.pathname===SHELL.pathname||url.pathname===SHELL.pathname+'index.html');
  try{const response=await fetch(event.request);
   if(response.ok&&!isEntryNavigation&&!pinnedUrls.has(url.href)&&!/(?:^|,)\s*no-store(?:\s*,|$)/i.test(response.headers.get('cache-control')||''))void cache.put(event.request,response.clone());
   return response;
  }catch(error){
   // An earlier release can leave an exact class-query response behind.
   if(isEntryNavigation){
    const verifiedShell=await cache.match(SHELL.href);
    if(verifiedShell){void tellCacheDecision(event,'cached_shell');return verifiedShell;}
   }
   const exact=await cache.match(event.request)||await caches.match(event.request,{cacheName:PRE_SECTIONS_CACHE})||await caches.match(event.request,{cacheName:PREVIEW_V5_CACHE})||await caches.match(event.request,{cacheName:PREVIEW_V4_CACHE})||await caches.match(event.request,{cacheName:PREVIEW_V3_CACHE})||await caches.match(event.request,{cacheName:LAST_PREVIEW_CACHE})||await caches.match(event.request,{cacheName:IMAGES_CACHE})||await caches.match(event.request,{cacheName:IMAGE_PREVIOUS_CACHE})||await caches.match(event.request,{cacheName:OLD_LOBBY_CACHE})||await caches.match(event.request,{cacheName:PREVIOUS_LOBBY_CACHE})||await caches.match(event.request,{cacheName:RESULT_EMAIL_CACHE})||await caches.match(event.request,{cacheName:RESULT_REVIEW_V1_CACHE})||await caches.match(event.request,{cacheName:LATEST_VERIFIED_CACHE})||await caches.match(event.request,{cacheName:PREVIOUS_VERIFIED_CACHE})||await caches.match(event.request,{cacheName:PRIOR_VERIFIED_CACHE})||await caches.match(event.request,{cacheName:PRIOR_MEDIA_CACHE})||await caches.match(event.request,{cacheName:LAST_RELEASE_CACHE})||await caches.match(event.request,{cacheName:PREVIOUS_CACHE})||await caches.match(event.request,{cacheName:LEGACY_CACHE});
   const cached=exact||await cache.match(event.request,{ignoreSearch:true})||await caches.match(event.request,{cacheName:LAST_RELEASE_CACHE,ignoreSearch:true})
    ||await caches.match(event.request,{cacheName:PREVIOUS_CACHE,ignoreSearch:true})
    ||await caches.match(event.request,{cacheName:LEGACY_CACHE,ignoreSearch:true});
   if(cached){
    void tellCacheDecision(event,exact?'cached_exact':'cached_other_revision');
    return cached;
   }
   if(event.request.mode==='navigate'){
    const shell=await cache.match(SHELL.href);
    void tellCacheDecision(event,shell?'cached_shell':'cache_miss');
    return shell;
   }
   throw error;
  }
 })());
});
