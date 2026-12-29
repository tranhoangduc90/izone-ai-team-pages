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
       await model.duringRead?.();
       assert.equal(searchParams.get('requestId'),model.sent.requestId);
       assert.equal(opts.cache,'no-store');
       return Response.json({ok:true,receipt:model.receipt||null});
     }
     if(pathname==='/api/attempts/test')return Response.json({ok:true,attemptId:'test',runNo:2,draftRevision:9,status:'queued',...model.attempt});
     throw Error('Unexpected request '+pathname);
   };
   vm.runInNewContext(source,{process:{env:{__STRYKER_ACTIVE_MUTANT__:process.env.__STRYKER_ACTIVE_MUTANT__}},window,localStorage,fetch,crypto:webcrypto,document:{},location:new URL('https://example.invalid/'),URL,URLSearchParams,AbortSignal,AbortController,CustomEvent,clearTimeout,setTimeout,console});
   const client=window.ReadingServerClient;
   const loaded=await client.initialize();
   assert.equal(loaded.draft.body.answers.a,'keep');
   return client;
 }
 return {model,requests,start,db};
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
function controls({materials=true,pending=true,teacher=false,result=null,stale=false,fail=false}={}){
 const button={dataset:stale?{receipt:'pending'}:{},textContent:'Nộp bài',disabled:false,isConnected:true,setAttribute(){},removeAttribute(){}};
 const events=[];
 button.getAttribute=()=>null;
 const ctx={window:{},content:{code:'mock-rh10',version:'mock-v1',targets:[{id:'k'}]},modal:{open:false},toast:text=>assert.fail(String(text)),updateProgressLabel(){},serverMode:true,localDemo:false,homeworkDemo:false,teacher,state:{status:'draft',answers:{k:'B'}},gradeSending:false,gradeAttemptId:null,
   serverClient:{pendingSubmission:()=>pending,async checkSubmission(){events.push('read');if(fail)throw Error();if(result)pending=false;return result;},
    async flush(){events.push('flush')},async submit(){events.push('send');throw {code:'SUBMIT_UNKNOWN'}}},
   document:{body:{hasAttribute:k=>materials&&k==='data-receipt-tabs'},querySelector:()=>button},closeModal(){},showModal:(title,body)=>events.push(title+body),
   writable:()=>true,completed:()=>10,minimumRequired:()=>1,butterflies:()=>null,useGradeDialog:()=>false,
   trackServerAttempt:a=>events.push(a.attemptId),e:x=>x};
 const clientSource=source;
 const guard=clientSource.slice(clientSource.indexOf('async function submitReviewed('),clientSource.indexOf('async function submit(valid,verify)'));
 assert.match(guard,/return submit\(valid,verify\)/);
 Object.assign(ctx.serverClient,{
   identity:{ownerId:'mock-learner',courseId:'mock-course'},revision:2,runNo:1,
   state:{status:'saved',conflict:false},
   submitReviewed:vm.runInNewContext('('+guard+')',{submit:(valid,verify)=>{
     assert.equal(valid(),true);
     assert.equal(verify,undefined);
     return ctx.serverClient.submit();
   }})
 });
 vm.runInNewContext(screen.slice(screen.indexOf('let latestServerAttempt='),screen.indexOf('let historyChoice='))+
   screen.slice(screen.indexOf('function materialsReceiptView('),screen.indexOf('function materialsAttemptText('))+
   screen.slice(screen.indexOf('function receiptPending()'),screen.indexOf('function trackServerAttempt(')),ctx);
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

test('A non-Materials lesson still submits once without the receipt view',async()=>{
 const normal=controls({pending:false,materials:false});
 normal.ctx.serverClient.submit=async()=>{normal.events.push('send');return {attemptId:'accepted'}};
 await normal.ctx.serverGrade();
 assert.deepEqual(normal.events,['flush','send','accepted']);
 assert.equal(normal.button.dataset.submitting,undefined);
});

test('A removed marker requires its exact verified receipt in B',async()=>{
 const {model,requests,start}=setup();
 const b=await start();
 const key='reading67-submit-pending:'+JSON.stringify(['A','one','lesson',1,2])+':id';
 model.sent={requestId:'id',revision:9};
 const oldValue=JSON.stringify({...model.sent,runNo:2});
 for(const bad of [null,'{','{}','[]',JSON.stringify({...model.sent,runNo:3}),JSON.stringify({requestId:'id',revision:0,runNo:2})]){
   assert.equal(b.observeSubmission({key,newValue:bad}),false);
 }
 for(const name of [null,'','wrong',key+'2',key.replace('one','two'),key.replace('"A"','"B"')]){
   assert.equal(b.observeSubmission({key:name,newValue:oldValue}),false);
 }
 assert.equal(b.pendingSubmission(),null);
 assert.equal(b.observeSubmission({key,newValue:oldValue}),true);
 assert.equal(b.observeSubmission({key,oldValue,newValue:null}),true);
 const good={...model.sent,runNo:2,attemptId:'test',draftRevision:9};
 for(const receipt of [null,{...good,requestId:'bad'},{...good,runNo:1},{...good,revision:8},{...good,draftRevision:19}]){
   model.receipt=receipt;
   assert.equal(await b.checkSubmission(),null);
   assert.equal(b.peerReceived(),false);
   assert.equal(b.pendingSubmission().requestId,'id');
   await assert.rejects(b.submit(),{code:'SUBMIT_UNKNOWN'});
 }
 model.receipt=good;
 assert.equal((await b.checkSubmission()).fromPeer,true);
 assert.equal(b.peerReceived(),true);
 assert.equal(b.pendingSubmission(),null);
 assert.equal(b.observeSubmission({key,oldValue,newValue:null}),false);
 assert.equal(requests.some(([m])=>m!=='GET'),false);
});
test('B keeps the draft and can open history only after confirmation',async()=>{
 const {button,ctx,events}=controls({pending:false});
 ctx.serverClient.peerReceived=()=>true;
 ctx.historyModal=()=>events.push('history');
 ctx.receiptControl();
 assert.equal(button.textContent,'Xem Lịch sử');
 assert.equal(button.dataset.receipt,'received');
 await ctx.serverGrade();
 assert.deepEqual(events,['history']);
});

test('Only the two opted-in entries can refresh a pending receipt from another tab',async()=>{
 const init=screen.slice(screen.indexOf('function syncSubmissionNotice('),screen.indexOf('function receiptPending('));
 for(const opts of [{},{serverMode:false},{localDemo:true},{homeworkDemo:true},{opt:false},{allowed:false}]){
   const handlers={},calls=[];
   const on=(k,f)=>{handlers[k]=f;};
   const ctx={state:{},serverMode:true,localDemo:false,homeworkDemo:false,gradeSending:false,
      document:{body:{hasAttribute:k=>k==='data-receipt-tabs'&&opts.opt!==false},addEventListener:on,querySelector:k=>k},
      window:{addEventListener:on},writable:()=>opts.allowed!==false,receiptPending:()=>true,
      serverClient:{observeSubmission:e=>e.key==='matching'},receiptControl:()=>calls.push('refresh'),
      checkGradeReceipt:(el,bg)=>calls.push([el,bg]),...opts};
   vm.runInNewContext(init,ctx);
   const fire=(type,values={})=>handlers[type]?.({type,...values});
   fire('storage',{key:'different',newValue:null});
   ctx.document.hidden=true;fire('visibilitychange');
   assert.deepEqual(calls,[]);
   fire('storage',{key:'matching',newValue:'draft'});
   fire('focus');fire('pageshow');
   ctx.document.hidden=false;fire('visibilitychange');
   fire('storage',{key:'matching',newValue:null});
   assert.deepEqual(calls,Object.keys(opts).length?[]:['refresh','refresh','refresh','refresh','refresh',['#grade-button',true]]);
 }
});

test('Late read after teacher, run, identity or local operation changed never confirms',async()=>{
 for(const kind of ['teacher','run','identity','operation','same-key-change','removed','replacement']){
  const {model,start,db}=setup();
  const b=await start(),key='reading67-submit-pending:'+JSON.stringify(['A','one','lesson',1,2])+':id';
  model.sent={requestId:'id',revision:1};
  const newValue=JSON.stringify({...model.sent,runNo:2});
  model.receipt={...model.sent,runNo:2,attemptId:'test',draftRevision:9};
  if(kind==='removed'||kind==='run'||kind==='identity'){
   db.set(key,newValue);
  }else{
   assert.equal(b.observeSubmission({key,newValue}),true);
  }
  model.duringRead=async()=>{
   if(kind==='run'){model.runNo=3;await b.getDraft();}
   if(kind==='identity')b.identity.ownerId='B';
   if(kind==='teacher')b.access.teacher=true;
   if(kind==='operation')b.observeSubmission({key:key+'2',newValue:JSON.stringify({requestId:'id2',revision:1,runNo:2})});
   if(kind==='same-key-change')b.observeSubmission({key,newValue:JSON.stringify({requestId:'id',revision:2,runNo:2})});
   if(kind==='removed')db.delete(key);
   if(kind==='replacement')db.set(key,JSON.stringify({requestId:'id',revision:10,runNo:2}));
  };
  assert.equal(await b.checkSubmission(),null,kind);
  assert.equal(b.peerReceived(),false);
  if(kind==='teacher')assert.equal(b.observeSubmission({key,newValue}),false);
 }
});
test('Old scope and malformed events never become the current receipt',async()=>{
 const {model,start}=setup(),b=await start();
 const key='reading67-submit-pending:'+JSON.stringify(['A','one','lesson',1,2])+':id';
 const newValue=JSON.stringify({requestId:'id',revision:1,runNo:2});
 assert.equal(b.observeSubmission({key,newValue:'null'}),false);
 assert.equal(b.observeSubmission({key,newValue:'not json'}),false);
 assert.equal(b.observeSubmission({key,newValue}),true);
 b.identity.ownerId='B';
 assert.equal(b.pendingSubmission(),null);
 b.identity.ownerId='A';
 b.access.teacher=true;
 assert.equal(b.observeSubmission({key,newValue}),false);
});

test('No event adoption before init, after revocation or with broken data',()=>{
 const window={READING67_API_BASE:"/api"};
 const ctx={window,document:{},URL,URLSearchParams,location:new URL('https://example.invalid/'),process:{env:{__STRYKER_ACTIVE_MUTANT__:process.env.__STRYKER_ACTIVE_MUTANT__}}};
 const marker='window.ReadingServerClient';
 assert.ok(source.includes(marker));
 vm.runInNewContext(source.replace(marker,`
   window.probe=(i,c,b)=>{identity=i;content=c;blocked=b;runNo=2;};
   window.activePeer=activePeer;
   `+marker),ctx);
 const {probe,activePeer,ReadingServerClient:{observeSubmission}}=window;
 const user={ownerId:'A',courseId:'one'},lesson={code:'lesson',version:1};
 const op={key:'reading67-submit-pending:'+JSON.stringify(['A','one','lesson',1,2])+':id',newValue:JSON.stringify({requestId:'id',revision:9,runNo:2})};
 for(const args of [[null,lesson,false],[user,null,false],[user,lesson,true]]){
   probe(...args);
   assert.equal(observeSubmission(op),false);
 }
 probe(user,lesson,false);
 assert.equal(observeSubmission(op),true);
 assert.equal(activePeer().op.requestId,'id');
 assert.equal(observeSubmission({...op,newValue:'bad'}),false);
});

test('Returning from History restores the draft only in the same tab scope',()=>{
 const ctx={document:{body:{hasAttribute:name=>name==='data-receipt-tabs'}},teacher:false,
  serverClient:{state:{},identity:{ownerId:'B',courseId:'one'},runNo:2,peerReceived:()=>true,stopPoll(){ctx.stops++}},
  stops:0,render(){ctx.renders++},renders:0,scenario:'current',latestServerAttempt:{},
  state:{status:'draft',answers:{q:'B draft'}},content:{version:'draft'}};
 const start=screen.indexOf('let peerDraft=');
 vm.runInNewContext(screen.slice(start,screen.indexOf('\n}',screen.indexOf('function returnToPeerDraft()',start))+2),ctx);
 const active=ctx.serverClient;
 const saved=ctx.state;
 ctx.state=null;ctx.rememberPeerDraft();ctx.state=saved;
 for(const [obj,key,value] of [[active.identity,'ownerId',''],[active.identity,'courseId',''],[active,'runNo',0],[ctx,'serverClient',undefined]]){
  const original=obj[key];obj[key]=value;
  assert.equal(ctx.returnToPeerDraft(),false,key);obj[key]=original;
 }
 active.peerReceived=undefined;
 active.pendingSubmission=()=>({requestId:'id'});
 assert.equal(ctx.returnToPeerDraft(),true);
 active.pendingSubmission=()=>{throw Error('invalid')};
 assert.equal(ctx.returnToPeerDraft(),false);
 active.pendingSubmission=undefined;
 assert.equal(ctx.returnToPeerDraft(),false);
 active.peerReceived=()=>true;
 active.state=undefined;assert.equal(ctx.returnToPeerDraft(),true);active.state={};
 ctx.state={status:'waiting'};assert.equal(ctx.returnToPeerDraft(),false);ctx.state=saved;
 assert.equal(ctx.returnToPeerDraft(),true);
 assert.equal(ctx.renders,0);
 ctx.rememberPeerDraft();
 ctx.state={status:'waiting',answers:{q:'A submitted'}};ctx.content={version:'snapshot'};
 ctx.rememberPeerDraft();
 const c=ctx.serverClient;
 for(const [obj,k,v] of [[ctx,'teacher',true],[c.state,'accessRevoked',true],[c,'runNo',3],[c.identity,'ownerId','C'],[c.identity,'courseId','two'],[c,'peerReceived',()=>false]]){
  const old=obj[k];obj[k]=v;
  assert.equal(ctx.returnToPeerDraft(),false,k);obj[k]=old;
 }
 assert.equal(ctx.state.answers.q,'A submitted');
 assert.equal(ctx.returnToPeerDraft(),true);
 assert.equal(ctx.content.version,'draft');assert.equal(ctx.state.answers.q,'B draft');
 assert.equal(ctx.scenario,"current");assert.equal(ctx.stops,1);assert.equal(ctx.renders,1);
});
