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
 const model={ownerId:'A',courseId:'one',code:'lesson',version:1,runNo:2,revision:9,type:'matching_people'};
 const conflict=(change={})=>Response.json({error:'DRAFT_REVISION_CONFLICT',details:{serverRevision:model.revision},...change},{status:409});
 async function start(enabled=true){
   const window={READING67_API_BASE:'/api',Reading67Access:{open:async()=>({config:{}})},dispatchEvent(){}};
   const fetch=async (url,opts)=>{
     const {pathname,searchParams}=new URL(url,'https://example.invalid');
     requests.push([opts.method||'GET',pathname]);
     if(pathname==='/api/lesson')return Response.json({identity:{ownerId:model.ownerId,courseId:model.courseId},storageVersion:model.storageVersion,content:{code:model.code,type:model.type,version:model.version}});
     if(pathname==='/api/draft'&&opts.method==='PUT'){
       const item=JSON.parse(opts.body);
       await model.duringPut?.();
       if(item.baseRevision!==model.revision)return conflict(model.failedPut);
       if(model.freeze)return Response.json({error:'LAB_UNAVAILABLE'},{status:503});
       model.revision++;model.body=item.body;await model.afterWrite?.();return Response.json({revision:model.revision,runNo:model.runNo});
     }
     if(pathname==='/api/draft')return Response.json({body:model.body||{answers:{a:'keep'}},revision:model.revision,runNo:model.runNo});
     if(pathname==='/api/attempts')return Response.json({attempts:[]});
     if(pathname==='/api/submit'){
       model.sent=JSON.parse(opts.body);
       await model.during?.();
       if(model.drop)throw TypeError('offline');
       if(model.reply===202)return Response.json({attemptId:'test',draftRevision:9,runNo:2,status:'queued',...model.replyChanges},{status:202});
       if(model.reply&&model.reply!==409)return Response.json({error:model.reply===422?'BELOW_COMPLETION_THRESHOLD':'REJECTED'},{status:model.reply});
       return conflict(model.fail);
     }
     if(pathname==='/api/submit-receipt'){
       await model.duringRead?.();
       assert.equal(searchParams.get('requestId'),model.sent.requestId);
       assert.equal(opts.cache,'no-store');assert.deepEqual([...searchParams.keys()].sort(),['requestId','revision','runNo']);
       return Response.json({ok:true,receipt:model.receipt||null});
     }
     if(pathname==='/api/attempts/test'){await model.duringDetail?.();return Response.json({ok:true,attemptId:'test',runNo:2,draftRevision:9,status:'queued',...model.attempt});}
     throw Error('Unexpected request '+pathname);
   };
   vm.runInNewContext(source,{process:{env:{__STRYKER_ACTIVE_MUTANT__:process.env.__STRYKER_ACTIVE_MUTANT__}},window,localStorage,fetch,crypto:webcrypto,document:{body:{hasAttribute:k=>enabled&&k==='data-receipt-tabs'}},TextEncoder,structuredClone,location:new URL('https://example.invalid/'),URL,URLSearchParams,AbortSignal,AbortController,CustomEvent,clearTimeout,setTimeout:()=>0,console});
   const client=window.ReadingServerClient;
   const loaded=await client.initialize();
   client.loaded=loaded.draft.body.answers.a;client.didRestore=loaded.restored;
   return client;
 }
 const posts=()=>requests.filter(([m])=>m==='POST').length;
 const puts=()=>requests.filter(([m])=>m==='PUT').length;
 const change=async client=>{client.schedule({answers:{a:'newer'}});await client.flush();};
 return {model,requests,start,db,events,posts,puts,change};
}

