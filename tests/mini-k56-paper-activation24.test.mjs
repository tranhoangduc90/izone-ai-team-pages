import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {registerExamShell} from '../term-tests/mini-test-k56/worker-paper-shell-confirmed-departure-v2-verified-exit-v1-jr1.mjs';
const base='https://example.invalid/term-tests/mini-test-k56/';
const digest=createHash('sha256').update('fixture').digest('hex');
function fixture(windows,body='fixture'){
 const events={},calls=[],store=new Map();
 globalThis.self={location:{href:base+'offline-worker.js'},clients:{matchAll:async o=>{assert.deepEqual(o,{type:'window',includeUncontrolled:true});return windows},claim:async()=>calls.push('claim')},skipWaiting:async()=>calls.push('skip'),addEventListener:(name,fn)=>{events[name]=fn}};
 globalThis.caches={has:async()=>true,open:async key=>{assert.equal(key,'test-new');return {put:async(k,r)=>store.set(k,r),match:async k=>store.get(k)}}};
 globalThis.fetch=async u=>{assert.equal(u.href,base+'test.js?examBuild=new');return new Response(body)};
 registerExamShell({build:'test',assets:['test.js'],hashes:{'test.js':digest},assetBuildId:'new'});
 async function fire(name,type,{source={id:"here"},replyPort=true}={}){
  let done,reply;
  events[name]({data:{type},source,ports:replyPort?[{postMessage:r=>reply=r}]:[],waitUntil:p=>done=p});
  await done;return reply;
 }
 return {fire,calls,store};
}
test('Two legacy caches and another open answer sheet never auto-activate',async()=>{
 const {fire,calls}=fixture([{id:'other',url:base+'?class=fake'}]);
 await fire('install');assert.deepEqual(calls,[]);
 assert.deepEqual(await fire('message','ACTIVATE'),{ok:false,error:'Bài đang mở ở tab khác. Hãy giữ tab đang làm.'});assert.deepEqual(calls,[]);
 assert.deepEqual(await fire('message','PREPARE'),{ok:true,build:'test',assetBuildId:'new'});
});
test('One requesting tab and other scope can activate after verification',async()=>{
 const {fire,calls}=fixture([{id:'here',url:base},{id:'other',url:'https://example.invalid/else/'}]);
 await fire('install');assert.deepEqual(calls,[]);
 assert.equal((await fire('message','ACTIVATE')).ok,true);assert.deepEqual(calls,['skip']);
});
test('A mismatched response never replaces a cached answer sheet',async()=>{
 const {fire,calls,store}=fixture([],'bad');
 await assert.rejects(fire('install'),/chưa khớp/);assert.equal(store.size,0);assert.deepEqual(calls,[]);
});
test('Lost reply channel cannot force a handover and a missing sender is not treated as the open tab',async()=>{
 const f=fixture([{id:'here',url:base}]);
 assert.equal((await f.fire('message','ACTIVATE',{source:null})).ok,false);
 await f.fire('message','ACTIVATE',{source:null,replyPort:false});
 assert.deepEqual(f.calls,[]);
 const g=fixture([]);
 await g.fire('message','ACTIVATE',{replyPort:false});
 assert.deepEqual(g.calls,['skip']);
});
