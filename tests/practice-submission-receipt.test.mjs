import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceSubmissionReceipt, readPracticeSubmission, reviewPracticeResume, practiceSubmissionHint, practiceDraftNotice} from '../shared/practice-recovery-v1.mjs';
const identity={bindingId:'demo-bind',studentRef:'demo-learner',classCode:'demo-class',assignmentId:'demo-assignment'};
const lesson={code:'demo-lesson',lesson:16};
const attempt={id:'test-id',no:1,status:'paused',sequence:6,leaseId:'first'};
const operation={action:'submit',receiptOnly:true,payload:{operationId:'send-once',attemptId:attempt.id,lease:{id:attempt.leaseId}}};
const last={...attempt,status:'submitted',submissionId:'accepted-once',sequence:5,answers:{1:'a'},notes:'old'};
const receipt=()=>structuredClone({identity,lesson,attempts:[last]});
const valid=(r,op=operation,a=attempt)=>practiceSubmissionReceipt(identity,lesson,a,op,r,'tab');
const altered=r=>({...r,attempts:[{...last,id:'different'}]});
test('matching receipt is final even with a newer local sequence',()=>{
 assert.equal(valid(receipt()),true);
 for(const k of ['bindingId','studentRef','classCode','assignmentId']){
   const r=receipt();r.identity[k]+='2';assert.equal(valid(r),false);
 }
 for(const k of ['code','lesson']){
   const r=receipt();r.lesson[k]+='2';assert.equal(valid(r),false);
 }
 for(const change of [{status:'paused'},{status:'running'},{id:'other'},{no:2},{submissionId:''},{submissionId:null}]){
   assert.equal(valid({...receipt(),attempts:[last,{...last,...change}]}),false);
 }
 for(const no of [0,-1,null,1.5,'1',Infinity]){
   assert.equal(valid({...receipt(),attempts:[{...last,no}]},operation,{...attempt,no}),false);
 }
 for(const op of [null,{}, {...operation,action:'resume'},{action:'submit'},
  {...operation,payload:{...operation.payload,operationId:' '}},
  {...operation,payload:{...operation.payload,attemptId:'other'}}])assert.equal(valid(receipt(),op),false);
 assert.equal(valid(null),false);
 assert.equal(valid({...receipt(),attempts:[]}),false);
 assert.equal(valid({...receipt(),lease:{owner:'another',id:'first'}}),false);
});
test('one command, at most one read, and no cross-owner effects',async()=>{
 for(const [type,out,gets] of [['ok','sent',0],['foreign','read',1],['drop','read',1],['unverified',undefined,1],['foreign-state',undefined,1],['broken',undefined,1],['switched',undefined,0],['during-read',undefined,1],['leave-unknown',undefined,0],['gone',undefined,0],[500,'read',1],[400,'error',0],[499,'error',0],[408,'read',1],[399,'read',1]]){
   let same=type!=='gone',posts=0,reads=0;
   const options={identity,lesson,attempt,operation,tab:'tab',live:()=>same,
    send:async()=>{
     posts++;
     if(type==='switched'||type==='leave-unknown')same=false;
     if(type==='ok'||type==='switched')return {...receipt(),source:'sent'};
     if(type==='foreign')return altered(receipt());
     throw Object.assign(Error('ambiguous'),{status:typeof type==='number'?type:undefined});
    },
    read:async()=>{
     reads++;
     if(type==='during-read')same=false;
     if(type==='broken')throw Error('offline');
     if(type==='foreign-state')return altered(receipt());
     if(type==='unverified')return {...receipt(),attempts:[attempt]};
     return {...receipt(),source:'read'};
    }};
   let data;
   try{data=(await readPracticeSubmission(options))?.source;}catch(e){assert.equal(e.status,type);data='error';}
   assert.equal(data,out,String(type));assert.equal(posts,type==='gone'?0:1);assert.equal(reads,gets);
 }
});
test('an older reviewed command retains its rejection until a receipt is confirmed',async()=>{
 const failure=Object.assign(Error('original rejection'),{status:500});
 const options={identity,lesson,attempt,operation:{...operation,receiptOnly:false},tab:'tab',live:()=>true,
  send:async()=>{throw failure;},read:async()=>null};
 await assert.rejects(readPracticeSubmission(options),e=>e===failure);
 assert.deepEqual(await readPracticeSubmission({...options,read:async()=>receipt()}),receipt());
 let active=true;
 const result=await readPracticeSubmission({...options,live:()=>active,read:async()=>{active=false;return receipt();}});
 assert.equal(result,undefined);
});
test('after a lost response the next action is always read only',async()=>{
 for(const situation of ['real','pending','foreign','changed','offline']){
   const counters={state:0,result:0,notice:0,other:0};let current=identity;
   const reject=()=>counters.other++;
   const ui={read:()=>({identity:current,lesson,attempt,operation,ready:true}),tab:'tab',
    state:async()=>{
     counters.state++;
     if(situation==='changed')current={...identity,studentRef:'different'};
     if(situation==='offline')throw Error('offline');
     if(situation==='pending')return {...receipt(),attempts:[attempt]};
     return situation==='foreign'?altered(receipt()):receipt();
    },
    storage:{getItem:reject,setItem:reject},resume:reject,retry:reject,
    notify:msg=>{counters.notice++;assert.match(msg,/không được gửi lại/);},
    result:(_,no)=>{counters.result++;assert.equal(no,1);}};
   await reviewPracticeResume(ui);
   assert.deepEqual(counters,{state:1,result:situation==='real'?1:0,notice:['real','changed'].includes(situation)?0:1,other:0});
 }
 assert.match(practiceSubmissionHint(operation,attempt),/không được gửi lại/);
});
test('a distinct learner draft remains readable, inert, and private',()=>{
 const draft={attemptId:attempt.id,reviewOwner:identity,lease:{id:'not-shown'},pendingOperation:operation,
  snapshot:{...last,sequence:6,answers:{1:'b<2',2:''},notes:'<changed>',flags:[2],highlighted:[1],annotations:[{quote:'<x>',note:'remark'},{quote:'y'}]}};
 const html=(d=draft,a=last,raw)=>practiceDraftNotice({getItem:k=>k==='key'?raw??JSON.stringify(d):null},'key',identity,a,x=>String(x).replaceAll('<','&lt;'));
 const output=html();assert.match(output,/Nháp trên thiết bị/);
 for(const word of ['Câu 1 · b&lt;2','&lt;changed>','&lt;x> · remark','<li>y</li>','Câu đánh dấu · 2','Câu tô sáng · 1'])assert.ok(output.includes(word),word);
 assert.doesNotMatch(output,/Câu 2 ·|not-shown|send-once|<x>|<changed>|demo-learner/);
 assert.match(html({...draft,snapshot:{answers:{}}}),/Chưa nhập đáp án/);
 for(const copy of [null,{...draft,reviewOwner:null},{...draft,attemptId:'wrong'},{...draft,snapshot:null},{...draft,snapshot:{...last,sequence:99}},
  ...['studentRef','bindingId','classCode','assignmentId'].map(k=>({...draft,reviewOwner:{...identity,[k]:'foreign'}}))])assert.equal(html(copy),'');
 assert.equal(html(draft,attempt),'');assert.equal(html(draft,last,'bad json'),'');
 assert.equal(html({...draft,attemptId:''},{...last,id:''}),'');
});