// 1. Keep late replies from clearing a different operation.
const conflict='DRAFT_REVISION_CONFLICT';
const unknown='SUBMIT_UNKNOWN';
for(const code of [202,400,401,403,409,422,423])for(const changeType of ['same-id-new-revision','prior-scope','same-id-new-run','new-key'])test(code+' '+changeType,async()=>{
 const {model,db,events,posts,start,change}=setup(),a=await start(),b=await start();
 await change(b);model.reply=code;
 let key,record;
 model.during=async()=>{
  key=events[0].key;const op=JSON.parse(events[0].newValue);
  assert.equal(op.revision,9);assert.equal(model.revision,10);
  if(changeType==='prior-scope')a.identity.courseId='different';
  if(changeType==='same-id-new-revision')op.revision=10;
  if(changeType==='same-id-new-run')op.runNo=3;
  if(changeType==='new-key')db.set([...db.keys()].find(k=>k.endsWith(':submit')),JSON.stringify({revision:10,requestId:'next'}));
  db.set(key,record=JSON.stringify(op));
 };
 let result;try{result=await a.submit();}catch(error){result=error.code;}
 assert.equal(posts(),1);
 assert.equal(db.get(key),record);
 assert.equal(result,unknown);
 assert.equal(a.draftNotice(),'');
});
test('409 lạ giữ nguyên dấu ở cả hai thẻ',async()=>{
 const {model,db,events,posts,start,change}=setup(),a=await start(),b=await start();
 await change(b);
 model.fail={error:'UNKNOWN_CONFLICT'};
 model.during=()=>assert.equal(b.observeSubmission(events[0]),true);
 await assert.rejects(a.submit(),{code:unknown});
 for(const client of [a,b]){
   assert.equal(client.pendingSubmission().requestId,model.sent.requestId);
   assert.equal(await client.checkSubmission(),null);assert.equal(client.draftNotice(),'');
   await assert.rejects(client.submit(),{code:unknown});
 }
 assert.equal(db.get(events[0].key),events[0].newValue);assert.equal(posts(),1);
});
for(const code of [202,400,401,403,422,423])test(code+' unmodified command resolves once',async()=>{
 const {model,posts,db,events,start}=setup(),a=await start();model.reply=code;
 if(code===202)assert.equal((await a.submit()).attemptId,'test');
 else await assert.rejects(a.submit(),{status:code});
 assert.equal(posts(),1);assert.equal(events.length,2);assert.equal(db.get(events[0].key),undefined);
});
for(const reason of ['changed-generation','actual-revision','missing-run','unreadable','already-read'])test('202 '+reason,async()=>{
 const {model,posts,db,events,start}=setup(),a=await start();
 model.reply=202;model.during=()=>{
  if(reason==='changed-generation')a.stopPoll();
  if(reason==='actual-revision')model.replyChanges={draftRevision:7};
  if(reason==='missing-run')model.replyChanges={runNo:undefined};
  if(reason==='unreadable')db.set(events[0].key,'{');
  if(reason==='already-read')db.delete(events[0].key);
 };
 if(reason==='already-read')assert.equal((await a.submit()).attemptId,'test');
 else {await assert.rejects(a.submit(),{code:unknown});assert.ok(db.has(events[0].key));}
 assert.equal(posts(),1);
});
for(const enabled of [true,false])test('same attempt but another snapshot on Materials='+enabled,async()=>{
 const {model,posts,start}=setup(),a=await start(enabled);model.drop=true;
 await assert.rejects(a.submit(),{code:unknown});
 model.receipt={...model.sent,runNo:2,draftRevision:7,attemptId:'test'};
 model.attempt={draftRevision:7};
 const result=await a.checkSubmission();
 assert.equal(!!a.pendingSubmission(),enabled);
 if(enabled)assert.equal(result,null);
 else assert.equal(result.unchanged,false);
 assert.equal(posts(),1);
});

// 2. Separate copies on this device and respect prior data formats.

