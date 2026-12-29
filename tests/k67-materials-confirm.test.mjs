import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const src=readFileSync('reading-skills67/prototype.js','utf8');
const web=readFileSync('reading-skills67/web-client.js','utf8');
const part=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const gate=part(src,'function reviewAnswers','async function serverGrade(');
const reference=part(src,'function reviewReference()', 'function materialsAttemptText');
function env(){
 const state={status:'draft',answers:{a:'new',b:'text'},flags:[]};
 const content={code:'test',version:'v',targets:[{id:'a'},{id:'b'}]};
 const ref={attemptId:'r',runNo:1,draftRevision:1,status:'needs_review'};
 const receipt={...ref,snapshot:{answers:{a:'old',b:'text'}}};
 const serverClient={state:{status:'saved'},identity:{ownerId:'own',courseId:'class'},revision:2,runNo:1,initialHistory:{attempts:[ref]},historyDetail:async()=>({attempts:[ref]}),readSubmitted:async()=>receipt};
 const ctx={state,content,serverClient,latestServerAttempt:null,receipt,ref,history:0,dialogs:0,clicked:0,held:false,
   completed:()=>16,minimumRequired:()=>16,receiptPending:()=>false,draftGuidance:()=>null,writable:()=>true,gradeSending:false,
   serverHistoryModal:async()=>{ctx.history++},showModal:(title,body,actions)=>{ctx.dialogs++;ctx.title=title;ctx.body=body;ctx.actions=actions},
   modal:{open:true,contains:()=>true,querySelector:()=>({addEventListener:(event,fn)=>{ctx.press=fn}})},
   closeModal:()=>{ctx.modal.open=false},serverGrade:consent=>{ctx.clicked++;ctx.consent=consent}};
 vm.runInNewContext(gate+reference,ctx);
 return ctx;
}
for(const revision of [1,2])test('same answers '+revision,async()=>{
 const c=env();c.state.answers={b:'text',a:' old  '};c.state.flags=[9];c.state.notes='mine';c.serverClient.revision=revision;
 assert.equal(await c.checkReviewedDraft(),false);assert.equal(c.history,1);assert.equal(c.dialogs,0);
});
test('new answer, explicit and valid once',async()=>{
 const c=env();assert.equal(await c.checkReviewedDraft(),false);assert.equal(c.history,0);assert.equal(c.dialogs,1);assert.match(c.actions,/Xác nhận nộp/);assert.equal(c.clicked,0);c.press();
 assert.equal(c.clicked,1);const p=await c.checkReviewedDraft(c.consent);assert.equal(p.valid(),true);
 c.state.answers.b='late';assert.equal(p.valid(),false);
});
for(const [label,change] of Object.entries({
 wrongId:c=>c.receipt.attemptId='x',wrongRun:c=>c.receipt.runNo=2,wrongRev:c=>c.receipt.draftRevision=2,
 wrongStatus:c=>c.receipt.status='done',absent:c=>delete c.receipt.snapshot,missing:c=>c.receipt.snapshot.answers=null,
 field:c=>c.receipt.snapshot.answers.z='z',value:c=>c.receipt.snapshot.answers.a=3,
 stale:c=>c.serverClient.revision=1,invalid:c=>c.serverClient.revision=0,other:c=>c.ref.runNo=2,
 duplicate:c=>c.serverClient.historyDetail=async()=>({attempts:[c.ref,c.ref]}),
 empty:c=>c.serverClient.historyDetail=async()=>({attempts:[]}),
 malformed:c=>c.serverClient.historyDetail=async()=>({attempts:[{...c.ref,runNo:0}]}),
 mismatch:c=>c.serverClient.historyDetail=async()=>({attempts:[{...c.ref,attemptId:'new'}]}),
 late:c=>c.serverClient.readSubmitted=async()=>{c.state.answers.b='Z';return c.receipt}
})){
 test(label,async()=>{const c=env();change(c);assert.equal(await c.checkReviewedDraft(),null);assert.equal(c.history+c.dialogs+c.clicked,0);});
}
for(const [label,change] of Object.entries({
 owner:c=>c.serverClient.identity.ownerId='other',course:c=>c.serverClient.identity.courseId='other',
 logout:c=>c.serverClient.identity=null,lesson:c=>c.content.code='other',version:c=>c.content.version='other',
 revision:c=>c.serverClient.revision=3,run:c=>c.serverClient.runNo=2,answers:c=>c.state.answers.a='different',
 swap:c=>c.state={...c.state},identity:c=>c.serverClient.identity={...c.serverClient.identity},content:c=>c.content={...c.content},
 pending:c=>c.receiptPending=()=>true,peer:c=>c.serverClient.peerReceived=()=>true,notice:c=>c.draftGuidance=()=>true,
 low:c=>c.completed=()=>15,dirty:c=>c.serverClient.state.status='dirty',conflict:c=>c.serverClient.state.conflict=true,
 denied:c=>c.writable=()=>false,closed:c=>c.modal.open=false,removed:c=>c.modal.contains=()=>false,sending:c=>c.gradeSending=true
})){
 test('while open '+label,async()=>{const c=env();await c.checkReviewedDraft();change(c);c.press();assert.equal(c.clicked,0);});
}
test('after confirmation another receipt arrives',async()=>{
 const c=env();await c.checkReviewedDraft();c.press();c.ref.attemptId=c.receipt.attemptId='other';assert.equal(await c.checkReviewedDraft(c.consent),null);
});
test('client final guard',async()=>{
 const head=part(web,'async function submitReviewed','    const command=commandKey();');
 for(const field of ['pending','processing','invalid','receipt','notice','ok']){
 const c={pending:false,processing:false,valid:true,hit:0,pendingSubmission:()=>c.receipt,draftNotice:()=>c.notice,waitingReceipt:()=>Error('hold'),
 flush:async()=>{if(field==='invalid')c.valid=false;else c[field]=true}};
 vm.runInNewContext(head+'hit++;}',c);
 if(field==='ok'){await c.submitReviewed(()=>true);assert.equal(c.hit,1);}
 else {await assert.rejects(c.submitReviewed(()=>c.valid),field==='invalid'?/Nháp đã thay đổi/:/./);assert.equal(c.hit,0);}
 }
});

test('missing detail stays closed',async()=>{const c=env();c.serverClient.readSubmitted=async()=>null;assert.equal(await c.checkReviewedDraft(),null);});
test('changed confirmation names consequences',async()=>{
 const c=env();assert.equal(c.reviewChoice(c.ref,c.receipt,c.reviewContext()),'confirm');await c.checkReviewedDraft();
 assert.equal(c.title,'Nộp bản đã sửa?');
 assert.equal(c.body,'<p>Bài đã nhận ở lượt 1 đang chờ đối chiếu. Đáp án trên nháp #2 đã thay đổi. Nộp bản này có thể tạo lượt chấm mới.</p>');
});
test('one current revision among several submitted',async()=>{
 const c=env(),other={...c.ref,attemptId:'two',draftRevision:2};c.serverClient.historyDetail=async()=>({attempts:[c.ref,other]});
 c.serverClient.readSubmitted=async id=>({...c.receipt,...(id==='two'?other:c.ref)});
 assert.equal(await c.checkReviewedDraft(),null);assert.equal(c.dialogs,0);
});
