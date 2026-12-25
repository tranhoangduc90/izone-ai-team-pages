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
  submitted:()=>{saved={...saved,status:'submitted'}}};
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
   assert.deepEqual([...h.local],h.dispatch[0],'no local-storage writes after dispatch');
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
