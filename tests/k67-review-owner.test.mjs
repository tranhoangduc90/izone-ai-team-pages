import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyReviewOwner} from '../term-tests/substitute-skill-shared/review-owner-v1.mjs';

const identity = {attemptId:'a', studentRef:'u', classCode:'class', generation:1};
const saved = {identity, _savedAt:10};
function setup() {
  const log = [];
  const params = {read:async()=>saved, identity:()=>identity, current:()=>true, lastSavedAt:()=>10,
    release:()=>log.push('release'), reload:()=>log.push('reload')};
  return {log,params};
}
for (const key of Object.keys(identity)) test('different '+key,async()=>{
  const {log,params}=setup();
  params.read=async()=>({...saved,identity:{...identity,[key]:'other'}});
  assert.equal(await verifyReviewOwner(params),false);
  assert.deepEqual(log,['release','reload']);
});
for (const [name,row] of Object.entries({missing:null,newer:{...saved,_savedAt:11},invalid:{}})) {
  test(name,async()=>{
    const {log,params}=setup();
    params.read=async()=>row;
    assert.equal(await verifyReviewOwner(params),false);
    assert.deepEqual(log,['release','reload']);
  });
}
for(const stamp of [9,10]) test('same identity '+stamp,async()=>{
  const {log,params}=setup();
  params.read=async()=>({...saved,_savedAt:stamp});
  assert.equal(await verifyReviewOwner(params),true);
  assert.deepEqual(log,[]);
});
test('read failed releases only own lock',async()=>{
  const {log,params}=setup();
  params.read=async()=>{throw Error('read');};
  await assert.rejects(verifyReviewOwner(params),/read/);
  assert.deepEqual(log,['release']);
});
for(const reject of [true,false]) test('stale completion ignored '+reject,async()=>{
  const {log,params}=setup();
  let active=true, finish;
  params.current=()=>active;
  params.read=()=>new Promise((ok,fail)=>{finish=()=>reject?fail(Error('read')):ok(saved);});
  const checking=verifyReviewOwner(params);
  active=false;
  finish();
  assert.equal(await checking,false);
  assert.deepEqual(log,[]);
});
test('identity cleared before read completes',async()=>{
  const {log,params}=setup();
  let active=identity;
  params.identity=()=>active;
  const checking=verifyReviewOwner(params);
  active=null;
  assert.equal(await checking,false);
  assert.deepEqual(log,['release','reload']);
});

// Exercise the actual BFCache handlers without starting an exam or loading media.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const turn=()=>new Promise(resolve=>setImmediate(resolve));
for(const path of ['term-tests/k67-term1-listening-makeup-substitute1/app-journey-preview-recovery-v3.mjs','term-tests/k67-term1-listening-makeup-substitute1-874-version/app-journey-listening-images-v2.mjs']) {
  const source=readFileSync(new URL('../'+path,import.meta.url),'utf8');
  const part=(from,to)=>{
    const a=source.indexOf(from), b=source.indexOf(to,a+1);
    assert.ok(a>=0&&b>a,from);
    return source.slice(a,b);
  };
  const handlers=part('let releaseOwner','const journal=')+
    part("addEventListener('pagehide'","const legacyUi=");
  for(const outcome of ['same','different','newer','depart','failed']) test(path+' '+outcome,async()=>{
    const events={}, effects=[];
    let finish;
    const context=vm.createContext({
      state:{identity,phase:'review',_savedAt:10,audioEndedAt:new Date(0).toISOString()},
      verifyReviewOwner,performance:{now:()=>20000},REVIEW_MS:1000,reviewMono:0,
      navigator:{locks:{request:async(key,options,callback)=>callback({})}},
      addEventListener:(name,fn)=>{events[name]=fn;},setInterval:fn=>{events.tick=fn;},
      storage:{get:()=>new Promise((ok,fail)=>{finish=()=>outcome==='failed'?fail(Error('read')):
        ok(outcome==='different'?null:outcome==='newer'?{...saved,_savedAt:11}:saved);})},
      location:{reload:()=>effects.push('reload')},note:()=>effects.push('notice'),
      text(){},sampleMedia(){},verifiedPreview:{stop(){}},saveCheckpoint(){},
      player:{snapshot(){}},journal:{emit(){}},persist:async()=>effects.push('save'),
      seal:()=>effects.push('seal')
    });
    vm.runInContext(handlers,context);
    await vm.runInContext('acquireOwner()',context);
    assert.equal(vm.runInContext('ownerHeld',context),true);
    events.pagehide();
    assert.deepEqual(effects,['save']);
    effects.length=0;
    events.pageshow({persisted:true});
    await turn();
    events.tick();
    assert.deepEqual(effects,[]);
    if(outcome==='depart') events.pagehide();
    finish();
    await turn();
    events.tick();
    assert.equal(vm.runInContext('ownerHeld',context),outcome==='same');
    assert.deepEqual(effects,({same:['seal'],different:['reload'],newer:['reload'],failed:['notice'],depart:[]})[outcome]);
  });
}

for(const [path,entry] of [
  ['term-tests/k67-term1-listening-makeup-substitute1/offline-sw-preview-recovery-v3.js','term-tests/k67-term1-listening-makeup-substitute1/app-journey-preview-recovery-v3.mjs'],
  ['term-tests/k67-term1-listening-makeup-substitute1-874-version/offline-sw-listening-images-v2.js','term-tests/k67-term1-listening-makeup-substitute1-874-version/app-journey-listening-images-v2.mjs']
]) test('offline pair '+path,async()=>{
  const base='https://test.invalid/pages/';
  const location=new URL(path,base);
  const events={}, records=new Map();
  const cache={
    async addAll(inputs){
      for(const input of inputs){
        const url=input.url||input;
        assert.ok(!records.has(url));
        records.set(url,new Response(url));
      }
    },
    async match(key){return records.get(key.url||key);}
  };
  const self={location,addEventListener:(k,fn)=>events[k]=fn,routeSubstituteDemoFetch:(e,fn)=>fn(e)};
  const context=vm.createContext({self,importScripts(){},URL,Request,Response,
    caches:{open:async()=>cache,match:async()=>undefined},fetch:async()=>{throw Error('offline');}});
  vm.runInContext(readFileSync(new URL('../'+path,import.meta.url),'utf8'),context);
  assert.equal(vm.runInContext('CACHE!==PREVIOUS_CACHES[0]&&PREVIOUS_CACHES[0]===BEFORE_REVIEW_CACHE',context),true);
  let installing;
  events.install({waitUntil(p){installing=p;}});
  await installing;
  for(const name of [entry,'term-tests/substitute-skill-shared/review-owner-v1.mjs']){
    const url=new URL(name,base).href;
    let result;
    events.fetch({request:new Request(url),respondWith(p){result=p;}});
    assert.equal(await (await result).text(),url);
  }
});
