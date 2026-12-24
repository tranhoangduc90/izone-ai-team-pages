import test from 'node:test';
import assert from 'node:assert/strict';
import {lesson9Scope,disposition,saveBlock} from '../writing-handouts/shared/lesson9-draft.mjs';
const s={activity:'lesson9',classRef:'IC1',studentRef:'S',ref:'R',version:0};
const saved={ref:s.ref,owner:lesson9Scope(s,'S'),version:0};
test('scope requires a verified learner and a complete identity',()=>{
  assert.equal(saved.owner,JSON.stringify(['IC1','S','R']));
  for(const key of ['classRef','studentRef','ref'])for(const value of [null,3,'',' ']){
    const t={...s,[key]:value};assert.equal(lesson9Scope(t,t.studentRef),null);
  }
  for(const key of ['classRef','studentRef','ref','activity']){
    const t={...s,[key]:'different'};assert.equal(disposition(saved,t,t.studentRef),'hidden');
  }
  assert.equal(lesson9Scope(null,'S'),null);
  assert.equal(disposition(saved,s,'different'),'hidden');
  assert.equal(disposition({...saved,ref:'other'},s,'S'),'hidden');
  assert.equal(disposition(null,s,'S'),'hidden');
  assert.equal(disposition({ref:s.ref,version:0},s,'S'),'hidden');
});
test('a changed version must never become an automatic overwrite',()=>{
  assert.equal(disposition(saved,s,'S'),'restore');
  assert.equal(disposition(saved,{...s,version:1},'S'),'compare');
  for(const version of [undefined,null,1.2,'1'])assert.equal(disposition({...saved,version},{...s,version},'S'),'compare');
});
test('distinguish verified removal from temporarily unavailable roster',()=>{
  assert.equal(saveBlock('LESSON9_ROSTER_REMOVED'),'removed');
  assert.equal(saveBlock('LESSON9_ROSTER_PENDING'),'pending');
  for(const code of [null,'SESSION_UNAUTHORIZED','VERSION_CONFLICT'])assert.equal(saveBlock(code),null);
});

import {retainEarlier,earlierDrafts} from '../writing-handouts/shared/lesson9-draft.mjs';
test('older text is separate, owner-bound and never replaced by later edits',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 const key='d',owner=saved.owner,raw=JSON.stringify({...saved,changes:{idea1:'Old'}});
 for(const input of [null,raw])retainEarlier(storage,key,input,raw,owner);
 assert.equal(map.size,0);
 assert.deepEqual(earlierDrafts(storage,key,s,'S'),[]);
 assert.throws(()=>retainEarlier(storage,key,raw,null,null),/DRAFT_OWNER/);
 assert.throws(()=>retainEarlier(storage,key,raw,null,'Other'),/DRAFT_OWNER/);
 assert.throws(()=>retainEarlier(storage,key,JSON.stringify({owner}),null,owner),/DRAFT_OWNER/);
 for(let i=0;i<2;i++)retainEarlier(storage,key,raw,null,owner);
 assert.equal(map.get(key+':compare'),JSON.stringify([raw]));
 const next=JSON.stringify({...saved,changes:{idea2:'New'}});
 retainEarlier(storage,key,next,null,owner);
 assert.deepEqual(earlierDrafts(storage,key,s,'S'),[JSON.parse(raw),JSON.parse(next)]);
 for(const changed of [{classRef:'C'},{studentRef:'B'},{ref:'X'}])assert.deepEqual(earlierDrafts(storage,key,{...s,...changed},'S'),[]);
 assert.deepEqual(earlierDrafts(storage,key,s,'B'),[]);
 map.set(key+':compare',JSON.stringify([JSON.stringify({...saved,ref:'X'}),JSON.stringify({...saved,owner:'foreign'})]));
 assert.deepEqual(earlierDrafts(storage,key,s,'S'),[]);
});

test('invalidated identity never reads storage and null records stay hidden',()=>{
 assert.deepEqual(earlierDrafts({getItem:()=>assert.fail('unverified read')},'k',s,'other'),[]);
 assert.deepEqual(earlierDrafts({getItem:()=>JSON.stringify(['null'])},'k',s,'S'),[]);
});
