import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceDraftNotice} from '../shared/practice-recovery-v1.mjs';
const identity={bindingId:'demo-bind',studentRef:'demo-learner',classCode:'demo-class',assignmentId:'demo-assignment'};
const lesson={code:'demo-lesson',lesson:16};
const attempt={id:'test-id',no:1,status:'paused',sequence:6,leaseId:'first'};
const operation={action:'submit',payload:{operationId:'send-once',attemptId:attempt.id,lease:{id:attempt.leaseId}}};
const last={...attempt,status:'submitted',submissionId:'accepted-once',sequence:5,answers:{1:'a'},notes:'old'};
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

test('saved edits include only readable information and a complete disclosure',()=>{
 const open='<details class="note warning" data-practice-saved-edits style="overflow-wrap:anywhere"><summary>Nháp trên thiết bị khác bài đã nộp · Xem nháp</summary>'+
  '<p>Điểm tính theo bài máy chủ đã nhận. Nháp này được giữ riêng để bạn đối chiếu.</p>';
 const draw=snapshot=>practiceDraftNotice({getItem:()=>JSON.stringify({reviewOwner:identity,attemptId:attempt.id,snapshot})},'scope',identity,last,x=>String(x??''));
 assert.equal(draw({answers:{}}),open+'<p>Chưa nhập đáp án.</p></details>');
 assert.equal(draw({answers:{2:'yes',4:'no'},notes:'memo',annotations:[{quote:'first'},{quote:'second',note:'hint'}],flags:[1,3],highlighted:[2,4]}),
  open+'<ul><li>Câu 2 · yes</li><li>Câu 4 · no</li></ul><p>Ghi chú · memo</p><ul><li>first</li><li>second · hint</li></ul>'+
   '<p>Câu đánh dấu · 1, 3</p><p>Câu tô sáng · 2, 4</p></details>');
});
