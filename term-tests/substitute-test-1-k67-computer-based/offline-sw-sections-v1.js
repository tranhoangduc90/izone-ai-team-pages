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
const PREVIOUS_VERIFIED_CACHE='substitute-test-1-k67-verified-shell-journey-20261127-v2';
const LATEST_VERIFIED_CACHE='substitute-test-1-k67-verified-shell-journey-20261127-v3';
const LAST_EMAIL_CACHE='substitute-test-1-k67-verified-shell-result-20261201-email-v1';
const PREVIOUS_LOBBY_CACHE='substitute-test-1-k67-verified-shell-result-20261201-email-v1-journal-cloud-20261202-v1';
const OLD_LOBBY_CACHE=PREVIOUS_LOBBY_CACHE+'-lobby-v1';
const IMAGE_PREVIOUS_CACHE=OLD_LOBBY_CACHE+'-close-v1';
const IMAGES_CACHE=IMAGE_PREVIOUS_CACHE+'-listening-images-v2';
const LAST_PREVIEW_CACHE=IMAGES_CACHE+'-preview-recovery-v1';
const PREVIEW_V3_CACHE=IMAGES_CACHE+'-preview-recovery-v3';
const PREVIEW_V4_CACHE=IMAGES_CACHE+'-preview-recovery-v4';
const PREVIEW_V5_CACHE=IMAGES_CACHE+'-preview-recovery-v5';
const PRE_SECTIONS_CACHE=IMAGES_CACHE+'-preview-recovery-v6'+'-recovery24';
const CACHE=PRE_SECTIONS_CACHE+'-sections-v1';
const RESULT_REVIEW_V1_CACHE='substitute-test-1-k67-verified-shell-result-20261201-v1';
const PRIOR_VERIFIED_CACHE='substitute-test-1-k67-shell-20261110-listening-observations-v1-audio-recovery-20261126';
const PRIOR_MEDIA_CACHE='substitute-test-1-k67-shell-20261110-listening-observations-v1-media-review-20261125-v6';
const LAST_RELEASE_CACHE='substitute-test-1-k67-shell-20261110-listening-observations-v1';
const SHELL=new URL('./',self.location.href);
const PINNED_ASSETS={"../substitute-shared/listening-sections-v1.css":"850e75296c19e17b8a696b9f56cd71e921b5da466b9b67b3f92577c87eb5e4a0","./":"06dbaea125c8628d47390642e812aac53eee4663009dd209c0527be2ed1be936","../substitute-shared/audio-lobby-20261127-v2.js":"39e8be8de68334ce0eb83deb560344b4abd36c25e4863b615a619ffc551ba5af","../substitute-shared/exam-view-release-player-v1.js":"1416f2ee48208c30cb5bb7ef9d10c0a1248e42b112b6269602c94480d8f3b910","../substitute-shared/exam-timing-t4-listening-clock-v1.js?v=20261014-exam-source-v1&resilience=20261027-v1&eof=20261107-v1&order=20261107-v1&offline=20261107-v2&eofLog=20261108-v1&continuity=20261110-listening-observations-v1&submission=20261112-v1&startGuard=20261113-v1&eofTrace=20261114-v1":"e8249c72955a9716ee6f9aea5bc1716828dc55018243643edb8a2346c5fc3066","../substitute-assignment-full/assignment-browser-journey-v2.mjs?v=preparation-recovery-20261125":"6eae9ca0746133b9260a36c74464bbc6aef5aada926c81807a8e5e42a98e22c0","../substitute-assignment-full/assignment-student-entry-journey-v2.mjs?v=preparation-recovery-20261125":"4067fcf09edbd76e99c3173d6e1ead29629127babce2110a52678bc283a92782","../substitute-k67-shared/app-first-frame-v1-substitute-review-v1.js":"85f04e421620b7894a935bcf20af23c081c30e2ae1aa46a974b60a4721f19abc","../substitute-k67-shared/app-first-frame-v1-substitute-review-v1.js?v=20261022-listening-recovery-v1&journal=20261024-startup-v2&ej=20261024-production-r1&recovery=20261026-v1&resilience=20261027-v1&status=20261103-t5r1&diagnostics=20261105-v2&sub_trace=20261105-v1&writingSubmit=20261105-v1&blankWriting=20261107-v1&order=20261107-v1&offline=20261107-v2&eofLog=20261108-v1&uiRestore=20261108-v2&handoff=20261108-v1&resultAnchor=20261108-v1&readingHandoff=20261108-v1&continuity=20261110-listening-observations-v1&submission=20261113-capacity-v1&startTrace=20261114-v4&peer=20261125-v4&departure=20261125-v2":"85f04e421620b7894a935bcf20af23c081c30e2ae1aa46a974b60a4721f19abc","../substitute-k67-shared/app-first-frame-v1-substitute-review-v1.js?v=20261022-listening-recovery-v1&journal=20261024-startup-v2&ej=20261024-production-r1&recovery=20261026-v1&resilience=20261027-v1&status=20261103-t5r1&diagnostics=20261105-v2&sub_trace=20261105-v1&writingSubmit=20261105-v1&order=20261107-v1&offline=20261107-v2&eofLog=20261108-v1&uiRestore=20261108-v2&handoff=20261108-v1&resultAnchor=20261108-v1&readingHandoff=20261108-v1&continuity=20261110-listening-observations-v1&submission=20261113-capacity-v1&startTrace=20261114-v4&peer=20261125-v4&departure=20261125-v2":"85f04e421620b7894a935bcf20af23c081c30e2ae1aa46a974b60a4721f19abc","../substitute-shared/media-entry-audio-recovery-v1.js?v=audio-recovery-20261126":"6213db6636a3a17a39d1a4d4a6deb0cdcc36e2b771d5ea40617450ec02b4ade3","../substitute-assignment-full/public-sitting-status-result-20261201-v1-close-v1.mjs":"3408d2a1bfabc9acd942ed2f8ab5ba5ef3aab47aa3b74e00b9807d93d733a866","student-result-entry-20261201-email-v1.mjs":"658b23ba198aa65bc4462dfbbc8d316f7c0811973912d9621842f9a8e1a33404","../substitute-shared/student-result-cbt-entry-20261201-email-v1.mjs":"4f9ad9e0c1fa6ce94f1571bdc40a24da04e884d4d12a72643da50f52c7c2873a","bootstrap-result-20261201-email-v1.js?v=result-20261201-email-v1":"bd5e2991a0718eda0ab9c316a298b4e6ed6399a8cc9ac967f6b204b61e9418c2","../substitute-shared/student-result-lobby-20261201-email-v1.mjs":"17dc55c383b709470ed06312978a567845b26832ecf19d1c5aa3a69b094195ed","../substitute-shared/student-result-review-20261201-email-v1.mjs":"b170a704e15d47e8b9d057e7be70692a890b20c12c4b2f0931377f00f4b09e33","../substitute-shared/student-result-review-20261201-email-v1.css":"e40545a4502675effd04cab800e0b4303d407052e5a1338156461885bd16dff4","../substitute-shared/student-result-google-auth.mjs":"b67a9788d97f20336d5b5fde97979435a3a63e80a438fe0bc2955bbbd9bb7af1","../substitute-shared/feedback-renderer.js?rev=20261009-results-v2":"9944c57ea967218ad0be6fde126a54e9b6b522656c0913e96ebb1234b9dc6cb7","../substitute-shared/student-result-entry-20261201-email-v1.mjs":"31491ded89b42cc5fe5470808d60a3810afc5b3ac352e8c710a9dc273245d9cb","../substitute-k67-shared/app-first-frame-v1-substitute-review-journal-cloud-v1-writing-v1.js":"102612b76a392188200f9842c799e05bb243e2fdc444b926f1e37b3bd4d42b1c","../substitute-k67-shared/app-first-frame-v1-substitute-review-journal-cloud-v1-writing-v1.js?v=20261022-listening-recovery-v1&journal=20261024-startup-v2&ej=20261024-production-r1&recovery=20261026-v1&resilience=20261027-v1&status=20261103-t5r1&diagnostics=20261105-v2&sub_trace=20261105-v1&writingSubmit=20261105-v1&blankWriting=20261107-v1&order=20261107-v1&offline=20261107-v2&eofLog=20261108-v1&uiRestore=20261108-v2&handoff=20261108-v1&resultAnchor=20261108-v1&readingHandoff=20261108-v1&continuity=20261110-listening-observations-v1&submission=20261113-capacity-v1&startTrace=20261114-v4&peer=20261125-v4&departure=20261125-v2":"102612b76a392188200f9842c799e05bb243e2fdc444b926f1e37b3bd4d42b1c","../substitute-k67-shared/app-first-frame-v1-substitute-review-journal-cloud-v1-writing-v1.js?v=20261022-listening-recovery-v1&journal=20261024-startup-v2&ej=20261024-production-r1&recovery=20261026-v1&resilience=20261027-v1&status=20261103-t5r1&diagnostics=20261105-v2&sub_trace=20261105-v1&writingSubmit=20261105-v1&order=20261107-v1&offline=20261107-v2&eofLog=20261108-v1&uiRestore=20261108-v2&handoff=20261108-v1&resultAnchor=20261108-v1&readingHandoff=20261108-v1&continuity=20261110-listening-observations-v1&submission=20261113-capacity-v1&startTrace=20261114-v4&peer=20261125-v4&departure=20261125-v2":"102612b76a392188200f9842c799e05bb243e2fdc444b926f1e37b3bd4d42b1c","bootstrap-result-20261201-email-journal-cloud-v1-close-v1.js":"d2397506959344de3a697546cd0e2d5f9e05e966cb6b0c3577594ca70cde550c","../shared/exam-journal/bridge-substitute-k67-full-cloud-v1.mjs":"5cd90b2b7bb6de801c6d55a7dbc521488907431c60ff8e333db65a5599f16946","../shared/exam-journal/pilot-browser-dispatch-log-renewal-v1.mjs":"f0b48d89065bb3fdb219d4440756649b3d2c45ebb989dd126edddb5457d4c405","../shared/exam-journal/k67-pilot-legacy-drain-log-renewal-v1.mjs":"a3382802fcf9c76757234c859a0e8614dcb705938b57e4e9444259168e79aec4","../shared/exam-journal/sealed-batch-log-renewal-v1.mjs":"77165357378469ea249d2d0a1e95a7777af30810d8e49f9853eb2906e468d4f9","../shared/exam-journal/outbox.mjs":"761281d3f674d65ba68cd1a2884fc835f462e7eba19a6e350cf4a277d2db0b1f","../shared/exam-journal/recorder.mjs?v=20261109-term1-writing-v1":"75fc5eb478535e39dd919006b4b1f3e33fb47db659b932f547a7013d2cb9dd76","../shared/exam-journal/audio-delivery.mjs?v=20261024-startup-v2":"1e3e7f49ee090a9142e6259488f791bb2d50d56ec7b4b93b9e309a0e233ea1f4","../shared/exam-journal/k67-pilot-browser-transport-log-renewal-v1.mjs":"5c1085506e06d972702ca4d37d518d18c60ef65a81916461630c248bcc535b29","../shared/exam-journal/k67-pilot-browser-policy.mjs":"d4afd6aa20e02bdc3daaa668e2a7f71eb0d76c3936a42df750daa87d822b9e6d","../shared/exam-journal/sealed-batch.mjs":"9507dbf9f26e78a3f0df7d18e78f697588a02571ac88bb90d8cec7340a7661f2","../substitute-shared/lobby-steps-v2.css":"c57b38c3f690eed6383f4f2bab274c4aff1c87770a662f061239c0c34e4cc5d9","../substitute-shared/lobby-steps-v2.mjs":"638a2e34f09b83033614b3b4f4af5451c94373c9329dfdae80ab2d12fe284983","bootstrap-listening-images-v2.js":"8da4b573b71731f021a6a54da2d7822472f0fe22abfed7110535e7a1707e7b9c","../substitute-shared/listening-prepare-v2.mjs":"a0c61da9441765b480a4259335f7ba133e8bf1cc67be557e2f63c40e30fb517e","../shared/listening-required-images-v1.mjs":"57a430a4da50d3d75979687b2a8a3a2f8a6e139a095a4b1575025d0da70264b3","bootstrap-preview-recovery-v6.js":"fc22319e8710a3b5eb603a00ce111833ce6ce74aff44787f37459fc88f95c261","bootstrap-prior-preview-recovery-v6.js":"6d4255541006dc4a5a29f00d03fde1b30351fbb73f02b060c3452e1cda9f6efa","../shared/sample-play-preview-recovery-v3.mjs":"d704b339f44db220c1e83ebb934290f50c45bfef64d7afe07d13133d51eea793","../shared/preview-recovery-v3.mjs":"6335ceb61324b938586e185cd80bb976fde87f4124cd5d66c0c78a5e2ab0217b","../substitute-shared/media-entry-preview-recovery-v3.js":"ef65e6acc6d9579a7d28c2a542ae9e584fccbd6ce88d94c51fd106061e4b7c9d","../substitute-shared/exam-view-release-player-preview-recovery-v2.js":"6b8740e649e2ade33ac60b7bb90afa11c04119d0d81f4f20ba4b046e161f1ee1","../substitute-shared/exam-view-first-frame-compat-preview-recovery-v2.js":"af83105752582418e2891fa9d521a54c2b5a90ce704160a2531d2b6ceb82f901","../substitute-shared/native-exam-ui-fixed-order-v1.mjs":"f86b7c97bfc9f088501f17bcab9c0beb566451fdb126944c6e5a911719ada365","../substitute-k67-shared/app-first-frame-v1-writing-v1.js?v=20261022-listening-recovery-v1&journal=20261024-startup-v2&ej=20261024-production-r1&recovery=20261026-v1&resilience=20261027-v1&status=20261103-t5r1&diagnostics=20261105-v2&sub_trace=20261105-v1&writingSubmit=20261105-v1&blankWriting=20261107-v1&order=20261107-v1&offline=20261107-v2&eofLog=20261108-v1&uiRestore=20261108-v2&handoff=20261108-v1&resultAnchor=20261108-v1&readingHandoff=20261108-v1&continuity=20261110-listening-observations-v1&submission=20261113-capacity-v1&startTrace=20261114-v4":"ab33a9a5c4026437bfcd4ac6794fef0674d6b2c30b562cea9a84e1490b5036c4","../substitute-shared/submission-recovery-v1-writing-v1.mjs?v=20261114-submission-observations-v1":"00515e8deaaf3188a63ef4e67a422f0ff7d25292d9efc06b3e70c8d088c4020a","../substitute-k67-shared/app-first-frame-v1-writing-v1.js":"ab33a9a5c4026437bfcd4ac6794fef0674d6b2c30b562cea9a84e1490b5036c4","../substitute-shared/listening-outbox-submission-recovery-v1-writing-v1.mjs?v=20261112-submission-recovery-v1":"f270718dcf4928dd4ad405c9599066cc5ebce62c457b30945360b80cef328408","./offline-submission-recovery-v1-writing-v1.mjs?v=20261112-submission-recovery-v1&report=20261115-v1":"74adf24dd72f8f88ef2c0b268cd14fb628f2820cfa308c1c581fabb584b418f6","../substitute-k67-shared/app-first-frame-v1-writing-v1.js?v=20261022-listening-recovery-v1&journal=20261024-startup-v2&ej=20261024-production-r1&recovery=20261026-v1&resilience=20261027-v1&status=20261103-t5r1&diagnostics=20261105-v2&sub_trace=20261105-v1&writingSubmit=20261105-v1&order=20261107-v1&offline=20261107-v2&eofLog=20261108-v1&uiRestore=20261108-v2&handoff=20261108-v1&resultAnchor=20261108-v1&readingHandoff=20261108-v1&continuity=20261110-listening-observations-v1&submission=20261113-capacity-v1&startTrace=20261114-v4":"ab33a9a5c4026437bfcd4ac6794fef0674d6b2c30b562cea9a84e1490b5036c4"};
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
  client?.postMessage({type:'SUBSTITUTE_SHELL_CACHE_DECISION',outcome,workerRevision:'media-review-audio-20261127-v1'});
 }catch{}
}

