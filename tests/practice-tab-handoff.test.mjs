import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {ownedPracticeDraft,practiceResultMatches,rejectedPracticeReview,practiceRecovery,observePracticeDraft,savePracticeDraft,retryPracticeDraft} from '../shared/practice-recovery-v1.mjs';

for(const skill of ['reading','listening']){
 const src=readFileSync(new URL('../'+skill+'-practice/app.js',import.meta.url),'utf8');
 const method=name=>src.match(new RegExp('(?:async )?function '+name+'\\([^]*?\\n}'))[0];
 function setup(){
  const a={id:'one',leaseId:'mine',sequence:5,status:'paused',remainingMs:1000};
  const data={attemptId:'one',lease:{id:'mine'},snapshot:{sequence:10,notes:'new',activeMs:7},remainingMs:900};
  const ctx={ownedPracticeDraft,rejectedPracticeReview,practiceRecovery,observePracticeDraft,savePracticeDraft,TAB:'tab',current:()=>a,identity:{bindingId:'demo',studentRef:'student'},cacheKey:()=>'demo',
   snapshot:()=>({sequence:a.sequence}),lease:{id:'mine'},sessionStorage:{getItem:()=>null},
   localStorage:{getItem:()=>JSON.stringify(data),setItem:(key,value)=>ctx.writes.push(JSON.parse(value))},
   writes:[],performance:{now:()=>1},emitReadingJournal(){},observeReadingTimer(){},hasAnnotationBackup:()=>true,
   showStorageError(){throw Error('unexpected storage error')},pendingOperation:{action:'submit'}};
  vm.runInNewContext(method('persist')+'\n'+method('recoverLocal'),ctx);
  return {a,data,ctx};
 }
 for(const kind of ['different','blank','notes','identical','newer','pending','session']){
  test(skill+' opening equal revision before choosing a draft: '+kind,()=>{
   const {ctx,a,data}=setup();
   Object.assign(ctx.identity,{classCode:'C',assignmentId:'A'});
   data.reviewOwner={...ctx.identity};
   a.answers={1:'server'};a.annotations=[{note:'server note'}];
   const expected=['different','blank','notes'].includes(kind);
   data.snapshot={sequence:kind==='newer'?6:5,activeMs:7,
    answers:{1:kind==='blank'?'':kind==='identical'||kind==='notes'?'server':'local'},
    annotations:[{note:kind==='identical'?'server note':'local note'}]};
   const op={action:'submit',payload:{operationId:'sent'}};
   if(kind==='pending')data.pendingOperation=op;
   if(kind==='session')ctx.sessionStorage.getItem=()=>JSON.stringify(op);
   const raw=JSON.stringify(data);
   ctx.recoverLocal();
   assert.equal(a.answers[1],expected?'server':data.snapshot.answers[1]);
   assert.equal(a.annotations[0].note,expected?'server note':data.snapshot.annotations[0].note);
   assert.equal(a.status,'paused');
   assert.equal(ctx.pendingOperation?.payload?.operationId,['pending','session'].includes(kind)?'sent':undefined);
   assert.equal(ctx.writes.length,0);
   assert.equal(JSON.stringify(data),raw);
   if(expected){
    assert.equal(ctx.lease,null);
    assert.equal(practiceRecovery(a,data).snapshot,data.snapshot);
   }
  });
 }
 for(const key of ['bindingId','studentRef','classCode','assignmentId','missing','malformed','same']){
  test(skill+' restore requires matching explicit owner '+key,()=>{
   const {ctx,data,a}=setup();
   Object.assign(ctx.identity,{classCode:'C',assignmentId:'W'});
   data.reviewOwner={...ctx.identity};
   if(key==='missing')delete data.reviewOwner;
   else if(key==='malformed')data.reviewOwner=null;
   else if(key!=='same')data.reviewOwner[key]='other';
   data.pendingOperation={action:'submit',payload:{operationId:'pending'}};
   const allowed=key==='same'||key==='missing';
   ctx.hasAnnotationBackup=()=>false;
   ctx.annotationBackupKey=()=>'annotations';
   ctx.recoverLocal();
   assert.equal(a.notes,allowed?'new':undefined);
   assert.equal(ctx.pendingOperation?.action,allowed?'submit':undefined);
   assert.equal(ctx.writes.length,0);
   if(!allowed){
    const next={...data,reviewOwner:{...ctx.identity},snapshot:{sequence:11}};
    const primary=JSON.stringify(data);
    const writes=[];
    const storage={getItem:k=>k==='main'?primary:null,setItem:k=>writes.push(k)};
    assert.equal(savePracticeDraft(storage,'main',next,{...ctx.identity,product:skill,attemptId:'one'},'new'),false);
    assert.equal(writes.length,1);
    assert.notEqual(writes[0],'main');
   }
  });
 }
 test(skill+' revoked tab leaves draft and receipt intact',()=>{
  const {ctx,a}=setup();
  for(const lease of [null,{}, {id:''}]){
   ctx.lease=lease;
   assert.equal(ctx.persist(false),true);
   assert.equal(a.sequence,5);
   assert.equal(ctx.writes.length,0);
   assert.equal(ctx.pendingOperation.action,'submit');
  }
 });
 test(skill+' owned tab saves the next sequence and pending receipt',()=>{
  const {ctx,data}=setup();
  data.snapshot.sequence=5;
  assert.equal(ctx.persist(false),true);
  assert.equal(ctx.writes[0].snapshot.sequence,6);
  assert.equal(ctx.writes[0].pendingOperation.action,'submit');
 });
 test(skill+' restore requires a real lease on both sides',()=>{
  for(const valid of [true,false]){
   const {ctx,data,a}=setup();
   if(!valid){delete a.leaseId;delete data.lease.id}
   ctx.recoverLocal();
   assert.equal(a.sequence,valid?10:5);
   assert.equal(a.notes,valid?'new':undefined);
   assert.equal(ctx.lease?.id,valid?'mine':undefined);
  }
 });
 for(const change of ['attempt','lease','revoked','closed','noProof','unchanged']){
  test(skill+' delayed pulse failure with '+change,async()=>{
   const {a,ctx,data}=setup();
   data.snapshot.sequence=a.sequence;
   a.status='running';
   const errors=[],notices=[];
   if(change==='noProof')ctx.lease=null;
   Object.assign(ctx,{route:'exercise',busy:false,activating:false,pulsePending:false,debounce:null,
    bufferingCheck:null,clearTimeout,structuredClone,serial:fn=>fn(),consumeTime(){},rememberScroll(){},
    serverCapabilities:{},stopLocal:code=>errors.push(code),notify:message=>notices.push(message),
    request:async()=>{
     if(change==='attempt')ctx.current=()=>({...a,id:'replacement'});
     if(change==='lease')ctx.lease={id:'replacement'};
     if(change==='closed')ctx.current=()=>null;
     if(change==='revoked')ctx.lease=null;
     throw Object.assign(new Error('offline'),{code:'NETWORK'});
    }});
   vm.runInNewContext(method('sendPulse'),ctx);
   await ctx.sendPulse();
   assert.deepEqual(errors,change==='unchanged'?['NETWORK']:[]);
   assert.equal(ctx.pulsePending,false);
   assert.equal(ctx.writes.length,change==='noProof'?0:1);
   assert.deepEqual(notices,change==='unchanged'?['offline']:[]);
  });
 }
 for(const kind of ['valid','missing','foreign','absent','noLease','otherAttempt','overLimit']){
  test(skill+' resume and restore state '+kind,()=>{
   const {ctx,a,data}=setup(),calls=[],journal=[],reviewed=[],checked=[];
   data.snapshot.annotations=Array(kind==='overLimit'?201:1).fill({});
   if(kind==='missing'){delete data.lease.id;delete a.leaseId;}
   if(kind==='noLease')delete data.lease;
   if(kind==='otherAttempt')data.attemptId='another';
   if(kind==='foreign')data.lease.id='other';
   if(kind==='absent')ctx.localStorage.getItem=()=>null;
   const fits=(id,value)=>{checked.push(id);return value.snapshot.annotations.length<=200};
   Object.assign(ctx,{navigator:{onLine:true},TAB:'demo',annotationLimit:200,fitsRecovery:fits,fitsResume:fits,
    reviewRecoveryAnnotations:id=>reviewed.push(id),reviewResume:()=>calls.push(['review',{}]),perform:(action,input)=>calls.push([action,input]),
    emitReadingJournal:(event,info)=>journal.push([event,info])});
   ctx.recoverLocal();
   const match=kind==='valid'||kind==='overLimit';
   if(skill==='reading'){
    assert.equal(journal[0][0],'restore');
    assert.equal(journal[0][1].state,match?'local':kind==='absent'?'server':'rejected');
    assert.equal(journal[0][1].leaseMatches,match||kind==='otherAttempt');
    assert.equal(journal[0][1].attemptMatches,!['absent','otherAttempt'].includes(kind));
    assert.equal(journal[0][1].remainingMs,match?900:1000);
   }
   ctx.changingStudent=false;
   vm.runInNewContext(method('resume'),ctx);
   ctx.resume();
   if(kind==='overLimit'){
    assert.deepEqual(reviewed,['one']);
    assert.equal(calls.length,0);
   }else if(kind==='valid'){
    assert.deepEqual(calls,[['review',{}]]);
    assert.deepEqual(checked,['one']);
   }else{
    assert.equal(calls.length,1);
    assert.equal(calls[0][0],'resume');
    assert.deepEqual(checked,match?['one']:[]);
    assert.equal(calls[0][1].recovery?.snapshot.sequence,match?10:undefined);
   }
  });
 }
 for(const mode of ['manual','timeout']){
  test(skill+' '+mode+' requires a current lease before finishing',()=>{
   for(const proof of [null,{}, {id:''},{id:'mine'}]){
    const {ctx,a,data}=setup(),sent=[];
    data.snapshot.sequence=a.sequence;
    a.status=mode==='timeout'?'running':'paused';
    Object.assign(ctx,{lease:proof,busy:false,activating:false,consumeTime(){},rememberScroll(){},stopAudio(){},
     perform:(action,payload)=>sent.push([action,payload])});
    vm.runInNewContext(src.split('\n').find(line=>line.startsWith('function finish(')),ctx);
    ctx.finish(mode);
    assert.equal(sent.length,proof?.id?1:0);
    assert.equal(ctx.writes.length,sent.length);
    if(sent.length){
     assert.equal(sent[0][0],'submit');
     assert.equal(sent[0][1].lease,proof);
     assert.equal(sent[0][1].method,mode);
    }
   }
  });
 }
 test(skill+' stale Enter cannot reopen a submit dialog',()=>{
  const {ctx}=setup(),dialogs=[];
  Object.assign(ctx,{total:()=>4,countAnswered:()=>2,openModal:title=>dialogs.push(title)});
  vm.runInNewContext(src.match(/function requestSubmit\(\) \{[^]*?\n  \}/)[0],ctx);
  for(const proof of [null,{}, {id:''}]){
   ctx.lease=proof;
   ctx.requestSubmit();
   assert.equal(dialogs.length,0);
  }
  ctx.lease={id:'mine'};
  ctx.requestSubmit();
  assert.equal(dialogs.length,1);
 });
 for(const mode of ['revoked','newer','current','quota','other','otherAttempt','classCode','assignmentId']){
  test(skill+' retry after failed storage: '+mode,()=>{
   const {ctx,a,data}=setup(),events=[],map=new Map();
   data.snapshot.sequence=5;
   map.set('demo',JSON.stringify(data));
   let full=true;
   Object.assign(ctx,{retryPracticeDraft,localStorage:{getItem:k=>map.get(k)??null,setItem(k,v){
    if(full)throw Error('quota');
    map.set(k,v);
   }},stopAudio(){},snapshot:()=>({answers:{3:'A'}}),showStorageError:()=>events.push('storage'),
    render:()=>events.push('render'),navigate:x=>events.push(x)});
   assert.equal(ctx.persist(false),false);
   assert.equal(ctx.saveError,true);
   const failed=ctx.persist.failed;
   assert.equal(JSON.parse(failed.raw).snapshot.answers[3],'A');
   full=mode==='quota';
   if(mode==='revoked'||mode==='newer'){
    data.lease.id='another';
    data.snapshot={sequence:6,answers:{3:'B'}};
    map.set('demo',JSON.stringify(data));
    if(mode==='revoked')ctx.lease=null;
   }
   if(mode==='other')ctx.identity={bindingId:'other',studentRef:'student'};
   if(mode==='otherAttempt')a.id='second';
   if(mode==='classCode'||mode==='assignmentId')ctx.identity[mode]='new';
   const before=map.get('demo');
   vm.runInNewContext(method('retryStorage'),ctx);
   ctx.retryStorage();
   const blocked=['quota','other','otherAttempt','classCode','assignmentId'].includes(mode);
   assert.deepEqual(events,['storage',blocked?'storage':mode==='current'?'render':'resume']);
   if(mode!=='current')assert.equal(map.get('demo'),before);
   if(blocked){
    assert.equal(map.size,1);
    assert.equal(ctx.persist.failed,failed);
    assert.equal(ctx.saveError,true);
    return;
   }
   assert.equal(ctx.saveError,false);assert.equal(ctx.persist.failed,null);
   assert.equal(map.size,mode==='current'?1:2);
   assert.equal(a.sequence,mode==='current'?6:5);
   if(mode!=='current')assert.equal(ctx.lease,null);
   assert.equal(JSON.parse([...map.values()].at(-1)).snapshot.answers[3],'A');
  });
 }
 for(const condition of ['newer','otherLease','otherAttempt','quota','owned']){
  test(skill+' answer before storage event: '+condition,()=>{
   const {ctx,a,data}=setup(),events=[],map=new Map();
   if(condition!=='newer')data.snapshot.sequence=5;
   if(condition==='otherLease')data.lease.id='foreign';
   if(condition==='otherAttempt')data.attemptId='other';
   const before=JSON.stringify(data);
   map.set('demo',before);
   Object.assign(a,{status:'running',answers:{}});
   Object.assign(ctx,{localStorage:{getItem:k=>map.get(k)??null,setItem(k,value){
    if(condition==='quota')throw new Error('quota');
    map.set(k,value);
   }},writable:()=>a.status==='running',consumeTime(){},stopAudio(){},setActivating(){},
    snapshot:()=>({answers:a.answers}),debounce:null,clearTimeout,route:'prep',
    savedStatus:()=>events.push('saved'),updateProgress(){},closeModal(){},
    navigate:screen=>events.push(screen),showStorageError:()=>events.push('storage')});
   vm.runInNewContext(src.split('\n').find(line=>line.startsWith('function saveAnswer(')),ctx);
   ctx.saveAnswer({dataset:{answer:'3'},value:'unconfirmed'});
   assert.equal(a.answers[3],'unconfirmed');
   assert.equal(a.sequence,condition==='owned'?6:5);
   assert.deepEqual(events,[condition==='owned'?'saved':condition==='quota'?'storage':'resume']);
   if(condition==='owned'){
    assert.equal(JSON.parse(map.get('demo')).snapshot.answers[3],'unconfirmed');
    return;
   }
   assert.equal(map.get('demo'),before);
   assert.equal(a.status,'paused');
   if(condition==='quota'){assert.equal(map.size,1);return;}
   assert.equal(ctx.lease,null);
   assert.equal(map.size,2);
   const backup=JSON.parse([...map.values()][1]);
   assert.equal(backup.snapshot.answers[3],'unconfirmed');
   assert.equal(backup.pendingOperation.action,'submit');
  });
 }
 test(skill+' never advertise a save after lease revocation',()=>{
  const {ctx,a}=setup();
  a.answers={};
  const events=[];
  Object.assign(ctx,{lease:null,writable:()=>true,consumeTime(){},savedStatus:()=>events.push('saved'),updateProgress:()=>events.push('progress')});
  vm.runInNewContext(src.split('\n').find(line=>line.startsWith('function saveAnswer(')),ctx);
  ctx.saveAnswer({dataset:{answer:'3'},value:'stale'});
  assert.deepEqual(events,[]);
  assert.equal(ctx.writes.length,0);
  assert.deepEqual(a.answers,{});
 });
 test(skill+' non-writable attempt with a lease never edits in memory',()=>{
  const {ctx,a}=setup();
  a.answers={};
  Object.assign(ctx,{writable:()=>false});
  vm.runInNewContext(src.split('\n').find(line=>line.startsWith('function saveAnswer(')),ctx);
  ctx.saveAnswer({dataset:{answer:'3'},value:'stale'});
  assert.deepEqual(a.answers,{});
  assert.equal(ctx.writes.length,0);
 });
if(skill==='reading'){
 for(const issue of ['binding','operation','attempt','unverified','missing','empty','noId','noStatus','noResult']){
  test('Reading keeps pending reset on incomplete state: '+issue,async()=>{
   const {ctx}=setup(),notices=[],writes=[];
   const op={action:'reset',payload:{attemptId:'one',operationId:'original'}};
   const saved={identity:{bindingId:'demo',studentRef:'student'},attempts:[{id:'one',status:'paused'}]};
   if(issue==='binding'){ctx.identity={};saved.identity={};}
   if(issue==='operation')delete op.payload.operationId;
   if(issue==='attempt')delete op.payload.attemptId;
   if(issue==='unverified')saved.identity={};
   if(issue==='missing')delete saved.attempts;
   if(issue==='empty')saved.attempts=[];
   if(issue==='noId')delete saved.attempts[0].id;
   if(issue==='noStatus')delete saved.attempts[0].status;
   if(issue==='noResult')saved.attempts[0].status='submitted';
   const record=()=>writes.push('changed');
   Object.assign(ctx,{pendingOperation:op,busy:false,changingStudent:false,readingStatusPending:false,resumeGeneration:2,
    LESSON:{code:'food'},FROZEN_FOOD_CODE:'food',request:async()=>saved,notify:x=>notices.push(x),
    clearPendingOperation:record,resume:record,apply:record,perform:record,loadResult:record});
   vm.runInNewContext(method('retryPendingOperation'),ctx);
   await ctx.retryPendingOperation(op);
   assert.equal(ctx.pendingOperation,op);
   assert.deepEqual(writes,[]);
   assert.equal(notices.length,1);
   assert.match(notices[0],/Tiếp tục/);
   assert.equal(ctx.readingStatusPending,false);
  });
 }
 for(const scenario of ['submit','reset','submitted','frozen','otherOwner']){
  test('Reading explicit Continue preserves the original request: '+scenario,async()=>{
   const {ctx}=setup(),events=[];
   const action=['reset','frozen'].includes(scenario)?'reset':'submit';
   const op={action,payload:{operationId:'original',attemptId:'one',lease:{id:'mine'},snapshot:{answers:{3:'demo'},sequence:5}}};
   const original=structuredClone(op);
   Object.assign(ctx,{pendingOperation:op,busy:false,changingStudent:false,readingStatusPending:false,resumeGeneration:2,
    LESSON:{code:scenario==='frozen'?'food':'normal'},FROZEN_FOOD_CODE:'food',
    request:async path=>{
     events.push(path);
     return {identity:{bindingId:scenario==='otherOwner'?'other':'demo',studentRef:'student'},
      attempts:[{id:'one',no:1,status:scenario==='submitted'?'submitted':'paused'}]};
    },notify:message=>events.push(message),apply(){},recoverLocal(){},
    clearPendingOperation:()=>{ctx.pendingOperation=null;},
    resume:()=>events.push('resume'),loadResult:no=>events.push('result'+no),
    perform:(action,payload)=>events.push(structuredClone({action,payload}))});
   vm.runInNewContext(method('retryPendingOperation'),ctx);
   assert.deepEqual(events,[]);
   await ctx.retryPendingOperation(op);
   const expected=scenario==='otherOwner'?[]:[scenario==='submitted'?'result1':scenario==='frozen'?'resume':original];
   assert.deepEqual(events,['/state',...expected]);
   assert.deepEqual(op,original);
  });
 }
}
}

