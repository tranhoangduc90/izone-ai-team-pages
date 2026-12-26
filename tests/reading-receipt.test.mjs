import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
const source=readFileSync(new URL('../reading-skills67/web-client.js',import.meta.url),'utf8');
function setup(){
 const db=new Map(),requests=[];
 const localStorage={get length(){return db.size},key:i=>[...db.keys()][i],getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
 const model={ownerId:'A',courseId:'one',code:'lesson',version:1,runNo:2,revision:9};
 async function start(){
   const window={READING67_API_BASE:'/api',Reading67Access:{open:async()=>({config:{}})},dispatchEvent(){}};
   const fetch=async (url,opts)=>{
     const {pathname,searchParams}=new URL(url,'https://example.invalid');
     requests.push([opts.method||'GET',pathname]);
     if(pathname==='/api/lesson')return Response.json({identity:{ownerId:model.ownerId,courseId:model.courseId},content:{code:model.code,version:model.version}});
     if(pathname==='/api/draft')return Response.json({body:{answers:{a:'keep'}},revision:model.revision,runNo:model.runNo});
     if(pathname==='/api/attempts')return Response.json({attempts:[]});
     if(pathname==='/api/submit'){
       model.sent=JSON.parse(opts.body);
       if(model.reject)return Response.json({error:'PRACTICE_NOT_ACCEPTED'},{status:422});
       throw TypeError('offline');
     }
     if(pathname==='/api/submit-receipt'){
       assert.equal(searchParams.get('requestId'),model.sent.requestId);
       assert.equal(opts.cache,'no-store');
       return Response.json({ok:true,receipt:model.receipt||null});
     }
     if(pathname==='/api/attempts/test')return Response.json({ok:true,attemptId:'test',runNo:2,draftRevision:9,status:'queued',...model.attempt});
     throw Error('Unexpected request '+pathname);
   };
   vm.runInNewContext(source,{window,localStorage,fetch,crypto:webcrypto,document:{},location:new URL('https://example.invalid/'),URL,URLSearchParams,AbortSignal,AbortController,CustomEvent,clearTimeout,setTimeout,console});
   const client=window.ReadingServerClient;
   const loaded=await client.initialize();
   assert.equal(loaded.draft.body.answers.a,'keep');
   return client;
 }
 return {model,requests,start};
}
for(const committed of [false,true])test('Only GET after lost acknowledgement, committed='+committed,async()=>{
 const {model,requests,start}=setup();
 const a=await start();
 await assert.rejects(a.submit(),{code:'SUBMIT_UNKNOWN'});
 const b=await start();
 assert.equal(b.pendingSubmission().requestId,model.sent.requestId);
 assert.equal(await b.checkSubmission(),null);
 if(committed){
   const good={...model.sent,runNo:2,attemptId:'test',draftRevision:9};
   for(const override of [{requestId:'wrong'},{revision:8},{runNo:3},{attemptId:''},{draftRevision:10}]) {
     model.receipt={...good,...override};
     assert.equal(await b.checkSubmission(),null);
     assert.ok(b.pendingSubmission());
   }
   model.receipt=good;
   assert.equal((await b.checkSubmission()).unchanged,true);
   assert.equal(b.pendingSubmission(),null);
 }else{
   assert.equal(await b.checkSubmission(),null);
   assert.ok(b.pendingSubmission());
 }
 assert.deepEqual(requests.filter(([m])=>m!=='GET'),[['POST','/api/submit']]);
});
test('A different owner, class, lesson, version or run never takes the pending request',async()=>{
 const {model,requests,start}=setup();
 await assert.rejects((await start()).submit(),{code:'SUBMIT_UNKNOWN'});
 for(const patch of [{ownerId:'B'},{courseId:'two'},{code:'lesson2'},{version:2},{runNo:3}]){
   const before={...model};Object.assign(model,patch);
   const c=await start();assert.equal(c.pendingSubmission(),null);
   Object.assign(model,before);
 }
 model.revision=10;
 model.receipt={...model.sent,runNo:2,attemptId:'test',draftRevision:9};
 const c=await start();
 assert.equal((await c.checkSubmission()).unchanged,false);
 assert.equal(c.revision,10);
 assert.equal(requests.filter(([m])=>m==='POST').length,1);
});
test('Explicit prerequisite rejection is not an unknown receipt',async()=>{
 const {model,start}=setup();model.reject=true;
 const c=await start();await assert.rejects(c.submit(),{code:'PRACTICE_NOT_ACCEPTED'});
 assert.equal(c.pendingSubmission(),null);
});

const screen=readFileSync(new URL('../reading-skills67/prototype.js',import.meta.url),'utf8');
function controls({pending=true,teacher=false,result=null,stale=false,fail=false}={}){
 const button={dataset:stale?{receipt:'pending'}:{},textContent:'Nộp bài',disabled:false,isConnected:true,setAttribute(){},removeAttribute(){}};
 const events=[];
 const ctx={updateProgressLabel(){},serverMode:true,teacher,state:{status:'draft'},gradeSending:false,gradeAttemptId:null,
   serverClient:{pendingSubmission:()=>pending,async checkSubmission(){events.push('read');if(fail)throw Error();if(result)pending=false;return result;},
    async flush(){events.push('flush')},async submit(){events.push('send');throw {code:'SUBMIT_UNKNOWN'}}},
   document:{querySelector:()=>button},closeModal(){},showModal:(title,body)=>events.push(title+body),
   writable:()=>true,completed:()=>10,minimumRequired:()=>1,butterflies:()=>null,useGradeDialog:()=>false,
   trackServerAttempt:a=>events.push(a.attemptId),e:x=>x};
 vm.runInNewContext(screen.slice(screen.indexOf('function receiptPending()'),screen.indexOf('function trackServerAttempt(')),ctx);
 ctx.receiptControl();
 return {button,ctx,events};
}
test('Checking from the draft never calls save or submit even when the receipt remains absent',async()=>{
 for(const fail of [false,true]){
  const {button,ctx,events}=controls({fail});
  assert.equal(button.textContent,'Kiểm tra biên nhận');
  await Promise.all([ctx.serverGrade(),ctx.serverGrade()]);
  assert.equal(events.length,2);assert.equal(events[0],'read');
  assert.match(events[1],/liên hệ giáo viên/);
  assert.equal(button.disabled,false);
 }
});
test('Stale check action never becomes a submit and teachers cannot check',async()=>{
 const stale=controls({stale:true,pending:false});await stale.ctx.serverGrade();
 assert.equal(stale.events[0],'read');assert.equal(stale.events.length,2);assert.match(stale.events[1],/Lịch sử/);
 const teacher=controls({teacher:true});await teacher.ctx.serverGrade();assert.deepEqual(teacher.events,[]);
});
test('Open only a confirmed unchanged attempt, preserve subsequent edits',async()=>{
 for(const unchanged of [true,false]){
  const {ctx,events}=controls({result:{unchanged,attempt:{attemptId:'same'}}});
  await ctx.serverGrade();
  assert.equal(events.length,2);assert.equal(events[0],'read');
  if(unchanged)assert.equal(events[1],'same');else assert.match(events[1],/giữ riêng/);
 }
});

test('An available draft still submits once, while a missing button cannot bypass a pending receipt',async()=>{
 const normal=controls({pending:false});
 normal.ctx.serverClient.submit=async()=>{normal.events.push('send');return {attemptId:'accepted'}};
 await normal.ctx.serverGrade();
 assert.deepEqual(normal.events,['flush','send','accepted']);
 const other=controls();other.ctx.document.querySelector=()=>null;
 await other.ctx.serverGrade();
 assert.deepEqual(other.events,['read']);
});