function drafts(db){
 const rows=[...db].filter(([key])=>key.startsWith('reading67-web-backup:'));
 return rows.map(([key,value])=>{try{return JSON.parse(value)?.body?.answers?.a;}catch{return null;}}).filter(Boolean).sort();
}
for(const type of ['matching_people','matching_information']){
 for(const more of [false,true])test(type+' save while B closes and A edits '+more,async()=>{
   const {model,start,db,puts,posts}=setup();model.type=type;
   const a=await start(),b=await start();
   model.afterWrite=()=>{
     if(more)a.schedule({answers:{a:'A2'}});
     b.schedule({answers:{a:'B1'}});
     model.freeze=true;
   };
   a.schedule({answers:{a:'A1'}});
   if(more)await assert.rejects(a.flush(),{status:503});else await a.flush();
   const c=await start();
   assert.equal(posts(),0);assert.equal(puts(),more?2:1);assert.equal(model.body.answers.a,'A1');
   assert.equal(c.loaded,'A1');assert.equal(c.didRestore,false);
   const rows=drafts(db);
   assert.ok(rows.includes('B1'));
   if(more)assert.ok(rows.includes('A2'));
 });
 for(const change of ['ownerId','courseId','version','runNo','code'])test(type+' separate '+change,async()=>{
   const {model,start,db,puts,posts}=setup();model.type=type;model.storageVersion='shared';
   const orig=model[change],b=await start();
   b.schedule({answers:{a:'B1'}});
   assert.ok(drafts(db).includes('B1'));
   model[change]=typeof orig==='number'?orig+1:orig+'zz';
   const c=await start();
   assert.equal(c.loaded,'keep');assert.equal(c.didRestore,false);assert.equal(puts(),0);assert.equal(posts(),0);
   model[change]=orig;const back=await start();assert.equal(back.loaded,'B1');assert.equal(back.didRestore,true);
   await back.flush();assert.equal(model.body.answers.a,'B1');assert.equal(puts(),1);
   assert.deepEqual(drafts(db),[]);
 });
 test(type+' two different local edits must not be auto-applied',async()=>{
   const {model,start,db,puts,posts}=setup();model.type=type;
   const a=await start(),b=await start();
   a.schedule({answers:{a:'A2'}});b.schedule({answers:{a:'B1'}});
   const c=await start();
   assert.equal(c.didRestore,false);assert.equal(c.loaded,'keep');
   await c.flush();assert.equal(puts(),0);assert.equal(posts(),0);
   assert.deepEqual(drafts(db),['A2','B1']);
 });
 test(type+' new edit of B while C completes restoration',async()=>{
   const {model,start,db,puts,posts}=setup();model.type=type;
   const b=await start();b.schedule({answers:{a:'B1'}});
   const c=await start();assert.equal(c.loaded,'B1');assert.equal(c.didRestore,true);
   model.afterWrite=()=>b.schedule({answers:{a:'B2'}});
   await c.flush();
   assert.deepEqual(drafts(db),['B2']);assert.equal(puts(),1);assert.equal(posts(),0);
 });
 test(type+' single edit is saved once then is no longer offered',async()=>{
   const {model,start,db,puts,posts}=setup();model.type=type;
   const b=await start();b.schedule({answers:{a:'B1'}});
   const c=await start();assert.equal(c.loaded,'B1');assert.equal(c.didRestore,true);
   await c.flush();const d=await start();assert.equal(d.didRestore,false);
   assert.equal(d.loaded,'B1');assert.equal(puts(),1);assert.equal(posts(),0);
   assert.deepEqual(drafts(db),[]);
 });
}
test('legacy missing classroom may not be restored to wrong class',async()=>{
 const {model,start,db,puts}=setup();model.type='matching_information';
 const k='reading67-web-backup:A:lesson:1';
 const raw=JSON.stringify({body:{answers:{a:'private'}},mutationId:'m0',baseRevision:9,runNo:2});
 db.set(k,raw);
 const c=await start();assert.equal(c.didRestore,false);assert.equal(c.loaded,'keep');
 assert.equal(db.get(k),raw);assert.equal(puts(),0);
});
test('legacy current backup with matching class is restored',async()=>{
 const {model,start,db,puts}=setup();model.type='matching_people';
 const k='reading67-web-backup:A:one:lesson:1';
 db.set(k,JSON.stringify({body:{answers:{a:'safe'}},mutationId:'m0',baseRevision:9,runNo:2}));
 const c=await start();assert.equal(c.didRestore,true);assert.equal(c.loaded,'safe');
 await c.flush();assert.equal(db.has(k),false);assert.equal(puts(),1);
});
test('other lessons keep their previous key',async()=>{
 const {start,db,puts}=setup();
 const a=await start(false),k='reading67-web-backup:A:one:lesson:1';
 a.schedule({answers:{a:'other'}});assert.equal(JSON.parse(db.get(k)).body.answers.a,'other');
 const c=await start(false);assert.equal(c.didRestore,true);assert.equal(c.loaded,'other');
 await c.flush();assert.equal(db.has(k),false);assert.equal(puts(),1);
});