import {practiceComparison,practiceBackup,showPracticeComparison} from '../shared/practice-recovery-v1.mjs';
function comparisonFixture(product) {
 const identity={bindingId:'lesson-class',studentRef:'s',classCode:'demo'};
 const attempt={id:'one',status:'paused',answers:{3:'active'}};
 const scope={product,...identity,attemptId:'one'};
 const map=new Map();
 const storage={get length(){return map.size;},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const draft={reviewOwner:{...identity,assignmentId:null},attemptId:'one',lease:{id:'secret'},pendingOperation:{payload:{operationId:'secret'}},
  snapshot:{sequence:9,answers:{3:'A',4:['D','F'],5:'',other:'secret'},notes:'<b>mine</b>',annotations:[{quote:'secret',note:'word'}]}};
 const key=product+'-practice67-draft:'+identity.bindingId;
 storage.setItem(key,JSON.stringify({...draft,snapshot:{sequence:9,answers:{3:'B'}}}));
 const backup=practiceBackup(storage,scope,'old');
 return {identity,attempt,map,storage,draft,key,backup};
}
for(const product of ['reading','listening']){
 test(product+' compare same sequence without merging or exposing operations',()=>{
  const {identity,attempt,map,storage,draft,key,backup}=comparisonFixture(product);
  const read=()=>practiceComparison(storage,product,identity,attempt);
  assert.equal(read(),null);
  assert.equal(backup.save(draft),true);
  const before=[...map];
  const result=read();
  assert.deepEqual(result.main,{answers:[['3','B']],notes:'',annotations:[]});
  assert.equal(result.stored,true);
  assert.deepEqual(result.copies,[{answers:[['3','A'],['4','D, F'],['5','']],notes:'<b>mine</b>',annotations:['word']}]);
  assert.deepEqual([...map],before);
  for(const change of [{bindingId:'other'},{studentRef:'other'},{bindingId:''},{studentRef:''},{classCode:' '},{classCode:'other'},{assignmentId:'different'}])
   assert.equal(practiceComparison(storage,product,{...identity,...change},attempt),null);
  for(const change of [{id:'other'},{id:''},{status:'submitted'},{status:null}])
   assert.equal(practiceComparison(storage,product,identity,{...attempt,...change}),null);
  for(const p of ['demo',product==='reading'?'listening':'reading'])
   assert.equal(practiceComparison(storage,p,identity,attempt),null);
  for(const raw of ['bad',JSON.stringify({...draft,attemptId:'other'}),JSON.stringify({...draft,lease:null})]){
   map.set(key,raw);
   assert.equal(read().stored,false);
   assert.deepEqual(read().main.answers,[['3','active']]);
  }
 });
 test(product+' stop showing copies on context change, no writes',t=>{
  const {identity,attempt,map,storage,draft,backup}=comparisonFixture(product);
  backup.save(draft);
  const before=[...map],old=[globalThis.document,globalThis.window];
  t.after(()=>{[globalThis.document,globalThis.window]=old;});
  let box;
  const anchor={isConnected:true,after:n=>{box=n;}};
  let mounts=0;
  const root={querySelector:()=>{mounts++;return anchor;}};
  let nextFrame;
  const frame=()=>{const run=nextFrame;nextFrame=null;assert.equal(typeof run,'function');run();};
  globalThis.window={localStorage:storage,requestAnimationFrame:fn=>{nextFrame=fn;}};
  globalThis.document={createElement:name=>({name,style:{},isConnected:true,children:[],scrollIntoView(){},
   append(...nodes){this.children.push(...nodes);},replaceChildren(){this.children=[];},
   addEventListener(name,fn){this[name]=fn;},remove(){this.isConnected=false;}})};
  let reads=0;
  const get=storage.getItem.bind(storage);
  storage.getItem=k=>{reads++;return get(k);};
  for(const outcome of ['detached','different','denied']){
   const pending={identity,attempt,visible:true,switching:true};
   anchor.isConnected=true;
   showPracticeComparison(root,product,()=>pending);
   const mounted=mounts;
   for(let i=0;i<8;i++)frame();
   assert.equal(mounts,mounted);
   assert.equal(reads,0);
   assert.equal(box,undefined);
   pending.switching=false;
   if(outcome==='detached')anchor.isConnected=false;
   if(outcome==='different')pending.identity={...identity,studentRef:'other'};
   frame();
   if(outcome==='denied'){
    assert.equal(box.name,'details');
    assert.equal(box.children[1].children.length,0);
    box.isConnected=false;
   }else assert.equal(box,undefined);
  }
  // A click may arrive before the next animation frame hides the summary.
  const switching={identity,attempt,visible:true,switching:false};
  showPracticeComparison(root,product,()=>switching);
  const beforeToggle=reads;
  switching.switching=true;
  box.open=true;box.toggle();
  assert.equal(box.children[1].children.length,0);
  assert.equal(reads,beforeToggle);
  box.isConnected=false;frame();
  for(const change of [{lesson:{lesson:9}},{lesson:{code:'other'}},{visible:false},{identity:{...identity,classCode:'different'}},{identity:{...identity,bindingId:'other'}},
    {identity:{...identity,studentRef:'other'}},{attempt:{...attempt,id:'new'}}]){
   let context={identity,attempt,visible:true};
   showPracticeComparison(root,product,()=>context);
   assert.equal(box.name,'details');
   const body=box.children[1];
   assert.equal(body.children.length,0);
   box.open=true;box.toggle();
   const text=body.children.map(n=>n.textContent).join(' ');
   assert.match(text,/Câu 3 · A/);assert.match(text,/Câu 3 · B/);
   assert.ok(text.includes('<b>mine</b>'));assert.ok(!text.includes('secret'));
   box.open=false;box.toggle();assert.equal(body.children.length,0);
   box.open=true;box.toggle();
   const original=body.children[0];
   frame();assert.equal(body.children[0],original);
   context={...context,...change};frame();
   assert.equal(box.isConnected,false);assert.equal(body.children.length,0);
   context={identity,attempt,visible:true};
   showPracticeComparison(root,product,()=>context);
   assert.equal(box.isConnected,true);
   box.open=true;box.toggle();
   assert.ok(box.children[1].children.length>0);
   context.switching=true;frame();
   assert.equal(box.hidden,true);
   assert.equal(box.open,false);
   assert.equal(box.children[1].children.length,0);
   const pausedReads=reads;
   for(let tick=0;tick<8;tick++){
    frame();
    assert.equal(box.hidden,true);
    assert.equal(box.children[1].children.length,0);
   }
   assert.equal(reads,pausedReads);
   context.switching=false;frame();
   assert.equal(box.hidden,false);
   assert.equal(box.open,false);
   assert.equal(box.children[1].children.length,0);
   box.open=true;box.toggle();
   assert.ok(box.children[1].children.length>0);
   context.switching=true;
   context={...context,...change};frame();
   assert.equal(box.isConnected,false);assert.equal(box.children[1].children.length,0);
  }
  assert.deepEqual([...map],before);
 });
}

for(const mode of ['wrongTab','lost','noLease','laterCopy','foreign']){
 test('failed storage retry: '+mode,()=>{
  const {storage,draft,backup,map,identity}=comparisonFixture('reading');
  const scope={product:'reading',...identity,attemptId:'one'};
  map.clear();
  if(mode==='laterCopy')backup.save({...draft,snapshot:{sequence:10}});
  if(mode==='noLease')delete draft.lease;
  const failed={key:'main',scope,raw:JSON.stringify(draft),tabId:'old'};
  const prior=[...map];
  const result=retryPracticeDraft(storage,failed,mode==='foreign'?{...scope,studentRef:'z'}:scope,mode==='wrongTab'?'other':'old',null);
  assert.equal(result,mode==='lost'?'separate':false);
  if(mode==='lost'){
   assert.equal(map.has('main'),false);
   assert.deepEqual(backup.candidates(),[draft]);
  }else assert.deepEqual([...map],prior);
 });
}
const readSource=readFileSync(new URL('../reading-practice/app.js',import.meta.url),'utf8');
const retrySource=readSource.match(/async function retryPendingOperation\([^]*?\n}/)[0];
for(const mode of ['pending','busy','changing','generation','switched','replaced','lateError','error','blank','nullOp','nullPayload','noOwner','nullLatest','beginInvalid','beginEmpty','beginExisting','running','lost','foodSubmit','foodReset','zero','fraction','missingId','emptyBinding','submitted','nullIdentity','nullState','pausedNoNumber']){
 test('Reading Continue event order: '+mode,async()=>{
  const events=[],record=x=>()=>events.push(x);
  const op=mode==='nullOp'?null:{action:mode.startsWith('begin')?'begin':mode==='foodSubmit'?'submit':'reset',
   payload:mode==='nullPayload'?null:{operationId:mode==='blank'?' ':'original',attemptId:mode.startsWith('begin')?undefined:'A'}};
  const latest={id:'A',status:'paused',no:1};
  const state={identity:{bindingId:'b'},attempts:[latest]};
  if(mode==='beginEmpty')state.attempts=[];
  if(mode==='noOwner')delete state.identity;
  if(['nullLatest','beginInvalid'].includes(mode))state.attempts=[null];
  if(mode==='running')latest.status='running';
  if(mode==='pausedNoNumber')delete latest.no;
  if(mode==='missingId')latest.id=' ';
  if(['zero','fraction','submitted'].includes(mode)){
   latest.status='submitted';latest.no=mode==='zero'?0:mode==='fraction'?1.1:1;
  }
  if(mode==='lost')latest.id='B';
  const ctx={identity:{bindingId:mode==='emptyBinding'?' ':'b'},pendingOperation:op,readingStatusPending:mode==='pending',
   busy:mode==='busy',changingStudent:mode==='changing',resumeGeneration:1,
   LESSON:{code:mode.startsWith('food')?'food':'normal'},FROZEN_FOOD_CODE:'food',
   notify:x=>events.push(x),apply:record('apply'),recoverLocal:record('recover'),navigate:route=>events.push(['navigate',route]),
   resume:record('resume'),perform:(a,p)=>events.push([a,p]),loadResult:n=>events.push(n),clearPendingOperation:record('clear'),
   request:async path=>{
    events.push([path,ctx.readingStatusPending]);
    if(['generation','lateError'].includes(mode))ctx.resumeGeneration++;
    if(mode==='switched')ctx.identity=null;
    if(mode==='replaced')ctx.pendingOperation={};
    if(['error','lateError'].includes(mode))throw Error('offline');
    return mode==='nullState'?null:state;
   }};
  if(mode==='nullIdentity')ctx.identity=null;
  vm.runInNewContext(retrySource,ctx);
  await ctx.retryPendingOperation(op);
  const noRead=['pending','busy','changing','blank','nullOp','nullPayload','emptyBinding','nullIdentity'].includes(mode);
  const expected=noRead?[]:[['/state',true]];
  if(['blank','nullOp','nullPayload','emptyBinding','zero','fraction','missingId','noOwner','nullLatest','beginInvalid','nullIdentity','nullState'].includes(mode))
   expected.push('Chưa xác nhận được lượt làm bài. Giữ thẻ này mở và thử Tiếp tục khi kết nối ổn định.');
  if(mode==='error')expected.push('offline');
  if(mode==='lost'||mode==='submitted')expected.push('clear','apply','recover',mode==='lost'?['navigate','resume']:1);
  if(mode==='foodReset')expected.push('clear','resume');
  if(['running','foodSubmit','beginEmpty','beginExisting','pausedNoNumber'].includes(mode))expected.push([op.action,op.payload]);
  assert.deepEqual(events,expected);
  assert.equal(ctx.readingStatusPending,mode==='pending');
 });
}

test('review rejects stale or incomplete embedded owners even under the matching key',()=>{
 for(const mode of ['legacy','studentRef','classCode','assignmentId','bindingId']){
  const {storage,identity,attempt,backup,draft}=comparisonFixture('listening');
  if(mode==='legacy')delete draft.reviewOwner;
  else draft.reviewOwner[mode]='other';
  assert.equal(backup.save(draft),true);
  assert.equal(practiceComparison(storage,'listening',identity,attempt),null);
 }
});
test('review only lists numeric questions and actual notes',()=>{
 const {storage,identity,attempt,backup,draft}=comparisonFixture('reading');
 draft.snapshot={sequence:12,answers:{x1:'hidden','1x':'hidden',10:'shown'},annotations:[null,{note:''}]};
 assert.equal(backup.save(draft),true);
 assert.equal(practiceComparison(storage,'reading',null,attempt),null);
 assert.equal(practiceComparison(storage,'reading',identity,null),null);
 const shown=practiceComparison(storage,'reading',identity,{...attempt,status:'running'});
 assert.deepEqual(shown.copies,[{answers:[['10','shown']],notes:'',annotations:[]}]);
 const scope={...identity,product:'reading',attemptId:attempt.id};
 assert.equal(retryPracticeDraft(storage,{scope,tabId:'t',raw:'null'},scope,'t',null),false);
});

import {deferPracticeResume} from '../shared/practice-recovery-v1.mjs';
for(const change of ['ok','failed','idle','cancel','ready','binding','student','attempt','lease','replaced']){
 test('pause before resume: '+change,async()=>{
  let settle,sequence=6;
  const calls=[],resume=()=>calls.push(sequence);
  const state={binding:'b',student:'s',attempt:'a',lease:'l',ready:true};
  const task=new Promise((yes,no)=>{settle=change==='failed'?no:yes;});
  deferPracticeResume(resume,task,()=>({...state}));
  if(change!=='idle'){resume.afterPause();resume.afterPause();}
  assert.deepEqual(calls,[]);
  if(change==='cancel')delete resume.afterPause;
  if(change==='replaced')resume.afterPause=()=>{};
  if(Object.hasOwn(state,change))state[change]=change==='ready'?false:'other';
  sequence=7;settle();await Promise.resolve();
  assert.deepEqual(calls,['ok','failed'].includes(change)?[7]:[]);
  assert.equal(!!resume.afterPause,change==='replaced');
 });
}

import {practicePauseGuard} from '../shared/practice-recovery-v1.mjs';
test('pause owner captured by value',()=>{
 const identity={bindingId:'b',studentRef:'s',classCode:'class',assignmentId:'assignment'};
 const guard=practicePauseGuard(identity);
 assert.equal(guard({...identity}),true);
 for(const k of Object.keys(identity)){
  assert.equal(guard({...identity,[k]:'other'}),false);
 }
 for(const bad of [null,{bindingId:'b'},{studentRef:'s'},{bindingId:' ',studentRef:'s'}]){
  assert.equal(practicePauseGuard(bad)(bad),false);
  assert.equal(guard(bad),false);
 }
 identity.studentRef='other';
 assert.equal(guard(identity),false);
});
for(const skill of ['reading','listening']){
 const src=readFileSync(new URL('../'+skill+'-practice/app.js',import.meta.url),'utf8');
 for(const phase of ['before','after','unchanged','class','lesson','code','switch','failed','cleared','offline']){
  test(skill+' pause response and account change: '+phase,async()=>{
   const events=[],a={id:'one',owner:'tab',status:'running'};
   let release,queue=Promise.resolve();
   const gate=new Promise(resolve=>{release=resolve;});
   const ctx={changingStudent:false,LESSON:{lesson:8,code:'demo'},practicePauseGuard,deferPracticeResume,identity:{bindingId:'b',studentRef:'s',classCode:'demo'},
    current:()=>a,TAB:'tab',lease:{id:'lease'},debounce:0,clearTimeout,navigator:{onLine:true},
    route:'resume',saveError:false,busy:false,consumeTime(){},stopAudio(){},observeListeningAudio(){},
    journalPauseReason(){},setActivating(){},rememberScroll(){},snapshot:()=>({}),closeModal(){},
    observeReadingTimer(){},lastTick:0,navigate(){},persist:()=>{events.push('persist');return true;},
    apply:()=>events.push('apply'),resume:()=>events.push('resume'),notify:()=>events.push('notify'),
    serial:fn=>(queue=queue.then(fn)),request:async()=>{events.push('pause');await gate;if(phase==='failed')throw Error();return {};}};
   vm.runInNewContext(src.slice(src.indexOf('function pause(reason='),src.indexOf('function finish(')),ctx);
   if(phase==='offline'){
    ctx.navigator.onLine=false;ctx.pause();
    assert.equal(ctx.resume.afterPause,undefined);
    assert.deepEqual(events,['persist']);return;
   }
   ctx.pause();ctx.resume.afterPause();ctx.resume.afterPause();
   if(phase!=='before')await Promise.resolve();
   if(phase==='cleared')ctx.identity=null;
   else if(phase==='lesson')ctx.LESSON.lesson=9;
   else if(phase==='code')ctx.LESSON.code='other';
   else if(phase==='switch')ctx.changingStudent=true;
   else if(phase==='class')ctx.identity.classCode='other';
   else if(phase!=='unchanged')ctx.identity.studentRef='other';
   release();await queue;await Promise.resolve();
   assert.deepEqual(events,phase==='unchanged'?['persist','pause','apply','persist','resume']:
    phase==='before'?['persist']:['persist','pause']);
  });
 }
}

for(const field of ['studentRef','classCode','assignmentId']){
 for(const target of ['local','reply']){
  test('Reading state changed '+target+' '+field+' while waiting',async()=>{
   const identity={bindingId:'b',studentRef:'s',classCode:'c',assignmentId:'x'};
   const reply={identity:{...identity},attempts:[{id:'a',status:'paused'}]};
   const op={action:'submit',payload:{attemptId:'a',operationId:'pending'}};
   const events=[];
   const ctx={identity,readingStatusPending:false,busy:false,changingStudent:false,resumeGeneration:1,
    LESSON:{code:'normal'},FROZEN_FOOD_CODE:'food',pendingOperation:op,
    request:async()=>{(target==='local'?identity:reply.identity)[field]='changed';return reply;},
    notify:msg=>events.push(msg),perform:()=>events.push('sent'),clearPendingOperation:()=>events.push('cleared')};
   vm.runInNewContext(retrySource,ctx);
   await ctx.retryPendingOperation(op);
   assert.equal(ctx.pendingOperation,op);
   if(target==='local')assert.deepEqual(events,[]);
   else {assert.equal(events.length,1);assert.match(events[0],/Tiếp tục/);}
  });
 }
}

for(const skill of ['reading','listening']){
 test(skill+' ignores Continue throughout an account switch, including a second click',async()=>{
  const src=readFileSync(new URL('../'+skill+'-practice/app.js',import.meta.url),'utf8');
  let release,forgot=0,queued=0;
  const ctx={changingStudent:false,resultRead:0,resumeGeneration:0,app:{querySelector:()=>null},resultView:{close(){}},
    current:()=>({status:'paused'}),persist:()=>true,pause(...args){assert.deepEqual(args,['identity',false]);},classroomBinding:false,
    queue:new Promise(r=>{release=r;}),courseIdentity:{forget:async()=>{forgot++;return {status:'pending'};}},notify(message){assert.match(message,/Chưa đổi được người học/);}};
  for(const start of ['async function changeStudent(){','function resume(){']){
   const i=src.indexOf(start);
   vm.runInNewContext(src.slice(i,src.indexOf('\n}',i)+2),ctx);
  }
  const changing=ctx.changeStudent();
  ctx.resume.afterPause=()=>queued++;
  ctx.resume();ctx.resume();
  await ctx.changeStudent();
  assert.equal(ctx.changingStudent,true);
  assert.equal(queued,0);
  release();await changing;
  assert.equal(forgot,1);
  assert.equal(ctx.changingStudent,false);
 });
}

function backupBoundaryFixture(){
 const scope={product:'reading',bindingId:'b',studentRef:'s',attemptId:'a'},map=new Map();
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),get length(){return map.size},key:i=>[...map.keys()][i]};
 const draft={attemptId:'a',lease:{id:'l'},snapshot:{sequence:1,answers:{3:'one'}}};
 return{scope,map,storage,draft,backup:practiceBackup(storage,scope,'t')};
}
test('direct backup rejects incomplete tab before any storage read',()=>{
 const {scope}=backupBoundaryFixture();const storage={getItem(){throw Error('read');}};
 for(const tab of [undefined,null,'',' ',3])assert.throws(()=>practiceBackup(storage,scope,tab),{name:'TypeError',message:'Invalid tab'});
});
test('direct backup rejects another attempt without writing',()=>{
 const {map,backup,draft}=backupBoundaryFixture();assert.equal(backup.save({...draft,attemptId:'foreign'}),false);assert.equal(map.size,0);
});
test('identical backup save is idempotent without storage write',()=>{
 const {storage,backup,draft}=backupBoundaryFixture();assert.equal(backup.save(draft),true);
 storage.setItem=()=>{throw Error('must not rewrite');};assert.equal(backup.save(structuredClone(draft)),true);
});
for(const receipt of [false,true])test('advance same backup with identical receipt '+receipt,()=>{
 const {backup,draft}=backupBoundaryFixture();if(receipt)draft.pendingOperation={action:'submit',payload:{operationId:'op'}};
 assert.equal(backup.save(draft),true);const next=structuredClone(draft);next.snapshot.sequence=2;next.snapshot.answers[3]='two';
 assert.equal(backup.save(next),true);assert.deepEqual(backup.candidates(),[next]);
});
for(const mode of ['exact','other-attempt','different-bytes','foreign-slot'])test('release requires exact bytes and attempt '+mode,()=>{
 const {map,storage,scope,backup,draft}=backupBoundaryFixture();assert.equal(backup.save(draft),true);
 const key='practice-backup-v1:'+JSON.stringify([scope.product,scope.bindingId,scope.studentRef,scope.attemptId])+':t';
 const confirmed=structuredClone(draft);
 if(['other-attempt','foreign-slot'].includes(mode))confirmed.attemptId='other';
 if(mode==='different-bytes')confirmed.snapshot.answers[3]='new';
 if(mode==='foreign-slot')map.set(key,JSON.stringify(confirmed));
 const before=[...map];
 assert.equal(backup.release(confirmed),mode==='exact');
 if(mode==='exact')assert.equal(storage.getItem(key),null);else assert.deepEqual([...map],before);
});

