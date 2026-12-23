import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceCheckpoint,practiceDraftTarget} from '../shared/practice-recovery-v1.mjs';

const scope={product:'reading',bindingId:'binding',studentRef:'learner',attemptId:'ex'};
const draft=(sequence=1,id='A')=>({attemptId:'ex',lease:{id},snapshot:{sequence,answers:{1:'A'}}});

// Exercise completion order explicitly. Real inter-tab serialization is
// checked separately in Chromium, not simulated by this single-client stub.
function harness(options={}) {
  const data=new Map();
  let closed=0;
  const db={open(name,version){
    assert.equal(name,'izone-practice-checkpoint-v1');
    assert.equal(version,1);
    const request={result:{
      close(){closed++;},
      createObjectStore(name){assert.equal(name,'draft');},
      transaction(name,mode){
        assert.equal(name,'draft');
        if(options.mode) assert.equal(mode,options.mode);
        const tx={abort(){tx.aborted=true;},objectStore(storeName){
          assert.equal(storeName,"draft");
          if (options.badStore) throw Error("store unavailable");
          let write;
          return {get(key){
            const read={result:data.get(key)};
            queueMicrotask(()=>{
              read.onsuccess();
              if (options.abort || tx.aborted) return tx.onabort();
              if (write!==undefined) data.set(key,write);
              tx.oncomplete();
            });
            return read;
          },put(raw,key){
            if (mode!=='readwrite'||options.quota) throw Error('blocked');
            assert.ok(key.includes(scope.attemptId));
            write=raw;
          }};
        }};
        return tx;
      }
    }};
    queueMicrotask(()=>{
      if (options.blocked) request.onblocked();
      request.onupgradeneeded();
      request.onsuccess();
    });
    return request;
  }};
  return {data,closed:()=>closed,open:(s=scope,live=()=>true)=>practiceCheckpoint(s,live,db)};
}

test('snapshot is frozen at call time and protected against stale tabs and handoff',async()=>{
 const h=harness(),a=h.open(),b=h.open();
 assert.equal(await a.read(),null);
 const first=draft();
 const write=a.commit(null,first);
 first.snapshot.answers[1]='B';
 assert.equal(await write,'current');
 const saved=await a.read();
 assert.equal(saved,JSON.stringify(draft()));
 assert.equal(await b.commit(null,draft(2,'B'),true),'separate');
 assert.equal(await b.commit(saved,draft(2,'B'),'true'),'separate');
 assert.equal(await b.commit(saved,draft(2,'B'),true),'handoff');
 assert.equal(await a.commit(saved,draft(3)),'separate');
 assert.equal(await a.read(),JSON.stringify(draft(2,'B')));
 assert.equal(await h.open({...scope,studentRef:'other'}).read(),null);
 assert.equal(await a.commit(null,{...draft(),attemptId:'other'}),'separate');
 assert.equal(h.closed(),9); // Four reads and five scoped commits. Wrong attempt is refused before open.
});
test('unknown submit outcome remains until same operation and exact revision are confirmed',async()=>{
 const h=harness(),a=h.open();
 const pendingOperation={action:'submit',payload:{operationId:'receipt'}};
 const d={...draft(),pendingOperation};
 assert.equal(await a.commit(null,d),'current');
 const raw=await a.read();
 assert.equal(await a.commit(raw,draft(2)),'separate');
 assert.equal(await a.commit(raw,{...draft(2),pendingOperation}),'current');
 assert.equal(await a.acknowledge(raw,'receipt'),false);
 const current=await a.read();
 for(const id of [' ','other',null]) assert.equal(await a.acknowledge(current,id),false);
 assert.equal(await a.read(),current);
 assert.equal(await a.acknowledge(current,'receipt'),true);
 assert.equal(await a.read(),JSON.stringify({...draft(2),pendingOperation:null}));
 assert.equal(await a.acknowledge(current,'receipt'),false);
});
test('aborted writes and account switches never signal success',async()=>{
 for(const options of [{abort:true},{quota:true},{blocked:true}]){
  const h=harness(options);
  await assert.rejects(h.open().commit(null,draft()),/PRACTICE_STORAGE_UNKNOWN/);
  assert.equal(h.data.size,0);
  assert.equal(h.closed(),1);
 }
 for(const when of [1,2,3]){
  const h=harness();
  let calls=0;
  await assert.rejects(h.open(scope,()=>++calls!==when).commit(null,draft()),/PRACTICE_STORAGE_UNKNOWN/);
  assert.equal(h.data.size,when===3?1:0);
 }
});

test('handoff requires explicit true at the helper and transaction boundary',async()=>{
 const old=JSON.stringify(draft());
 const other=draft(2,'B');
 for(const value of [undefined,1,'false','true',{}]){
   assert.equal(practiceDraftTarget(old,old,other,value),'separate');
 }
 assert.equal(practiceDraftTarget(null,null,null),'separate');
 const h=harness(),a=h.open();
 await a.commit(null,draft());
 assert.equal(await a.commit(old,other),'separate');
 assert.equal(await a.commit(old,other,'false'),'separate');
 assert.equal(await a.read(),old);
});
test('reject wrong-scope cached payloads and incomplete receipts',async()=>{
 const h=harness(),a=h.open();
 assert.equal(await a.acknowledge(null,'receipt'),false);
 assert.equal(await a.acknowledge(null,123),false);
 assert.equal(await a.acknowledge(null,''),false);
 assert.equal(h.closed(),1);
 await a.commit(null,draft());
 const key=[...h.data.keys()][0];
 for(const pendingOperation of [undefined,null,{}, {payload:{}}, {payload:{operationId:'other'}}]){
   const raw=JSON.stringify({...draft(),pendingOperation});
   h.data.set(key,raw);
   assert.equal(await a.acknowledge(raw,'receipt'),false);
   assert.equal(h.data.get(key),raw);
 }
 const mismatch=JSON.stringify({...draft(),attemptId:'other',pendingOperation:{payload:{operationId:'receipt'}}});
 h.data.set(key,mismatch);
 assert.equal(await a.acknowledge(mismatch,'receipt'),false);
 await assert.rejects(a.read(),/PRACTICE_STORAGE_UNKNOWN/);
 assert.equal(await a.commit(mismatch,{...draft(2),pendingOperation:{payload:{operationId:'receipt'}}},true),'separate');
 assert.equal(h.data.get(key),mismatch);
});
test('failed open, failed store and stale view on completion signal unknown',async()=>{
 const failure=/PRACTICE_STORAGE_UNKNOWN/;
 await assert.rejects(practiceCheckpoint(scope,()=>true,{open(){throw Error();}}).read(),failure);
 await assert.rejects(harness({badStore:true}).open().read(),failure);
 let calls=0;
 await assert.rejects(harness().open(scope,()=>{if (++calls===3) throw Error(); return true;}).read(),failure);
 assert.equal(await harness({mode:'readonly'}).open().read(),null);
});
test('timeout aborts in-flight write without declaring it committed',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let aborted=0,closed=0;
 const tx={abort(){aborted++;},objectStore(){return {get(){return {};}};}};
 const request={result:{close(){closed++;},transaction(){return tx;}}};
 const a=practiceCheckpoint(scope,()=>true,{open:()=>request});
 const pending=a.commit(null,draft());
 request.onsuccess();
 t.mock.timers.tick(1999);
 assert.equal(aborted,0);
 t.mock.timers.tick(1);
 await assert.rejects(pending,/PRACTICE_STORAGE_UNKNOWN/);
 assert.equal(aborted,1);
 assert.equal(closed,1);
 tx.onabort();
 assert.equal(closed,1);
});
