import assert from 'node:assert/strict';
import test from 'node:test';
import {reviewPracticeResume} from '../shared/practice-recovery-v1.mjs';

function example(product){
 const identity={bindingId:'demo',classCode:'class',studentRef:'demo-a',assignmentId:'task'};
 const lesson={code:product,lesson:16},lease={id:'lease'};
 const attempt={id:'abc',no:1,status:'paused',leaseId:lease.id,sequence:3,answers:{1:'A'}};
 const payload={attemptId:attempt.id,lease,operationId:'op',snapshot:structuredClone(attempt)};
 const operation={action:'submit',payload};
 const state={identity:{...identity},lesson:{...lesson},attempts:[{...attempt,status:'submitted',submissionId:'accepted'}]};
 const events=[],memory=new Map(),storage={get length(){return memory.size},
   key:i=>[...memory.keys()][i],getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
 const ui={product,tab:'tab',key:'draft',storage,
   read:()=>({identity,lesson,attempt,operation,ready:true}),state:async()=>state,
   result:(s,n)=>events.push(['result',n]),retry:op=>events.push(['retry',op]),
   resume:()=>events.push('resume'),notify:()=>events.push('wait'),
   openModal:()=>events.push('compare'),snapshotFrom:x=>x};
 return {state,ui,attempt,operation,last:state.attempts[0],events,memory};
}
for(const product of ['reading','listening']){
 const bad={
  lesson:f=>f.state.lesson.code='other',number:f=>f.state.lesson.lesson++,empty:f=>delete f.state.lesson,
  owner:f=>f.state.identity.studentRef='demo-b',assignment:f=>f.state.identity.assignmentId='else',
  lease:f=>f.state.lease={id:'lease',owner:'someone'},binding:f=>f.state.identity.bindingId='x',
  id:f=>f.last.id='other',counter:f=>f.last.no++,type:f=>f.last.no='1',
  zero:f=>f.last.no=f.attempt.no=0,fraction:f=>f.last.no=f.attempt.no=1.5,
  missing:f=>delete f.last.submissionId,blank:f=>f.last.submissionId=' ',
  wrongType:f=>f.last.submissionId=123,
  retryLesson:f=>{f.last.status='paused';f.state.lesson.lesson++},
  retryNumber:f=>{f.last.status='running';f.last.no++},
  retryZero:f=>{f.last.status='running';f.attempt.no=f.last.no=0},
  retryNegative:f=>{f.last.status='paused';f.attempt.no=f.last.no=-1},
  retryUnsafe:f=>{f.last.status='paused';f.attempt.no=f.last.no=2**53},
  retryFraction:f=>{f.last.status='running';f.attempt.no=f.last.no=1.5},
  retryOwner:f=>{f.last.status='running';f.state.identity.studentRef='demo-b'},
 };
 for(const [name,change] of Object.entries(bad)){
  test(product+' Continue ignores a mismatched state / '+name,async()=>{
   const f=example(product);change(f);
   const before=structuredClone(f.operation);
   await reviewPracticeResume(f.ui);
   assert.deepEqual(f.events,['wait']);assert.deepEqual(f.operation,before);assert.equal(f.memory.size,0);
  });
 }
 test(product+' Continue opens the matching receipt even when its snapshot is older',async()=>{
  const f=example(product);f.last.sequence--;await reviewPracticeResume(f.ui);
  assert.deepEqual(f.events,[['result',1]]);
 });
 for(const status of ['paused','running'])test(product+' explicit Continue keeps the same command / '+status,async()=>{
  const f=example(product);delete f.last.submissionId;f.last.status=status;
  await reviewPracticeResume(f.ui);
  assert.deepEqual(f.events,[['retry',f.operation]]);
  assert.equal(f.events[0][1],f.operation);
 });
}
for(const product of ['reading','listening'])for(const value of [null,{}, {attempts:null},{attempts:{}},{attempts:[]},{attempts:[null]}]){
 test(product+' keeps pending operation when state is malformed: '+JSON.stringify(value),async()=>{
  const f=example(product);f.ui.state=async()=>value;
  const before=structuredClone(f.operation);await reviewPracticeResume(f.ui);
  assert.deepEqual(f.events,['wait']);assert.deepEqual(f.operation,before);assert.equal(f.memory.size,0);
 });
}

for(const product of ['reading','listening'])for(const pick of [0,1])for(const moved of [false,true]){
 test(product+' binds review to exact displayed draft '+pick+' changed '+moved,async()=>{
  const f=example(product);delete f.last.submissionId;f.last.status='paused';
  f.ui.read=()=>({identity:f.state.identity,lesson:f.state.lesson,attempt:f.attempt,operation:null,ready:true});
  const draft={attemptId:f.last.id,reviewOwner:{...f.state.identity},lease:{id:f.last.leaseId},
   snapshot:{sequence:f.last.sequence,answers:{1:'B'}}};
  const raw=JSON.stringify(draft);f.memory.set('draft',raw);
  let confirm,choice;const radios=[],button={},box={ownerDocument:{createElement(tag){
   const e={append(){},addEventListener(type,fn){e.select=()=>{e.checked=true;fn()}}};
   if(tag==='input')radios.push(e);return e;
  }},append(){}};
  Object.assign(f.ui,{modal:{querySelector:s=>s==='[data-drafts]'?box:button},
    openModal:(title,body,label,ok)=>{confirm=ok},resume:(recovery,point)=>{choice={recovery,point}}});
  await reviewPracticeResume(f.ui);assert.equal(radios.length,2);radios[pick].select();
  if(moved)f.memory.set('draft',raw+' ');
  await confirm();await new Promise(resolve=>setImmediate(resolve));
  if(moved){assert.equal(choice,undefined);assert.deepEqual(f.events,['wait']);return}
  assert.equal(choice.point,undefined,'ordinary resume cannot grant an override for rejected operations');
  assert.equal(choice.recovery?.snapshot.answers[1],pick===0?'B':undefined);assert.deepEqual(f.events,[]);
 });
}