const incompleteStateNotice='Chưa xác nhận được lượt làm bài. Giữ thẻ này mở và thử Tiếp tục khi kết nối ổn định.';
for(const mode of ['identity-null','local-null','operation-null','payload-null','saved-null','saved-identity-null','saved-attempts-missing','begin-null-latest','numeric-binding','running','paused-no-number','frozen-submit','pending-during-request'])test('retry distinguishing boundary '+mode,async()=>{
 const owner={bindingId:'b',studentRef:'s',classCode:'c',assignmentId:'x'},events=[],notices=[];
 const operation=mode==='operation-null'?null:{action:mode==='begin-null-latest'?'begin':'submit',payload:mode==='payload-null'?null:{attemptId:'a',operationId:'op'}};
 const saved={identity:{...owner},attempts:[{id:'a',status:mode==='running'?'running':'paused',no:1}]};
 if(mode==='paused-no-number')delete saved.attempts[0].no;
 if(mode==='begin-null-latest')saved.attempts=[null];
 if(mode==='saved-identity-null')saved.identity=null;
 if(mode==='saved-attempts-missing')delete saved.attempts;
 const ctx={
  identity:mode==='identity-null'?null:mode==='numeric-binding'?{...owner,bindingId:4}:owner,
  busy:false,changingStudent:false,readingStatusPending:false,resumeGeneration:1,pendingOperation:operation,
  LESSON:{code:mode==='frozen-submit'?'food':'normal'},FROZEN_FOOD_CODE:'food',
  request:async()=>{events.push('state');assert.equal(ctx.readingStatusPending,true);if(mode==='local-null')ctx.identity=null;if(mode==='pending-during-request')ctx.pendingOperation={...operation};return mode==='saved-null'?null:saved;},
  notify:m=>notices.push(m),perform:(action,payload)=>events.push({action,payload}),
  clearPendingOperation:()=>events.push('clear'),apply:()=>events.push('apply'),recoverLocal:()=>events.push('recover'),
  loadResult:()=>events.push('result'),navigate:()=>events.push('navigate'),resume:()=>events.push('resume')};
 vm.runInNewContext(retrySource,ctx);
 await ctx.retryPendingOperation(operation);
 const good=['running','paused-no-number','frozen-submit'].includes(mode);
 if(good){assert.deepEqual(events,['state',operation]);assert.deepEqual(notices,[]);}
 else if(mode==='local-null'||mode==='pending-during-request'){assert.deepEqual(events,['state']);assert.deepEqual(notices,[]);}
 else {assert.deepEqual(notices,[incompleteStateNotice]);assert.deepEqual(events,['identity-null','operation-null','payload-null','numeric-binding'].includes(mode)?[]:['state']);}
 assert.equal(ctx.readingStatusPending,false);
});

