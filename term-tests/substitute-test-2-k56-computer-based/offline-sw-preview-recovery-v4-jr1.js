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
const PREVIOUS_VERIFIED_CACHE='substitute-test-2-k56-verified-shell-journey-20261127-v2';
const LATEST_VERIFIED_CACHE='substitute-test-2-k56-verified-shell-journey-20261127-v3';
const PREVIOUS_LOBBY_CACHE='substitute-test-2-k56-verified-shell-result-readback-20261201-v2';
const OLD_LOBBY_CACHE=PREVIOUS_LOBBY_CACHE+'-lobby-v1';
const IMAGE_PREVIOUS_CACHE=OLD_LOBBY_CACHE+'-close-v1';
const IMAGES_CACHE=IMAGE_PREVIOUS_CACHE+'-listening-images-v2';
const LAST_PREVIEW_CACHE=IMAGES_CACHE+'-preview-recovery-v1';
const PREVIEW_V3_CACHE=IMAGES_CACHE+'-preview-recovery-v3';
const PREVIOUS_CLASSES_CACHE=IMAGES_CACHE+'-preview-recovery-v4';
const CACHE=PREVIOUS_CLASSES_CACHE+'-jr1';
const RESULT_EMAIL_CACHE='substitute-test-2-k56-verified-shell-result-20261201-email-v1';
const RESULT_REVIEW_V1_CACHE='substitute-test-2-k56-verified-shell-result-20261201-v1';
const PRIOR_MEDIA_CACHE='substitute-test-2-k56-shell-cloud-v1-media-review-20261125-v5';
const LAST_RELEASE_CACHE='substitute-test-2-k56-shell-cloud-v1';
const PREVIOUS_CACHE='substitute-test-2-k56-shell-t4-v1';
const LEGACY_CACHE='substitute-test-2-k56-shell-20261110-listening-observations-v1';
const STATIC=["./","../../shared/izone-favicon.svg?v=20261105","../shared/exam-journal/bridge-audio-status-v1-jr1.mjs?v=20261024-startup-v2&resilience=20261027-v1&diagnostics=20261105-v2&eofLog=20261108-v1&continuity=20261110-listening-observations-v1","../substitute-test-2-k56-shared/styles.css?rev=20261003-writing-save-cas-v1","styles.css?v=20261030-reading-heading-scroll","demo-reset.css","layout-updates.css","../substitute-shared/brand.css?v=20261014-exam-source-v1&uiRestore=20261108-v2","../substitute-shared/exam-controls.css?v=20261031-reading-workspace-v1","../substitute-shared/exam-controls.js?v=20261031-reading-workspace-v1","../../shared/red-focus-glow.js?v=20261102-r1","../shared/cbt-audio-download-status.css?v=20261111-audio-status-v1","../substitute-shared/izone-logo-color.png","../shared/desktop-exam-guard.css?v=20261027-v1&resilience=20261027-v1","../shared/desktop-exam-guard.js?v=20261027-v1&resilience=20261027-v1","../shared/exam-clock.js?v=20261026-v1&resilience=20261027-v1","../substitute-test-2-k56-shared/config.js?v=20261018-identity-v1&ej=20261024-production-r1","../substitute-test-2-k56/test-config-jr1.js?v=20261014-exam-source-v1&journal=20261024-startup-v2&diagnostics=20261107-v3&eofLog=20261108-v1","content.js?v=20260917-layout","audio-loader-audio-status-v1-jr1.js?v=20261024-cf512-1&journal=20261024-startup-v2&resilience=20261027-v1&audio=20261111-audio-status-v1&diagnostics=20261105-v2","../substitute-shared/state.js?v=20261019-cleanup-real-classes-v1&recovery=20261026-v1&examGuard=20261028-v1&demoEntry=20261030-v1&selectiveReset=20261031-v1&offline=20261107-v2","../substitute-shared/exam-timing-t4-v1.js","../shared/cbt-audio-start-label.js?rev=20261109-preview-10s-v1","../substitute-shared/listening-flow-v1.css?v=20261117-start-scroll-v1","bootstrap-substitute2-k56-cloud-v1.js","audio-report-substitute2-k56-v1.css","demo-reset.js?v=20261013-demo-reset-only-v2","../substitute-shared/native-exam-ui.mjs","offline-submission-t4-v1.mjs","../substitute-shared/backup-export-t4-v1.mjs","../substitute-shared/listening-outbox-t4-v1.mjs","../substitute-shared/submission-recovery-t4-v1.mjs","../substitute-test-2-k56-shared/app-substitute2-k56-cloud-v1-jr1.js","../substitute-shared/exam-view-substitute2-k56-audio-report-v1.js","annotations.js","../substitute-shared/listening-report-v1.mjs","../substitute-shared/listening-report-maps-v1.mjs","../substitute-shared/listening-report-evidence-v1.mjs","../substitute-shared/listening-report-outbox-v1.mjs","../substitute-shared/listening-prepare-v1.mjs","../substitute-shared/audio-preparation-audio-status-v1.mjs?v=20261111-audio-status-v1","../../shared/audio/direct.mjs?v=20261111-audio-status-v1","../../shared/audio/catalog.mjs?v=20261107-r2-direct1","../../shared/audio/direct-cache.mjs?v=20261107-r2-direct1","../shared/writing-submission.mjs","../../shared/substitute-student-identity.js","../../shared/student-identity.js","../../shared/student-identity-migration.js","../../shared/teacher-entry.js","../../shared/master170/question-layout-v1.1.mjs","../shared/audio-source-choice-audio-status-v1.js?v=20261027-v1&audio=20261028-part-rescue-v1&status=20261111-audio-status-v1","../shared/cbt-audio-download-status.mjs?v=20261111-audio-status-v1","../../shared/audio/transport-audio-status-v1.mjs","../shared/exam-journal/outbox.mjs","../shared/exam-journal/recorder.mjs?v=20261109-term1-writing-v1","../shared/exam-journal/audio-delivery-audio-status-v1.mjs?v=20261111-audio-milestones-v2","../../recordings/assets/fonts/SourceSansPro-Regular.ttf","../../recordings/assets/fonts/SourceSansPro-Bold.ttf","../k67-shared/listening-report-choices-v2.mjs","annotations.js?v=20261018-identity-v1&recovery=20261026-v1","../../shared/substitute-student-identity.js?v=20261018-identity-v1","../shared/writing-submission.mjs?v=20261105-writing-submit-v1","../shared/exam-journal/bridge-substitute2-k56-cloud-v1-jr1.mjs","../../shared/audio/direct-audio-status-v1.mjs?v=20261111-audio-milestones-v2","../../shared/student-identity.js?v=20261018-identity-v1","../../shared/student-identity-migration.js?v=20261018-identity-v1","../../shared/audio/catalog.mjs?v=20261101-natural-dyes1","../../shared/audio/chunks-audio-status-v1.mjs?v=20261111-audio-milestones-v2","../../shared/audio/protocol.mjs","../../shared/audio/config.mjs?v=20261026-term1-replay1","../term-test-2-computer-based/listening-report-evidence-v1.mjs","../shared/exam-journal/audio-delivery.mjs?v=20261024-startup-v2","../shared/exam-journal/pilot-browser-dispatch-log-renewal-v1-jr1.mjs","../../shared/audio/exam-audio-milestones-audio-status-v1.mjs?v=20261111-audio-milestones-v2","../shared/exam-journal/k67-pilot-browser-transport-log-renewal-v1-jr1.mjs","../shared/exam-journal/k67-pilot-legacy-drain-log-renewal-v1-classes-v1.mjs","../shared/exam-journal/bootstrap-capture-audio-status-v1-jr1.mjs?v=20261111-audio-milestones-v2","../shared/exam-journal/sealed-batch-log-renewal-v1.mjs","../shared/exam-journal/k67-pilot-browser-policy.mjs","../shared/exam-journal/sealed-batch.mjs","../shared/exam-journal/bridge-audio-status-v1-jr1.mjs?v=20261024-startup-v2&resilience=20261027-v1&diagnostics=20261105-v2&miniAudio=20261108-v1&termEof=20261108-v1&termK56Audio=20261108-v1&audioStatus=20261111-audio-milestones-v2","bootstrap-listening-images-v2.js","../shared/listening-required-images-v1.mjs","../substitute-shared/listening-prepare-v2.mjs","bootstrap-preview-recovery-v4-jr1.js","bootstrap-prior-preview-recovery-v4-jr1.js","../shared/sample-play-preview-recovery-v3.mjs","../shared/preview-recovery-v3.mjs","../substitute-shared/media-entry-preview-recovery-v3.js","../substitute-shared/exam-view-substitute2-k56-release-player-preview-recovery-v2.js","../substitute-shared/exam-view-substitute2-k56-audio-report-compat-preview-recovery-v2.js"];
const SHELL=new URL('./',self.location.href);
const PINNED_ASSETS={"../shared/exam-journal/bootstrap-capture-audio-status-v1-jr1.mjs":"bc5e67f1e41e5e2c2be813d03f4ffe7fcad35aef66e2854ca82f6530ca50e6f0","../shared/exam-journal/bridge-audio-status-v1-jr1.mjs":"c4c081a4c5d47ccebad6d28fa861d2a9765ed348e26364e0582a355feafa844f","../shared/exam-journal/bridge-lobby-classes-v1.mjs":"1b0b58f60cf3be00db179c8a72e554e16e3b9355c251a9b476b89204a95bf3db","../shared/exam-journal/bridge-substitute2-k56-cloud-v1-jr1.mjs":"8c73691ad8b2812eb6d5a68d28725ec086200f7679ec4a5b2426cd9345edd084","../shared/exam-journal/document-classes-v1.mjs":"46cbdc23633b6331dd0fbdbb2375ba18f36ad08f8fbd5529137186968edc1239","../shared/exam-journal/k67-pilot-browser-transport-log-renewal-v1-jr1.mjs":"fc4f758e73d2a1bf110958266b66532c1de81dbad70cb384024c101d800d41d3","../shared/exam-journal/k67-pilot-legacy-drain-log-renewal-v1-classes-v1.mjs":"61b826daeaeed628e1a63d8225df57e87a0571499253ca39a007638a9e4db651","../shared/exam-journal/legacy-retry-classes-v1.mjs":"2af6f01a47ba63d072806d3acdb3aea18e9510a397415fa7f86c46f16d506921","../shared/exam-journal/outbox-classes-v1.mjs":"373be2e9571d4b4297dccbc8c8aee8a39339c044212c2df2c02940d5437abf22","../shared/exam-journal/pacing-classes-v1.mjs":"2931015cb3a880f812004ce949e6e927a5ff6579ea38be63de5bde88c738badc","../shared/exam-journal/pilot-browser-dispatch-log-renewal-v1-jr1.mjs":"555d0bca7df8bc4a66ffa6029e07b638cf1e038751d04c45380a149a2c2634de","../shared/exam-journal/recorder-classes-v1.mjs":"8ef5ae7ce91176c33fc53e4c7b96ec08450c603b4cddfc19c1dc9aef4faa0076","../shared/exam-journal/storage-classes-v1.mjs":"b805499328e31cf6eadc1a509a83b4eaed4cfe496c7b578dfcfa2c611ff15b52","../shared/exam-journal/storage-worker-classes-v1.mjs":"e3bf91bcc589e09414ce3c4103f10a0e830b5ebc38e0efcc83d1826e79662e29","../shared/exam-journal/timezone-classes-v1.js":"e44e74c6e4a68b4e0c9cee81bfe4d2ae552064cb55c9139e42037b171b9be86e","../shared/listening-required-images-v1.mjs":"57a430a4da50d3d75979687b2a8a3a2f8a6e139a095a4b1575025d0da70264b3","../shared/preview-recovery-v3.mjs":"6335ceb61324b938586e185cd80bb976fde87f4124cd5d66c0c78a5e2ab0217b","../shared/sample-play-preview-recovery-v3.mjs":"d704b339f44db220c1e83ebb934290f50c45bfef64d7afe07d13133d51eea793","../substitute-assignment-full/assignment-browser-journey-v2.mjs?v=preparation-recovery-20261125":"9a20e33ac444c78758f16bca8fc7e5aad881ff7002e3d2727ffe66d7dd7609c4","../substitute-assignment-full/assignment-student-entry-journey-v2.mjs?v=preparation-recovery-20261125":"4067fcf09edbd76e99c3173d6e1ead29629127babce2110a52678bc283a92782","../substitute-assignment-full/public-sitting-status-result-20261201-v1-close-v1.mjs":"3408d2a1bfabc9acd942ed2f8ab5ba5ef3aab47aa3b74e00b9807d93d733a866","../substitute-shared/audio-lobby-20261127-v2.js":"39e8be8de68334ce0eb83deb560344b4abd36c25e4863b615a619ffc551ba5af","../substitute-shared/exam-timing-t4-listening-clock-v1.js":"e8249c72955a9716ee6f9aea5bc1716828dc55018243643edb8a2346c5fc3066","../substitute-shared/exam-view-substitute2-k56-audio-report-compat-preview-recovery-v2.js":"d981ec855f43cb8be26735f92cb0fe01cfed1475093ec55187792762a07f93b0","../substitute-shared/exam-view-substitute2-k56-release-player-preview-recovery-v2.js":"c0d983aa34ee02739f975708a6d7ffe8db07ae056013d0a8ddf50cb1745f695f","../substitute-shared/exam-view-substitute2-k56-release-player-v1.js":"ca086414fc94f41e456c2728f35f44c765b19b95f035d97da10485ea3a0e8f1e","../substitute-shared/feedback-renderer.js?rev=20261009-results-v2":"9944c57ea967218ad0be6fde126a54e9b6b522656c0913e96ebb1234b9dc6cb7","../substitute-shared/listening-prepare-v2.mjs":"a0c61da9441765b480a4259335f7ba133e8bf1cc67be557e2f63c40e30fb517e","../substitute-shared/lobby-steps-v2.css":"c57b38c3f690eed6383f4f2bab274c4aff1c87770a662f061239c0c34e4cc5d9","../substitute-shared/lobby-steps-v2.mjs":"638a2e34f09b83033614b3b4f4af5451c94373c9329dfdae80ab2d12fe284983","../substitute-shared/media-entry-audio-recovery-v1.js?v=audio-recovery-20261126":"6213db6636a3a17a39d1a4d4a6deb0cdcc36e2b771d5ea40617450ec02b4ade3","../substitute-shared/media-entry-preview-recovery-v3.js":"ef65e6acc6d9579a7d28c2a542ae9e584fccbd6ce88d94c51fd106061e4b7c9d","../substitute-shared/student-result-cbt-entry-20261201-email-v1.mjs":"4f9ad9e0c1fa6ce94f1571bdc40a24da04e884d4d12a72643da50f52c7c2873a","../substitute-shared/student-result-entry-20261201-email-v1.mjs":"31491ded89b42cc5fe5470808d60a3810afc5b3ac352e8c710a9dc273245d9cb","../substitute-shared/student-result-google-auth.mjs":"b67a9788d97f20336d5b5fde97979435a3a63e80a438fe0bc2955bbbd9bb7af1","../substitute-shared/student-result-lobby-20261201-email-v1.mjs":"17dc55c383b709470ed06312978a567845b26832ecf19d1c5aa3a69b094195ed","../substitute-shared/student-result-review-20261201-email-v1.css":"e40545a4502675effd04cab800e0b4303d407052e5a1338156461885bd16dff4","../substitute-shared/student-result-review-20261201-email-v1.mjs":"b170a704e15d47e8b9d057e7be70692a890b20c12c4b2f0931377f00f4b09e33","../substitute-test-2-k56-shared/app-substitute2-k56-cloud-v1-jr1.js":"600506c5d3c793e4c25bb9d60ae5bf8bd28113a5720beebb051ad804892b2809","../substitute-test-2-k56-shared/app-substitute2-k56-cloud-v1-substitute-review-v1-jr1.js":"fdc55127f30abd67d98505f62304cf670560a58363185184375e22c3cd1f8d40","../substitute-test-2-k56-shared/app-substitute2-k56-cloud-v1-substitute-review-v1.js":"12f70ffb51550229b66862690a3d1359d5da96e36afbf0044e00e7f22075d981","../substitute-test-2-k56-shared/app-substitute2-k56-cloud-v1-substitute-review-v1.js?departure=20261125-v1":"12f70ffb51550229b66862690a3d1359d5da96e36afbf0044e00e7f22075d981","../substitute-test-2-k56-shared/app-substitute2-k56-result-readback-20261201-v2-jr1.js":"8e33586b9235edabea769700c60b6c4eb2beb855901c493536dd8469c09c8fe2","../substitute-test-2-k56-shared/app-substitute2-k56-result-readback-20261201-v2.js":"954d1ee038cba78feb6892a1f6893c08583cc769a1c414d4e46738eb3f0bd4e0","../substitute-test-2-k56/test-config-jr1.js":"cec88df93d448cbfea8728cc6a8cb6204031f5467fb0ff9a52fc8bc87173a4d7","./":"b39c2e5200fa3cf8486a2059966820a713632399109aa23405f7d5837804f7c0","audio-loader-audio-status-v1-jr1.js":"992add7806cfcfa37b8174c3cd3e950764eb0f009d2c37903fc56a32aadfe17d","bootstrap-listening-images-v2.js":"1894ab12a03bd0710d447b7d2759149666a18e87e048fd24ce572d82d66e8a87","bootstrap-preview-recovery-v4-jr1.js":"a6636566fe39de9570fb54039450fabee071dbcdbc1a2cb5517698b513f32a74","bootstrap-preview-recovery-v4.js":"2948b2990b13a75ec7c97c3b5fb07de0f0ed0375049d0756b9c4256cb0d83f20","bootstrap-prior-journey-20261127-v3.js?v=journey-20261127-v3":"fd674ffd69aa27933184f2ffe394fc80159e06f689882701c316c64594691727","bootstrap-prior-preview-recovery-v4-jr1.js":"63a204e16196eaf73b6847a26cccdfd66c32d3a47f8555a95afbf2701eed14f7","bootstrap-prior-preview-recovery-v4.js":"c85e561d36e5db5728ac63ba76dec6e5777a65c2d5277daf9666fc523f9c25d1","bootstrap-result-20261201-email-v1.js?v=result-20261201-email-v1":"f2f8b44e34e8e896bd47ab8f2e894cab580f433bcce55ede49e4096abc2eded8","bootstrap-result-readback-20261201-v2-close-v1.js":"0286b9949464b18035affc89a225399cde9a0087ad1178e92185233c9caa53d9","index-preview-recovery-v4-jr1.html":"b39c2e5200fa3cf8486a2059966820a713632399109aa23405f7d5837804f7c0","offline-sw-journey-20261127-v3-preview-recovery-v4-jr1.js":"e3b34a527e531fe0cf5a5ebf0cb79d8f62ce1d39cfc3443989d19e0e5839c470"};
const pinnedUrls=new Set(Object.keys(PINNED_ASSETS).map(path=>new URL(path,SHELL).href));
async function cacheVerifiedRelease(cache){
 for(const [path,expected] of Object.entries(PINNED_ASSETS)){
  const request=new Request(new URL(path,SHELL),{cache:'reload'});
  const response=await fetch(path==='./'?new Request(new URL('index-preview-recovery-v4-jr1.html',SHELL),{cache:'reload'}):request);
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
  client?.postMessage({type:'SUBSTITUTE_SHELL_CACHE_DECISION',outcome,workerRevision:'media-review-audio-20261126-v1'});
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
 if(event.data?.type==='SUBSTITUTE_SHELL_BUILD'&&event.ports[0]){
  event.ports[0].postMessage(CACHE);
  return;
 }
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
   const exact=await cache.match(event.request)||await caches.match(event.request,{cacheName:PREVIOUS_CLASSES_CACHE})||await caches.match(event.request,{cacheName:PREVIEW_V3_CACHE})||await caches.match(event.request,{cacheName:LAST_PREVIEW_CACHE})||await caches.match(event.request,{cacheName:IMAGES_CACHE})||await caches.match(event.request,{cacheName:IMAGE_PREVIOUS_CACHE})||await caches.match(event.request,{cacheName:OLD_LOBBY_CACHE})||await caches.match(event.request,{cacheName:PREVIOUS_LOBBY_CACHE})||await caches.match(event.request,{cacheName:RESULT_EMAIL_CACHE})||await caches.match(event.request,{cacheName:RESULT_REVIEW_V1_CACHE})||await caches.match(event.request,{cacheName:LATEST_VERIFIED_CACHE})||await caches.match(event.request,{cacheName:PREVIOUS_VERIFIED_CACHE})||await caches.match(event.request,{cacheName:PRIOR_MEDIA_CACHE})||await caches.match(event.request,{cacheName:LAST_RELEASE_CACHE})||await caches.match(event.request,{cacheName:PREVIOUS_CACHE})||await caches.match(event.request,{cacheName:LEGACY_CACHE});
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
