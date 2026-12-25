import test from 'node:test';
import assert from 'node:assert/strict';
import {createFinalReceipt,hasFinalReceipt} from '../progress-log/final-receipt.js';
const received={replayed:true,receipt:{submissionId:'done'}};
const missing=Object.assign(Error('not yet'),{code:'RESULT_NOT_READY'});
const offline=Error('offline');
const body={attemptToken:'A',responses:{q:'nháp'}};
function rig(...answers){
 const db=new Map(),calls=[];
 let ids=0;
 const r={db,calls,current:true,storage:true};
 const store={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
 const newPage=()=>createFinalReceipt({storage:()=>{if(!r.storage)throw offline;return store},uuid:()=>String(++ids),
 request:async(p,o)=>{
  calls.push([p.split('/').at(-1),o.body.attemptToken,o.body.submissionId]);
  const a=answers.shift();if(a instanceof Error)throw a;return a;
 }});
 r.page=newPage();r.reload=()=>r.page=newPage();
 r.run=(key='scope',token='A')=>r.page.submit(key,{...body,attemptToken:token},()=>r.current);
 return r;
}
test('before send and after commit',async()=>{
 const r=rig(offline,received,received);
 r.current=false;assert.equal(await r.run(),undefined);assert.equal(r.calls.length,0);
 r.current=true;assert.equal(await r.run(),received);assert.equal(await r.page.read('A'),received);
 assert.deepEqual(r.calls,[['submit','A','1'],['result','A',undefined],['result','A',undefined]]);
 assert.ok(!r.db.get('scope').includes('nháp'));
 r.page.forget('scope','B');assert.equal(r.page.pending('scope').id,'1');
 r.page.forget('scope','A');assert.equal(r.page.pending('scope'),null);assert.equal(r.db.size,0);
});
for(const reload of [true,false])test('unknown then confirmed '+reload,async()=>{
 const r=rig(offline,offline,offline,received);r.storage=reload;
 await assert.rejects(r.run(),/offline/);if(reload)r.reload();
 await assert.rejects(r.run(),/offline/);assert.equal(await r.run(),received);
 assert.deepEqual(r.calls.map(a=>a[0]),['submit','result','result','result']);
});
test('verified absence retains original command and separates owners',async()=>{
 const r=rig(offline,offline,missing,received,received,received);
 await assert.rejects(r.run());r.reload();await r.run();await r.run('other','B');await r.run('scope','C');
 assert.deepEqual(r.calls.filter(a=>a[0]==='submit'),[['submit','A','1'],['submit','A','1'],['submit','B','2'],['submit','C','3']]);
});
for(const [phase,value] of [['submit',received],['submit',offline],['read',missing],['read',received],['read',offline],['fallback',received],['fallback',offline]])test('late '+phase+' '+String(value),async()=>{
 const p=Promise.withResolvers(),r=phase==='submit'?rig(p.promise):phase==='read'?rig(offline,offline,p.promise):rig(offline,p.promise);
 if(phase==='read')await assert.rejects(r.run());
 const waiting=r.run();await new Promise(resolve=>setImmediate(resolve));r.current=false;
 if(value instanceof Error)p.reject(value);else p.resolve(value);
 assert.equal(await waiting,undefined);
 assert.equal(r.calls.length,phase==='submit'?1:phase==='read'?3:2);
});
test('incomplete reply is not a receipt',async()=>{
 for(const x of [null,{}, {receipt:{}},{receipt:{submissionId:' '}},{receipt:{message:'ok'}}])assert.equal(hasFinalReceipt(x),false);
 assert.equal(hasFinalReceipt({receipt:{completeness:'complete',message:'ok'}}),true);
 const r=rig({ok:true},{ok:true},{receipt:null},received);
 await assert.rejects(r.run());await assert.rejects(r.run());assert.equal(await r.run(),received);
 assert.equal(r.calls.filter(a=>a[0]==='submit').length,1);
});

test('ignore concurrent retry until the outstanding command settles',async()=>{
 const p=Promise.withResolvers(),r=rig(p.promise);
 const first=r.run();assert.equal(await r.run(),undefined);
 p.resolve({receipt:{submissionId:'1'}});
 assert.equal((await first).receipt.submissionId,'1');assert.equal(r.calls.length,1);
});
test('mismatched direct reply requires authoritative read',async()=>{
 const r=rig({receipt:{submissionId:'other'}},received);
 assert.equal(await r.run(),received);assert.deepEqual(r.calls.map(x=>x[0]),['submit','result']);
});
test('legacy receipt validation',async()=>{
 for(const receipt of [{message:' ',completeness:'complete'},{message:'ok',completeness:''},{submissionId:42,message:'ok',completeness:'complete'}])
  assert.equal(hasFinalReceipt({receipt}),false);
 const r=rig({receipt:{message:'ok',completeness:'incomplete'}});
 assert.equal((await r.run()).receipt.message,'ok');assert.equal(r.calls.length,1);
});
test('ignore malformed storage',()=>{
 const r=rig();
 r.page.forget('scope','A');
 for(const patch of [{key:'else'},{id:' '},{token:' '},{id:12},{token:33},{id:''},{token:''},{token:true},{id:true}]){
  r.db.set('scope',JSON.stringify({id:'old',key:'scope',token:'A',...patch}));
  assert.equal(r.page.pending('scope'),null);
 }
});