test('empty backup rejects a malformed first edit without consuming the slot',()=>{
 const {backup,draft,map}=backupBoundaryFixture();
 for(const invalid of [{...draft,lease:null},{...draft,snapshot:{sequence:-1}}]){
  assert.equal(backup.save(invalid),false);
  assert.equal(map.size,0);
 }
 assert.equal(backup.save(draft),true);
});
for(const mode of ['missing','different-id','same-id-new-content']){
 test('newer backup cannot overwrite an unresolved receipt: '+mode,()=>{
  const {backup,draft,map}=backupBoundaryFixture();
  draft.pendingOperation={action:'submit',payload:{operationId:'old',answers:{3:'one'}}};
  assert.equal(backup.save(draft),true);
  const before=[...map],next=structuredClone(draft);
  next.snapshot.sequence++;
  next.snapshot.answers[3]='two';
  if(mode==='missing')delete next.pendingOperation;
  if(mode==='different-id')next.pendingOperation.payload.operationId='new';
  if(mode==='same-id-new-content')next.pendingOperation.payload.answers[3]='two';
  assert.equal(backup.save(next),false);
  assert.deepEqual([...map],before);
 });
}

for(const skill of ['reading','listening']){
 const src=readFileSync(new URL('../'+skill+'-practice/app.js',import.meta.url),'utf8');
 const read=src.match(/async function loadResult\(no\)\{[^]*?\n}/)[0];
 const change=src.match(/async function changeStudent\(\)\{[^]*?\n}/)[0];
 for(const mode of ['history','wrong-lesson','wrong-owner','wrong-id','overlap','missing-target','empty-history','switch','failed-switch','studentRef','bindingId','classCode','assignmentId','lesson','code','latest','target','hash','token','late-error']){
  test(skill+' delayed historical result: '+mode,async()=>{
   const events=[],attempts=[{id:'first',no:1,status:'submitted'},{id:'old',no:2,status:'submitted'},{id:'latest',no:3,status:'submitted'}];
   let release,finish;
   const pending=new Promise(r=>{release=r;}),forget=new Promise(r=>{finish=r;});
   const ctx={practicePauseGuard,practiceResultMatches,identity:{studentRef:'s',bindingId:'b',classCode:'c',assignmentId:'x'},
    LESSON:{lesson:8,code:'eight'},record:()=>({attempts}),current:()=>attempts.at(-1),
    location:{hash:'#history'},sessionToken:'token',resultRead:0,clearResultRetry:null,resultCache:new Map(),
    changingStudent:false,resumeGeneration:0,app:{querySelector:()=>null},resultView:{close(){}},resume(){},
    persist:()=>true,pause(){},queue:Promise.resolve(),classroomBinding:false,courseIdentity:{forget:()=>forget},notify(){},
    AuthoredUI:{correctPublishedExplanationLabels:x=>x},showActivity:(msg,flag)=>{if(flag===false)events.push('retry');return ()=>{};},
    request:async path=>{events.push(path);await pending;if(mode==='late-error')throw Error();
     return {identity:{...ctx.identity,studentRef:mode==='wrong-owner'?'other':'s'},
      lesson:{lesson:8,code:mode==='wrong-lesson'?'other':'eight'},
      attempt:{id:mode==='wrong-id'?'other':'old',no:2,status:'submitted'},definition:{mcq:[]}};},
    apply:()=>events.push('apply'),navigate:path=>events.push(path)};
   vm.runInNewContext(read+'\n'+change,ctx);
   const load=ctx.loadResult('2');
   let switching;
   if(mode==='overlap'){
    const second=ctx.loadResult('2');
    finish({status:'pending'});await ctx.changeStudent();
    release();await second;
   }else if(['switch','failed-switch','late-error'].includes(mode)){
    switching=ctx.changeStudent();await Promise.resolve();await ctx.loadResult('2');
    if(mode==='failed-switch'){finish({status:'pending'});await switching;}
   }else if(mode==='latest')attempts[2].id='other';
   else if(mode==='target')attempts[1].id='other';
   else if(mode==='missing-target')attempts.splice(1,1);
   else if(mode==='empty-history')attempts.length=0;
   else if(mode==='hash')ctx.location.hash='#new';
   else if(mode==='token')ctx.sessionToken='new';
   else if(mode==='lesson'||mode==='code')ctx.LESSON[mode]='new';
   else if(mode!=='history'&&!mode.startsWith('wrong-'))ctx.identity[mode]='new';
   release();await load;
   finish({status:'pending'});await switching;
   assert.deepEqual(events,mode.startsWith('wrong-')?['/result/old','retry']:mode==='history'?['/result/old','apply','result?attempt=2']:mode==='overlap'?['/result/old','/result/old']:['/result/old']);
   assert.equal(ctx.resultCache.size,mode==='history'?1:0);
  });
 }
}

