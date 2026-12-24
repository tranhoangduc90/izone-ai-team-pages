import {test} from 'node:test';
import assert from 'node:assert/strict';
import {practiceDraftTarget,observePracticeDraft,savePracticeDraft,practiceBackup} from '../shared/practice-recovery-v1.mjs';

function fixture(){
 const map=new Map();
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),
  get length(){return map.size},key:i=>Array.from(map.keys())[i]};
 const scope={product:'reading',bindingId:'binding',studentRef:'student',attemptId:'old'};
 const draft={attemptId:'old',lease:{id:'mine'},snapshot:{sequence:6,notes:'old'},
  pendingOperation:{action:'submit',payload:{operationId:'receipt'}}};
 const save=(grant,confirmed)=>savePracticeDraft(storage,'draft',draft,scope,'tab',grant,confirmed);
 const backup=practiceBackup(storage,scope,'tab');
 const seed=(attemptId,lease,sequence)=>map.set('draft',JSON.stringify({attemptId,lease:{id:lease},snapshot:{sequence,notes:'new'}}));
 const grant=()=>({...observePracticeDraft(storage,'draft'),attemptId:draft.attemptId,leaseId:draft.lease.id});
 return {map,seed,draft,save,grant,backup,scope,storage};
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
  const transferred=prev?.[0]==='old'&&prev[1]==='foreign';
  assert.equal(map.size,transferred?2:1);
  if(transferred)assert.equal(JSON.parse([...map.values()][1]).snapshot.notes,'new');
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
for(const result of ['other','unconfirmed','differentAction','same','retained']){
 test('prior pending submission: '+result,()=>{
  const {seed,map,save,draft,backup}=fixture();
  seed('old','mine',5);
  const previous=JSON.parse(map.get('draft'));
  previous.pendingOperation=structuredClone(draft.pendingOperation);
  map.set('draft',JSON.stringify(previous));
  const ack=result==='unconfirmed'?undefined:structuredClone(draft.pendingOperation);
  if(result==='other')ack.payload.operationId='other';
  if(result==='differentAction')ack.action='reset';
  if(result!=='retained')draft.pendingOperation=null;
  assert.equal(save(undefined,ack),true);
  assert.deepEqual(backup.candidates(),['same','retained'].includes(result)?[]:[previous]);
  assert.deepEqual(JSON.parse(map.get('draft')),draft);
 });
}
test('preserve unresolved receipt on equal sequence handoff',()=>{
 const {map,seed,grant,save,backup}=fixture();
 seed('old','foreign',6);
 const previous=JSON.parse(map.get('draft'));
 previous.pendingOperation={action:'submit',payload:{operationId:'other'}};
 map.set('draft',JSON.stringify(previous));
 assert.equal(save(grant()),true);
 assert.deepEqual(backup.candidates(),[previous]);
});
test('bad draft and stored data cannot grant ownership',()=>{
 const record={attemptId:'a',lease:{id:'lease'},snapshot:{sequence:0}};
 const raw=JSON.stringify(record);
 assert.equal(practiceDraftTarget(null,null,record),'current');
 for(const invalid of [null,{}, {...record,attemptId:' '},{...record,lease:null},{...record,snapshot:null},
  ...[-1,1.5,'3',2**53].map(sequence=>({...record,snapshot:{sequence}}))]){
  assert.equal(practiceDraftTarget(null,null,invalid),'separate');
  if(invalid?.lease===null)continue;
  const str=JSON.stringify(invalid);
  assert.equal(practiceDraftTarget(str,str,record,true),'separate');
 }
 assert.equal(practiceDraftTarget('{','{',record,true),'separate');
 assert.equal(practiceDraftTarget(raw,raw,{...record,lease:{id:'foreign'}}),'separate');
 assert.equal(practiceDraftTarget(raw,raw,{...record,lease:{id:'foreign'}},true),'handoff');
 assert.equal(practiceDraftTarget(raw,raw,{...record,snapshot:{sequence:1}}),'current');
});
test('do not accept a grant for a different key even when the lease matches',()=>{
 const {map,seed,grant,save}=fixture();
 seed('old','mine',5);
 const before=map.get('draft');
 assert.equal(save({...grant(),key:'elsewhere'}),false);
 assert.equal(map.get('draft'),before);
});
test('unchanged operation does not create an archive',()=>{
 const {map,seed,draft,save}=fixture();
 seed('old','mine',5);
 const old=JSON.parse(map.get('draft'));
 old.pendingOperation=draft.pendingOperation;
 map.set('draft',JSON.stringify(old));
 assert.equal(save(),true);
 assert.equal(map.size,1);
});
test('reject an incomplete owner before touching storage',()=>{
 for(const field of ['product','bindingId','studentRef','attemptId']){
  const {map,save,scope}=fixture();
  delete scope[field];
  assert.throws(()=>save(),/Missing draft scope/);
  assert.equal(map.size,0);
 }
});
test('never drop unconfirmed submission when archival races a newer primary',()=>{
 const {map,save,seed,storage}=fixture();
 seed('old','mine',5);
 const prior=JSON.parse(map.get('draft'));
 prior.pendingOperation={action:'submit',payload:{operationId:'prior'}};
 map.set('draft',JSON.stringify(prior));
 const set=storage.setItem;
 storage.setItem=(key,value)=>{
  set(key,value);
  if(key.endsWith(':receipt:prior'))seed('other','new',10);
 };
 assert.throws(()=>save(),/PRACTICE_DRAFT_CHANGED/);
 assert.equal(JSON.parse(map.get('draft')).snapshot.sequence,10);
 assert.deepEqual(JSON.parse([...map.values()][1]),prior);
});
test('same operation id with different payload is not proof of receipt',()=>{
 const {seed,save,draft,map,backup}=fixture();
 seed('old','mine',5);
 const old=JSON.parse(map.get('draft'));
 old.pendingOperation=structuredClone(draft.pendingOperation);
 old.pendingOperation.payload.method='manual';
 map.set('draft',JSON.stringify(old));
 const ack=structuredClone(draft.pendingOperation);
 draft.pendingOperation=null;
 assert.equal(save(undefined,ack),true);
 assert.deepEqual(backup.candidates(),[old]);
});
test('unknown operation payload survives the next ordinary write',()=>{
 for(const pending of [{action:'submit'},{action:'submit',payload:{operationId:'old-op'}}]){
  const {seed,save,map,backup}=fixture();
  seed('old','mine',5);
  const old=JSON.parse(map.get('draft'));
  old.pendingOperation=pending;
  map.set('draft',JSON.stringify(old));
  assert.equal(save(undefined,{action:'submit'}),true);
  assert.deepEqual(backup.candidates(),[old]);
 }
});
test('scope and tab checks run before any key is written',()=>{
 const {map,storage,scope,draft}=fixture();
 for(const [value,tab] of [[{...draft,attemptId:'different'},'tab'],[draft,''],[null,'tab']]){
  assert.throws(()=>savePracticeDraft(storage,'draft',value,scope,tab),/^Error: PRACTICE_DRAFT_SCOPE$/);
 }
 assert.equal(map.size,0);
});
test('invalid grant and absent stored lease stay distinguishable',()=>{
 const {storage,scope,draft,grant}=fixture();
 const saved=JSON.stringify({attemptId:'old',snapshot:{sequence:3}});
 assert.equal(practiceDraftTarget(saved,saved,draft,true),'handoff');
 assert.throws(()=>savePracticeDraft(storage,'draft',{...draft,lease:null},scope,'tab',grant()),/PRACTICE_BACKUP_CONFLICT/);
});
test('receipt archive collision leaves the primary untouched',()=>{
 const {map,seed,draft,save}=fixture();
 seed('old','mine',5);
 const old=JSON.parse(map.get('draft'));
 old.pendingOperation=draft.pendingOperation;
 const before=JSON.stringify(old);
 map.set('draft',before);
 draft.pendingOperation=null;
 assert.equal(save(),true);
 map.set('draft',before);
 old.snapshot.notes='changed';
 const newer=JSON.stringify(old);
 map.set('draft',newer);
 assert.throws(()=>save(),/PRACTICE_RECEIPT_CONFLICT/);
 assert.equal(map.get('draft'),newer);
});
test('a receipt in another attempt never releases the original',()=>{
 const {seed,map,grant,save,storage,scope,draft}=fixture();
 seed('earlier','foreign',5);
 const old=JSON.parse(map.get('draft'));
 old.pendingOperation=structuredClone(draft.pendingOperation);
 map.set('draft',JSON.stringify(old));
 assert.equal(save(grant(),draft.pendingOperation),true);
 assert.deepEqual(practiceBackup(storage,{...scope,attemptId:'earlier'},'tab').candidates(),[old]);
});
test('confirmed reset for the old attempt is not pending on the new one',()=>{
 const {map,seed,save,grant}=fixture();
 seed('earlier','foreign',5);
 const old=JSON.parse(map.get('draft'));
 old.pendingOperation={action:'reset',payload:{operationId:'approved',attemptId:'earlier'}};
 map.set('draft',JSON.stringify(old));
 assert.equal(save(grant(),old.pendingOperation),true);
 assert.equal(map.size,1);
});
for(const ack of [undefined,{action:'reset'},{action:'reset',payload:null}]){
 test('incomplete reset confirmation '+JSON.stringify(ack)+' retains the original receipt',()=>{
  const {map,seed,save,grant,scope,draft,storage,backup}=fixture();
  seed('earlier','foreign',5);
  const old=JSON.parse(map.get('draft'));
  old.pendingOperation={action:'reset',payload:{operationId:'prior',attemptId:'earlier'}};
  map.set('draft',JSON.stringify(old));
  draft.pendingOperation=null;
  assert.equal(save(grant(),ack),true);
  assert.deepEqual(JSON.parse(map.get('draft')),draft);
  assert.deepEqual(practiceBackup(storage,{...scope,attemptId:'earlier'},'tab').candidates(),[old]);
  assert.deepEqual(backup.candidates(),[]);
 });
}

