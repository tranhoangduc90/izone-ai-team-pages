import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {playSample,cancelSample,retrySample,requestShellActivation} from '../term-tests/shared/sample-play-preview-recovery-v3.mjs';
import {startOfficialAudio} from '../term-tests/shared/preview-recovery-v3.mjs';

const root=new URL('../term-tests/',import.meta.url);
const slugs=["substitute-test-1-k56-computer-based","substitute-test-2-k56-computer-based","substitute-test-1-k67-computer-based","substitute-test-2-k67-computer-based","ic2311-listening-retake-substitute1-k56","k67-term1-listening-makeup-substitute1","substitute-test-2-k56-listening-makeup","substitute-test-2-k67-listening-makeup","term-test-1-k56-listening-fallback","mock-test-k56"];
const bytes=path=>readFile(new URL(path,root));
const source=async path=>(await bytes(path)).toString();
const sha=value=>createHash('sha256').update(value).digest('hex');
function fixture(t){
 t.mock.timers.enable({apis:['setTimeout']});
 const old={document:globalThis.document,window:globalThis.window};
 globalThis.document=Object.assign(new EventTarget(),{hidden:false});
 globalThis.window={};
 t.after(()=>{for(const [key,v] of Object.entries(old)){if(v===undefined)delete globalThis[key];else globalThis[key]=v;}});
 const errors=[],rows=[];
 let owner=1;
 const a=Object.assign(new EventTarget(),{
   paused:true,ended:false,currentTime:0,readyState:4,volume:0.4,src:'blob:fixture',loads:0,calls:0,
   play(){this.calls++;this.paused=false;return Promise.resolve();},
   pause(){this.paused=true;this.dispatchEvent(new Event('pause'));},
   load(){this.loads++;},getAttribute(key){return this[key];},removeAttribute(key){delete this[key];}
 });
 const opts={current:()=>owner===1,report:r=>rows.push(r),recover:reason=>errors.push(reason)};
 return {a,opts,errors,rows,change:()=>owner++,advance:ms=>t.mock.timers.tick(ms)};
}
test('a pending preview cannot hide the retry or qualify by a late resolution',async t=>{
 const {a,opts,errors,advance}=fixture(t);let late;
 a.play=()=>new Promise(ok=>late=ok);
 const attempt=playSample(a,opts);
 assert.equal(await playSample(a,opts),false);
 advance(4999);assert.deepEqual(errors,[]);advance(1);
 assert.equal(await attempt,false);late();await Promise.resolve();advance(12000);
 assert.deepEqual(errors,['play_pending']);
 a.play=()=>Promise.resolve();assert.equal(await playSample(a,opts),true);cancelSample(a);
});
for(const second of [0,5,9])test('a preview stalled at second '+second+' can be recreated once from the original verified source',async t=>{
 const {a,opts,errors,advance}=fixture(t);
 const button={disabled:true},status={};
 const recover=reason=>{opts.recover(reason);retrySample(a,button,status,reason);};
 assert.equal(await playSample(a,{...opts,recover}),true);
 if(second){a.currentTime=second;advance(5000);}
 advance(5000);advance(15000);
 assert.deepEqual(errors,['play_stalled']);assert.equal(a.loads,2);
 assert.equal(button.disabled,false);assert.match(button.textContent,/Thử lại nghe thử/);
 assert.equal(a.src,'blob:fixture');assert.equal(a.volume,0.4);assert.equal(a.calls,1);
 assert.equal(a.paused,true);
});
test('policy rejection does not try to autoplay or lose the volume',async t=>{
 const {a,opts,errors}=fixture(t);
 a.play=()=>Promise.reject(new DOMException('permission','NotAllowedError'));
 const button={},status={};
 assert.equal(await playSample(a,{...opts,recover:reason=>{opts.recover(reason);retrySample(a,button,status,reason);}}),false);
 assert.deepEqual(errors,['play_not_allowed']);assert.equal(a.loads,0);assert.equal(a.volume,0.4);
});
test('hidden tabs, deliberate pauses, aborted previews and new owners cannot trigger a recovery',async t=>{
 const {a,opts,errors,change,advance}=fixture(t);
 await playSample(a,opts);
 document.hidden=true;document.dispatchEvent(new Event('visibilitychange'));advance(32000);
 document.hidden=false;document.dispatchEvent(new Event('visibilitychange'));advance(4900);a.pause();advance(5000);
 const c=new AbortController();await playSample(a,{...opts,signal:c.signal});
 c.abort();advance(5100);
 await playSample(a,opts);change();advance(7000);assert.deepEqual(errors,[]);
});
test('Mock does not accept play() resolution without motion, or advance the first clock from zero',async t=>{
 const {a,opts,errors,advance}=fixture(t);
 const preview=playSample(a,{...opts,requireMovement:true});
 await Promise.resolve();a.dispatchEvent(new Event('timeupdate'));advance(5000);
 assert.equal(await preview,false);assert.deepEqual(errors,['play_stalled']);
 const first=startOfficialAudio(a,()=>a.play(),opts.current,opts.report);
 advance(5000);await assert.rejects(first,{name:'TimeoutError'});assert.equal(a.paused,true);
 const retry=startOfficialAudio(a,()=>a.play(),opts.current,opts.report);
 a.currentTime=.1;a.dispatchEvent(new Event('timeupdate'));await retry;
 assert.equal(a.currentTime,.1);assert.equal(a.paused,false);
});
test('cancelled registrations never activate the previous controller',()=>{
 const writes=[],controller=new AbortController();
 const candidate=Object.assign(new EventTarget(),{scriptURL:'new',state:'installing',postMessage:msg=>writes.push(msg.type)});
 const reg={waiting:null,installing:candidate};
 requestShellActivation(reg,'new',controller.signal);controller.abort();
 candidate.state='installed';candidate.dispatchEvent(new Event('statechange'));
 requestShellActivation(reg,'other');assert.deepEqual(writes,[]);
 requestShellActivation(reg,'new');assert.deepEqual(writes,['REQUEST_SHELL_ACTIVATION']);
});
for(const [i,slug] of slugs.entries())test('pinned sample and unchanged access scope for '+slug,async()=>{
 const d=slug+'/', index=await source(d+'index.html');
 assert.match(index,i<4?/preview-recovery-v5/:/preview-recovery-v3/);
 const guard='../shared/sample-play-preview-recovery-v3.mjs';
 if(i<4){
   const sw=await source(d+'offline-sw-preview-recovery-v5.js');
   const hashes=JSON.parse(sw.match(/const PINNED_ASSETS=(.*?);\n/)[1]);
   for(const [path,expected] of Object.entries(hashes)){
     const file=path==='./'?'index-preview-recovery-v5.html':path;
     assert.equal(sha(await bytes(d+file)),expected,path);
   }
   assert.ok(hashes[guard]);assert.equal(sha(index),hashes['./']);
   for(const attr of ['data-bootstrap','data-prior-bootstrap']){
     const file=index.match(new RegExp(attr+'="([^"]+)"'))[1];
     assert.ok(hashes[file]);
     const bootstrap=await source(d+file);
     assert.match(bootstrap,/await playSample\(previewAudio/);
     const view=bootstrap.match(/substitute-shared\/(exam-view-[a-z0-9-]+\.js)/)[1];
     assert.ok(hashes['../substitute-shared/'+view]);
     const src=await source('substitute-shared/'+view);
     assert.match(src,/playSample\(audio/);assert.match(src,/startOfficialAudio\(audio/);
     assert.match(src,/await window\.SUBSTITUTE_EXAM\.startListeningPhase\(stillCurrent\)/);
   }
   assert.match(sw,/client\.id!==event\.source\.id/);
 }else if(i<8){
   const demo=i<6;
   const data=JSON.parse(await source(d+(demo?'demo-':'')+'asset-manifest-preview-recovery-v3.json'));
   assert.notEqual(data.build,data.previousBuild);
   assert.ok(data.assets.some(x=>x.path===guard));
   for(const item of data.assets){
     const file=item.path==='./'?'index.html':item.path;
     assert.equal(sha(await bytes(d+file)),item.sha256,item.path);
   }
   if(demo){
     const code=await source(d+'app-journey-preview-recovery-v3.mjs');
     assert.match(code,/await confirmAssignmentStart\(\)/);
     assert.match(code,/if\(busy\|\|!prepared\|\|!trialPassed\)return/);
   }else{
     const code=await source('substitute-skill-shared/listening-controller-preview-recovery-v3.mjs');
     assert.match(code,/!ownerHeld/);assert.match(code,/await api\('start'/);
   }
 }else if(i===8){
   const code=await source('term-test-1-k56-reading-fallback/bootstrap-listening-skill-preview-recovery-v3.mjs');
   assert.match(code,/response\.grantId !== runtime\.grantId/);assert.match(code,/await playSample\(preview/);
 }else{
   const code=await source(d+'app-preview-recovery-v3.mjs');
   assert.match(code,/requireMovement:true/);assert.match(code,/if\(!current\(\)\|\|audio\.paused\|\|audio\.currentTime<=0\)return false/);
   assert.ok(code.indexOf('await startOfficialAudio(')<code.indexOf('await beginListeningClock()'));
 }
});

for(const at of [5,9]) test('make-up sample gives one retry five seconds after last progress at '+at+'s',async t=>{
 const {a,opts,advance,errors}=fixture(t);
 assert.equal(await playSample(a,opts),true);
 for(let n=1;n<=at;n++){
  advance(975); a.currentTime=n; a.dispatchEvent(new Event('timeupdate'));
 }
 advance(4999); a.dispatchEvent(new Event('timeupdate'));
 assert.deepEqual(errors,[]);
 advance(1); assert.deepEqual(errors,['play_stalled']);
 advance(5000); assert.deepEqual(errors,['play_stalled']);
});