for(const skill of ['reading','listening']){
 const src=readFileSync(new URL('../'+skill+'-practice/app.js',import.meta.url),'utf8');
 const pauseSource=src.slice(src.indexOf('function pause(reason='),src.indexOf('function finish('));
 for(const mode of ['attempt','empty','lease','revoked','route','status','saveError','busy','failure','submitted','progress','silent']){
  test(skill+' pause completion while context changes: '+mode,async()=>{
   const events=[],a={id:'one',owner:'tab',status:'running'};
   let release,queue,active=a;
   const gate=new Promise(r=>{release=r;});
   const ctx={changingStudent:false,LESSON:{lesson:8,code:'demo'},practicePauseGuard,deferPracticeResume,
    identity:{bindingId:'b',studentRef:'s',classCode:'demo'},current:()=>active,TAB:'tab',lease:{id:'lease'},
    debounce:0,clearTimeout,navigator:{onLine:true},route:'resume',saveError:false,busy:false,
    consumeTime(){},stopAudio(){},observeListeningAudio(){},journalPauseReason(){},setActivating(){},
    rememberScroll(){},snapshot:()=>({}),closeModal(){},observeReadingTimer(){},lastTick:0,
    navigate:route=>events.push('view '+route),persist:schedule=>{events.push('save '+schedule);return true;},
    apply:(_,options)=>{events.push('apply '+options?.preserve);
     if(mode==='submitted'){a.status='submitted';a.no=2;}
     if(mode==='progress'||mode==='silent')a.progressRecovery=true;},
    loadResult:no=>events.push('result '+no),resume:()=>events.push('resume'),notify:msg=>events.push('notify '+msg),
    serial:fn=>(queue=Promise.resolve().then(fn)),
    request:async()=>{await gate;if(mode==='failure')throw Error('offline');return {};}};
   vm.runInNewContext(pauseSource,ctx);
   ctx.pause('manual',mode!=='silent');ctx.resume.afterPause();
   await Promise.resolve();
   events.length=0;
   if(mode==='attempt')a.id='two';
   if(mode==='empty')active=null;
   if(mode==='lease')ctx.lease={id:'other'};
   if(mode==='revoked')ctx.lease=null;
   if(mode==='route')ctx.route='login';
   if(mode==='status')a.status='running';
   if(mode==='saveError'||mode==='busy')ctx[mode]=true;
   release();await queue;await Promise.resolve();
   const expected=['apply true'];
   if(mode==='submitted'){expected.push('result 2');assert.equal(ctx.lease,null);}else expected.push('save false');
   if(mode==='progress'&&skill==='listening')expected.push('view resume');
   if(['progress','silent'].includes(mode))expected.push('resume');
   assert.deepEqual(events,['attempt','empty','lease','revoked'].includes(mode)?[]:
    mode==='failure'?['notify offline','resume']:expected);
  });
 }
}

for(const skill of ['reading','listening']){
 const src=readFileSync(new URL('../'+skill+'-practice/app.js',import.meta.url),'utf8');
 const change=src.match(/async function changeStudent\(\)\{[^]*?\n}/)[0];
 for(const mode of ['save-error','rejected','empty','no-attempt','classroom','no-review','unselected','owned','running']){
  test(skill+' switch cleanup: '+mode,async()=>{
   const events=[],comparison={open:true},identity={studentRef:'old'};
   const ctx={identity,changingStudent:false,resumeGeneration:0,resultRead:1,sessionToken:'old',studentId:'old',
    app:{querySelector:selector=>selector==='.resume-card details[open]'?comparison:null},resume(){},
    current:()=>mode==='no-attempt'?null:({status:mode==='running'?'running':'paused',owner:mode==='unselected'||mode==='running'?null:mode==='owned'?'tab':undefined}),resultView:{close:()=>events.push('close')},
    persist:schedule=>{events.push('save '+schedule);return mode!=='save-error';},
    pause:()=>events.push('pause'),queue:Promise.resolve(),classroomBinding:mode==='classroom',
    notify:msg=>events.push(msg),
    courseIdentity:{forget:async()=>{events.push('forget');if(mode==='rejected')throw Error('offline');return {status:'empty'};}},
    sessionStorage:{removeItem:key=>events.push('remove '+key)},SESSION:'session',
    stopListeningJournal:()=>events.push('journal'),clearReadingJournal:()=>events.push('journal'),
    window:mode==='no-review'?{}:{ListeningReview:{reset:()=>events.push('reset')}},
    clearListeningAudioMemory:()=>events.push('audio'),resultCache:{clear:()=>events.push('cache')},
    navigate:route=>events.push(route)};
   vm.runInNewContext(change,ctx);
   ctx.resume.afterPause=()=>{};
   await ctx.changeStudent();
   assert.equal(ctx.resume.afterPause,undefined);
   assert.equal(comparison.open,false);assert.equal(ctx.changingStudent,false);
   const expected=['no-attempt','unselected'].includes(mode)?['close']:['close','save false'];
   if(mode==='save-error'||mode==='rejected'){
    if(mode==='rejected')expected.push('pause','forget','Chưa đổi được người học. Bài và nháp vẫn được giữ.');
    assert.equal(ctx.identity,identity);assert.equal(ctx.sessionToken,'old');assert.equal(ctx.studentId,'old');
   }else{
    expected.push('pause');
    if(mode!=='classroom')expected.push('forget');
    expected.push('remove session','journal');
    if(skill==='listening'){
     if(mode!=='no-review')expected.push('reset');
     expected.push('audio','cache');
    }
    expected.push('login');
    assert.equal(ctx.identity,null);assert.equal(ctx.sessionToken,'');assert.equal(ctx.studentId,'');
   }
   assert.deepEqual(events,expected);
  });
 }
}

import {refreshPracticeConnection} from '../shared/practice-recovery-v1.mjs';

