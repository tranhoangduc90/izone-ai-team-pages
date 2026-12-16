import assert from 'node:assert/strict';
import test from 'node:test';
import {createPreviewRecovery, protectAudioStore, startOfficialAudio} from '../term-tests/shared/preview-recovery-v3.mjs';

class Element extends EventTarget {
  hidden=false;
  disabled=false;
  dataset={};
  volume=0.7;
  paused=true;
  currentTime=0;
  readyState=1;
  duration=1800;
  src='blob:fixture#t=0,30';
  fire(name){this.dispatchEvent(new Event(name));}
  getAttribute(name){return this[name];}
  removeAttribute(name){delete this[name];}
  replaceWith(next){this.replacement=next;}
  after(added){this.retry=added;}
  remove(){this.removed=true;}
  pause(){this.paused=true;this.fire('pause');}
  load(){}
  play(){this.paused=false;return Promise.resolve();}
}
function setup(t) {
  t.mock.timers.enable({apis:['setTimeout']});
  globalThis.document=Object.assign(new Element(),{createElement:()=>new Element()});
  globalThis.window={};
  let audio=new Element(), qualified=false, owner='first', confirm, mainReady=true;
  const button=new Element(),start=new Element(),status=new Element(),events=[];
  const refresh=()=>{button.disabled=audio.readyState<3;start.disabled=!qualified||!mainReady;};
  const controls=createPreviewRecovery({
    button,start,status,getAudio:()=>audio,replaceAudio:next=>{audio=next;},
    refresh,command:(_a,_name,_reason,run)=>run(),log:e=>events.push(e),
    isCurrent:token=>owner===token,isQualified:()=>qualified,onQualified(){qualified=true;refresh();},
    wait(a,s,cb){confirm=cb;}
  });
  t.after(()=>{controls.dispose();delete globalThis.document;delete globalThis.window;});
  refresh();
  return {button,start,status,events,controls,get audio(){return audio;},
    setMain(v){mainReady=v;refresh();},setOwner(v){owner=v;},confirm(){confirm();},
    ready(){audio.readyState=4;audio.fire('canplay');},advance(ms){t.mock.timers.tick(ms);}};
}
test('a verified official file cannot unlock a stalled preview or start the clock',async t=>{
  const f=setup(t),first=f.audio;
  await f.controls.monitor('first');
  f.advance(9999);assert.equal(f.audio,first);
  f.advance(1);const second=f.audio;
  assert.notEqual(second,first);assert.equal(first.src,undefined);
  assert.equal(second.src,'blob:fixture#t=0,30');assert.equal(second.volume,0.7);
  first.readyState=4;first.fire('canplay');assert.ok(f.button.disabled);
  f.advance(30000);assert.equal(f.audio,second);assert.equal(f.button.retry.hidden,false);
  f.button.retry.fire('click');assert.notEqual(f.audio,second);
  f.ready();assert.ok(!f.button.disabled && f.start.disabled);
  assert.equal(f.events.filter(x=>x.automatic).length,1);
});
test('metadata absence recovers with the original pending operation and no submission',async t=>{
  const f=setup(t);f.audio.readyState=0;f.audio.duration=NaN;
  const operation=f.controls.monitor('first');f.advance(10000);
  f.ready();await operation;assert.equal(f.start.disabled,true);
});
test('old play promise, stale confirm and late error cannot credit a replacement',async t=>{
  const f=setup(t);f.ready();await f.controls.monitor('first');
  let accept;const original=f.audio;
  f.audio.play=()=>new Promise(ok=>{accept=ok});
  f.button.fire('click');f.button.fire('click');f.advance(5000);
  f.ready();accept();await Promise.resolve();original.fire('error');
  assert.ok(f.start.disabled);assert.equal(f.events.filter(e=>e.event==='preview_play_requested').length,1);
  f.button.fire('click');await Promise.resolve();f.advance(5000);f.confirm();
  assert.ok(f.start.disabled);assert.equal(f.events.at(-1).reason,'play_stalled');
});
test('a paused or hidden page is not automatically restarted and a qualified preview stays valid',async t=>{
  const f=setup(t);await f.controls.monitor('first');const a=f.audio;
  document.hidden=true;document.fire('visibilitychange');f.advance(30000);assert.equal(f.audio,a);
  document.hidden=false;document.fire('visibilitychange');f.ready();
  f.button.fire('click');await Promise.resolve();f.button.fire('click');f.advance(30000);assert.equal(f.audio,a);
  f.setMain(false);f.button.fire('click');await Promise.resolve();f.confirm();
  assert.equal(f.start.disabled,true);f.setMain(true);assert.equal(f.start.disabled,false);
  f.audio.currentTime=30;f.audio.fire('timeupdate');assert.ok(f.audio.paused);
});
test('new owner ignores a previous timeout and button log only records changes',async t=>{
  const f=setup(t);await f.controls.monitor('first');const a=f.audio;
  f.controls.gate('preview_required',true);f.controls.gate('preview_required',true);
  assert.equal(f.events.filter(e=>e.event==='preview_gate_changed').length,1);
  f.setOwner('second');f.advance(10000);assert.equal(f.audio,a);assert.ok(f.button.retry.hidden);
});
test('first official play never advances or consumes a recovery on a hung promise',async t=>{
  const f=setup(t);
  const pending=startOfficialAudio(f.audio,()=>new Promise(()=>{}),()=>true);
  f.advance(5000);await assert.rejects(pending,{name:'TimeoutError'});
  assert.equal(f.audio.currentTime,0);
});
for (const name of ['UnknownError','QuotaExceededError','SecurityError']) {
  test('IndexedDB '+name+' keeps the same record and never masks a quota or permission denial',async()=>{
    const db=new EventTarget();let saved,puts=0;
    const store=protectAudioStore({db,async get(){return saved;},async put(key,value){
      puts++;
      if(key.endsWith(':audio')&&value.blob){
        db.error={name};db.dispatchEvent(new Event('error'));
        throw Object.assign(Error('write'),{code:'LOCAL_PERSIST_FAILED'});
      }
      return saved={...value,_revision:puts};
    }});
    await store.put('run:id',{reading:{sealed:true}});assert.ok((await store.get('run:id')).reading.sealed);
    const audio={blob:new Blob(['abc']),hash:'original',bytes:3};
    if(name!=='UnknownError'){
      await assert.rejects(store.put('run:id:audio',audio),{code:'LOCAL_PERSIST_FAILED'});
      assert.equal(puts,2);return;
    }
    await store.put('run:id:audio',audio);
    assert.equal(puts,3);const read=await store.get('run:id:audio');
    assert.equal(read.hash,'original');assert.equal(await read.blob.text(),'abc');
    saved.audioBuffer=new ArrayBuffer(0);await assert.rejects(store.get('run:id:audio'));
  });
}

for (const at of [5,9]) test('sample stall is measured from the last advance at '+at+'s, even with repeated timeupdates',async t=>{
  const f=setup(t); f.ready(); await f.controls.monitor('first');
  const old=f.audio;
  f.button.fire('click'); await Promise.resolve();
  for(let n=1; n<=at; n++) {
    f.advance(975); old.currentTime=n; old.fire('timeupdate');
  }
  f.advance(4999); old.fire('timeupdate');
  assert.equal(f.audio,old); assert.equal(f.start.disabled,true);
  f.advance(1); assert.notEqual(f.audio,old);
  assert.equal(f.events.at(-1).reason,'play_stalled');
  assert.equal(f.events.filter(e=>e.event==='preview_recovery').length,1);
  assert.equal(f.start.disabled,true);
});
