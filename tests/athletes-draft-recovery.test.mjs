import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';

const file=new URL('../reading-skills67/athletes-and-stress/sc3-v2/connected.js',import.meta.url);
const script=new vm.Script(readFileSync(file,'utf8'));
const version='athletes-and-stress-20261030-v1-sc3';
const anchors=n=>Array.from({length:n},(_,i)=>({paragraph:'A',start:i,end:i+1,note:'x'}));
const state={context:'a',version,teacher:false,fields:{},notes:[],flags:[],step:0,checks:{},history:[],previousHistory:[],revision:0};
function fixture(cache=new Map(),server=structuredClone(state)){
 const calls=[],callbacks={},failures=[];
 let trigger;
 const localStorage={setItem:(k,v)=>cache.set(k,v),getItem:k=>cache.get(k)??null,removeItem:k=>cache.delete(k)};
 const call=async(path,data,owner)=>{
  if(path==='state')return structuredClone(server);
  assert.equal(path,'draft');assert.equal(owner,server.context);
  calls.push(structuredClone(data));
  if(failures.length)await failures.shift()(data);
  if(data.notes.length>500)throw Error('ANNOTATIONS');
  if(Buffer.byteLength(JSON.stringify(data))>256000)throw Error('DRAFT_TOO_LARGE');
  if(data.baseRevision===server.revision){
   Object.assign(server,{fields:data.fields,notes:data.notes,step:data.step,flags:data.flags,revision:server.revision+1});
  }else assert.equal(calls.at(-2).mutationId,data.mutationId);
  return {revision:server.revision};
 };
 const ctx={window:{parent:{ReadingNativeUi:{call}},addEventListener:(k,f)=>callbacks[k]=f},
  setTimeout:(fn,ms)=>{assert.equal(ms,320);trigger=fn;return 1;},clearTimeout:()=>{trigger=null;},view:null,step:0,
  TextEncoder,structuredClone,localStorage,crypto:{randomUUID},warning:'',deck:null,$:()=>null};
 script.runInNewContext(ctx);
 const remote=ctx.window.scRemote;
 return {calls,cache,ctx,server,failures,online:()=>callbacks.online(),fire:()=>trigger(),
  open:async()=>ctx.record=await remote.enter(),
  save:notes=>{ctx.record.notes=notes;assert.equal(remote.save(),true);}};
}
function sized(size){
 const notes=anchors(300),draft={fields:{},notes,flags:[],step:0,read:[],version,mutationId:randomUUID(),baseRevision:0};
 let bytes=size-Buffer.byteLength(JSON.stringify(draft));
 for(const x of notes){
  const n=Math.min(Math.floor(bytes/3),400);x.note+='ế'.repeat(n);bytes-=3*n;
 }
 notes.at(-1).note+='x'.repeat(bytes);
 assert.equal(Buffer.byteLength(JSON.stringify(draft)),size);
 return notes;
}
for(const count of [300,301,499,500]){
 test('SC3 accepts '+count+' short anchors',async()=>{
  const f=fixture();await f.open();f.save(anchors(count));await f.fire();
  assert.equal(f.server.notes.length,count);assert.equal(f.ctx.warning,'');assert.equal(f.cache.size,0);
 });
}
for(const bytes of [255999,256000]){
 test('UTF8 draft at '+bytes+' bytes',async()=>{
  const f=fixture();await f.open();f.save(sized(bytes));await f.fire();
  assert.equal(f.server.revision,1);assert.equal(f.cache.size,0);
 });
}
for(const [name,notes] of [['count',anchors(501)],['bytes',sized(256001)]]){
 test(name+' rejection does not wedge next draft',async()=>{
  const f=fixture();await f.open();f.save(notes);await f.fire();
  assert.ok(f.ctx.warning);assert.equal(f.server.revision,0);
  const calls=f.calls.length;
  await f.online();assert.equal(f.calls.length,calls);
  f.save(anchors(2));await f.fire();
  assert.equal(f.server.revision,1);assert.equal(f.server.notes.length,2);assert.equal(f.ctx.warning,'');assert.equal(f.cache.size,0);
 });
 test('recover cached '+name+' to allow editing, isolated by owner',async()=>{
  const cache=new Map();
  cache.set('sc:'+version+':a',JSON.stringify({revision:0,dirty:null,pending:{fields:{},notes,flags:[],step:0,read:[],baseRevision:0,mutationId:randomUUID(),version}}));
  const other=fixture(cache,{...structuredClone(state),context:'b'});
  assert.equal((await other.open()).notes.length,0);assert.equal(cache.size,1);
  const f=fixture(cache);assert.equal((await f.open()).notes.length,notes.length);
  assert.ok(f.ctx.warning);assert.equal(f.server.revision,0);
  f.save(anchors(4));await f.fire();assert.equal(f.server.notes.length,4);assert.equal(cache.size,0);
 });
}
test('lost ACK retries same id, then writes latest edit',async()=>{
 const f=fixture();await f.open();
 f.failures.push(async data=>{f.server.revision++;throw Error('timeout');});
 f.save(anchors(1));await f.fire();assert.ok(f.ctx.warning);
 f.save(anchors(2));await f.online();
 assert.deepEqual(f.calls[0],f.calls[1]);assert.notEqual(f.calls[1].mutationId,f.calls[2].mutationId);
 assert.equal(f.server.revision,2);assert.equal(f.server.notes.length,2);assert.equal(f.cache.size,0);
});
test('teacher never replays the learner cache',async()=>{
 const f=fixture();await f.open();f.save(anchors(1));
 const t=fixture(f.cache,{...structuredClone(state),teacher:true});await t.open();
 t.save(anchors(2));await t.online();assert.equal(t.calls.length,0);assert.equal(t.cache.size,1);
});
for(const error of ['ANNOTATIONS','DRAFT_TOO_LARGE']){
 test('new input while waiting on a definite '+error+' wins',async()=>{
  const f=fixture();await f.open();
  f.failures.push(async()=>{f.save(anchors(2));throw Error(error)});
  f.save(anchors(1));await f.fire();assert.equal(f.calls.length,2);
  assert.equal(f.calls[1].notes.length,2);assert.notEqual(f.calls[0].mutationId,f.calls[1].mutationId);
  assert.equal(f.server.revision,1);assert.equal(f.cache.size,0);
 });
 test('keep editable content after '+error+' without a newer edit',async()=>{
  const f=fixture();await f.open();
  f.failures.push(async()=>{throw Error(error)});
  f.save(anchors(1));await f.fire();assert.ok(f.ctx.warning);
  const copy=JSON.parse([...f.cache.values()][0]);assert.equal(copy.pending,null);assert.equal(copy.dirty.notes.length,1);
  f.save(anchors(2));await f.fire();assert.equal(f.calls[1].notes.length,2);assert.equal(f.server.revision,1);
 });
}
for(const error of ['DRAFT_REVISION_CONFLICT','DENIED','timeout','WEB_UNAVAILABLE']){
 test(error+' never replaces pending request',async()=>{
  const f=fixture();await f.open();
  f.failures.push(async()=>{throw Error(error)},async()=>{throw Error(error)});
  f.save(anchors(1));await f.fire();f.save(anchors(2));await f.fire();
  assert.deepEqual(f.calls[0],f.calls[1]);assert.equal(f.server.revision,0);
  const copy=JSON.parse([...f.cache.values()][0]);assert.equal(copy.pending.notes.length,1);assert.equal(copy.dirty.notes.length,2);
 });
}