// 3. Share command IDs only within the precise server scope.

for(const type of ['matching_people','matching_information']){
 for(const attr of ['ownerId','courseId','runNo','version','code','revision','same','same-loaded'])test(type+' request scope '+attr,async()=>{
  const {model,start,db,posts,puts}=setup();model.type=type;model.storageVersion='shared';
  model.reply=422;
  const a=await start(),other=attr==='same-loaded'?await start():null;
  await assert.rejects(a.submit(),{status:422});assert.equal(a.pendingSubmission(),null);
  const old=model.sent.requestId;
  assert.equal(typeof old,'string');assert.ok(old);
  if(!attr.startsWith('same'))model[attr]=typeof model[attr]==='number'?model[attr]+1:model[attr]+'-new';
  const b=other||await start();
  await assert.rejects(b.submit(),{status:422});
  assert.equal(old===model.sent.requestId,attr.startsWith('same'));
  assert.equal(posts(),2);assert.equal(puts(),0);
 });
 for(const attr of ['courseId','runNo','version','code','ownerId'])test(type+' lost reply across '+attr,async()=>{
  const {model,start,db,posts,puts}=setup();model.type=type;model.storageVersion='shared';model.drop=true;
  const a=await start();await assert.rejects(a.submit(),{code:'SUBMIT_UNKNOWN'});
  const pending=a.pendingSubmission(),old=model[attr];
  model[attr]=typeof old==='number'?old+1:old+'-suffix';
  const b=await start();
  assert.equal(b.pendingSubmission(),null);
  await assert.rejects(b.submit(),{code:'SUBMIT_UNKNOWN'});
  const fresh=b.pendingSubmission();
  assert.notEqual(fresh.requestId,pending.requestId);
  assert.equal(a.pendingSubmission().requestId,pending.requestId);
  model[attr]=old;
  const back=await start();
  await assert.rejects(back.submit(),{code:'SUBMIT_UNKNOWN'});
  assert.equal(back.pendingSubmission().requestId,pending.requestId);
  assert.equal(posts(),2);assert.equal(puts(),0);
 });
 for(const mode of ['lost','overlap','accepted'])test(type+' same scope '+mode,async()=>{
  const {model,start,db,events,posts,puts}=setup();model.type=type;
  model.drop=mode!=='accepted';model.reply=202;
  const a=await start(),b=await start();
  model.during=async()=>{
   assert.equal(b.pendingSubmission().requestId,model.sent.requestId);
   assert.equal(b.observeSubmission(events[0]),true);
   if(mode==='overlap')await assert.rejects(b.submit(),{code:'SUBMIT_UNKNOWN'});
  };
  if(mode==='accepted')await a.submit();else await assert.rejects(a.submit(),{code:'SUBMIT_UNKNOWN'});
  if(mode==='accepted'){
   assert.equal(b.observeSubmission(events.at(-1)),true);
   model.receipt={...model.sent,runNo:2,draftRevision:9,attemptId:'test'};
   assert.equal((await b.checkSubmission()).fromPeer,true);assert.equal(b.peerReceived(),true);
  }else{
   await assert.rejects(b.submit(),{code:'SUBMIT_UNKNOWN'});
   assert.equal(await b.checkSubmission(),null);
   assert.equal(b.pendingSubmission().requestId,model.sent.requestId);
  }
  assert.equal(posts(),1);assert.equal(puts(),0);
 });
 test(type+' do not use unscoped legacy ID',async()=>{
  const {model,start,db}=setup();model.type=type;model.reply=422;
  const key='reading67-web-backup:A:'+(type==='matching_people'?'one:':'')+'lesson:1:submit';
  const raw=JSON.stringify({revision:9,requestId:'not-scoped'});
  db.set(key,raw);
  const a=await start();await assert.rejects(a.submit(),{status:422});
  assert.notEqual(model.sent.requestId,'not-scoped');assert.equal(db.get(key),raw);
 });
}

// 4. Distinguish deliveries of the same logical request in local storage.

