import {test} from 'node:test';
import assert from 'node:assert/strict';
import {observePracticeDraft,savePracticeDraft,practiceBackup} from '../shared/practice-recovery-v1.mjs';

function fixture(){
 const map=new Map();
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),
  get length(){return map.size},key:i=>Array.from(map.keys())[i]};
 const scope={product:'reading',bindingId:'binding',studentRef:'student',attemptId:'old'};
 const draft={attemptId:'old',lease:{id:'mine'},snapshot:{sequence:6,notes:'old'},
  pendingOperation:{action:'submit',payload:{operationId:'receipt'}}};
 const save=grant=>savePracticeDraft(storage,'draft',draft,scope,'tab',grant);
 const backup=practiceBackup(storage,scope,'tab');
 const seed=(attemptId,lease,sequence)=>map.set('draft',JSON.stringify({attemptId,lease:{id:lease},snapshot:{sequence,notes:'new'}}));
 const grant=()=>({...observePracticeDraft(storage,'draft'),attemptId:draft.attemptId,leaseId:draft.lease.id});
 return {map,seed,draft,save,grant,backup};
}
for(const [attempt,lease,seq] of [['new','mine',1],['old','new',1],['old','mine',10],['old','mine',6]]){
 test('preserve both before event '+[attempt,lease,seq],()=>{
  const {seed,map,save,draft,backup}=fixture();
  seed(attempt,lease,seq);
  const before=map.get('draft');
  assert.equal(save(),false);
  assert.equal(map.get('draft'),before);
  assert.deepEqual(backup.candidates(),[draft]);
 });
}
for(const field of ['key','leaseId','attemptId','raw']){
 test('deny stale grant '+field,()=>{
  const {seed,grant,save,map}=fixture();
  seed('old','other',3);
  const before=map.get('draft');
  assert.equal(save({...grant(),[field]:'different'}),false);
  assert.equal(map.get('draft'),before);
 });
}
test('grant cannot replace a subsequent write',()=>{
 const {seed,save,grant,map}=fixture();
 seed('old','other',7);
 const token=grant();
 seed('old','other',8);
 const before=map.get('draft');
 assert.equal(save(token),false);
 assert.equal(map.get('draft'),before);
});
test('confirmed handoff and normal writes',()=>{
 for(const prev of [null,['old','mine',5],['other','foreign',8],['old','foreign',5]]){
  const {seed,map,save,grant,draft}=fixture();
  if(prev)seed(...prev);
  assert.equal(save(prev&&prev[1]==='foreign'?grant():undefined),true);
  assert.deepEqual(JSON.parse(map.get('draft')),draft);
  assert.equal(map.size,1);
 }
});
test('same grant cannot roll back sequence',()=>{
 const {seed,save,grant}=fixture();
 seed('old','mine',10);
 assert.equal(save(grant()),false);
});
test('preserve backup on pending receipt change',()=>{
 const {seed,save,draft,backup}=fixture();
 seed('old','mine',10);
 assert.equal(save(),false);
 const snapshot=structuredClone(draft);
 draft.snapshot.sequence++;
 draft.pendingOperation=null;
 assert.throws(()=>save(),/PRACTICE_BACKUP_CONFLICT/);
 assert.deepEqual(backup.candidates(),[snapshot]);
});
test('handoff cannot displace a newer draft of the same attempt',()=>{
 const {seed,save,grant}=fixture();
 seed('old','other',10);
 assert.equal(save(grant()),false);
});
