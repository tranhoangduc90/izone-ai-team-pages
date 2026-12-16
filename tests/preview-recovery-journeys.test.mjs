import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {bindListeningRecovery} from '../term-tests/shared/first-frame-preview-recovery-v1.mjs';
import {mountContinuityStart} from '../term-tests/k67-shared/transition-preview-recovery-v1.mjs';
import {demoJournalPage} from '../term-tests/demo/journal-entry-v6.mjs';

class NodeFixture extends EventTarget {
  currentTime=0;
  paused=true;
  playbackRate=1;
  seeking=false;
  ended=false;
  isConnected=true;
  readyState=4;
  duration=1800;
  volume=1;
  dataset={};
  fire(type){this.dispatchEvent(new Event(type));}
  play(){this.paused=false;return Promise.resolve();}
  pause(){this.paused=true;this.fire('pause');}
  getAttribute(name){return this[name];}
  setAttribute(name,val){this[name]=val;}
  removeAttribute(name){delete this[name];}
  load(){}
  remove(){this.isConnected=false;}
  replaceWith(other){this.remove();this.next=other;}
  after(other){this.retry=other;}
  append(...children){this.children=children;}
}
function initial(t,checkpoint=null){
  t.mock.timers.enable({apis:['setInterval','setTimeout']});
  const audio=new NodeFixture(),doc=new NodeFixture(),events=new AbortController();
  let now=1000,count=0;
  const saves=[];
  doc.visibilityState='visible';
  const control=bindListeningRecovery({
    audio,checkpoint,durationMs:1800000,document:doc,clock:{now:()=>now},
    active:()=>true,signal:events.signal,command:(_a,_b,run)=>run(),render(){},emit(){},
    save(snapshot,transition){saves.push({snapshot,transition});},onInitialAdvance(){count++;}
  });
  t.after(()=>events.abort());
  return {control,audio,saves,stop:()=>events.abort(),confirmations:()=>count,
    tick(ms){now+=ms;t.mock.timers.tick(ms);}};
}
test('initial playing at zero never opens an interruption or spends a resume',t=>{
  const f=initial(t);
  f.audio.paused=false;f.audio.fire('playing');f.tick(5100);f.audio.pause();
  assert.equal(f.control.mayStart(),true);
  assert.equal(f.control.state.remainingMs,1800000);
  assert.equal(f.saves.length,0);assert.equal(f.confirmations(),0);
  f.audio.paused=false;f.audio.fire('playing');f.audio.currentTime=0.08;f.tick(80);
  assert.equal(f.control.state.phase,'running');assert.equal(f.control.state.positionMs,80);
  assert.equal(f.control.state.resumeCount,0);assert.equal(f.confirmations(),1);
  f.audio.fire('playing');f.audio.fire('timeupdate');assert.equal(f.confirmations(),1);
});
test('a delayed first frame is validated against the original playing time',t=>{
  const f=initial(t);
  f.audio.paused=false;f.audio.fire('playing');f.audio.currentTime=1.1;f.tick(1200);
  assert.equal(f.control.state.phase,'running');assert.equal(f.control.state.positionMs,1100);
  assert.equal(f.confirmations(),1);
});
test('closing the initial player cancels delayed confirmation',t=>{
  const f=initial(t);
  f.audio.paused=false;f.audio.fire('playing');f.stop();f.audio.currentTime=1;f.tick(2000);
  assert.equal(f.saves.length,0);assert.equal(f.confirmations(),0);
});
test('a saved official checkpoint still requires the existing resume path',t=>{
  const f=initial(t,{version:1,positionMs:12045,resumeCount:1,interruption:null});
  f.audio.paused=false;f.audio.fire('playing');f.tick(100);
  assert.equal(f.control.mayStart(),false);assert.equal(f.control.state.phase,'paused');
  assert.equal(f.control.state.positionMs,12045);assert.equal(f.control.state.resumeCount,1);
  assert.ok(f.audio.paused);
});
for(const protectedMode of [true,false])test('after Reading, a failed main player and stale sample cannot double start '+protectedMode,async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const host=new NodeFixture(), start=new NodeFixture();
  let starts=0,prepares=0,played=0,confirm,dispose;
  globalThis.document=Object.assign(new NodeFixture(),{createElement:()=>new NodeFixture()});
  globalThis.window={IZONE_CBT_AUDIO_WAIT_FOR_PREVIEW(_a,_b,done){confirm=done;}};
  const entry={ready:Promise.resolve(),url:'blob:fixture',canPlay:true};
  const journey={ownListeningPreview(f){dispose=f;},listeningRecoveryEnabled:()=>protectedMode,
    logListeningPreview:(_a,_cmd,_reason,run)=>run(),
    async preparePlayer(){if(++prepares===1)throw Error('unavailable');return entry;},
    markListeningStart(){},async start(section){assert.equal(section,'listening');starts++;}};
  t.after(()=>{dispose?.();delete globalThis.document;delete globalThis.window;});
  await mountContinuityStart({host,start,journey,volume:0.7,onStart:()=>played++,onError:assert.fail});
  const [audio,sample]=host.children;
  assert.equal(start.disabled,true);assert.equal(sample.disabled,false);
  sample.fire('click');await Promise.resolve();await Promise.resolve();
  assert.equal(prepares,2);assert.equal(sample.disabled,false);
  audio.play=()=>new Promise(()=>{});
  sample.fire('click');sample.fire('click');t.mock.timers.tick(5001);
  assert.ok(audio.next);assert.equal(starts,0);assert.equal(start.disabled,true);
  sample.fire('click');await Promise.resolve();assert.ok(confirm);
  entry.canPlay=false;confirm();assert.equal(start.disabled,true);assert.equal(starts,0);
  entry.canPlay=true;audio.next.fire('error');
  assert.equal(start.disabled,false);
  start.fire('click');start.fire('click');await Promise.resolve();
  assert.equal(played,1);assert.equal(starts,1);assert.equal(start.isConnected,false);
  assert.equal(audio.next.next.src,undefined);
});
const slugs=['term-test-1-k56','term-test-2-k56','mini-test-k56','term-test-1','term-test-2','mini-test-lesson-5','pretest-lesson-16'];
for(const slug of slugs)test(slug+' pinned shell has all recovery code and retains prior offline assets',async()=>{
  const d=new URL('../term-tests/'+slug+'-computer-based/',import.meta.url);
  const tag=slug==='term-test-1-k56'?'preview-recovery-v2':'preview-recovery-v1';
  const {ASSETS,ASSET_HASHES}=await import(new URL('offline-assets-'+tag+'.mjs',d));
  const previous=slug==='term-test-1-k56'?'preview-recovery-v1':slug==='mini-test-k56'?'mini-cbt-listening-recovery-v2-verified-exit-v1-online-media-v1':'listening-images-v2';
  const old=await import(new URL('offline-assets-'+previous+'.mjs',d));
  for(const [key,hash] of Object.entries(old.ASSET_HASHES))assert.equal(ASSET_HASHES[key],hash,key);
  const index=await readFile(new URL('index.html',d),'utf8');
  assert.equal(index,await readFile(new URL('index-'+tag+'.html',d),'utf8'));
  assert.ok(index.includes(tag+'.js'));
  for(const key of ['../shared/preview-recovery-v1.mjs','../shared/first-frame-preview-recovery-v1.mjs',
    slug.includes('k56')?'../k56-offline-shared/first-frame-preview-recovery-v1.mjs':'../k67-shared/transition-preview-recovery-v1.mjs']){
    assert.ok(ASSETS.includes(key),key);
  }
  if(!slug.startsWith('pretest')){
    const demo=slug.includes('k56')?'CODEXDEMO56':'CODEXDEMO806';
    assert.ok(demoJournalPage(slug+'-computer-based',demo).endsWith('index-'+tag+'.html'));
    assert.equal(demoJournalPage(slug,demo),slug==='mini-test-k56'?'mini-test-k56-demo-paper-v1/':slug+'/');
    assert.equal(demoJournalPage(slug+'-computer-based','UNRELATED'),slug+'-computer-based/');
  }
});
