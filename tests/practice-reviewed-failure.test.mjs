import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as recovery from '../shared/practice-recovery-v1.mjs';

const clone=structuredClone,noop=()=>{};
const settle=async()=>{for(let i=0;i<16;i++)await new Promise(setImmediate)};
function method(source,name){
 const lines=source.split('\n'),start=lines.findIndex(l=>new RegExp('^(?:async )?function '+name+'\\(').test(l));
 assert(start>=0,name);
 for(let end=start;end<lines.length;end++){
  const code=lines.slice(start,end+1).join('\n');
  try{new vm.Script(code);return code}catch{}
 }
 throw Error(name);
}
function fixture(product,{status=409,code='DRAFT_CONFLICT',timeout=false,pending=false}={}){
 const source=fs.readFileSync(new URL('../'+product+'-practice/app.js',import.meta.url),'utf8');
 const identity={bindingId:'synthetic',studentRef:'synthetic',classCode:'synthetic',assignmentId:null};
 const lesson={code:'synthetic',lesson:9},lease={id:'synthetic-lease'};
 const server={id:'synthetic-attempt',leaseId:lease.id,status:'paused',no:1,sequence:5,
  answers:{1:'S'},notes:'',annotations:[],flags:[],highlighted:[],activeMs:0,remainingMs:100,audioPosition:0};
 let view={...clone(server),answers:{1:'A'}},saved=clone(server),confirm;
 const op={action:'submit',payload:{operationId:'synthetic-op',attemptId:server.id,lease,
  snapshot:clone(view),method:'user'}};
 const draft={reviewOwner:identity,attemptId:server.id,lease,remainingMs:100,
  snapshot:{...clone(server),sequence:6,answers:{1:'B'}},pendingOperation:pending?clone(op):null};
 const key=product+'-practice67-draft:'+identity.bindingId;
 const local=new Map([[key,JSON.stringify(draft)]]),session=new Map(),posts=[],results=[],dispatch=[];
 const storage=map=>({get length(){return map.size},key:i=>[...map.keys()][i],
  getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
 const c={...recovery,identity,LESSON:lesson,CODE:lesson.code,TAB:'synthetic-tab',
  current:()=>view,cacheKey:()=>key,localStorage:storage(local),sessionStorage:storage(session),
  lease,pendingOperation:op,busy:false,activating:false,changingStudent:false,resumeGeneration:0,
  debounce:0,route:'resume',activeMs:0,lastTick:0,lastSave:0,lastPulse:0,saveError:false,
  sessionToken:'',API:'https://synthetic.invalid',personalEntry:false,entryValidated:false,
  classroomBinding:false,routesAvailable:true,networkFailed:false,recoveryNotice:'',
  AbortSignal,Response,performance:{now:()=>1},crypto:{randomUUID:()=> 'unused-id'},
  clearTimeout:noop,consumeTime:noop,rememberScroll:noop,stopAudio:noop,
  observeReadingTimer:noop,observeListeningAudio:noop,setActivating:noop,
  closeModal:noop,navigate:r=>{c.route=r},notify:noop,showActivity:()=>noop,
  showStorageError:()=>assert.fail('unexpected storage error'),
  emitReadingJournal:noop,hasAnnotationBackup:()=>true,
  practiceHistoryPath:p=>p,readingJournalRequest:()=>noop,journalControl:()=>noop,
  listeningSnapshotPosition:a=>a.audioPosition,navigator:{onLine:true},
  journalPauseReason:x=>x,serial:async fn=>fn(),
  apply:value=>{view=clone(value.attempts.at(-1))},loadResult:n=>results.push(n),
  fetch:async(url,options)=>{
   if(url.endsWith('/state'))return Response.json({identity,lesson,attempts:[clone(saved)]});
   assert(url.endsWith('/submit'),'only synthetic submit/state requests');
   posts.push(options.body);dispatch.push([...local]);
   if(timeout)throw Object.assign(Error('synthetic timeout'),{name:'TimeoutError'});
   return Response.json({error:{code,message:'synthetic rejection'}},{status});
  }
 };
 let nodes=[],box,button;
 const node=tag=>{const n={tag,children:[],textContent:'',append(...xs){this.children.push(...xs)},
  addEventListener(type,fn){this[type]=fn}};nodes.push(n);return n};
 function resetModal(){nodes=[];box=node('div');button=node('button');box.ownerDocument={createElement:node};confirm=null}
 resetModal();c.modal={open:false,querySelector:s=>s==='[data-drafts]'?box:button};
 c.openModal=(_title,_body,label,fn)=>{button.textContent=label;confirm=fn};
 const names=['snapshot','snapshotFrom','persist','stopLocal','clearPendingOperation','request',
  'perform','recoverLocal','reviewResume','pause'];
 if(product==='listening')names.push('confirmOperation');
 vm.runInNewContext(names.map(n=>method(source,n)).join('\n'),c);
 const reload=()=>{view=clone(saved);c.lease=null;c.pendingOperation=null;c.recoverLocal()};
 const conflict=async()=>{
  await c.perform('submit',op.payload);
  assert.equal(posts.length,0);assert.equal(c.lease,null);
  assert.equal(JSON.parse(local.get(key)).snapshot.answers[1],'B');
 };
 const review=async()=>{
  resetModal();c.reviewResume();await settle();assert.equal(typeof confirm,'function');
  const radio=nodes.find(n=>n.tag==='input');if(radio){radio.checked=true;radio.change()}
  confirm();await settle();
 };
 const archives=()=>[...local].filter(([k])=>k.startsWith('practice-backup-v1:')).map(([,v])=>JSON.parse(v));
 return {c,key,local,posts,results,dispatch,op,reload,conflict,review,archives,
  submitted:()=>{saved={...saved,status:'submitted',submissionId:'fixture-receipt'}}};
}
const failures=[
 {name:'timeout',timeout:true},
 {name:'500',status:500,code:'SYNTHETIC_SERVER_ERROR'},
 {name:'400 invalid',status:400,code:'INVALID_DRAFT'},
 {name:'409 stale',status:409,code:'DRAFT_CONFLICT'}
];
for(const product of ['reading','listening']){
 for(const error of failures)for(const pending of [false,true])for(const reloadFirst of [false,true]){
  test(`${product} ${error.name}; primary receipt=${pending}; reload=${reloadFirst}`,async()=>{
   const h=fixture(product,{...error,pending});await h.conflict();
   if(reloadFirst)h.reload();
   const before=h.local.get(h.key),bytes=JSON.stringify(h.op.payload);
   await h.review();
   assert.equal(h.posts.length,1);assert.equal(h.posts[0],bytes);
   assert.equal(h.local.get(h.key),before,'rejected retry must preserve exact primary bytes');
   const gate='practice-review-pending:practice-backup-v1:'+JSON.stringify([product,h.c.identity.bindingId,h.c.identity.studentRef,h.op.payload.attemptId])+':unused-id';
   const retained=h.dispatch[0].filter(([key,raw])=>{
    if(key===gate){assert.equal(raw,'1');return false;}
    if(key.endsWith(':reviewing:unused-id')){
     const record=JSON.parse(raw);
     assert.equal(record.reviewGate,gate);
     assert.deepEqual(record.rejectedOperation,h.op);
     return false;
    }
    return true;
   });
   assert.equal(retained.length,h.dispatch[0].length-2);
   assert.deepEqual([...h.local],retained,'only this retry reservation and gate may be removed');
   assert(h.archives().some(d=>JSON.stringify(d.pendingOperation)===JSON.stringify(h.op)));
   assert(h.archives().some(d=>d.snapshot.answers[1]==='B'));
   const cleared=!error.timeout&&error.status<500&&
    (product==='listening'||error.code==='INVALID_DRAFT');
   assert.equal(h.c.pendingOperation===null,cleared,'existing error policy');
   h.reload();
   assert.equal(h.c.current().answers[1],'B');
   assert.equal(Boolean(h.c.pendingOperation),pending||!cleared,
    'primary receipt is restored even after session clear');
   assert.equal(h.posts.length,1,'reload must not submit');
  });
 }
 test(product+' ordinary stopLocal still persists',async()=>{
  const h=fixture(product);await h.conflict();h.reload();h.c.pendingOperation=null;
  const before=JSON.parse(h.local.get(h.key)).snapshot.sequence;
  h.c.stopLocal('synthetic ordinary failure');
  assert.equal(JSON.parse(h.local.get(h.key)).snapshot.sequence,before+1);
  assert.equal(h.posts.length,0);
 });
 test(product+' ordinary offline pause still persists',async()=>{
  const h=fixture(product);await h.conflict();h.reload();h.c.pendingOperation=null;
  const before=JSON.parse(h.local.get(h.key)).snapshot.sequence;
  Object.assign(h.c.current(),{status:'running',owner:h.c.TAB});h.c.navigator.onLine=false;
  h.c.pause('manual',false);
  assert.equal(JSON.parse(h.local.get(h.key)).snapshot.sequence,before+1);
  assert.equal(h.c.current().status,'paused');assert.equal(h.posts.length,0);
 });
 test(product+' verified submitted state uses result callback without primary write',async()=>{
  const h=fixture(product,{pending:true});await h.conflict();h.submitted();
  const before=h.local.get(h.key);h.c.reviewResume();await settle();
  assert.deepEqual(h.results,[1]);assert.equal(h.posts.length,0);
  assert.equal(h.local.get(h.key),before);assert.equal(h.c.pendingOperation,null);
  assert.equal(h.c.current().status,'submitted');
  assert.equal(JSON.parse(h.local.get(h.key)).pendingOperation.payload.operationId,h.op.payload.operationId);
 });
}

function installBehavior(product,c,names){
 const source=fs.readFileSync(new URL('../'+product+'-practice/app.js',import.meta.url),'utf8');
 vm.runInNewContext(names.map(n=>method(source,n)).join('\n'),c);
}
for(const product of ['reading','listening']){
 for(const preserve of [false,true])for(const saveError of [false,true]){
  test(`${product} failure captures clock/scroll; preserve=${preserve}; storage=${saveError}`,async()=>{
   const h=fixture(product);await h.conflict();h.reload();const c=h.c,a=c.current();
   const reason=saveError?'OTHER':'NETWORK',events=[],panels={
    '#passage-scroll':{scrollTop:11,clientHeight:1},
    '#question-scroll':{scrollTop:29,clientHeight:1}};
   const audio={paused:false,pause(){this.paused=true;events.push('audio')}};
   Object.assign(c,{route:'exercise',saveError,lastTick:100,activeMs:0,FULL_TIME:1000,
    leaseBaseline:100,REVIEW_TIME:200,performance:{now:()=>150},debounce:42,
    document:{querySelector:s=>panels[s]??null},audio,
    playbackGeneration:0,audioStarted:true,audioFetchController:{abort:()=>events.push('abort')},
    clearBufferingCheck:noop,clearTimeout:id=>events.push(['timeout',id]),
    closeModal:()=>events.push('close'),setActivating:v=>events.push(['activating',v]),
    observeReadingTimer:(...x)=>events.push(x),observeListeningAudio:(...x)=>events.push(x)});
   Object.assign(a,{status:'running',owner:c.TAB,phase:'review'});
   installBehavior(product,c,['consumeTime','rememberScroll',...(product==='listening'?['stopAudio']:[])]);
   const before=h.local.get(h.key);
   if(product==='reading')c.stopLocal(reason,preserve);else c.stopLocal(reason,'shown failure',preserve);
   assert.equal(c.activeMs,50);assert.equal(a.remainingMs,850);assert.equal(c.lastTick,0);
   assert.equal(a.status,'paused');assert.equal(a.pauseReason,reason);
   assert.equal(a.scroll.passage,11);assert.equal(a.scroll.questions.all,29);
   assert(events.some(x=>Array.isArray(x)&&x[0]==='timeout'&&x[1]===42));
   assert.equal(events.filter(x=>x==='close').length,1);
   assert.equal(c.route,saveError?'exercise':'resume');assert.equal(h.posts.length,0);
   if(preserve)assert.equal(h.local.get(h.key),before);
   else{const d=JSON.parse(h.local.get(h.key));assert.equal(d.snapshot.activeMs,50);
    assert.equal(d.snapshot.scroll.passage,11);assert.equal(d.snapshot.scroll.questions.all,29)}
   if(product==='listening'){
    assert.equal(audio.paused,true);assert.equal(c.audioStarted,false);
    assert.equal(c.playbackGeneration,1);assert.equal(c.audioFetchController,null);
    assert(events.includes('abort'));assert.equal(c.recoveryNotice,'shown failure');
    assert(events.some(x=>Array.isArray(x)&&x[0]==='activating'&&x[1]===false));
    assert(events.some(x=>Array.isArray(x)&&x[0]==='failed'&&x[1]===(reason==='NETWORK'?'network':'unknown')));
   }else assert(events.some(x=>Array.isArray(x)&&x[0]==='paused'&&x[1]===reason));
  });
 }
 test(product+' reviewed failure displays notice and releases busy/activity',async()=>{
  const h=fixture(product,{status:500,code:'SYNTHETIC_SERVER_ERROR'});await h.conflict();h.reload();
  const notices=[];let activity=0;h.c.notify=x=>notices.push(x);
  h.c.showActivity=()=>()=>activity++;await h.review();
  assert.deepEqual(notices,['synthetic rejection']);assert.equal(activity,1);
  assert.equal(h.c.busy,false);assert.equal(h.c.route,'resume');
  assert.equal(h.c.pendingOperation.payload.operationId,h.op.payload.operationId);
 });
}
for(const stale of [false,true])test('Reading resume error generation stale='+stale,async()=>{
 const h=fixture('reading');await h.conflict();h.reload();const c=h.c,notices=[];
 let release;c.fetch=async()=>new Promise(resolve=>{release=resolve});c.notify=x=>notices.push(x);
 c.lastTick=123;const before=h.local.get(h.key),task=c.perform('resume',{attemptId:c.current().id},true);
 await settle();const op=clone(c.pendingOperation);if(stale)c.resumeGeneration++;
 release(Response.json({error:{code:'INVALID_DRAFT',message:'visible failure'}},{status:400}));await task;
 assert.equal(c.busy,false);
 if(stale){assert.equal(h.local.get(h.key),before);assert.deepEqual(notices,[]);
  assert.equal(c.lastTick,123);assert.deepEqual(clone(c.pendingOperation),op)}
 else{assert.equal(JSON.parse(h.local.get(h.key)).snapshot.sequence,7);
  assert.deepEqual(notices,['visible failure']);assert.equal(c.pendingOperation,null);assert.equal(c.lastTick,0)}
});
for(const code of ['PRE_HOMEWORK_REQUIRED','FROZEN_PRE_HOMEWORK_REQUIRED','READING14_PRE_REQUIRED','PRE_HOMEWORK_STATUS_UNAVAILABLE'])
 for(const action of ['begin','reset'])for(const saveError of [false,true])
 test(`Reading prerequisite effects ${code}/${action}/storage=${saveError}`,async()=>{
  const h=fixture('reading');await h.conflict();h.reload();const c=h.c,events=[];
  Object.assign(c,{saveError,navigator:{onLine:false},
   stopClassroomRefresh:()=>events.push('refresh'),resultView:{close:()=>events.push('result')},
   closeExplanation:()=>events.push('explanation'),
   document:{body:{classList:{remove:(...xs)=>events.push(xs)}}},
   supportPreparation:(fresh,cb)=>{events.push(['prep',fresh]);cb()},
   fetch:async()=>Response.json({error:{code,message:'prerequisite'}},{status:400})});
  if(action==='reset'){Object.assign(c.current(),{status:'running',owner:c.TAB});c.route='exercise'}
  await c.perform(action,{attemptId:c.current().id},true);
  assert.equal(c.pendingOperation,null);assert.equal(c.busy,false);
  assert.equal(c.sessionStorage.getItem('reading-operation:'+c.identity.bindingId),null);
  if(saveError)assert.deepEqual(events,[]);
  else{assert.deepEqual(events,['refresh','result','explanation',['reading','cbt-mode'],['prep',true]]);
   assert.equal(c.route,'resume')}
  assert.equal(JSON.parse(h.local.get(h.key)).snapshot.sequence,action==='reset'?7:6);
  if(action==='reset'){assert.equal(c.current().status,'paused');assert.equal(c.current().pauseReason,'manual')}
 });
for(const code of ['ANNOTATION_LIMIT','DRAFT_TOO_LARGE'])test('Reading clears invalid pending '+code,async()=>{
 const h=fixture('reading',{status:400,code});await h.conflict();h.reload();
 const before=h.local.get(h.key);await h.review();
 assert.equal(h.c.pendingOperation,null);
 assert.equal(h.c.sessionStorage.getItem('reading-operation:'+h.c.identity.bindingId),null);
 assert.equal(h.local.get(h.key),before);h.reload();assert.equal(h.c.pendingOperation,null);
});
test('Listening consumes audio position before stopping playback',async()=>{
 const h=fixture('listening');await h.conflict();h.reload();const c=h.c;
 Object.assign(c.current(),{status:'running',owner:c.TAB,phase:'listening',audioPosition:1});
 Object.assign(c,{lastTick:100,activeMs:0,FULL_TIME:1000,leaseBaseline:100,REVIEW_TIME:200,
  AUDIO_DURATION:10,seekingAudio:false,performance:{now:()=>150},playbackGeneration:0,
  audioStarted:true,audioFetchController:null,clearBufferingCheck:noop,
  audio:{paused:false,currentTime:1.05,pause(){this.paused=true}}});
 installBehavior('listening',c,['consumeTime','stopAudio']);const before=h.local.get(h.key);
 c.stopLocal('NETWORK','offline',true);
 assert(Math.abs(c.activeMs-50)<1e-8);assert(Math.abs(c.current().remainingMs-850)<1e-8);
 assert.equal(c.current().audioPosition,1.05);assert.equal(c.audio.paused,true);
 assert.equal(h.local.get(h.key),before);
});
for(const product of ['reading','listening'])test(product+' stop with no current attempt is storage-safe',()=>{
 const h=fixture(product),before=h.local.get(h.key);h.c.current=()=>null;
 h.c.stopLocal('NETWORK');assert.equal(h.local.get(h.key),before);assert.equal(h.posts.length,0);
});
test('Reading prerequisite callback keeps submitted route in preparation',async()=>{
 const h=fixture('reading');await h.conflict();h.reload();const c=h.c;
 c.current().status='submitted';c.route='result';
 Object.assign(c,{stopClassroomRefresh:null,resultView:{close:noop},closeExplanation:noop,
  document:{body:{classList:{remove:noop}}},supportPreparation:(_fresh,cb)=>cb(),
  fetch:async()=>Response.json({error:{code:'PRE_HOMEWORK_REQUIRED',message:'prerequisite'}},{status:400})});
 const before=h.local.get(h.key);await c.perform('begin',{},true);
 assert.equal(c.route,'prep');assert.equal(h.local.get(h.key),before);assert.equal(c.pendingOperation,null);
});

for(const product of ['reading','listening']){
  for(const error of failures)test(product+' keeps a session-only command outside retry discovery '+error.name,async()=>{
    const h=fixture(product,error);
    const before=h.local.get(h.key);
    await h.review();
    assert.deepEqual(h.posts,[JSON.stringify(h.op.payload)]);
    assert.equal(h.local.get(h.key),before);
    const copy=h.archives().find(d=>d.archivedOperation);
    assert.deepEqual(copy.archivedOperation,h.op);
    assert.deepEqual(copy.snapshot,h.op.payload.snapshot);
    assert.equal(copy.pendingOperation,undefined);
    h.reload();
    assert.equal(h.posts.length,1);
  });
  for(const submitted of [false,true])test(product+' full storage for missing command / submitted='+submitted,async()=>{
    const h=fixture(product),before=h.local.get(h.key);
    const put=h.c.localStorage.setItem;
    h.c.localStorage.setItem=(key,raw)=>{
      if(JSON.parse(raw).archivedOperation)throw Error('full');
      put(key,raw);
    };
    if(submitted){h.submitted();h.c.reviewResume();await settle();}
    else await h.review();
    assert.deepEqual(h.results,submitted?[1]:[]);
    assert.equal(h.posts.length,0);
    assert.equal(h.local.get(h.key),before);
  });
}

for(const product of ['reading','listening']){
 for(const kind of ['pending','archived'])test(product+' retained '+kind+' operation needs no extra archive space',async()=>{
  const h=fixture(product,{status:500,code:'SYNTHETIC_SERVER_ERROR'}),original=JSON.stringify(h.op);
  if(kind==='pending'){await h.conflict();h.reload()}else await h.review();
  const copies=h.archives().filter(d=>d.pendingOperation||d.archivedOperation);
  assert.equal(copies.length,1);const copy=JSON.stringify(copies[0]);let writes=0;
  const put=h.c.localStorage.setItem;
  h.c.localStorage.setItem=(key,raw)=>{
   if(JSON.parse(raw).archivedOperation){writes++;throw Error('no extra archive space')}
   put(key,raw);
  };
  const primary=h.local.get(h.key);await h.review();
  assert.equal(writes,0);assert.equal(h.posts.length,kind==='pending'?1:2);
  assert(h.posts.every(body=>body===JSON.stringify(h.op.payload)));
  assert.equal(JSON.stringify(h.op),original);assert.equal(h.local.get(h.key),primary);
  const after=h.archives().filter(d=>d.pendingOperation||d.archivedOperation);
  assert.equal(after.length,1);assert.equal(JSON.stringify(after[0]),copy);
 });
 for(const bad of ['owner','attempt','lease','bytes'])test(product+' malformed advisory archive cannot satisfy retention / '+bad,async()=>{
  const h=fixture(product),c=h.c,original=JSON.stringify(h.op),primary=h.local.get(h.key);
  const entry={reviewOwner:clone(c.identity),attemptId:h.op.payload.attemptId,lease:clone(h.op.payload.lease),
   snapshot:clone(h.op.payload.snapshot),archivedOperation:clone(h.op)};
  if(bad==='owner')entry.reviewOwner.classCode='synthetic-other';
  if(bad==='attempt')entry.attemptId='synthetic-other';
  if(bad==='lease')entry.lease=null;
  if(bad==='bytes')entry.archivedOperation.payload.snapshot.notes='synthetic-different';
  const prefix='practice-backup-v1:'+JSON.stringify([product,c.identity.bindingId,c.identity.studentRef,h.op.payload.attemptId])+':bad';
  c.localStorage.setItem(prefix,JSON.stringify(entry));let attempts=0;const put=c.localStorage.setItem;
  c.localStorage.setItem=(key,raw)=>{
   if(JSON.parse(raw).archivedOperation){attempts++;throw Error('archive full')}
   put(key,raw);
  };
  await h.review();assert.equal(attempts,1);assert.equal(h.posts.length,0);
  assert.equal(h.local.get(h.key),primary);assert.equal(JSON.stringify(h.op),original);
 });
 test(product+' readonly operation is not another retry candidate',async()=>{
  const h=fixture(product,{status:400,code:'INVALID_DRAFT'});await h.review();
  assert(h.archives().some(d=>d.archivedOperation&&!d.pendingOperation));
  h.c.pendingOperation={action:'submit',payload:{...clone(h.op.payload),operationId:'synthetic-next'}};
  const box=h.c.modal.querySelector('[data-drafts]');box.children=[];h.c.reviewResume();await settle();
  const radios=n=>(n.tag==='input'?1:0)+(n.children??[]).reduce((sum,x)=>sum+radios(x),0);
  assert.equal(radios(box),0);assert.equal(h.posts.length,1);
  assert.equal(h.c.pendingOperation.payload.operationId,'synthetic-next');
 });
}
test('malformed submission hints decline without changing input',()=>{
 for(const attempt of [null,{}, {id:0,status:'paused'},{id:'',status:'paused'}]){
  const op={action:'submit',payload:{attemptId:attempt?.id,operationId:'synthetic'}};
  assert.equal(recovery.practiceSubmissionHint(op,attempt),'');
 }
 const attempt={id:'synthetic',status:'paused'};
 for(const op of [null,42,{}, {action:'submit',payload:null},{action:'submit',payload:[]},
  {action:'submit',payload:'synthetic'}]){
  const before=JSON.stringify(op);assert.equal(recovery.practiceSubmissionHint(op,attempt),'');
  assert.equal(JSON.stringify(op),before);
 }
});
for(const product of ['reading','listening'])for(const mode of ['denied','stale','wrong-owner','ok','shared'])
 test(product+' synthetic login boundary / '+mode,async()=>{
  const h=fixture(product),c=h.c,events=[],shared=mode==='shared';
  const id=c.identity.studentRef,klass=c.identity.classCode,ref=shared?'synthetic-class-id':klass;
  const response={token:'synthetic-session',identity:{...clone(c.identity),bindingId:'synthetic-binding'}};
  if(mode==='wrong-owner')response.identity.studentRef='synthetic-other';
  const form={isConnected:true,querySelector:s=>({value:s==='#student-select'?id:ref})};
  Object.assign(c,{sharedEntry:shared,CLASSES:[{id:ref,classCode:klass}],rosterGeneration:0,
   entryInfo:{bindingId:'synthetic-binding'},entryToken:'synthetic-entry',SESSION:'synthetic-session-key',
   sessionToken:'synthetic-old',document:{querySelector:()=>form},
   courseIdentity:{prepare:()=>({synthetic:true}),pin:()=>events.push('pin'),
    commit:async()=>{events.push('commit');return {status:'ok'}}},
   apply:()=>events.push('apply'),recoverLocal:()=>events.push('restore'),
   request:async(path,body,_teacher,_keep,options)=>{
    assert.equal(path,shared?'/shared-login':'/login');assert.equal(options.ticket,'synthetic-ticket');
    assert.equal(body.studentRef,id);if(mode==='stale')c.rosterGeneration++;
    return response;
   },
   loadAccount:async spec=>{
    assert.equal(spec,'../shared/practice-account.js?v=20261231-tab1&verifyBuild=3112c');
    return {accountTicket:async(payload,automatic)=>{
     assert.equal(payload.classRef,klass);assert.equal(payload.studentRef,id);assert.equal(automatic,false);
     return mode==='denied'?null:'synthetic-ticket';
    }};
   }});
  const source=fs.readFileSync(new URL('../'+product+'-practice/app.js',import.meta.url),'utf8');
  // Mock only the dynamic account-module boundary; never contact an account service.
  vm.runInNewContext(method(source,'loginSelected').replaceAll('import(','loadAccount('),c);
  const operation=JSON.stringify(c.pendingOperation);
  if(mode==='wrong-owner')await assert.rejects(c.loginSelected(id,ref));else await c.loginSelected(id,ref);
  if(mode==='ok'||shared){
   assert.deepEqual(events,['apply','restore','pin','commit']);assert.equal(c.route,'resume');
   assert.equal(c.sessionStorage.getItem(c.SESSION),'synthetic-session');
  }else{
   assert.deepEqual(events,[]);assert.equal(c.sessionToken,'synthetic-old');
   assert.equal(c.sessionStorage.getItem(c.SESSION),null);assert.equal(JSON.stringify(c.pendingOperation),operation);
  }
 });

function savedImage(h){
 const s=h.c.sessionStorage;
 return {local:[...h.local],session:Array.from({length:s.length},(_,i)=>{const key=s.key(i);return [key,s.getItem(key)]})};
}
function fullBoot(product,image,{session=true,submitted=false}={}){
 const h=fixture(product,{status:409,code:'STALE_DRAFT'}),c=h.c,posts=[];
 h.local.clear();for(const [k,v]of image.local)h.local.set(k,v);
 if(session)for(const [k,v]of image.session)c.sessionStorage.setItem(k,v);
 const server={...clone(h.op.payload.snapshot),answers:{1:'S'},sequence:5,status:submitted?'submitted':'paused',submissionId:submitted?'fixture-receipt':null,no:1};
 let view=clone(server),confirm;const state=()=>({identity:clone(c.identity),lesson:clone(c.LESSON),attempts:[clone(server)]});
 Object.assign(c,{current:()=>view,lease:null,pendingOperation:null,annotationLimit:100,
  fitsResume:()=>true,fitsRecovery:()=>true,apply:value=>{view=clone(value.attempts.at(-1))},
  fetch:async(url,options)=>{
   const path=new URL(url).pathname;if(path==='/state')return Response.json(state());
   posts.push({path,body:JSON.parse(options.body)});assert.equal(path,'/resume','rejected A must never be submitted');
   const snapshot=posts.at(-1).body.recovery?.snapshot??server;
   return Response.json({...state(),attempts:[{...clone(server),...clone(snapshot),sequence:6,status:'paused'}]});
  }});
 c.recoveryNotice='stale';const open=c.openModal;c.openModal=(...args)=>{confirm=args[3];open(...args)};
 c.recoverLocal();
 return {h,c,posts,open:async()=>{confirm=null;c.reviewResume();await settle();return confirm}};
}
function treeText(n){return typeof n==='string'?n:(n.textContent??'')+(n.children??[]).map(treeText).join('')}
function inputs(n){return (n.tag==='input'?[n]:[]).concat((n.children??[]).flatMap(x=>typeof x==='string'?[]:inputs(x)))}
for(const product of ['reading','listening']){
 for(const [status,code,reviewed]of [[409,'STALE_DRAFT',true],[400,'STALE_DRAFT',true],
  [500,'STALE_DRAFT',true],[409,'DRAFT_CONFLICT',true],[409,'ALREADY_SUBMITTED',true],[409,'STALE_DRAFT',false]])
 test(`${product} rejection guard ${status}/${code}/reviewed=${reviewed}`,async()=>{
  const h=fixture(product,{status,code}),bytes=JSON.stringify(h.op);
  if(reviewed)await h.review();else{await h.conflict();h.reload();await h.c.perform('submit',h.op.payload,false)}
  const denied=status===409&&code==='STALE_DRAFT'&&reviewed;
  assert.equal(Boolean(h.c.pendingOperation?.rejectedDraft),denied);
  const copies=h.archives().filter(d=>d.rejectedOperation);assert.equal(copies.length,denied?1:0);
  if(denied){assert.deepEqual(copies[0].rejectedOperation,h.op);assert.deepEqual(copies[0].snapshot,h.op.payload.snapshot)}
  assert.equal(JSON.stringify(h.op),bytes);assert.equal(h.posts.length,1);assert.deepEqual(h.results,[]);
 });
 for(const session of [false,true])for(const pending of [false,true])for(const choice of [0,1])
 test(`${product} fresh reload chooses B/server; session=${session},primary receipt=${pending},choice=${choice}`,async()=>{
  const first=fixture(product,{status:409,code:'STALE_DRAFT',pending}),original=JSON.stringify(first.op);
  const primary=first.local.get(first.key);await first.review();assert.equal(first.local.get(first.key),primary);
  const image=savedImage(first),rejected=image.local.find(([,raw])=>JSON.parse(raw).rejectedOperation);
  assert(rejected);const b=fullBoot(product,image,{session});
  assert.notEqual(b.c,first.c);assert.equal(b.c.current().answers[1],'B');assert.equal(b.posts.length,0);
  assert.equal(JSON.stringify(b.c.pendingOperation.payload),JSON.stringify(first.op.payload));
  assert.equal(b.c.rejectedPracticeReview(b.c.localStorage,product,b.c.identity,b.c.current()).rejectedDraft,true);
  assert.equal(b.c.pendingOperation.rejectedDraft,true);
  const confirm=await b.open();assert.equal(typeof confirm,'function');assert.equal(b.posts.length,0);
  const box=b.c.modal.querySelector('[data-drafts]'),radios=inputs(box);assert.equal(radios.length,2);
  const readonly=box.children.find(n=>treeText(n).includes('Bài bị từ chối · Chỉ xem'));
  assert(readonly);assert.equal(inputs(readonly).length,0);assert(treeText(readonly).includes('Câu 1 · A'));
  radios[choice].checked=true;radios[choice].change();assert.equal(b.posts.length,0);
  await confirm();await settle();assert.equal(b.posts.length,1);
  if(product==='listening')assert.equal(b.c.recoveryNotice,'');const body=b.posts[0].body;assert.notEqual(body.operationId,first.op.payload.operationId);
  if(choice===0)assert.equal(body.recovery.snapshot.answers[1],'B');else assert.equal(body.recovery,undefined);
  assert.equal(JSON.parse(b.h.local.get(b.h.key)).snapshot.answers[1],choice===0?'B':'S');
  assert.equal(b.h.local.get(rejected[0]),rejected[1]);assert.equal(JSON.stringify(first.op),original);
 });
 for(const session of [false,true])test(product+' fresh submitted state is a receipt, not retry / session='+session,async()=>{
  const first=fixture(product,{status:409,code:'STALE_DRAFT'});await first.review();
  const image=savedImage(first),b=fullBoot(product,image,{session,submitted:true}),before=b.h.local.get(b.h.key);
  await b.open();assert.deepEqual(b.h.results,[1]);assert.equal(b.posts.length,0);
  assert.equal(b.c.current().status,'submitted');assert.equal(b.c.pendingOperation,null);
  assert.equal(b.h.local.get(b.h.key),before);
  assert(b.h.archives().some(d=>d.rejectedOperation?.payload.operationId===first.op.payload.operationId));
 });
 test(product+' quota before retry blocks dispatch and preserves unanswered operation',async()=>{
  const first=fixture(product,{status:409,code:'STALE_DRAFT'}),put=first.c.localStorage.setItem;
  first.c.localStorage.setItem=(key,raw)=>{if(JSON.parse(raw).rejectedOperation)throw Error('full');put(key,raw)};
  const before=first.local.get(first.key);
  await first.review();
  assert.equal(first.posts.length,0);
  assert.equal(first.local.get(first.key),before);
  assert.equal(first.c.pendingOperation.payload.operationId,first.op.payload.operationId);
  assert.equal(first.archives().filter(d=>d.rejectedOperation).length,0);
  assert.equal([...first.local.keys()].some(k=>k.startsWith('practice-review-pending:')),false);
 });
}
for(const product of ['reading','listening'])test(product+' known rejection keeps its hint after sessionless primary-receipt reload',async()=>{
 const first=fixture(product,{status:409,code:'STALE_DRAFT',pending:true});await first.review();
 const b=fullBoot(product,savedImage(first),{session:false});
 assert(b.c.rejectedPracticeReview(b.c.localStorage,product,b.c.identity,b.c.current()));
 assert.match(b.c.practiceSubmissionHint(b.c.pendingOperation,b.c.current()),/bị từ chối/,
  'a persisted rejection must not revert to a no-receipt retry hint');
});

for(const product of ['reading','listening']){
 for(const action of ['resume','submit'])for(const change of ['studentRef','classCode','assignmentId','bindingId','code','lesson','attempt','late','lease','pending','lateError','foreign-tab','wrong-lease']){
  test(product+' ignores mismatched '+action+' response: '+change,async()=>{
   const h=fixture(product),c=h.c,notices=[],before=h.local.get(h.key),initial=c.current();
   const reply={identity:clone(c.identity),lesson:clone(c.LESSON),attempts:[clone(initial)]};
   let apply=0;
   c.apply=()=>apply++;c.notify=x=>notices.push(x);c.recoveryNotice='old';
   c.fetch=async()=>{
    if(change==='lateError'){
      c.identity.studentRef='different';
      return Response.json({error:{code:'INVALID_DRAFT',message:'old error'}},{status:400});
    }
    if(change==='foreign-tab'||change==='wrong-lease'){
      reply.lease={owner:change==='foreign-tab'?'other':c.TAB,id:change==='wrong-lease'?'different':initial.leaseId};
    }else if(change==='late')c.identity.studentRef='different';
    else if(change==='lease')c.current().leaseId='other';
    else if(change==='pending')c.pendingOperation=clone(c.pendingOperation);
    else if(change==='attempt')reply.attempts[0].id='different';
    else if(change==='code'||change==='lesson')reply.lesson[change]='different';
    else reply.identity[change]='different';
    return Response.json(reply);
   };
   await c.perform(action,action==='resume'?{attemptId:initial.id}:h.op.payload,true);
   assert.equal(apply,0);
   assert.equal(c.current(),initial);
   assert.equal(h.local.get(h.key),before);
   assert.equal(c.recoveryNotice,'old');
   assert.equal(notices.length,['late','lateError','lease','pending'].includes(change)?0:1);
   assert.equal(c.pendingOperation.action,action);
   assert.equal(c.busy,false);
  });
 }
 test(product+' cannot rebind pending ID while another retry is in flight',()=>{
   const h=fixture(product),c=h.c;
   const args=[c.localStorage,product,c.identity,c.current()];
   const finish=recovery.rememberPracticeRejection(...args,h.op,'one');
   const other=clone(h.op);other.payload.snapshot.answers[1]='different';
   assert.equal(recovery.rememberPracticeRejection(...args,other,'two'),false);
   assert.equal(finish(false),true);
 });
}

for(const product of ['reading','listening']){
 for(const mode of ['received','lost','changed session','different owner','wrong attempt','missing receipt']){
  test(product+' final receipt behind pending draft: '+mode,async()=>{
   const {c,key,local,results,op}=fixture(product);
   local.clear();
   c.pendingOperation=null;
   const a=c.current();
   a.status='running';a.owner=c.TAB;
   const receipt={identity:clone(c.identity),lesson:clone(c.LESSON),
    attempts:[{...clone(a),status:'submitted',submissionId:'submitted-1'}]};
   if(mode==='different owner')receipt.identity.studentRef='another';
   if(mode==='wrong attempt')receipt.attempts[0].no++;
   if(mode==='missing receipt')delete receipt.attempts[0].submissionId;
   const calls=[];
   let backup;
   c.request=async path=>{
    calls.push(path);
    if(path==='/submit'){
     backup=local.get(key);
     if(mode==='lost')throw Error('offline');
     if(mode==='changed session')c.sessionToken='other';
    }
    return receipt;
   };
   await c.perform('submit',op.payload);
   assert.equal(JSON.parse(backup).snapshot.sequence,6);
   assert.equal(calls.filter(path=>path==='/submit').length,1);
   if(mode==='received'||mode==='lost'){
    assert.deepEqual(calls,mode==='lost'?['/submit','/state']:['/submit']);
    assert.deepEqual(results,[1]);
    assert.equal(c.current().status,'submitted');
    assert.equal(c.lease,null);
    assert.equal(c.pendingOperation,null);
    assert.equal(local.get(key),backup);
   }else{
    assert.deepEqual(results,[]);
    assert(c.pendingOperation);
    if(mode==='changed session')assert.deepEqual(calls,['/submit']);
   }
  });
 }
}

for(const product of ['reading','listening']){
 for(const change of ['refresh','lease','attempt number','submitted','account','token']){
  test(product+' queued submit after autosave: '+change,async()=>{
   const {c,local,results,op}=fixture(product);
   local.clear();c.pendingOperation=null;
   const a=c.current();a.status='running';a.owner=c.TAB;
   const reply={identity:clone(c.identity),lesson:clone(c.LESSON),
    attempts:[{...clone(a),status:'submitted',submissionId:'receipt'}]};
   let sent=0;
   c.serial=async fn=>{
    c.identity=clone(c.identity);
    c.apply({attempts:[clone(a)]});
    if(change==='lease')c.lease={id:'other'};
    if(change==='attempt number')c.current().no++;
    if(change==='submitted')c.current().status='submitted';
    if(change==='account')c.identity.studentRef='other';
    if(change==='token')c.sessionToken='other';
    return fn();
   };
   c.request=async path=>{assert.equal(path,'/submit');sent++;return reply;};
   await c.perform('submit',op.payload);
   assert.equal(sent,Number(change==='refresh'));
   assert.deepEqual(results,change==='refresh'?[1]:[]);
  });
 }
}

for(const product of ['reading','listening'])for(const stage of ['first','confirm']){
 for(const fault of ['number','code','lesson','receipt','owner','ok']){
  test(product+' resume receipt '+stage+' '+fault,async()=>{
   const h=fixture(product,{pending:true}),c=h.c;
   await h.conflict();
   const before=h.local.get(h.key),pending=c.pendingOperation;
   let reads=0;
   c.request=async path=>{
    assert.equal(path,'/state');reads++;
    const last={...clone(h.op.payload.snapshot),status:'submitted',submissionId:'receipt-valid'};
    const state={identity:clone(c.identity),lesson:clone(c.LESSON),attempts:[last]};
    if(stage==='confirm'&&reads===1){
     last.status='paused';delete last.submissionId;last.answers={1:'S'};return state;
    }
    if(fault==='number')last.no++;
    if(fault==='code')state.lesson.code='different';
    if(fault==='lesson')state.lesson.lesson++;
    if(fault==='receipt')delete last.submissionId;
    if(fault==='owner')state.identity.studentRef='other';
    return state;
   };
   if(stage==='confirm')await h.review();else{c.reviewResume();await settle();}
   assert.equal(reads,stage==='first'?1:2);
   assert.deepEqual(h.results,fault==='ok'?[1]:[]);
   assert.equal(c.pendingOperation,fault==='ok'?null:pending);
   assert.equal(h.local.get(h.key),before);
   assert.equal(h.posts.length,0);
  });
 }
}

for(const product of ['reading','listening'])for(const stage of ['first','confirm']){
 for(const fault of ['number','missing','zero','negative','fraction','string','unsafe','code','lesson','no lesson','owner','attempt','class']){
  test(product+' unfinished scope '+stage+' '+fault,async()=>{
   const h=fixture(product,{pending:true}),c=h.c;
   await h.conflict();
   const before=[...h.local],pending=c.pendingOperation,bytes=JSON.stringify(pending);
   let reads=0,opened=0,writes=0;
   const open=c.openModal;
   c.openModal=(...args)=>{opened++;return open(...args)};
   c.request=async path=>{
    if(path!=='/state'){writes++;throw Error('unexpected request')}
    reads++;
    const last={...clone(h.op.payload.snapshot),status:'paused',answers:{1:'S'}};
    const state={identity:clone(c.identity),lesson:clone(c.LESSON),attempts:[last]};
    if(stage==='confirm'&&reads===1)return state;
    if(fault==='number')last.no++;
    if(fault==='missing')delete last.no;
    if(fault==='zero')last.no=0;
    if(fault==='negative')last.no=-1;
    if(fault==='fraction')last.no=1.5;
    if(fault==='string')last.no='1';
    if(fault==='unsafe')last.no=2**53;
    if(fault==='code')state.lesson.code='different';
    if(fault==='lesson')state.lesson.lesson++;
    if(fault==='no lesson')delete state.lesson;
    if(fault==='owner')state.identity.studentRef='other';
    if(fault==='attempt')last.id='other';
    if(fault==='class')state.identity.classCode='other';
    return state;
   };
   if(stage==='confirm')await h.review();else{c.reviewResume();await settle();}
   assert.equal(reads,stage==='first'?1:2);
   assert.equal(opened,stage==='first'?0:1);
   assert.equal(writes,0);
   assert.equal(h.posts.length,0);
   assert.deepEqual(h.results,[]);
   assert.equal(c.pendingOperation,pending);
   assert.equal(JSON.stringify(c.pendingOperation),bytes);
   assert.deepEqual([...h.local],before);
  });
 }
}

for(const product of ['reading','listening'])for(const pick of [0,1])for(const race of [false,true]){
 test(product+' resume after refusal with lease '+pick+' race='+race,async()=>{
  const first=fixture(product,{status:409,code:'STALE_DRAFT',pending:true});
  await first.review();
  const image=savedImage(first),row=image.local.find(([k])=>k===first.key);
  const draft=JSON.parse(row[1]);draft.snapshot.sequence=12;row[1]=JSON.stringify(draft);
  const b=fullBoot(product,image),{c,h}=b,original=c.request,apply=c.apply,posts=[];
  let after,entered=0;
  c.startPlayback=async()=>{entered++};
  c.apply=value=>{apply(value);c.lease=value.lease??null};
  c.request=async(path,body)=>{
   if(path==='/state')return original(path,body);
   posts.push(path);
   if(path==='/activate'){entered++;return after}
   assert.equal(path,'/resume');
   if(race){
    const latest=clone(draft);latest.snapshot.answers[1]='C';
    h.local.set(h.key,JSON.stringify(latest));
   }
   after={identity:clone(c.identity),lesson:clone(c.LESSON),lease:{id:'new',owner:c.TAB},
    attempts:[{...clone(first.op.payload.snapshot),status:'running',leaseId:'new',sequence:8,answers:{1:pick?'S':'B'}}]};
   return after;
  };
  const confirm=await b.open(),radios=inputs(c.modal.querySelector('[data-drafts]'));
  assert.equal(radios.length,2);radios[pick].checked=true;radios[pick].change();
  await confirm();await settle();
  const saved=JSON.parse(h.local.get(h.key));
  assert.equal(posts.filter(p=>p==='/resume').length,1);
  assert.equal(posts.includes('/submit'),false);
  assert.equal(c.route,race?'resume':'exercise');
  assert.equal(entered,race?0:1);
  assert.equal(saved.snapshot.answers[1],race?'C':pick?'S':'B');
  if(!race)assert(saved.snapshot.sequence>12);
  assert(h.archives().some(a=>a.rejectedOperation?.payload?.operationId===first.op.payload.operationId));
 });
}

test('reviewed resume advances only past the exact observed draft after a new grant',()=>{
 for(const fault of ['none','absent','unseen','action','attempt','owner','unchanged','changed','equal','lower','overflow','fraction','lease','wrong grant','old id','zero','missing','negative']){
  const scope={product:'reading',attemptId:'a',bindingId:'b',studentRef:'s',classCode:'C',assignmentId:null};
  const draft=(sequence,id)=>({reviewOwner:{...scope},attemptId:'a',lease:{id},snapshot:{sequence,answers:{1:'B'}},pendingOperation:null});
  const old=draft(12,'before'),next=draft(9,'after'),key='fixture';
  const op={action:'resume',payload:{attemptId:'a',operationId:'op'}};
  if(fault==='action')op.action='reset';
  if(fault==='attempt')op.payload.attemptId='other';
  if(fault==='owner')old.reviewOwner.studentRef='other';
  if(fault==='unchanged')old.lease.id='after';
  if(fault==='equal')old.snapshot.sequence=9;
  if(fault==='lower')old.snapshot.sequence=7;
  if(fault==='overflow')old.snapshot.sequence=Number.MAX_SAFE_INTEGER;
  if(fault==='fraction')old.snapshot.sequence=12.5;
  if(fault==='lease')old.lease.id='';
  if(fault==='old id')old.attemptId='other';
  if(fault==='zero')next.snapshot.sequence=0;
  if(fault==='missing')delete next.snapshot.sequence;
  if(fault==='negative')next.snapshot.sequence=-1;
  const raw=JSON.stringify(old),data=new Map([[key,raw]]);
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const grant={key,raw,reviewedRaw:raw,attemptId:'a',leaseId:'after'};
  if(fault==='absent')delete grant.reviewedRaw;
  if(fault==='unseen')grant.raw='different';
  if(fault==='changed')data.set(key,raw+' ');
  if(fault==='wrong grant')grant.leaseId='other';
  const before=next.snapshot.sequence;
  try{recovery.savePracticeDraft(storage,key,next,scope,'tab',grant,op)}
  catch(e){assert(['missing','negative','old id','lease'].includes(fault),fault)}
  assert.equal(next.snapshot.sequence,fault==='none'?13:fault==='equal'?10:before,fault);
 }
});

test('invalid prior draft fields cannot advance a reviewed save',()=>{
 const scope={product:'reading',attemptId:'a',bindingId:'b',studentRef:'s',classCode:'C',assignmentId:null};
 for(const fault of ['confirmation','payload','snapshot','null','lease','empty']){
  const old={reviewOwner:scope,attemptId:'a',lease:{id:'before'},snapshot:{sequence:12}};
  const next={...old,lease:{id:'after'},snapshot:{sequence:9}};
  if(fault==='snapshot')delete old.snapshot;
  if(fault==='lease')delete old.lease;
  const raw=fault==='empty'?null:JSON.stringify(fault==='null'?null:old);
  const data=new Map([['draft',raw]]);
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const grant={key:'draft',raw,reviewedRaw:raw,attemptId:'a',leaseId:'after'};
  const confirmed=fault==='confirmation'?undefined:{action:'resume',payload:fault==='payload'?undefined:{attemptId:'a'}};
  assert.equal(recovery.savePracticeDraft(storage,'draft',next,scope,'tab',grant,confirmed),fault==='empty');
  assert.equal(next.snapshot.sequence,9);
  if(fault!=='empty')assert.equal(data.get('draft'),raw);
 }
});

for(const product of ['reading','listening'])for(const choice of [0,1])
for(const mode of ['ahead','changed','wrong-owner','aligned'])test(product+' rejected submit then confirmed lease / '+choice+' / '+mode,async()=>{
 const first=fixture(product,{status:409,code:'STALE_DRAFT'});
 const raw=JSON.parse(first.local.get(first.key));
 raw.snapshot.sequence=mode==='aligned'?6:12;
 raw.snapshot.notes='B remains available';
 first.local.set(first.key,JSON.stringify(raw));await first.review();
 const boot=fullBoot(product,savedImage(first)),{c,h}=boot,paths=[];
 const server={...clone(first.op.payload.snapshot),answers:{1:'S'},status:'paused',sequence:5,no:1};
 let granted=null;
 c.startPlayback=async(id,proof)=>{assert.equal(id,server.id);assert.equal(proof.id,'renewed');paths.push('play')};
 const state=()=>({identity:clone(c.identity),lesson:clone(c.LESSON),attempts:[clone(server)]});
 c.apply=data=>{Object.assign(c.current(),clone(data.attempts.at(-1)));if(data.lease)c.lease=data.lease};
 c.fetch=async(url,options)=>{
  const path=new URL(url).pathname;
  if(path==='/state')return Response.json(state());
  const body=JSON.parse(options.body);paths.push(path);
  if(path==='/activate'){
   assert.equal(body.lease.id,'renewed');
   return Response.json({...state(),attempts:[{...granted,status:'running'}]});
  }
  assert.equal(path,'/resume');
  if(!choice)assert.equal(body.recovery.snapshot.answers[1],'B');
  else assert.equal(body.recovery,undefined);
  const lease={id:'renewed',owner:mode==='wrong-owner'?'foreign':c.TAB};
  granted={...clone(server),...clone(body.recovery?.snapshot||{}),leaseId:lease.id,sequence:6};
  if(mode==='changed'){
   const later=clone(raw);later.snapshot.notes='second tab';later.snapshot.sequence++;
   h.local.set(h.key,JSON.stringify(later));
  }
  return Response.json({...state(),attempts:[granted],lease});
 };
 const act=await boot.open(),box=c.modal.querySelector('[data-drafts]');
 const radios=inputs(box);assert.equal(radios.length,2);radios[choice].checked=true;radios[choice].change();
 await act();await settle();
 const local=JSON.parse(h.local.get(h.key));
 if(mode==='changed'||mode==='wrong-owner'){
  assert.deepEqual(paths,['/resume']);assert.equal(c.route,'resume');
  assert.equal(local.snapshot.notes,mode==='changed'?'second tab':'B remains available');
  assert.equal(local.lease.id,'synthetic-lease');
 }else{
  assert.deepEqual(paths,['/resume',product==='reading'?'/activate':'play']);assert.equal(c.route,'exercise');
  assert.equal(local.lease.id,'renewed');assert.equal(local.snapshot.sequence,mode==='aligned'?7:13);
  assert.equal(local.snapshot.answers[1],choice===0?'B':'S');
  if(choice===1)assert(h.archives().some(d=>d.snapshot.notes==='B remains available'));
 }
 assert(h.archives().some(d=>d.rejectedOperation?.payload.operationId==='synthetic-op'));
});

for(const product of ['reading','listening'])test(product+' confirmed lease lookup stays off the submit path',async()=>{
 const h=fixture(product,{status:409,code:'STALE_DRAFT'});
 const raw=h.local.get(h.key);let reads=0;
 h.c.observePracticeDraft=()=>{reads++;throw Error('No lease grant for submit')};
 await h.review();
 assert.equal(reads,0);assert.equal(h.posts.length,1);assert.equal(h.local.get(h.key),raw);
 assert.equal(JSON.parse(h.posts[0]).operationId,h.op.payload.operationId);
 assert.equal(h.c.pendingOperation.rejectedDraft,true);
});

for(const product of ['reading','listening'])for(const fault of ['no lease','no attempt','no observation']){
 test(product+' confirmed lease is scoped to a complete handoff / '+fault,async()=>{
  const h=fixture(product),c=h.c;
  const before=h.local.get(h.key),records=[];
  const reply={identity:c.identity,lesson:c.LESSON,attempts:[clone(c.current())]};
  if(fault!=='no lease')reply.lease={id:'fresh',owner:c.TAB};
  if(fault==='no attempt')reply.attempts=[];
  if(fault==='no observation')c.observePracticeDraft=()=>undefined;
  c.pendingOperation=null;
  c.fetch=async url=>{assert(url.endsWith('/begin'));return Response.json(reply)};
  // Inspect the handoff at the boundary before persist can update local storage.
  c.persist=(schedule,grant,op)=>{records.push({schedule,grant,action:op.action});return false};
  await c.perform('begin',{},true);
  assert.equal(h.local.get(h.key),before);assert.equal(h.results.length,0);
  assert.equal(records.length,1);
  assert.equal(records[0].schedule,false);assert.equal(records[0].action,'begin');
  if(fault==='no attempt'){
   assert.equal(records[0].grant.attemptId,undefined);
   assert.equal(records[0].grant.leaseId,'fresh');
  }else assert.equal(records[0].grant,undefined);
 });
}

function receiptFixture(product,{identical=false}={}){
 const h=fixture(product,{pending:true}),{c}=h,log={actions:[],dialogs:0,notifications:[],calls:0};
 if(identical){
  const d=JSON.parse(h.local.get(h.key));d.snapshot=clone(h.op.payload.snapshot);
  h.local.set(h.key,JSON.stringify(d));
 }
 const request=c.request;
 c.request=async(...args)=>{log.actions.push(args[0]);return request(...args)};
 c.notify=(message,inCard)=>log.notifications.push([message,inCard]);
 c.openModal=()=>{log.dialogs++};
 const original=c.reviewPracticeResume;
 c.reviewPracticeResume=opts=>{
  log.calls++;
  log.canWrite=typeof opts.retry==='function'||typeof opts.resume==='function';
  return original(opts);
 };
 return {...h,log,check:async()=>{c.reviewResume(true);await settle()}};
}

for(const product of ['reading','listening']){
 for(const identical of [true,false]){
  test(product+' receipt only reads once, no replay or confirmation even when same draft '+identical,async()=>{
   const h=receiptFixture(product,{identical}),before=[...h.local];
   await h.check();
   assert.deepEqual(h.log.actions,['/state']);assert.equal(h.log.calls,1);assert.equal(h.log.canWrite,false);
   assert.equal(h.log.dialogs,0);assert.deepEqual(h.posts,[]);assert.deepEqual(h.results,[]);
   assert.equal(h.c.pendingOperation,h.op);assert.deepEqual([...h.local],before);
   assert.deepEqual(h.log.notifications,[['Đang kiểm tra kết quả…',true],['Chưa thấy biên nhận cho lần này. Bài chưa được gửi lại. Bạn có thể kiểm tra lại sau.',true]]);
   h.submitted();await h.check();
   assert.deepEqual(h.log.actions,['/state','/state']);assert.deepEqual(h.results,[1]);assert.deepEqual(h.posts,[]);
   assert.equal(h.c.pendingOperation,null);assert.equal(h.local.get(h.key),before[0][1]);
   if(!identical)assert(h.archives().some(d=>d.snapshot.answers[1]==='B'));
  });
 }
 test(product+' Continue is still a deliberate retry of the exact same command after a read',async()=>{
  const h=receiptFixture(product,{identical:true});await h.check();
  const replay=[];h.c.perform=(...args)=>replay.push(args);
  h.c.reviewResume();await settle();
  assert.deepEqual(h.log.actions,['/state','/state']);assert.equal(h.log.canWrite,true);
  assert.equal(h.log.dialogs,0);assert.equal(replay.length,1);
  assert.deepEqual(replay[0],['submit',h.op.payload,true]);
 });
 for(const type of ['offline','other route','no command','rejected','different attempt']){
  test(product+' receipt lookup ignored for '+type,async()=>{
   const h=receiptFixture(product);
   if(type==='offline')h.c.navigator.onLine=false;
   if(type==='other route')h.c.route='prep';
   if(type==='no command')h.c.pendingOperation=null;
   if(type==='rejected')h.op.rejectedDraft=true;
   if(type==='different attempt')h.op.payload.attemptId='some-other-attempt';
   await h.check();
   assert.deepEqual(h.log.actions,[]);assert.deepEqual(h.log.notifications,[]);assert.equal(h.log.calls,0);
   assert.deepEqual(h.posts,[]);assert.deepEqual(h.results,[]);
  });
 }
 for(const type of ['network','wrong person','wrong lesson','wrong no','no receipt','changed user','changed snapshot','new request']){
  test(product+' receipt lookup discards '+type+' without retry, stale result or dialog',async()=>{
   const h=receiptFixture(product),{c}=h,orig=c.request;
   h.submitted();
   c.request=async(...args)=>{
    const data=await orig(...args);
    if(type==='network')throw Error('offline');
    if(type==='wrong person')data.identity.studentRef='not-me';
    if(type==='wrong lesson')data.lesson.code='different';
    if(type==='wrong no')data.attempts[0].no=2;
    if(type==='no receipt')delete data.attempts[0].submissionId;
    if(type==='changed user')c.identity={...c.identity,bindingId:'different'};
    if(type==='changed snapshot')h.local.set(h.key,h.local.get(h.key)+' ');
    if(type==='new request')c.reviewResume.active={};
    return data;
   };
   await h.check();
   assert.deepEqual(h.log.actions,['/state']);assert.deepEqual(h.posts,[]);assert.deepEqual(h.results,[]);
   assert.equal(h.c.pendingOperation,h.op);assert.equal(h.log.dialogs,0);assert.deepEqual(h.archives(),[]);
   assert.deepEqual(h.log.notifications[0],['Đang kiểm tra kết quả…',true]);
   if(type==='changed user'||type==='new request')assert.equal(h.log.notifications.length,1);
   else assert.deepEqual(h.log.notifications[1],['Chưa xác minh được kết quả. Bài chưa được gửi lại. Giữ thẻ này mở và kiểm tra lại.',true]);
  });
 }
}

test('A network notice goes before both receipt actions and stays in the card',()=>{
 for(const action of ['lookup-receipt','other','empty','no dataset']){
  const before=[],view=[],notice={setAttribute(){},style:{},getBoundingClientRect:()=>({top:160,bottom:190})};
  const previousElementSibling=action==='empty'?null:{dataset:action==='no dataset'?null:{action},before:x=>before.push(['first',x])};
  const button={ownerDocument:{defaultView:{innerHeight:340},createElement:()=>notice},
   previousElementSibling,before:x=>before.push(['resume',x]),scrollIntoView:({block})=>view.push(block),
   closest:()=>({querySelector:()=>null}),getBoundingClientRect:()=>({bottom:400})};
  const root={querySelector:s=>s.startsWith('.resume-card')?button:null};
  assert.equal(recovery.showPracticeRecoveryNotice(root,'Synthetic notice'),true);
  assert.deepEqual(before,[[action==='lookup-receipt'?'first':'resume',notice]]);
  assert.equal(notice.textContent,'Synthetic notice');assert.deepEqual(view,['end']);
 }
});

for(const product of ['reading','listening']){
 test(product+' manual Continue keeps the original in-card notice on failed verification',async()=>{
  const h=receiptFixture(product);
  h.c.request=async()=>{throw Error('offline')};
  h.c.reviewResume();await settle();
  assert.deepEqual(h.log.notifications,[['Chưa xác minh được bản hiện tại. Giữ thẻ này mở và bấm Tiếp tục để kiểm tra lại.',true]]);
  assert.deepEqual(h.posts,[]);assert.deepEqual(h.results,[]);
 });
 test(product+' receipt lookup cannot report a stale negative after comparison',async()=>{
  const h=receiptFixture(product),get=h.c.localStorage.getItem;
  let reads=0;
  h.c.localStorage.getItem=k=>k===h.key&&++reads>=3?get(k)+' ':get(k);
  await h.check();
  assert(reads>=3);assert.deepEqual(h.posts,[]);assert.deepEqual(h.results,[]);
  assert.deepEqual(h.log.notifications.at(-1),['Chưa xác minh được kết quả. Bài chưa được gửi lại. Giữ thẻ này mở và kiểm tra lại.',true]);
 });
 test(product+' only the submitted command may defer the warning until the resume card is present',()=>{
  const source=fs.readFileSync(new URL('../'+product+'-practice/app.js',import.meta.url),'utf8');
  const c={route:'exercise',saveError:false},op={action:'submit'};
  vm.runInNewContext(method(source,'notify'),c);
  c.notify('Waiting for the receipt',true,op);
  assert.equal(c.notify.held.submission,op);assert.equal(c.notify.held.message,'Waiting for the receipt');
 });
}