test('no receipt when the client lost the attempt or switched learner during a failed read',async()=>{
 assert.equal(practiceSubmissionReceipt(identity,lesson,null,operation,receipt(),'tab'),false);
 let owner=identity,events=[];
 const ui={read:()=>({identity:owner,lesson,attempt,operation,ready:true}),tab:'tab',
  state:async()=>{owner={...identity,studentRef:'other'};throw Error('offline');},
  notify:()=>events.push('notice'),retry:()=>events.push('send'),result:()=>events.push('result')};
 await reviewPracticeResume(ui);
 assert.deepEqual(events,[]);
});
test('ordinary drafts and older commands do not take over the read-only path',async()=>{
 const old={...operation,receiptOnly:false};
 assert.match(practiceSubmissionHint(old,attempt),/có thể thử lại/);
 for(const op of [old,null]){
  const events=[];
  await reviewPracticeResume({
    read:()=>({identity,lesson,attempt,operation:op,ready:true}),tab:'tab',key:'demo',
    storage:{getItem:()=>{events.push('storage');return null;}},
    state:async()=>{events.push('state');return receipt();},
    notify:()=>events.push('notice'),result:()=>events.push('result')});
  assert.equal(events[0],'storage');
 }
});
test('saved edits include only readable information and a complete disclosure',()=>{
 const open='<details class="note warning" data-practice-saved-edits style="overflow-wrap:anywhere"><summary>Nháp trên thiết bị khác bài đã nộp · Xem nháp</summary>'+
  '<p>Điểm tính theo bài máy chủ đã nhận. Nháp này được giữ riêng để bạn đối chiếu.</p>';
 const draw=snapshot=>practiceDraftNotice({getItem:()=>JSON.stringify({reviewOwner:identity,attemptId:attempt.id,snapshot})},'scope',identity,last,x=>String(x??''));
 assert.equal(draw({answers:{}}),open+'<p>Chưa nhập đáp án.</p></details>');
 assert.equal(draw({answers:{2:'yes',4:'no'},notes:'memo',annotations:[{quote:'first'},{quote:'second',note:'hint'}],flags:[1,3],highlighted:[2,4]}),
  open+'<ul><li>Câu 2 · yes</li><li>Câu 4 · no</li></ul><p>Ghi chú · memo</p><ul><li>first</li><li>second · hint</li></ul>'+
   '<p>Câu đánh dấu · 1, 3</p><p>Câu tô sáng · 2, 4</p></details>');
});