for(const product of ['reading','listening']){
 for(const change of ['same','student','class','binding','assignment','attempt','lesson','switch','closed','lost','storage','changed','no-range','no-focus','start-out','end-out','same-node','before-toggle','unregistered','different-text']){
  test(product+' network refresh comparison '+change,t=>{
   const {identity,attempt,map,storage,draft,backup}=comparisonFixture(product);
   backup.save(draft);
   let context={identity,attempt,visible:true},box,frames=[],focused=0,restored=0,delta;
   const old=[globalThis.document,globalThis.window];
   t.after(()=>{[globalThis.document,globalThis.window]=old;});
   const anchor={isConnected:true,after:n=>{box=n;}};
   const root={querySelector:s=>s==='.practice-draft-comparison'?box:anchor};
   const selection={anchorNode:{},anchorOffset:4,focusNode:{},focusOffset:2,
    setBaseAndExtent(...args){assert.deepEqual(args,[this.anchorNode,4,this.focusNode,2]);restored++;}};
   globalThis.window={localStorage:storage,requestAnimationFrame:fn=>frames.push(fn),getSelection:()=>change==='no-range'?null:selection,
    scrollBy:(x,y)=>{assert.equal(x,0);delta=y;}};
   globalThis.document={createElement:name=>({name,style:{},isConnected:true,children:[],scrollIntoView(){},
    append(...nodes){this.children.push(...nodes);},replaceChildren(){this.children=[];},contains:()=>true,
    addEventListener(name,fn){this[name]=fn;},remove(){this.isConnected=false;},
    replaceWith(other){this.remove();box=other;box.isConnected=true;}})};
   const mount=()=>showPracticeComparison(root,product,()=>context);
   mount();box.open=true;if(change!=='before-toggle')box.toggle();
   const initial=box,body=box.children[1];
   document.activeElement=change==='no-focus'?anchor:body;
   box.contains=node=>node===body;
   body.contains=node=>node===selection.anchorNode?change!=='start-out':change!=='end-out';
   body.focus=opts=>{assert.equal(opts.preventScroll,true);focused++;};
   body.scrollTop=67;
   let top=201;
   body.getBoundingClientRect=()=>({top});
   if(change==='closed')box.open=false;
   if(change==='switch')context.switching=true;
   const before=[...map];
   let renders=0,reads=0;
   const get=storage.getItem.bind(storage);
   storage.getItem=key=>{reads++;return get(key);};
   const render=()=>{
    if(['closed','before-toggle','switch'].includes(change))assert.equal(reads,0);
    renders++;
    if(change==='same-node')return;
    initial.isConnected=false;box=null;body.scrollTop=0;top=143;
    if(change==='student')context.identity={...identity,studentRef:'other'};
    if(change==='class')context.identity={...identity,classCode:'other'};
    if(change==='binding')context.identity={...identity,bindingId:'other'};
    if(change==='assignment')context.identity={...identity,assignmentId:'other'};
    if(change==='attempt')context.attempt={...attempt,id:'other'};
    if(change==='lesson')context.lesson={code:'different'};
    if(change==='lost')return;
    if(change==='changed')map.clear();
    if(change==='different-text'){
     const key=product+'-practice67-draft:'+identity.bindingId;
     const primary=JSON.parse(map.get(key));primary.snapshot.answers[3]='other';
     map.set(key,JSON.stringify(primary));
    }
    if(change==='unregistered'){box={replaceWith(){assert.fail('unregistered')}};return;}
    mount();
    if(change==='storage')storage.getItem=()=>{throw Error('offline')};
   };
   refreshPracticeConnection(root,render);
   assert.equal(renders,1);
   const same=['same','no-focus','no-range','start-out','end-out'].includes(change);
   if(change==='same-node'){
    assert.equal(box,initial);assert.equal(delta,undefined);
    assert.equal(restored,0);assert.equal(focused,0);return;
   }
   assert.equal(box===initial,same);
   assert.equal(focused,Number(same&&change!=='no-focus'));
   assert.equal(restored,Number(change==='same'||change==='no-focus'));
   assert.equal(delta,same?-58:undefined);
   assert.equal(body.scrollTop,same?67:0);
   if(!['changed','different-text'].includes(change))assert.deepEqual([...map],before);
   for(let i=0;i<8;i++){const batch=frames;frames=[];for(const frame of batch)frame();}
   if(same)assert.equal(frames.length,1);
  });
 }
}

import {practiceReviewPlan,practiceAnswerChoice} from '../shared/practice-recovery-v1.mjs';
function reviewFixture(){
 const identity={bindingId:'binding',studentRef:'student',classCode:'demo',assignmentId:null};
 const lease={id:'lease'};
 const latest={id:'one',no:1,leaseId:'lease',sequence:5,answers:{1:'server'},notes:'server note',activeMs:321,audioPosition:10,status:'paused'};
 const local={attemptId:'one',lease,reviewOwner:{...identity},snapshot:{sequence:5,answers:{1:'device'},notes:'device note',audioPosition:20,activeMs:654}};
 const attempt={...latest,...local.snapshot};
 const state={identity:{...identity},attempts:[latest]};
 const operation={action:'submit',payload:{operationId:'original',attemptId:'one',lease,snapshot:{...local.snapshot,answers:{1:'sent'}}}};
 return {identity,attempt,local,state,latest,operation};
}
test('equal sequence needs a deliberate choice and changes only answers',()=>{
 const f=reviewFixture();delete f.operation;
 const before=structuredClone(f);
 const plan=practiceReviewPlan(f);
 assert.equal(plan.kind,'choose');
 assert.equal(plan.device,f.local.snapshot);
 assert.equal(plan.latest,f.latest);
 const from=a=>({notes:a.notes,audioPosition:a.audioPosition});
 assert.throws(()=>practiceAnswerChoice(plan,'',f.local,from));
 assert.equal(practiceAnswerChoice(plan,'server',f.local,from),null);
 assert.deepEqual(practiceAnswerChoice(plan,'device',f.local,from),{lease:f.local.lease,snapshot:{answers:{1:'device'},notes:'server note',audioPosition:10,activeMs:321,sequence:6}});
 assert.deepEqual(f,before);
});
test('a difference in position alone never asks for answer choice',()=>{
 const f=reviewFixture();delete f.operation;f.local.snapshot.notes=f.latest.notes;
 f.local.snapshot.answers={1:'server',2:''};
 assert.equal(practiceReviewPlan(f).kind,'server');
 f.local.snapshot.sequence++;
 assert.equal(practiceReviewPlan(f).recovery.snapshot,f.local.snapshot);
 f.latest.sequence+=2;
 assert.equal(practiceReviewPlan(f),null);
});
test('a lost submit response requires original and divergent answers side by side',()=>{
 const f=reviewFixture();
 const before=structuredClone(f);
 const plan=practiceReviewPlan(f);
 assert.equal(plan.kind,'confirm');
 assert.equal(plan.sent,f.operation.payload.snapshot);
 assert.equal(plan.other,f.attempt);
 assert.equal(plan.extra,null);
 assert.deepEqual(f,before);
 f.local.snapshot.answers={1:'third'};
 assert.equal(practiceReviewPlan(f).extra,f.local.snapshot);
 f.attempt.answers=f.local.snapshot.answers={1:'sent'};
 assert.deepEqual(practiceReviewPlan(f),{kind:'retry'});
});
test('accepted submit can only open a valid result for this attempt',()=>{
 const f=reviewFixture();
 Object.assign(f.latest,{status:'submitted',leaseId:null,no:2});
 assert.deepEqual(practiceReviewPlan(f),{kind:'result',no:2});
 f.latest.no=0;
 assert.equal(practiceReviewPlan(f),null);
});
for(const [name,change] of Object.entries({
 binding:f=>f.state.identity.bindingId='other',student:f=>f.state.identity.studentRef='other',
 class:f=>f.state.identity.classCode='other',assignment:f=>f.state.identity.assignmentId='other',
 missing:f=>f.state.attempts=[],bad:f=>f.state.attempts=null,changed:f=>f.latest.id='new',
 status:f=>f.latest.status='unknown',lease:f=>f.latest.leaseId='new',empty:f=>f.latest.leaseId='',
 receipt:f=>f.operation.payload.operationId='',action:f=>f.operation.action='reset',
 attempt:f=>f.operation.payload.attemptId='other',owner:f=>f.local.reviewOwner.studentRef='new',
 local:f=>f.local.attemptId='other'
}))test('refuse to retry after change in '+name,()=>{
 const f=reviewFixture();change(f);assert.equal(practiceReviewPlan(f),null);
});

test('incomplete state, receipt or lease is never a replay instruction',()=>{
 for(const change of [f=>f.state=null,f=>f.attempt=null,f=>delete f.operation.payload,
   f=>delete f.operation.payload.lease,f=>delete f.local.reviewOwner,
   f=>{delete f.operation;delete f.local.reviewOwner;},
   f=>{f.latest.status='submitted';f.latest.no=1;f.local.reviewOwner.bindingId='other';}]){
   const f=reviewFixture();change(f);assert.equal(practiceReviewPlan(f),null);
 }
});
test('when only the paused tab has an edit keep just that alternative',()=>{
 const f=reviewFixture();delete f.local;f.latest.status='running';
 const plan=practiceReviewPlan(f);
 assert.equal(plan.kind,'confirm');assert.equal(plan.other,f.attempt);assert.equal(plan.extra,null);
});
test('newer device sequence remains recoverable and is not a choice',()=>{
 const f=reviewFixture();delete f.operation;f.local.snapshot.sequence++;
 const plan=practiceReviewPlan(f);
 assert.equal(plan.kind,'recover');
 for(const p of [plan,null])assert.throws(()=>practiceAnswerChoice(p,'server',f.local,a=>a),/CHOOSE_DRAFT/);
 f.latest.sequence=f.local.snapshot.sequence=Number.MAX_SAFE_INTEGER;
 assert.throws(()=>practiceAnswerChoice(practiceReviewPlan(f),'device',f.local,a=>a),/INVALID_SEQUENCE/);
});

import {reviewPracticeResume} from '../shared/practice-recovery-v1.mjs';
async function openReview(mode,prepare){
 const f=reviewFixture();f.attempt.no=1;f.state.lesson={code:'fake',lesson:1};
 if(mode==='choose')delete f.operation;
 const log=[],data=new Map([['draft',JSON.stringify(f.local)]]);
 const radios=[],button={},doc={createElement:tag=>{
  const element={append(){},addEventListener:(event,fn)=>element.select=()=>{element.checked=true;fn();}};
  if(tag==='input')radios.push(element);
  return element;
 }};
 const box={ownerDocument:doc,append(){}};
 const modal={querySelector:s=>s==='[data-drafts]'?box:button};
 const storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
 let confirm;
 const ui={read:()=>({...f,lesson:{code:'fake',lesson:1},ready:true}),
  state:async()=>{log.push('read');return structuredClone(f.state);},
  storage,key:'draft',product:'listening',tab:'test',modal,
  openModal:(title,body,label,fn)=>{log.push('show');confirm=fn;},
  snapshotFrom:a=>({sequence:a.sequence,answers:a.answers,notes:a.notes,audioPosition:a.audioPosition}),
  result:(state,no)=>log.push(['result',no]),retry:op=>log.push(['retry',op]),
  resume:recovery=>log.push(['resume',recovery]),notify:()=>log.push('wait')};
 if(prepare)prepare({f,data,storage,ui});
 await reviewPracticeResume(ui);
 return {f,log,data,radios,button,storage,confirm:async()=>{confirm();await new Promise(resolve=>setImmediate(resolve));}};
}
for(const mode of ['choose','submit']){
 test(mode+' display leaves drafts and requests untouched',async()=>{
  const h=await openReview(mode);
  assert.deepEqual(h.log,['read','show']);assert.equal(h.data.size,1);
  assert.equal(h.button.disabled,mode==='choose');
  if(mode==='choose'){await h.confirm();assert.deepEqual(h.log,['read','show']);}
 });
 for(const conflict of ['local','user','attempt','storage','offline','accepted']){
  test(mode+' reconcile before confirmation after '+conflict,async()=>{
   const {f,log,data,radios,storage,confirm}=await openReview(mode);
   radios[0]?.select();
   if(conflict==='local')data.set('draft','null');
   if(conflict==='user')f.identity={...f.identity,studentRef:'someone else'};
   if(conflict==='attempt')f.latest.id='another';
   if(conflict==='storage')storage.setItem=()=>{throw Error('full');};
   if(conflict==='offline')f.state=null;
   if(conflict==='accepted')Object.assign(f.latest,{status:'submitted',no:1,submissionId:'accepted'});
   await confirm();
   assert.deepEqual(log.filter(Array.isArray),conflict==='accepted'?[['result',1]]:[]);
   if(!['user','accepted'].includes(conflict))assert.equal(log.at(-1),'wait');
  });
 }
}
for(const choice of ['device','server','retry']){
 test('confirmed '+choice+' keeps draft and rechecks',async()=>{
  const {f,log,data,radios,button,confirm}=await openReview(choice==='retry'?'submit':'choose');
  if(choice!=='retry')radios[choice==='device'?0:1].select();
  assert.equal(button.disabled,false);
  await confirm();
  assert.deepEqual(log.slice(0,3),['read','show','read']);
  assert.equal(log.length,4);
  assert.equal(data.get('draft'),JSON.stringify(f.local));
  assert.ok(data.size>=2);
  if(choice==='retry')assert.equal(log[3][1],f.operation);
  else if(choice==='server')assert.deepEqual(log[3],['resume',null]);
  else assert.deepEqual(log[3],['resume',{lease:f.local.lease,snapshot:{sequence:6,answers:{1:'device'},notes:'server note',audioPosition:10,activeMs:321}}]);
 });
}