for(const field of ['answers','notes','annotations','flags','scroll','same']){
 test('rotated lease preserves changed student content: '+field,()=>{
  const {map,save,grant,draft,backup}=fixture();
  draft.pendingOperation=null;
  const old=structuredClone(draft);
  old.lease.id='oldLease';
  if(field!=='same')old.snapshot[field]=({answers:{4:'A'},annotations:[{note:'mine'}],notes:'different',flags:[1],scroll:35})[field];
  map.set('draft',JSON.stringify(old));
  assert.equal(save(grant()),true);
  assert.deepEqual(JSON.parse(map.get('draft')),draft);
  assert.deepEqual(backup.candidates(),['scroll','same'].includes(field)?[]:[old]);
 });
}
test('no primary replacement when separate edit cannot be retained',()=>{
 const {map,storage,seed,grant,save}=fixture();
 seed('old','other',6);
 const before=map.get('draft');
 storage.setItem=()=>{throw Error('quota');};
 assert.throws(()=>save(grant()),/quota/);
 assert.equal(map.get('draft'),before);
});

test('a new answer under the same grant needs no archive',()=>{
 const {map,seed,save,grant}=fixture();
 seed('old','mine',5);
 assert.equal(save(grant()),true);
 assert.equal(map.size,1);
});
for(const issue of ['missing','blank','receipt']){
 test('cannot archive without lease: '+issue,()=>{
  const {map,seed,save,grant}=fixture();
  seed('old','foreign',5);
  const prior=JSON.parse(map.get('draft'));
  if(issue==='blank')prior.lease.id=' ';
  else delete prior.lease;
  if(issue==='receipt')prior.pendingOperation={action:'submit',payload:{operationId:'other'}};
  map.set('draft',JSON.stringify(prior));
  assert.throws(()=>save(grant()),{message:'PRACTICE_DRAFT_CONFLICT'});
  assert.deepEqual(JSON.parse(map.get('draft')),prior);
 });
}
test('backup keys separate tab, lease and sequence boundaries',()=>{
 const {map,storage,scope,draft,grant,backup}=fixture();
 draft.snapshot.sequence=13;
 const expected=[];
 for(const [tab,id,sequence] of [['t','L1',2],['tL','1',2],['t','L',12]]){
  const prev={attemptId:'old',lease:{id},snapshot:{sequence,notes:id}};
  map.set('draft',JSON.stringify(prev));expected.push(prev);
  assert.equal(savePracticeDraft(storage,'draft',draft,scope,tab,grant()),true);
 }
 assert.deepEqual(backup.candidates(),expected);
});

test('discover literal version-one backup slots without accepting an unrelated embedded attempt',()=>{
 const {storage,map,backup,draft}=fixture();
 const prefix='practice-backup-v1:["reading","binding","student","old"]:';
 const slots=[
  [prefix+'good',JSON.stringify(draft)],
  [prefix+'foreign',JSON.stringify({...draft,attemptId:'other'})],
  [prefix+'missing',JSON.stringify({...draft,lease:null})],
  [prefix+'invalid','{'],
  [prefix+'null','null'],
  ['outside',JSON.stringify(draft)]
 ];
 for(const [key,raw] of slots)map.set(key,raw);
 const seen=[];
 storage.key=i=>{
  assert.ok(i>=0&&i<slots.length);
  seen.push(i);
  return i===5?null:slots[i][0];
 };
 assert.deepEqual(backup.candidates(),[draft]);
 assert.deepEqual(seen,[0,1,2,3,4,5]);
 assert.deepEqual([...map],slots);
 assert.equal(backup.save(draft),true);
 assert.equal(map.get(prefix+'tab'),JSON.stringify(draft));
});
