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
function fixture(cache=new Map(),server=structuredClone(state),onRead=()=>{}){
 const calls=[],callbacks={},failures=[],reads=[];
 let trigger;
 const localStorage={setItem:(k,v)=>cache.set(k,v),getItem:k=>cache.get(k)??null,removeItem:k=>cache.delete(k)};
 const call=async(path,data,owner)=>{
  if(path==='state'){
   reads.push(server.revision);
   const copy=structuredClone(server);onRead(copy,reads.length);return copy;
  }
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
  process:{env:{__STRYKER_ACTIVE_MUTANT__:process.env.__STRYKER_ACTIVE_MUTANT__}},
  setTimeout:(fn,ms)=>{assert.equal(ms,320);trigger=fn;return 1;},clearTimeout:()=>{trigger=null;},view:null,step:0,
  TextEncoder,structuredClone,localStorage,crypto:{randomUUID},warning:'',deck:null,$:()=>null};
 script.runInNewContext(ctx);
 const remote=ctx.window.scRemote;
 return {calls,reads,cache,ctx,server,failures,online:()=>callbacks.online(),fire:()=>trigger(),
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
  assert.match(f.ctx.warning,name==='count'?/500 dấu và ghi chú.*bỏ bớt/:/256\.000 byte.*rút ngắn/);
  assert.doesNotMatch(f.ctx.warning,/Mất kết nối|thử lại/);
  assert.equal(f.server.revision,0);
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
  assert.match(f.ctx.warning,name==='count'?/500 dấu và ghi chú.*bỏ bớt/:/256\.000 byte.*rút ngắn/);
  assert.doesNotMatch(f.ctx.warning,/Mất kết nối|thử lại/);
  assert.equal(f.server.revision,0);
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
function cached(onRead){
 const cache=new Map();
 const dirty={fields:{id:'original',other:'unchanged'},notes:anchors(2),flags:[3],step:1,read:[]};
 cache.set('sc:'+version+':a',JSON.stringify({revision:0,dirty,pending:null}));
 return fixture(cache,structuredClone(state),onRead);
}
test('restore checks stored fields and server revision, then shows the fresh state',async()=>{
 const f=cached();
 const d=await f.open();
 assert.deepEqual(f.reads,[0,1]);assert.equal(d.revision,1);
 assert.equal(d.fields.id,'original');assert.equal(d.notes.length,2);assert.equal(d.step,1);
 assert.equal(f.cache.size,0);
});
for(const mode of ['revision','field']){
 test('wrong restore '+mode+' does not count as a confirmed draft',async()=>{
  const f=cached((data,n)=>{
   if(n===2) {
    if(mode==='revision')data.revision++;
    else data.fields.id='wrong';
   }
  });
  await assert.rejects(f.open(),{message:'RESTORE'});
 });
}
for(const message of ['DENIED','DRAFT_REVISION_CONFLICT','WEB_UNAVAILABLE']){
 test('do not expose cached draft after '+message,async()=>{
  const f=cached();f.failures.push(async()=>{throw Error(message)});
  await assert.rejects(f.open(),{message});assert.equal(f.cache.size,1);
 });
}
test('definite annotation failure on restore keeps editable content',async()=>{
 const f=cached();
 f.failures.push(async()=>{throw Error('ANNOTATIONS')});
 const d=await f.open();assert.equal(d.fields.id,'original');assert.equal(f.server.revision,0);
 assert.equal(f.cache.size,1);assert.ok(f.ctx.warning);
});
test('persist pending before transport even if tab closes',async()=>{
 const f=fixture();await f.open();let stored;
 f.failures.push(async data=>{stored=JSON.parse([...f.cache.values()][0]);assert.equal(stored.pending.mutationId,data.mutationId);});
 f.save(anchors(1));await f.fire();
 assert.equal(stored.pending.mutationId,f.calls[0].mutationId);
 assert.equal(stored.dirty,null);assert.equal(f.cache.size,0);
});
test('an error on rereading state must not be treated as a rejected edit',async()=>{
 const f=cached((_,n)=>{if(n===2)throw Error('ANNOTATIONS')});
 await assert.rejects(f.open(),{message:'ANNOTATIONS'});
 assert.equal(f.server.revision,1);
});

test('reload before a delayed write commits keeps its receipt identity',async()=>{
 const old=fixture();await old.open();
 old.failures.push(async()=>{throw Error('timeout')});
 old.save(anchors(3));await old.fire();
 const next=fixture(old.cache);const d=await next.open();
 assert.deepEqual(next.calls,old.calls);
 assert.equal(d.notes.length,3);assert.equal(next.cache.size,0);
});
test('reload after a committed write only reads the server',async()=>{
 const old=fixture();await old.open();
 old.failures.push(async data=>{old.server.notes=data.notes;old.server.revision++;throw Error('timeout')});
 old.save(anchors(3));await old.fire();
 const next=fixture(old.cache,old.server);const d=await next.open();
 assert.equal(next.calls.length,0);assert.equal(d.notes.length,3);assert.equal(next.cache.size,0);
});
test('a newer local change must not borrow the earlier receipt',async()=>{
 const old=fixture();await old.open();old.failures.push(async()=>{throw Error('timeout')});
 old.save(anchors(1));await old.fire();old.save(anchors(2));
 const next=fixture(old.cache);const d=await next.open();
 assert.equal(next.calls.length,1);assert.notEqual(next.calls[0].mutationId,old.calls[0].mutationId);
 assert.equal(d.notes.length,2);
});
test('explicit conflict choice must create a distinct request for the new base',async()=>{
 const old=fixture();await old.open();old.failures.push(async()=>{throw Error('timeout')});
 old.save(anchors(1));await old.fire();
 const next=fixture(old.cache,{...structuredClone(state),revision:1});
 next.ctx.confirm=()=>true;
 const d=await next.open();assert.equal(d.revision,2);assert.equal(next.calls[0].baseRevision,1);
 assert.notEqual(next.calls[0].mutationId,old.calls[0].mutationId);
 assert.equal(next.cache.size,1);
});

for(const variant of ['old-version','wrong-base','rejected','different-revision']){
 test('do not reuse the cached id after '+variant, async()=>{
  const id=randomUUID(),key='sc:'+version+':a',cache=new Map();
  const data={fields:{},notes:anchors(1),flags:[],step:0,read:[],mutationId:id,version,baseRevision:0};
  if(variant==='old-version')data.version='past';
  if(variant==='wrong-base')data.baseRevision=1;
  const rejected=variant==='rejected';
  cache.set(key,JSON.stringify({revision:variant==='different-revision'?1:0,dirty:rejected?data:null,pending:rejected?null:data}));
  const f=fixture(cache);f.ctx.confirm=()=>true;
  await f.open();
  assert.equal(f.calls.length,1);assert.notEqual(f.calls[0].mutationId,id);
  assert.equal(f.calls[0].version,version);assert.equal(f.calls[0].baseRevision,0);
 });
}
for(const accept of [true,false]){
 test('oversized draft conflict keeps both copies, choose local '+accept, async()=>{
  const f=cached(),key='sc:'+version+':a';
  const copy=JSON.parse(f.cache.get(key));copy.dirty.notes=anchors(501);f.cache.set(key,JSON.stringify(copy));
  f.server.revision=3;f.server.fields={id:'other tab'};f.ctx.confirm=()=>accept;
  const d=await f.open();assert.equal(f.calls.length,0);
  assert.equal(d.fields.id,accept?'original':'other tab');
  const backup=JSON.parse([...f.cache].find(([name])=>name.startsWith(key+':conflict:'))[1]);
  assert.equal(backup.local.notes.length,501);assert.equal(backup.server.fields.id,'other tab');
  if(accept)assert.equal(JSON.parse(f.cache.get(key)).revision,3);
  else assert.equal(f.cache.has(key),false);
 });
}

const restoreKey='sc:'+version+':a';
for(const [mode,alter] of Object.entries({
 notes:d=>d.notes.pop(),flag:d=>d.flags[0]++,step:d=>d.step++,
 order:d=>d.notes.reverse(),text:d=>d.notes[0].note='y',
 missing:d=>delete d.notes[0].start,fields:d=>delete d.fields,
 extra:d=>d.fields.more='new',context:d=>d.context='b',teacher:d=>d.teacher=true,
 version:d=>d.version='other',revision:d=>d.revision++,shape:d=>d.flags={0:3},
 offline:()=>{throw Error('WEB_UNAVAILABLE')}
})){
 test('keep recovery receipt when second read differs: '+mode,async()=>{
  const f=cached((d,n)=>{if(n===2)alter(d)});
  await assert.rejects(f.open(),{message:mode==='offline'?'WEB_UNAVAILABLE':'RESTORE'});
  const local=JSON.parse(f.cache.get(restoreKey));
  assert.deepEqual(local.pending,f.calls[0]);
  await f.online();assert.equal(f.calls.length,1);
  const next=fixture(f.cache,f.server);
  const d=await next.open();
  assert.equal(next.calls.length,0);assert.equal(d.notes.length,2);
  assert.equal(f.cache.has(restoreKey),false);
 });
}
test('key order alone never prompts or writes again',async()=>{
 const f=cached((d,n)=>{if(n===2){
  d.fields={other:'unchanged',id:'original'};
  d.notes=d.notes.map(({note,start,end,paragraph})=>({note,end,start,paragraph}));
 }});
 const original=f.cache.get(restoreKey);
 const saved=await f.open();assert.equal(f.cache.size,0);
 f.cache.set(restoreKey,original);
 const next=fixture(f.cache,saved);await next.open();assert.equal(next.calls.length,0);
});
for(const failure of [false,true]){
 test('a newer device draft survives restore confirmation, failure='+failure,async()=>{
  const newer=JSON.stringify({revision:1,dirty:{fields:{id:'new'},notes:[],flags:[],step:0},pending:null});
  const f=cached((d,n)=>{if(n===2){f.cache.set(restoreKey,newer);if(failure)d.notes=[]}});
  if(failure)await assert.rejects(f.open(),{message:'RESTORE'});else await f.open();
  assert.equal(f.cache.get(restoreKey),newer);
 });
}

for(const [key,before,after] of [['step',1,{}],['fields',{},1],['fields',{},null]]){
 test('restore rejects a mismatched '+key+' type: '+JSON.stringify(after),async()=>{
  const f=cached((data,n)=>{if(n===2)data[key]=after});
  const copy=JSON.parse(f.cache.get(restoreKey));
  copy.dirty[key]=before;
  f.cache.set(restoreKey,JSON.stringify(copy));
  await assert.rejects(f.open(),{message:'RESTORE'});
  assert.deepEqual(JSON.parse(f.cache.get(restoreKey)).pending,f.calls[0]);
  assert.equal(f.calls.length,1);
 });
}