const successor=old=>{
 const later={...old,instance:'00000000-0000-4000-8000-0000000000cd'};
 return JSON.stringify(later);
};
for(const result of [202,400,401,403,409,422,423])test('Replacement while waiting for POST '+result,async()=>{
 const {model,db,start,posts,events}=setup();const a=await start();
 model.reply=result;model.fail={details:{serverRevision:10}};
 let replacement;
 model.during=()=>{
  const {key,newValue}=events[0];
  const old=JSON.parse(newValue);
  assert.deepEqual(Object.keys(model.sent).sort(),['requestId','revision']);
  db.set(key,replacement=successor(old));
 };
 await assert.rejects(a.submit(),{code:unknown});
 assert.equal(db.get(events[0].key),replacement);
 assert.equal(a.draftNotice(),'');
 assert.equal(a.pendingSubmission().instance,JSON.parse(replacement).instance);
 assert.equal(posts(),1);
});
for(const wait of ['duringRead','duringDetail'])for(const keep of [true,false])test('Replacement before '+wait+' stored='+keep,async()=>{
 const {model,start,events,db,posts}=setup(),a=await start(),b=await start();
 model.drop=true;
 await assert.rejects(a.submit(),{code:unknown});
 const {key,newValue}=events[0];b.observeSubmission(events[0]);
 const next=successor(JSON.parse(newValue));
 model.receipt={...model.sent,draftRevision:9,runNo:2,attemptId:'test'};
 let replaced=false;
 model[wait]=()=>{
   db.set(key,next);b.observeSubmission({key,oldValue:newValue,newValue:next});replaced=true;
   if(!keep){db.delete(key);b.observeSubmission({key,oldValue:next,newValue:null});}
 };
 const answer=await b.checkSubmission();
 assert(replaced);assert.equal(answer,null);
 assert.equal(b.peerReceived(),false);assert.equal(b.draftNotice(),'');
 assert.equal(b.pendingSubmission().instance,JSON.parse(next).instance);
 if(keep)assert.equal(db.get(key),next);
 assert.equal(posts(),1);
});
for(const oldType of ['legacy','with-id'])for(const received of ['delayed-add','delayed-decline','delayed-remove'])test('New marker wins over '+oldType+' '+received,async()=>{
 const {model,start,events,db,posts}=setup(),a=await start(),b=await start();
 model.drop=true;await assert.rejects(a.submit(),{code:unknown});
 const {key,newValue}=events[0],original=JSON.parse(newValue);
 if(oldType==='legacy')delete original.instance;
 else original.instance='00000000-0000-4000-8000-0000000000ab';
 const old=JSON.stringify(original),next=successor(original);
 db.set(key,old);b.observeSubmission({key,oldValue:null,newValue:old});
 db.set(key,next);b.observeSubmission({key,oldValue:old,newValue:next});
 db.delete(key);b.observeSubmission({key,oldValue:next,newValue:null});
 if(received==='delayed-add')b.observeSubmission({key,oldValue:null,newValue:old});
 if(received==='delayed-remove')b.observeSubmission({key,oldValue:old,newValue:null});
 if(received==='delayed-decline')b.observeSubmission({key,oldValue:JSON.stringify({...original,declined:'DRAFT_REVISION_CONFLICT',serverRevision:10}),newValue:null});
 assert.equal(b.draftNotice(),'');assert.equal(b.peerReceived(),false);
 assert.equal(b.pendingSubmission()?.instance,JSON.parse(next).instance);
 await assert.rejects(b.submit(),{code:unknown});
 assert.equal(posts(),1);
});
test('Fresh local instance, identical wire keys and ID for same command',async()=>{
 const {model,start,posts,events}=setup();const a=await start(),b=await start();
 model.reply=422;
 await assert.rejects(a.submit(),{status:422});await assert.rejects(b.submit(),{status:422});
 const [x,y]=events.filter(e=>e.newValue!==null).map(e=>JSON.parse(e.newValue));
 assert.equal(x.requestId,y.requestId);assert.equal(x.revision,y.revision);assert.equal(x.runNo,y.runNo);
 assert.match(x.instance,/^[a-f0-9-]{36}$/);assert.match(y.instance,/^[a-f0-9-]{36}$/);assert.notEqual(x.instance,y.instance);
 assert.equal(posts(),2);
});
