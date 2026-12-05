import test from 'node:test';
import assert from 'node:assert/strict';
import {classroomBindingFromHash,retainClassroomBinding,verifiedPracticeSession,refreshPreparation} from '../shared/classroom-practice-entry.mjs';

const binding='af798721-b96d-4d7b-be23-827345732cfe';
const code='67-practice-reading_c19_t4_p2_deep_sea_mining';

test('Classroom scope stays in the fragment across prep and result navigation',()=>{
  assert.equal(classroomBindingFromHash('#classroom='+binding),binding);
  const result=retainClassroomBinding('result?attempt=2',binding);
  assert.equal(result,'result?attempt=2&classroom='+binding);
  assert.equal(classroomBindingFromHash('#'+result),binding);
  assert.equal(classroomBindingFromHash('#classroom=some-legacy-entry'),null);
});

test('a saved session must have the same Classroom binding and lesson and a server preparation state',()=>{
  const restore={token:'test-session',identity:{entryMode:'classroom',bindingId:binding,documentId:'fixture-practice-client-9001'},
    lesson:{code},preparation:{canBegin:false}};
  assert.equal(verifiedPracticeSession(restore,binding,code),restore);
  assert.throws(()=>verifiedPracticeSession(restore,'other-binding',code),/khớp/);
  assert.throws(()=>verifiedPracticeSession(restore,binding,'other-lesson'),/khớp/);
  assert.throws(()=>verifiedPracticeSession({...restore,preparation:null},binding,code),/khớp/);
});

test('server unlocks the existing start button without replacing the preparation panel',async t=>{
  const start={disabled:false},nodes=[];
  const panel={isConnected:true,querySelectorAll:()=>[start],querySelector:()=>nodes[0],append:node=>nodes.push(node)};
  const mount={querySelector:()=>panel};
  const previous=globalThis.document;
  globalThis.document={createElement:()=>({dataset:{},textContent:'',setAttribute(){}})};
  t.after(()=>{globalThis.document=previous;});
  const locked={canBegin:false,opensAt:'2026-12-05T13:00:00.010Z',serverTime:'2026-12-05T13:00:00.000Z'};
  const open={...locked,canBegin:true,serverTime:locked.opensAt};
  let refreshes=0;
  let completed;
  const done=new Promise(resolve=>{completed=resolve;});
  const opts={mount,active:()=>true,read:async()=>{refreshes++;return open;},
    update(next){refreshPreparation(next,opts);completed();}};
  const cancel=refreshPreparation(locked,opts);
  t.after(cancel);
  assert.equal(start.disabled,true);
  assert.match(nodes[0].textContent,/giờ Việt Nam/);
  await done;
  assert.equal(refreshes,1);
  assert.equal(start.disabled,false);
  assert.equal(nodes.length,1);
  assert.equal(nodes[0].textContent,'');
});
