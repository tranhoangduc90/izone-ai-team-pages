import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceDraftTarget} from '../shared/practice-recovery-v1.mjs';

const draft=(sequence,owner='a',attemptId='exercise',answer=owner)=>({
  attemptId,lease:{id:owner},snapshot:{sequence,answers:{1:answer}}});
const encode=JSON.stringify;
const old=encode(draft(5));
const fresh=encode(draft(10,'b'));

test('a delayed pause or rejected submit cannot displace another tab',()=>{
 for(const candidate of [draft(6),draft(7),draft(12),draft(15,'a','old')]){
  assert.equal(practiceDraftTarget(fresh,old,candidate),'separate');
  assert.equal(practiceDraftTarget(fresh,fresh,candidate),'separate');
  assert.equal(practiceDraftTarget(fresh,old,candidate,true),'separate');
 }
});
test('equal sequence with different answers and same lease still belongs to another writer',()=>{
 const changed=encode(draft(5,'a','exercise','other'));
 assert.equal(practiceDraftTarget(changed,old,draft(6)),'separate');
 assert.equal(practiceDraftTarget(old,old,draft(5)),'separate');
 assert.equal(practiceDraftTarget(old,old,draft(4)),'separate');
 assert.equal(practiceDraftTarget(old,old,draft(6)),'current');
});
test('only a fresh server handoff can replace another attempt or lease',()=>{
 for(const candidate of [draft(6,'b'),draft(0,'a','new')]){
  assert.equal(practiceDraftTarget(old,old,candidate),'separate');
  assert.equal(practiceDraftTarget(old,old,candidate,true),'handoff');
 }
 assert.equal(practiceDraftTarget(null,null,draft(1)),'current');
 assert.equal(practiceDraftTarget(null,old,draft(6),true),'separate');
 assert.equal(practiceDraftTarget(old,null,draft(6),true),'separate');
});
test('retain unreadable checkpoints, missing leases and unknown formats',()=>{
 for(const raw of ['{','null','{}',encode(draft(-1)),encode(draft('5')),encode({attemptId:'x'}),encode(draft(2,'a',''))]){
  assert.equal(practiceDraftTarget(raw,raw,draft(6),true),'separate');
 }
 const none=encode(draft(0,null));
 assert.equal(practiceDraftTarget(none,none,draft(1,null)),'separate');
 assert.equal(practiceDraftTarget(none,none,draft(1,'new'),true),'handoff');
});

test('a candidate without a valid owner or sequence cannot claim the main key',()=>{
 for(const value of [draft(1,null),draft(1,'a',''),draft('9'),draft(-1),{attemptId:'x'},{attemptId:'x',lease:{id:'a'},snapshot:{sequence:1.2}}]){
  assert.equal(practiceDraftTarget(null,null,value,true),'separate');
  assert.equal(practiceDraftTarget(old,old,value,true),'separate');
 }
 assert.equal(practiceDraftTarget(null,null,draft(0)),'current');
 const zero=encode(draft(0));
 assert.equal(practiceDraftTarget(zero,zero,draft(1)),'current');
});

test('missing lease object is neither a writer nor permission to take over',()=>{
 const {lease,...lost}=draft(6);
 const raw=encode(lost);
 assert.equal(practiceDraftTarget(null,null,lost),'separate');
 assert.equal(practiceDraftTarget(old,old,lost,true),'separate');
 assert.equal(practiceDraftTarget(raw,raw,lost),'separate');
 assert.equal(practiceDraftTarget(raw,raw,draft(7)),'separate');
 assert.equal(practiceDraftTarget(raw,raw,draft(7),true),'handoff');
});