import {legacyPrimaryForReview} from '../shared/practice-recovery-v1.mjs';
for(const product of ['reading','listening']){
 function previous(){
  const f=reviewFixture();
  const key=product+'-practice67-draft:'+f.identity.bindingId;
  const lesson={code:'demo',lesson:14};
  f.state.lesson={...lesson};
  delete f.local.reviewOwner;
  return {...f,key,product,lesson};
 }
 test(product+' running legacy primary retains exact assignment',()=>{
  const f=previous();
  f.state.identity.assignmentId=f.identity.assignmentId='assigned';
  f.latest.status='running';
  assert.deepEqual(legacyPrimaryForReview(f).reviewOwner,f.identity);
 });
 for(const submitted of [true,false])test(product+' reconcile an old primary without modifying the stored bytes / '+submitted,()=>{
  const f=previous();if(!submitted)delete f.operation;
  const before=structuredClone(f);
  const local=legacyPrimaryForReview(f);
  assert.deepEqual(f,before);assert.deepEqual(local.reviewOwner,f.identity);
  assert.equal(practiceReviewPlan({...f,local}).kind,submitted?'confirm':'choose');
 });
 for(const [caseName,change] of Object.entries({
  backup:f=>f.key='backup',product:f=>{f.product='wrong';f.key='wrong-practice67-draft:binding';},
  lesson:f=>f.state.lesson.lesson++,name:f=>f.state.lesson.code='other',
  unnamed:f=>f.lesson.code=f.state.lesson.code='',absent:f=>delete f.state.lesson,
  noState:f=>f.state=null,noLesson:f=>f.lesson=null,noAttempts:f=>delete f.state.attempts,
  lease:f=>f.latest.leaseId='changed',oldLease:f=>f.attempt.leaseId='changed',
  noAttempt:f=>f.state.attempts=[],newer:f=>f.latest.sequence++,result:f=>f.latest.status='submitted',
  account:f=>f.state.identity.studentRef='other',group:f=>f.state.identity.classCode='other',
  assignment:f=>f.state.identity.assignmentId='other',binding:f=>f.state.identity.bindingId='other',
  malformed:f=>f.local.reviewOwner=null,previousOwner:f=>f.local.reviewOwner={...f.identity,studentRef:'other'}
 }))test(product+' never relabel '+caseName,()=>{
  const f=previous();change(f);const before=structuredClone(f.local);
  assert.equal(legacyPrimaryForReview(f),f.local);assert.deepEqual(f.local,before);
 });
}

for(const authored of [false,true])test('Listening keeps the verified lesson in review including original lesson 8 / '+authored,()=>{
 const source=readFileSync(new URL('../listening-practice/app.js',import.meta.url),'utf8');
 const original='67-practice-listening_mcq_flowchart';
 const LESSON=authored?{code:'demo',lesson:15}:null;
 let context;
 const ctx={LESSON,CODE:authored?'demo':original,identity:{},busy:false,activating:false,changingStudent:false,
  modal:{open:false},current:()=>({}),pendingOperation:null,navigator:{onLine:true},route:'resume',
  localStorage:{},cacheKey:()=>'',TAB:'demo',notify(){},snapshotFrom(){},openModal(){},
  reviewPracticeResume:ui=>{context=ui.read();}};
 vm.runInNewContext(source.match(/function reviewResume\(\)\{[^]*?\n}/)[0],ctx);
 ctx.reviewResume();
 assert.deepEqual(structuredClone(context.lesson),LESSON||{code:original,lesson:8});
});

for(const product of ['reading','listening']){
 test(product+' pending draft stays available for comparison after legacy overwrite',()=>{
  const {identity,attempt,map,storage,draft,key}=comparisonFixture(product);
  const scope={...identity,product,attemptId:attempt.id};
  map.clear();
  const pending={action:'submit',payload:{operationId:'op-B',attemptId:attempt.id,lease:draft.lease}};
  const save=sequence=>savePracticeDraft(storage,key,{...draft,pendingOperation:pending,
    snapshot:{sequence,answers:{3:'B'+sequence}}},scope,'tab-B');
  for(let i=10;i<18;i++) assert.equal(save(i),true);
  assert.equal(map.size,2);
  const read=()=>practiceComparison(storage,product,identity,attempt);
  assert.equal(read(),null);
  storage.setItem(key,JSON.stringify(draft));
  const before=[...map];
  assert.deepEqual(read().copies,[{answers:[['3','B17']],notes:'',annotations:[]}]);
  assert.equal(JSON.stringify(read()).includes('op-B'),false);
  assert.equal(practiceComparison(storage,product,{...identity,classCode:'elsewhere'},attempt),null);
  assert.deepEqual([...map],before);
 });
 test(product+' failed pending backup cannot clobber primary',()=>{
  const {identity,attempt,storage,draft,key}=comparisonFixture(product);
  const scope={...identity,product,attemptId:attempt.id};
  const previous=storage.getItem(key);
  const write=storage.setItem;
  storage.setItem=(k,v)=>{if(k.includes(':pending:'))throw Error('quota');write(k,v);};
  const pendingOperation={action:'submit',payload:{operationId:'op-B',attemptId:attempt.id,lease:draft.lease}};
  assert.throws(()=>savePracticeDraft(storage,key,{...draft,pendingOperation,
    snapshot:{sequence:10,answers:{3:'B'}}},scope,'tab-B'),/quota/);
  assert.equal(storage.getItem(key),previous);
 });
}

for(const product of ['reading','listening']){
 function pendingFixture(){
  const f=comparisonFixture(product);
  f.map.clear();
  const scope={...f.identity,product,attemptId:f.attempt.id};
  const op={action:'submit',payload:{operationId:'current',attemptId:f.attempt.id,lease:{id:f.draft.lease.id}}};
  f.draft.pendingOperation=op;
  return {...f,scope,op,save:()=>savePracticeDraft(f.storage,f.key,f.draft,scope,'active')};
 }
 for(const [label,mutate] of [
  ['empty',f=>f.draft.pendingOperation=null],
  ['other action',f=>f.op.action='resume'],
  ['no payload',f=>delete f.op.payload],
  ['missing lease',f=>delete f.op.payload.lease],
  ['foreign lease',f=>f.op.payload.lease.id='another'],
  ['foreign attempt',f=>f.op.payload.attemptId='another'],
  ['foreign owner',f=>f.draft.reviewOwner.studentRef='other'],
  ['blank operation',f=>f.op.payload.operationId=' ']
 ])test(product+' no pending mirror for '+label,()=>{
  const f=pendingFixture();mutate(f);
  assert.equal(f.save(),true);
  assert.deepEqual([...f.map.keys()],[f.key]);
 });
 test(product+' never replace a pending receipt with different payload under one ID',()=>{
  const f=pendingFixture();f.save();
  const before=[...f.map];
  f.draft.snapshot.sequence++;f.op.payload.reason='other';
  assert.throws(f.save,{message:'PRACTICE_RECEIPT_CONFLICT'});
  assert.throws(()=>savePracticeDraft(f.storage,f.key,f.draft,f.scope,'other-tab'),{message:'PRACTICE_RECEIPT_CONFLICT'});
  assert.deepEqual([...f.map],before);
 });
 for(const [label,change] of [
  ['cleared',(next)=>next.pendingOperation=null],
  ['another action',next=>next.pendingOperation.action='resume'],
  ['another operation',next=>next.pendingOperation.payload.operationId='op-C'],
  ['prior without payload',(_,prior)=>delete prior.pendingOperation.payload],
  ['next without payload',next=>delete next.pendingOperation.payload]
 ])test(product+' same attempt with '+label+' is not a rebound submission',()=>{
  const f=pendingFixture(),prior=structuredClone(f.draft),next=structuredClone(f.draft);
  next.snapshot.sequence++;
  change(next,prior);
  f.storage.setItem(f.key,JSON.stringify(prior));
  assert.equal(savePracticeDraft(f.storage,f.key,next,f.scope,'other'),true);
  assert.equal(f.storage.getItem(f.key),JSON.stringify(next));
  assert.ok([...f.map.values()].includes(JSON.stringify(prior)));
 });
 test(product+' reject stale write to newer mirror with exact receipt error',()=>{
  const f=pendingFixture();
  const newer=structuredClone(f.draft);
  newer.snapshot.sequence++;
  assert.equal(practiceBackup(f.storage,f.scope,'active:pending:current').save(newer),true);
  const before=[...f.map];
  assert.throws(f.save,{message:'PRACTICE_RECEIPT_CONFLICT'});
  assert.deepEqual([...f.map],before);
 });
 test(product+' concurrent primary replacement while mirroring is preserved',()=>{
  const f=pendingFixture(),write=f.storage.setItem;
  f.storage.setItem=(k,v)=>{write(k,v);if(k.includes(':pending:'))write(f.key,'other');};
  assert.throws(f.save,{message:'PRACTICE_DRAFT_CHANGED'});
  assert.equal(f.storage.getItem(f.key),'other');
 });
 test(product+' two archives with identical bytes yield one manual copy',()=>{
  const f=pendingFixture();
  for(const tab of ['A','B'])assert.equal(practiceBackup(f.storage,f.scope,tab).save(f.draft),true);
  assert.equal(practiceComparison(f.storage,product,f.identity,f.attempt).copies.length,1);
 });
}

for(const product of ['reading','listening'])for(const identical of [true,false]){
 for(const pick of [0,1])test(product+' two uncertain operations select only '+pick+' equal='+identical,async()=>{
  let original,other;
  const h=await openReview('submit',({f,ui,data})=>{
   ui.product=product;
   original=structuredClone(f.operation);
   other=structuredClone(f.operation);
   other.payload.operationId='second';
   if(!identical)other.payload.snapshot.answers={1:'second answer'};
   f.local.pendingOperation=other;
   data.set('draft',JSON.stringify(f.local));
  });
  assert.deepEqual(h.log,['read','show']);
  assert.equal(h.button.disabled,true);
  assert.equal(h.radios.length,2);
  await h.confirm();
  assert.deepEqual(h.log,['read','show']);
  h.radios[pick].select();
  assert.equal(h.button.disabled,false);
  await Promise.all([h.confirm(),h.confirm()]);
  assert.deepEqual(h.log,['read','show','read',['retry',pick?other:original]]);
  const kept=[...h.data.values()].map(raw=>JSON.parse(raw).pendingOperation?.payload?.operationId);
  assert.ok(kept.includes('original')&&kept.includes('second'));
 });
}
for(const change of ['accepted','owner','lease','sequence','payload','offline']){
 test('two unresolved submissions cannot resend after '+change,async()=>{
  const h=await openReview('submit',({f,data})=>{
   f.local.pendingOperation=structuredClone(f.operation);
   f.local.pendingOperation.payload.operationId='second';
   data.set('draft',JSON.stringify(f.local));
  });
  h.radios[1].select();
  if(change==='accepted')Object.assign(h.f.latest,{status:'submitted',no:1,submissionId:'accepted'});
  if(change==='owner')h.f.state.identity.studentRef='other';
  if(change==='lease')h.f.latest.leaseId='other';
  if(change==='sequence')h.f.latest.sequence++;
  if(change==='payload')h.data.set('draft','{}');
  if(change==='offline')h.f.state.attempts=[];
  await h.confirm();
  assert.equal(h.log.filter(item=>Array.isArray(item)&&item[0]==='retry').length,0);
  if(change==='accepted')assert.deepEqual(h.log.at(-1),['result',1]);
  else assert.equal(h.log.at(-1),'wait');
 });
}

