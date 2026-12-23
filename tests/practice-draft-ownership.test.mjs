import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceDraftTarget,practiceDraftRelation} from '../shared/practice-recovery-v1.mjs';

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

test('malformed identifiers cannot own a checkpoint',()=>{
 for(const id of [false,12,{},[],null,' ',undefined]){
   for(const value of [{...draft(2),lease:{id}},{...draft(2),attemptId:id}]){
     assert.equal(practiceDraftTarget(null,null,value),'separate');
     assert.equal(practiceDraftTarget(old,old,value,true),'separate');
   }
 }
});
test('compare against the original server draft without choosing a winner',()=>{
 const answers=Object.freeze({2:'b',1:'a',pair:['first','second']});
 const snapshot=Object.freeze({answers,notes:'keep',activeMs:400,sequence:2});
 const a=Object.freeze({id:'ex',status:'paused',leaseId:'l',sequence:2,draft:snapshot});
 const local=Object.freeze({attemptId:'ex',lease:{id:'l'},snapshot});
 const compare=(change={},other={},server={})=>practiceDraftRelation({...a,...server},
   {...local,snapshot:{...snapshot,...change},...other});
 assert.equal(compare(),'same');
 assert.equal(compare({activeMs:850,answers:{pair:['first','second'],1:'a',2:'b'}},{},{status:'running'}),'same');
 assert.equal(compare({answers:{...answers,pair:['second','first']}}),'conflict');
 for(const change of [{notes:''},{audioPosition:0},{activeQuestion:2},{answers:{}},{flags:[1]},{annotations:[]}]){
   assert.equal(compare(change),'conflict');
 }
 assert.equal(compare({sequence:3}),'ahead');
 assert.equal(compare({sequence:1}),'separate');
 assert.equal(compare({sequence:3},{pendingOperation:{action:'submit'}}),'pending');
 assert.equal(compare({},{pendingOperation:{action:'resume'}}),'pending');
 for(const server of [{status:'submitted'},{status:'other'},{leaseId:' '},{id:1},{draft:null},{draft:{sequence:5}}]){
   assert.equal(compare({},{},server),'separate');
 }
 for(const other of [{lease:{id:'other'}},{attemptId:'other'},{snapshot:null}]){
   assert.equal(compare({},other),'separate');
 }
 assert.equal(practiceDraftRelation(null,local),'separate');
 assert.equal(practiceDraftRelation(a,null),'separate');
 assert.equal(snapshot.activeMs,400);
});

test('compare nested objects by content and distinguish arrays from numeric-key maps',()=>{
 const server={id:'exercise',leaseId:'a',status:'running',sequence:5,
   draft:{sequence:5,answers:{a:null,b:[{first:'x',last:'y'}]}}};
 const compare=answers=>practiceDraftRelation(server,{...draft(5),snapshot:{sequence:5,answers}});
 assert.equal(compare({b:[{last:'y',first:'x'}],a:null}),'same');
 assert.equal(compare({a:null,b:{0:{first:'x',last:'y'}}}),'conflict');
 assert.equal(compare({a:'',b:[{first:'x',last:'y'}]}),'conflict');
});

test('missing next snapshot and damaged stored JSON never grant replacement',()=>{
 const next={attemptId:'exercise',lease:{id:'a'}};
 assert.equal(practiceDraftTarget(null,null,next),'separate');
 for(const raw of ['{','null','{}','[]']){
   assert.equal(practiceDraftTarget(raw,raw,draft(6),true),'separate');
 }
});
