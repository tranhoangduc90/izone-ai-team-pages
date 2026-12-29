import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
const source=readFileSync(new URL('../reading-skills67/web-client.js',import.meta.url),'utf8');
function setup(){
 const db=new Map(),requests=[],events=[];
 const record=(key,newValue)=>{const oldValue=db.get(key)??null;
   if(newValue===null)db.delete(key);else db.set(key,newValue);
   if(key.startsWith('reading67-submit-pending:')&&newValue!==oldValue)events.push({key,newValue,oldValue});
 };
 const localStorage={get length(){return db.size},key:i=>[...db.keys()][i],getItem:k=>db.get(k)??null,setItem:record,removeItem:k=>record(k,null)};
 const model={ownerId:'A',courseId:'one',code:'lesson',version:1,runNo:2,revision:9};
 const conflict=(change={})=>Response.json({error:'DRAFT_REVISION_CONFLICT',details:{serverRevision:model.revision},...change},{status:409});
 async function start(enabled=true){
   const window={READING67_API_BASE:'/api',Reading67Access:{open:async()=>({config:{}})},dispatchEvent(){}};
   const fetch=async (url,opts)=>{
     const {pathname,searchParams}=new URL(url,'https://example.invalid');
     requests.push([opts.method||'GET',pathname]);
     if(pathname==='/api/lesson')return Response.json({identity:{ownerId:model.ownerId,courseId:model.courseId},content:{code:model.code,version:model.version}});
     if(pathname==='/api/draft'&&opts.method==='PUT'){
       const item=JSON.parse(opts.body);
       await model.duringPut?.();
       if(item.baseRevision!==model.revision)return conflict(model.failedPut);
       model.revision++;model.body=item.body;return Response.json({revision:model.revision,runNo:model.runNo});
     }
     if(pathname==='/api/draft')return Response.json({body:model.body||{answers:{a:'keep'}},revision:model.revision,runNo:model.runNo});
     if(pathname==='/api/attempts')return Response.json({attempts:[]});
     if(pathname==='/api/submit'){
       model.sent=JSON.parse(opts.body);
       await model.during?.();
       if(model.drop)throw TypeError('offline');
       return conflict(model.fail);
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
   vm.runInNewContext(source,{process:{env:{__STRYKER_ACTIVE_MUTANT__:process.env.__STRYKER_ACTIVE_MUTANT__}},window,localStorage,fetch,crypto:webcrypto,document:{body:{hasAttribute:k=>enabled&&k==='data-receipt-tabs'}},TextEncoder,structuredClone,location:new URL('https://example.invalid/'),URL,URLSearchParams,AbortSignal,AbortController,CustomEvent,clearTimeout,setTimeout,console});
   const client=window.ReadingServerClient;
   const loaded=await client.initialize();
   client.loaded=loaded.draft.body.answers.a;
   return client;
 }
 const posts=()=>requests.filter(([m])=>m==='POST').length;
 const puts=()=>requests.filter(([m])=>m==='PUT').length;
 const change=async client=>{client.schedule({answers:{a:'newer'}});await client.flush();};
 return {model,requests,start,db,events,posts,puts,change};
}
const conflict='DRAFT_REVISION_CONFLICT';
const unknown='SUBMIT_UNKNOWN';
const check='CHECK_DRAFT';
test('Cùng nháp trước nộp, B lưu trước. Chỉ A bị từ chối, B phải rà lại. Gõ ở A không thể ghi đè B',async()=>{
 const {model,events,start,posts,puts,change,db}=setup(),a=await start(),b=await start(),c=await start();
 await change(b);
 assert.equal(model.revision,10);assert.equal(b.draftNotice(),'');
 await assert.rejects(a.submit(),{status:409,code:conflict});
 assert.equal(events.length,3);
 const [added,marked,removed]=events;
 const original=JSON.parse(added.newValue);
 assert.match(original.instance,/^[0-9a-f-]{36}$/);
 assert.deepEqual(JSON.parse(removed.oldValue),{
   requestId:model.sent.requestId,revision:9,runNo:2,instance:original.instance,
   scope:JSON.stringify(['A','one','lesson',1,2]),status:'refused',httpStatus:409,errorCode:conflict,serverRevision:10
 });
 assert.equal(a.draftNotice(),'older');assert.equal(a.pendingSubmission(),null);
 assert.equal(a.acknowledgeDraft(),undefined);assert.equal(a.draftNotice(),'older');
 for(const client of [b,c]){
   assert.equal(client.observeSubmission(added),true);
   assert.equal(client.pendingSubmission().requestId,model.sent.requestId);
   assert.equal(client.observeSubmission(marked),false);
   assert.equal(client.observeSubmission(removed),true);
   assert.equal(client.observeSubmission(removed),false);assert.equal(client.peerReceived(),false);
   assert.equal(client.pendingSubmission(),null);assert.equal(await client.checkSubmission(),null);
 }
 assert.equal(c.draftNotice(),'older');assert.equal(b.draftNotice(),'review');
 for(const client of [a,b,c])await assert.rejects(client.submit(),{code:check});
 b.acknowledgeDraft();assert.equal(b.draftNotice(),'');assert.equal(posts(),1);
 b.schedule({answers:{a:'unsent-B'}});
 a.schedule({answers:{a:'local-A'}});
 await assert.rejects(a.flush(),{code:conflict});
 assert.equal(puts(),1);
 const copies=[...db].filter(([k])=>k.startsWith('reading67-web-backup:A:lesson:1:writer:'));
 assert.equal(copies.length,2);
 assert.deepEqual(copies.map(([,v])=>JSON.parse(v).body.answers.a).sort(),['local-A','unsent-B']);
 await b.flush();assert.equal(puts(),2);assert.equal(model.body.answers.a,'unsent-B');
 for(let i=0;i<2;i++){const r=await start();assert.equal(r.loaded,'unsent-B');assert.equal(r.draftNotice(),'');assert.equal(r.pendingSubmission(),null);}
 assert.equal(posts(),1);
});
for(const reason of ['offline','other','reused','no details','old','equal','type','fraction','large','generation','edit','marker','command','owner','teacher','changed run','status','newer edit'])test('Không xác nhận từ chối nếu '+reason,async()=>{
 const {model,events,start,posts,change,db}=setup(),a=await start(),b=await start();
 await change(b);
 model.during=async()=>{
   if(reason==='offline')model.drop=true;
   if(reason==='other')model.fail={error:'OTHER'};
   if(reason==='reused')model.fail={error:'REQUEST_ID_REUSED'};
   if(reason==='no details')model.fail={details:null};
   const versions={old:8,equal:9,type:'10',fraction:9.1,large:Number.MAX_SAFE_INTEGER+1};
   if(reason in versions)model.fail={details:{serverRevision:versions[reason]}};
   if(reason==='generation')a.stopPoll();
   if(reason==='owner')a.identity.ownerId='different';
   if(reason==='teacher')a.access.teacher=true;
   if(reason==='status')a.state.status='error';
   if(reason==='edit'){a.schedule({answers:{a:'typed-A'}});a.state.status='saved';}
   if(reason==='marker')db.set(events[0].key,JSON.stringify({...JSON.parse(events[0].newValue),revision:10}));
   if(reason==='command')db.set([...db.keys()].find(k=>k.endsWith(':submit')),JSON.stringify({revision:9,requestId:'other'}));
   if(reason==='changed run'){model.runNo++;await a.getDraft();}
   if(reason==='newer edit')await a.getDraft();
 };
 await assert.rejects(a.submit(),{code:unknown});
 assert.equal(posts(),1);assert.equal(events.length,1);assert.equal(a.draftNotice(),'');
 // Ignore the old event if the slot now identifies a newer revision.
 assert.equal(b.observeSubmission(events[0]),reason!=='marker');
 assert.equal(b.pendingSubmission().requestId,model.sent.requestId);
 assert.equal(b.pendingSubmission().revision,reason==='marker'?10:9);
 assert.equal(db.get(events[0].key),JSON.stringify(b.pendingSubmission()));
 assert.equal(b.draftNotice(),'');assert.equal(b.peerReceived(),false);
 await assert.rejects(b.submit(),{code:unknown});assert.equal(posts(),1);
 if(reason==='edit')await assert.rejects(a.flush(),{code:conflict});
});
for(const mismatch of ['no operation','revision','id','wrong error','equal','fraction','generation','restored','not removed','off','confirmed'])test('B không mở khóa nếu sự kiện không khớp '+mismatch,async()=>{
 const {start,events,change,db,model}=setup(),a=await start(),b=await start(mismatch!=='off');
 await change(b);await assert.rejects(a.submit(),{code:conflict});
 const [first,,removed]=events;
 const v=JSON.parse(removed.oldValue),e={...removed};
 if(mismatch==='no operation')delete v.instance;
 else assert.equal(b.observeSubmission(first),true);
 if(mismatch==='revision')v.revision=8;
 if(mismatch==='id'){v.requestId='other';e.key=e.key.replace(model.sent.requestId,'other');}
 if(mismatch==='wrong error')v.errorCode='OTHER';
 if(mismatch==='equal')v.serverRevision=v.revision;
 if(mismatch==='fraction')v.serverRevision=10.1;
 if(mismatch==='generation')b.stopPoll();
 if(mismatch==='restored')db.set(first.key,first.newValue);
 if(mismatch==='not removed')e.newValue=e.oldValue;
 if(mismatch==='confirmed'){
   model.receipt={...model.sent,runNo:2,draftRevision:9,attemptId:'test'};
   assert.ok((await b.checkSubmission()).fromPeer);
 }
 e.oldValue=JSON.stringify(v);
 assert.equal(b.observeSubmission(e),false);assert.equal(b.draftNotice(),'');
 if(mismatch==='confirmed')assert.equal(b.peerReceived(),true);
 else if(mismatch!=='no operation')assert.ok(b.pendingSubmission());
});
test('Lỗi lưu trước nộp không có POST. Vẫn chặn ghi bản cũ, bảo toàn dữ liệu khi vào lại',async()=>{
 const {start,model,change,posts,puts,db}=setup(),a=await start(),b=await start();
 await change(b);a.schedule({answers:{a:'old'}});await assert.rejects(a.submit(),{code:conflict});
 assert.equal(a.draftNotice(),'older');assert.equal(b.draftNotice(),'');
 assert.equal(posts(),0);assert.equal(puts(),2);assert.equal(model.body.answers.a,'newer');
 const [[,raw]]=[...db].filter(([k])=>k.startsWith('reading67-web-backup:A:lesson:1:writer:'));
 assert.equal(JSON.parse(raw).body.answers.a,'old');
 const reopened=await start();assert.equal(reopened.loaded,'newer');assert.equal(reopened.pendingSubmission(),null);
});
test('Cùng 409 trên đường cũ không có thông báo hai thẻ',async()=>{
 const {start,change,posts}=setup(),a=await start(false),b=await start();
 await change(b);await assert.rejects(a.submit(),{code:conflict});
 assert.equal(a.draftNotice(),'');assert.equal(a.pendingSubmission(),null);assert.equal(posts(),1);
});

for(const mode of ['only removal','stored terminal','write and remove'])test('Từ chối đúng một lần khi chỉ thấy '+mode,async()=>{
 const {start,events,change,db,posts}=setup(),a=await start(),b=await start();
 await change(b);await assert.rejects(a.submit(),{code:conflict});
 const [added,marked,removed]=events;
 if(mode==='only removal')assert.equal(b.observeSubmission(removed),true);
 else{
   db.set(marked.key,marked.newValue);
   if(mode==='write and remove')assert.equal(b.observeSubmission(marked),true);
   assert.equal(b.pendingSubmission(),null);
   db.delete(removed.key);
 }
 assert.equal(b.draftNotice(),'review');assert.equal(b.peerReceived(),false);
 for(const event of [removed,added,marked,removed])assert.equal(b.observeSubmission(event),false);
 await assert.rejects(b.submit(),{code:check});b.acknowledgeDraft();
 assert.equal(b.pendingSubmission(),null);assert.equal(b.draftNotice(),'');
 assert.equal(b.observeSubmission(removed),false);assert.equal(b.draftNotice(),'');assert.equal(posts(),1);
});