{
const clone=structuredClone;
async function probe(edit=()=>{},product='reading'){
 const f=reviewFixture();f.identity.assignmentId='assigned';f.local.reviewOwner=clone(f.identity);f.state.identity=clone(f.identity);f.state.lesson={code:'fake',lesson:1};
 const A=clone(f.operation),B=clone(A);B.payload.operationId='second';B.payload.snapshot.answers={1:'second'};f.local.pendingOperation=B;
 const data=new Map(),events=[],radios=[];let accept,hook=()=>{};
 const storage={get length(){return data.size},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,setItem(k,v){data.set(k,v);hook(k,v)}};
 const scope={...f.identity,product,attemptId:f.attempt.id};
 const node=tag=>{const n={tag,children:[],style:{},append(...v){this.children.push(...v)},addEventListener(e,fn){this[e]=fn}};if(tag==='input')radios.push(n);return n};
 const doc={createElement:node},box=node('div'),button={};box.ownerDocument=doc;
 const ui={storage,key:'draft',product,tab:'probe',modal:{querySelector:s=>s==='[data-drafts]'?box:button},read:()=>({...f,lesson:f.state.lesson,ready:true}),state:async()=>{events.push('read');return clone(f.state)},snapshotFrom:a=>clone(a),openModal:(...v)=>{events.push(v.slice(0,3));accept=v[3]},retry:op=>events.push(['retry',clone(op)]),resume:x=>events.push(['resume',x]),result:(s,n)=>events.push(['result',n]),notify:()=>events.push('wait')};
 const put=(tag,op=B,extra={})=>assert.equal(practiceBackup(storage,scope,tag).save({...clone(f.local),pendingOperation:clone(op),...extra}),true);
 const h={f,A,B,data,storage,ui,events,radios,box,button,put,setHook:fn=>hook=fn,pick:i=>{radios[i].checked=true;radios[i].change()},confirm:async()=>{accept?.();await new Promise(setImmediate)}};
 data.set('draft',JSON.stringify(f.local));edit(h);await reviewPracticeResume(ui);return h;
}
const calls=h=>h.events.filter(x=>Array.isArray(x)&&['retry','resume','result'].includes(x[0]));
const text=n=>typeof n==='string'?n:(n.textContent??'')+n.children.map(text).join('');
for(const product of ['reading','listening'])for(const mirrors of [false,true])for(const equal of [false,true])test(`render/retry ${product}/${mirrors}/${equal}`,async()=>{
 const h=await probe(h=>{if(equal)h.B.payload.snapshot=clone(h.A.payload.snapshot);h.f.local.pendingOperation=clone(h.B);h.data.set('draft',JSON.stringify(h.f.local));if(mirrors){h.put('old-A',h.A);h.put('old-B');delete h.f.local.reviewOwner;delete h.f.local.pendingOperation;h.ui.key=product+'-practice67-draft:'+h.f.identity.bindingId;h.data.set(h.ui.key,JSON.stringify(h.f.local));}},product);
 assert.equal(h.radios.length,2);assert.equal(h.button.disabled,true);assert.equal(h.box.children.length,2);
 assert.deepEqual(h.box.children.map(text),['Bản gửi 1Câu 1 · sent\nNotes · device note','Bản gửi 2Câu 1 · '+(equal?'sent':'second')+'\nNotes · device note']);
 assert.equal(h.radios[1].type,'radio');assert.equal(h.radios[1].name,'practice-answer-choice');
 h.radios[1].checked=false;h.radios[1].change();await h.confirm();assert.deepEqual(calls(h),[]);
 h.pick(1);assert.equal(h.button.disabled,false);await Promise.all([h.confirm(),h.confirm()]);assert.deepEqual(calls(h),[['retry',h.B]]);
 for(const op of [h.A,h.B]){const saved=JSON.parse(h.data.get('practice-backup-v1:'+JSON.stringify([product,'binding','student','one'])+':probe:selected:'+op.payload.operationId));assert.deepEqual(saved,{reviewOwner:h.f.identity,attemptId:'one',lease:op.payload.lease,snapshot:op.payload.snapshot,pendingOperation:op});}
});
const changes={identity:h=>h.f.identity.studentRef='elsewhere',attempt:h=>h.f.attempt={...h.f.attempt,id:'other'},lease:h=>h.f.operation.payload.lease.id='other',receipt:h=>h.f.operation.payload.reason='changed',primary:h=>h.data.set(h.ui.key,'{}')};
for(const when of ['before','review','selected'])for(const [name,change] of Object.entries(changes))test(`stale ${when}/${name}`,async()=>{
 const h=await probe();h.pick(1);if(when==='before')change(h);else h.setHook(k=>{if(k.includes(':'+when+':')){h.setHook(()=>{});change(h)}});await h.confirm();assert.deepEqual(calls(h),[]);
});
for(const kind of ['owner','attempt','lease','action','missing','answers','blank','conflict'])test('malformed '+kind,async()=>{
 const h=await probe(h=>{delete h.f.local.pendingOperation;h.data.set('draft',JSON.stringify(h.f.local));const op=clone(h.B),extra={};if(kind==='owner')extra.reviewOwner={...h.f.identity,studentRef:'foreign'};if(kind==='attempt')op.payload.attemptId='other';if(kind==='lease')op.payload.lease.id='other';if(kind==='action')op.action='pause';if(kind==='missing')delete op.payload;if(kind==='answers')op.payload.snapshot.answers=[];if(kind==='blank')op.payload.operationId=' ';if(kind==='conflict'){op.payload.operationId=h.A.payload.operationId;}h.put('foreign',op,extra)});
 if(['owner','action'].includes(kind)){assert.equal(h.radios.length,0);assert.equal(text(h.box).includes('second'),false);await h.confirm();assert.deepEqual(calls(h),[['retry',h.A]])}else{assert.deepEqual(calls(h),[]);assert.equal(h.events.at(-1),'wait')}
});
for(const stale of [false,true])test('late accepted result '+stale,async()=>{const h=await probe(({f})=>{f.attempt.no=f.latest.no=2;});h.pick(1);Object.assign(h.f.latest,{status:'submitted',no:2,submissionId:'accepted'});if(stale)h.f.identity.studentRef='other';await h.confirm();assert.deepEqual(calls(h),stale?[]:[['result',2]])});
for(const name of ['lease','id'])test('guard in-place attempt '+name+' during archive',async()=>{const h=await probe();h.pick(1);h.setHook(k=>{if(k.includes(':selected:')){h.setHook(()=>{});h.f.attempt[name==='lease'?'leaseId':'id']='changed'}});await h.confirm();assert.deepEqual(calls(h),[])});
test('no primary still confirms original',async()=>{const h=await probe(h=>h.data.set('draft','null'));assert.deepEqual(h.box.children.map(text),['Bài đã gửi trước đóCâu 1 · sent\nNotes · device note','Nháp giữ lạiCâu 1 · device\nNotes · device note']);await h.confirm();assert.deepEqual(calls(h),[['retry',h.A]])});
test('guard foreign owner written after identity changes during archive',async()=>{const h=await probe();h.pick(1);h.setHook(k=>{if(k.includes(':selected:')){h.setHook(()=>{});h.f.identity.studentRef='foreign'}});await h.confirm();assert.deepEqual(calls(h),[]);assert.equal([...h.data.values()].some(v=>JSON.parse(v)?.reviewOwner?.studentRef==='foreign'),false)});

for(const product of ['reading','listening'])for(const pick of [0,1])for(const equal of [true,false]){
 test('keep same-sequence edits after lost retry '+product+' '+pick+' '+equal,async()=>{
  const h=await probe(h=>{
   if(equal)h.B.payload.snapshot=clone(h.A.payload.snapshot);
   h.f.local.pendingOperation=clone(h.B);
   h.data.set('draft',JSON.stringify(h.f.local));
  },product);
  h.pick(1);await h.confirm();
  assert.deepEqual(calls(h),[['retry',h.B]]);
  const legacy=clone(h.f.local);
  delete legacy.reviewOwner;delete legacy.pendingOperation;
  legacy.snapshot.answers={1:'legacy'};
  h.ui.key=product+'-practice67-draft:'+h.f.identity.bindingId;
  h.data.set(h.ui.key,JSON.stringify(legacy));
  const before=new Map(h.data);
  for(let round=0;round<2;round++){
   h.box.children.length=0;h.radios.length=0;
   await reviewPracticeResume(h.ui);
   assert.equal(h.radios.length,2);
   assert.equal(calls(h).length,round+1);
   h.pick(pick);await h.confirm();
   assert.equal(calls(h).length,round+2);
   assert.deepEqual(calls(h).at(-1),['retry',pick?h.B:h.A]);
   for(const [k,v] of before)assert.equal(h.data.get(k),v);
   const saved=[...h.data].filter(([k])=>k.includes(':review:local:'));
   assert.equal(saved.length,2);
   assert.deepEqual(JSON.parse(saved[1][1]).snapshot.answers,legacy.snapshot.answers);
  }
 });
}
}

test('owned draft stays hidden until identity is available',()=>{
 const draft={reviewOwner:{bindingId:'B',studentRef:'S',classCode:'C'}};
 assert.equal(ownedPracticeDraft(JSON.stringify(draft),null),null);
 assert.deepEqual(ownedPracticeDraft(JSON.stringify(draft),draft.reviewOwner),draft);
});

for(const [name,server,device,restore] of [
 ['same answer and same notes',{notes:'one'},{notes:'one'},true],
 ['answer only',{}, {answers:{1:'device'}},false],
 ['cleared answer',{}, {answers:{1:''}},false],
 ['empty and absent',{answers:{}},{answers:{1:''}},true],
 ['only annotations',{annotations:[{note:'A'}]},{annotations:[{note:'B'}]},false],
 ['matching annotations',{annotations:[{note:'X'}]},{annotations:[{note:'X'}]},true],
 ['empty annotations default',{}, {annotations:[]},true],
 ['omit annotations',{annotations:[{note:'A'}]}, {},true],
 ['top-level note only',{notes:'same'},{notes:'changed'},false],
 ['clear the note',{notes:'keep'},{notes:''},false],
 ['local note only',{}, {notes:'keep'},false],
 ['empty note default',{}, {notes:''},true],
 ['omitted note',{notes:'keep'}, {},true],
 ['invalid answer type',{}, {answers:{1:42}},false],
 ['invalid answer key',{}, {answers:{x:'typo'}},false],
]){
 test('passive restore isolates '+name,()=>{
  const attempt={id:'one',leaseId:'lease',sequence:4,answers:{1:'server'},...server};
  const local={attemptId:'one',lease:{id:'lease'},snapshot:{sequence:4,answers:{1:'server'},...device}};
  const before=structuredClone({attempt,local});
  const opened=practiceRecovery(attempt,local,{operation:null});
  if(restore)assert.equal(opened?.snapshot,local.snapshot);
  else assert.equal(opened,null);
  assert.equal(practiceRecovery(attempt,local).snapshot,local.snapshot);
  assert.deepEqual({attempt,local},before);
 });
}
