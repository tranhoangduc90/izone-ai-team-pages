import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const src=readFileSync('reading-skills67/prototype.js','utf8');
const web=readFileSync('reading-skills67/web-client.js','utf8');
const part=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const pre=(s,m)=>s.slice(0,s.indexOf(m));
const gate=pre(src,"const gradeStatusView")+part(src,'function reviewAnswers','async function serverGrade(');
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
 ctx.process={env:process.env};vm.runInNewContext(gate+reference,ctx);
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
 const head=pre(web,"(function")+part(web,'async function submitReviewed','const command');
 for(const field of ['pending','processing','invalid','receipt','notice','ok']){
 const c={pending:false,processing:false,valid:true,hit:0,pendingSubmission:()=>c.receipt,draftNotice:()=>c.notice,waitingReceipt:()=>Error('hold'),
 flush:async()=>{if(field==='invalid')c.valid=false;else c[field]=true}};
 c.process={env:process.env};vm.runInNewContext(head+'hit++;}',c);
 if(field==='ok'){await c.submitReviewed(()=>true);assert.equal(c.hit,1);}
 else {await assert.rejects(c.submitReviewed(()=>c.valid),['invalid','pending','processing'].includes(field)?e=>e.code==='REVIEW_CHANGED'&&e.message.includes('Nháp đã thay đổi'):/./);assert.equal(c.hit,0);}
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

for(const key of ['attemptId','draftRevision','status'])test('late '+key,async()=>{
 const c=env();await c.checkReviewedDraft();c.press();const p=await c.checkReviewedDraft(c.consent);assert.equal(p.valid(),true);
 c.latestServerAttempt={...c.ref,[key]:({attemptId:'new',draftRevision:2,status:'done'})[key]};assert.equal(p.valid(),false);
});
test('old consent cannot cover extra reference or changed revision',async()=>{
 const c=env();await c.checkReviewedDraft();c.press();
 const extra={...c.ref,attemptId:'extra'};
 c.serverClient.historyDetail=async()=>({attempts:[c.ref,extra]});
 c.serverClient.readSubmitted=async id=>({...c.receipt,attemptId:id});
 assert.equal(await c.checkReviewedDraft(c.consent),null);
 c.serverClient.historyDetail=async()=>({attempts:[c.ref]});
 c.serverClient.revision=3;assert.equal(await c.checkReviewedDraft(c.consent),null);
});
for(const scenario of ['ok','stale','other','owner','course','code','version','draftVersion','run','badStatus','missing','error','switched','edited','journal','expired','peer']){
 test('last server read '+scenario,async()=>{
 const c=env();c.serverClient.revision=5;
 await c.checkReviewedDraft();c.press();const permit=await c.checkReviewedDraft(c.consent);
 const lesson={ok:true,identity:{...c.serverClient.identity},content:{...c.content}};
 const draft={ok:true,runNo:1,revision:5,body:{answers:{...c.state.answers}},contentVersion:'v'};
 const before=JSON.stringify(draft);
 if(scenario==='stale')draft.revision=6;
 if(scenario==='other')draft.body.answers.a='edited by B';
 if(scenario==='owner')lesson.identity.ownerId='B';
 if(scenario==='course')lesson.identity.courseId='other';
 if(scenario==='code')lesson.content.code='new';
 if(scenario==='version')lesson.content.version='new';
 if(scenario==='draftVersion')draft.contentVersion='old';
 if(scenario==='run')draft.runNo=2;
 if(scenario==='badStatus')draft.ok=false;
 if(scenario==='missing')delete draft.body;
 if(scenario==='journal')draft.readingJournal={ownerId:'B',courseId:'class',runNo:1};
 const start=JSON.stringify(draft);
 const calls=[];
 const world={process:{env:process.env},generation:1,prefix:'fake',window:{Reading67Access:{headers:{fixture:'one'}}},pending:false,processing:false,hit:0,flush:async()=>{},pendingSubmission:()=>false,draftNotice:()=>false,
 request:async(path,o,repeat)=>{
   calls.push(path);assert.equal(o.cache,'no-store');assert.equal(repeat,false);
   if(path==='fake/lesson')return lesson;
   if(scenario==='error')throw Error('offline');
   if(scenario==='switched')world.window.Reading67Access.headers.fixture='two';
   if(scenario==='edited')c.state.answers.a='later';
   if(scenario==='expired')world.generation++;
   if(scenario==='peer')c.serverClient.peerReceived=()=>true;
   return draft;
 }};
 const head=pre(web,"(function")+part(web,'async function submitReviewed','const command');
 vm.runInNewContext(head+'hit++;}',world);
 if(scenario==='ok'){await world.submitReviewed(permit.valid,permit.verify);assert.equal(world.hit,1);}
 else {await assert.rejects(world.submitReviewed(permit.valid,permit.verify),e=>e.code==='REVIEW_CHANGED');assert.equal(world.hit,0);}
 assert.equal(JSON.stringify(draft),start);assert.deepEqual(calls,['fake/lesson','fake/draft']);
 });
}

test('reject missing approval, lesson, identity, content or draft without throwing',()=>{
 const c=env(),now=c.reviewContext();
 const lesson={ok:true,identity:{...c.serverClient.identity},content:{...c.content}},draft={ok:true,runNo:1,revision:2,body:{answers:{...c.state.answers}}};
 for(const l of [null,{...lesson,ok:false},{...lesson,identity:null},{...lesson,content:null}])
  assert.equal(c.matchesReviewDraft(now,l,draft),false);
 assert.equal(c.matchesReviewDraft(now,lesson,null),false);
 assert.equal(c.matchesReviewDraft(now,lesson,draft),true);
});
