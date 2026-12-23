import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceBackup} from '../shared/practice-recovery-v1.mjs';

const scope={product:'reading',bindingId:'a:b',studentRef:'c',attemptId:'one'};
const draft=(sequence=1,answer='first')=>({attemptId:'one',lease:{id:'lease'},snapshot:{sequence,answer}});
function setup(){
 const data=new Map([['legacy','do not overwrite']]);
 const storage={get length(){return data.size;},key:i=>[...data.keys()][i]??null,
   getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const open=(tab='a',s=scope)=>practiceBackup(storage,s,tab);
 return {data,storage,open};
}
test('two writers retain their answers across reload without writing the legacy key',()=>{
 const {open,data}=setup(),a=open(),b=open('b');
 assert.equal(a.save(draft()),true);
 assert.equal(a.save(draft()),true);
 assert.equal(b.save(draft(1,'second')),true);
 assert.equal(a.save(draft(1,'overwrite')),false);
 assert.equal(a.save(draft(2,'new')),true);
 assert.equal(data.size,3);
 assert.equal(data.get('legacy'),'do not overwrite');
 assert.deepEqual(open('reload').candidates(),[draft(2,'new'),draft(1,'second')]);
 assert.equal(a.release(draft()),false);
 assert.equal(b.release(draft(2,'new')),false);
 assert.equal(a.release(draft(2,'new')),true);
 assert.deepEqual(b.candidates(),[draft(1,'second')]);
});
test('binding, learner, product and attempt never borrow another scope',()=>{
 const {open}=setup(),a=open();
 a.save(draft());
 for(const field of Object.keys(scope)){
   assert.deepEqual(open('a',{...scope,[field]:'other'}).candidates(),[]);
   for(const id of [null,' ','',42])assert.throws(()=>open('a',{...scope,[field]:id}),TypeError);
 }
 assert.deepEqual(open('a',{...scope,bindingId:'a',studentRef:'b:c'}).candidates(),[]);
 for(const id of ['',' ',null,12])assert.throws(()=>open(id),TypeError);
 assert.equal(a.save({...draft(2),attemptId:'two'}),false);
 assert.equal(a.release({...draft(),attemptId:'two'}),false);
 assert.equal(open('b').save({...draft(),lease:null}),false);
 assert.equal(a.save({...draft(2),lease:{id:'other'}}),false);
 assert.deepEqual(a.candidates(),[draft()]);
});
test('quota and unreadable data cannot displace the old copy',()=>{
 const {data,open,storage}=setup(),a=open();
 a.save(draft());
 storage.setItem=()=>{throw new Error('quota');};
 assert.throws(()=>a.save(draft(2)),/quota/);
 assert.deepEqual(a.candidates(),[draft()]);
 const key=[...data.keys()].at(-1);
 for(const raw of ['{','null','{}',JSON.stringify({...draft(),attemptId:'other'}),JSON.stringify({...draft(),lease:null})]){
   data.set(key,raw);
   assert.deepEqual(a.candidates(),[]);
   assert.equal(a.save(draft(2)),false);
   assert.equal(data.get(key),raw);
 }
});
test('a pending request survives unrelated updates until its receipt is reconciled',()=>{
 const {open}=setup(),a=open(),pendingOperation={action:'submit',payload:{operationId:'a'}};
 const op={...draft(),pendingOperation};
 assert.equal(a.save(op),true);
 assert.equal(a.save(draft(2)),false);
 assert.equal(a.save({...draft(2),pendingOperation:{action:'reset'}}),false);
 const later={...draft(2),pendingOperation};
 assert.equal(a.save(later),true);
 assert.equal(a.release(op),false);
 assert.deepEqual(a.candidates(),[later]);
 assert.equal(a.release(later),true);
 assert.deepEqual(a.candidates(),[]);
});