self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cacheVerifiedRelease));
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
   const exact=await cache.match(event.request)||await caches.match(event.request,{cacheName:PRE_SECTIONS_CACHE})||await caches.match(event.request,{cacheName:PREVIEW_V5_CACHE})||await caches.match(event.request,{cacheName:PREVIEW_V4_CACHE})||await caches.match(event.request,{cacheName:PREVIEW_V3_CACHE})||await caches.match(event.request,{cacheName:LAST_PREVIEW_CACHE})||await caches.match(event.request,{cacheName:IMAGES_CACHE})||await caches.match(event.request,{cacheName:IMAGE_PREVIOUS_CACHE})||await caches.match(event.request,{cacheName:OLD_LOBBY_CACHE})||await caches.match(event.request,{cacheName:PREVIOUS_LOBBY_CACHE})||await caches.match(event.request,{cacheName:LAST_EMAIL_CACHE})||await caches.match(event.request,{cacheName:RESULT_REVIEW_V1_CACHE})||await caches.match(event.request,{cacheName:LATEST_VERIFIED_CACHE})||await caches.match(event.request,{cacheName:PREVIOUS_VERIFIED_CACHE})||await caches.match(event.request,{cacheName:PRIOR_VERIFIED_CACHE})||await caches.match(event.request,{cacheName:PRIOR_MEDIA_CACHE})||await caches.match(event.request,{cacheName:LAST_RELEASE_CACHE});
   const cached=exact||await cache.match(event.request,{ignoreSearch:true})||await caches.match(event.request,{cacheName:LAST_RELEASE_CACHE,ignoreSearch:true});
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
