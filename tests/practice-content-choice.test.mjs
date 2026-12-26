import test from 'node:test';import assert from 'node:assert/strict';import * as fixed from '../shared/practice-recovery-v1.mjs';
const clone=structuredClone;
function fixture(product,field,value){const identity={bindingId:'synthetic-binding',studentRef:'synthetic-student',classCode:'synthetic-class',assignmentId:null},lesson={code:'synthetic-lesson',lesson:9};const latest={id:'attempt',leaseId:'lease',status:'paused',no:1,sequence:5,answers:{1:'synthetic answer'},notes:'base',annotations:[],flags:[],highlighted:[],activeMs:10,audioPosition:8,remainingMs:100};const snap={...clone(latest),[field]:value};const local={attemptId:'attempt',lease:{id:'lease',token:'synthetic-only'},reviewOwner:{...identity},snapshot:snap,remainingMs:100};const attempt=clone(latest),state={identity:{...identity},lesson,attempts:[latest]};return {product,identity,lesson,latest,local,attempt,state};}
const modern={id:'synthetic-id',rootKey:'reading-passage-0',skill:'reading',start:2,end:7,quote:'NEVER_RENDER_QUOTE',questionRef:'NEVER_RENDER_KEY',kind:'highlight',note:'learner note'};
for(const product of ['reading','listening'])for(const [field,value] of [['notes','device note'],['flags',[1]],['highlighted',['A']],['annotations',[modern]]]){
 test(product+' equal sequence '+field+' requires explicit choice and preserves position',()=>{const f=fixture(product,field,value),before=clone(f);const p=fixed.practiceReviewPlan(f);assert.equal(p.kind,'choose');assert.equal(p.content,true);assert.equal(fixed.practiceAnswerChoice(p,'server',f.local,a=>a),null);const r=fixed.practiceAnswerChoice(p,'device',f.local,a=>a);assert.deepEqual(r.snapshot[field],value);assert.equal(r.snapshot.activeMs,10);assert.equal(r.snapshot.audioPosition,8);assert.deepEqual(f,before);});
 test(product+' signed retry '+field+' preserves exact original bytes',()=>{const f=fixture(product,field,value);f.operation={action:'submit',payload:{operationId:'signed-original',attemptId:'attempt',lease:f.local.lease,snapshot:clone(f.latest)}};const bytes=JSON.stringify(f.operation);const p=fixed.practiceReviewPlan(f);assert.equal(p.kind,'confirm');assert.equal(p.metadata,true);assert.equal(p.sent,f.operation.payload.snapshot);assert.equal(JSON.stringify(f.operation),bytes);});
}
function uiFixture(product,operation){const f=fixture(product,'notes','device note'),data=new Map(),events=[],nodes=[];f.operation=operation?{action:'submit',payload:{operationId:'signed-original',attemptId:'attempt',lease:f.local.lease,snapshot:clone(f.latest)}}:null;const key=product+'-practice67-draft:'+f.identity.bindingId;data.set(key,JSON.stringify(f.local));const storage={get length(){return data.size},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};const node=tag=>{const n={tag,children:[],textContent:'',append(...x){this.children.push(...x)},addEventListener(t,fn){this[t]=fn}};nodes.push(n);return n};const box=node('div'),button=node('button');box.ownerDocument={createElement:node};let confirm;
 const ui={storage,key,product,tab:'synthetic-tab',read:()=>({...f,ready:true}),state:async()=>f.state,notify:x=>events.push(['notice',x]),resume:x=>events.push(['resume',x]),retry:x=>events.push(['retry',x]),result(){},snapshotFrom:a=>clone(a),modal:{querySelector:s=>s==='[data-drafts]'?box:button},openModal(_a,_b,_c,cb){confirm=cb}};
 return {f,data,events,ui,box,button,radios:()=>nodes.filter(n=>n.tag==='input'),confirm:async()=>{confirm();for(let i=0;i<6;i++)await new Promise(setImmediate)}};}
for(const product of ['reading','listening'])for(const pick of ['keep','retry'])test(product+' metadata retry UI explicit '+pick,async()=>{const h=uiFixture(product,true),bytes=JSON.stringify(h.f.operation);await fixed.reviewPracticeResume(h.ui);assert.equal(h.button.disabled,true);await h.confirm();assert.equal(h.events.length,0);const radios=h.radios();assert.equal(radios.length,2);const r=radios[pick==='retry'?0:1];r.checked=true;r.change();await h.confirm();const retries=h.events.filter(e=>e[0]==='retry');assert.equal(retries.length,+(pick==='retry'));if(retries.length)assert.equal(retries[0][1],h.f.operation);assert.equal(JSON.stringify(h.f.operation),bytes);assert([...h.data.values()].some(raw=>raw.includes('device note')));});
for(const product of ['reading','listening'])test(product+' partial snapshots inherit missing fields and position alone stays automatic',()=>{const f=fixture(product,'notes','base');f.local.snapshot={sequence:5,answers:{1:'synthetic answer'}};assert.equal(fixed.practiceReviewPlan(f).kind,'server');const a=clone(f.latest);fixed.restorePracticeView(a,{snapshot:{notes:'partial',sequence:6}},80,x=>x);assert.equal(a.notes,'partial');assert.deepEqual(a.annotations,[]);assert.equal(a.audioPosition,8);});
test('safe modern and legacy locations render no quote, raw ids, keys or extra content',async()=>{const h=uiFixture('reading',false);h.f.local.snapshot.annotations=[modern];h.f.local.snapshot.highlighted=['A','paragraph-B','SECRET_LOCATION'];h.f.local.snapshot.flags=[1];h.data.set(h.ui.key,JSON.stringify(h.f.local));await fixed.reviewPracticeResume(h.ui);const text=n=>(n.textContent??'')+(n.children??[]).map(text).join('');const out=text(h.box);assert(out.includes('learner note'));assert(out.includes('Bài đọc 1'));assert(out.includes('ký tự 2–7'));assert(out.includes('Đoạn A'));assert(out.includes('Đoạn B'));for(const token of ['NEVER_RENDER_QUOTE','NEVER_RENDER_KEY','SECRET_LOCATION','synthetic-id','synthetic-only'])assert(!out.includes(token));});
for(const field of ['notes','annotations','flags','highlighted'])test('metadata changes while choice is open invalidate '+field,async()=>{const h=uiFixture('reading',false);await fixed.reviewPracticeResume(h.ui);h.f.attempt[field]=field==='notes'?'late':[{synthetic:true}];const r=h.radios()[0];r.checked=true;r.change();await h.confirm();assert.equal(h.events.some(e=>['resume','retry'].includes(e[0])),false);});
for(const field of ['notes','annotations','flags','highlighted'])test('fresh server-only metadata divergence before retry / '+field,()=>{const f=fixture('reading','notes','base');f.operation={action:'submit',payload:{operationId:'original',attemptId:'attempt',lease:f.local.lease,snapshot:clone(f.latest)}};f.latest[field]=field==='notes'?'fresh-server':field==='annotations'?[modern]:field==='flags'?[1]:['A'];const before=JSON.stringify(f.operation);assert.equal(fixed.practiceReviewPlan(f).kind,'confirm');assert.equal(JSON.stringify(f.operation),before);});
for(const field of ['flags','highlighted'])test('passive open cannot install equal-sequence '+field,()=>{const f=fixture('reading',field,field==='flags'?[1]:['A']);assert.equal(fixed.practiceRecovery(f.latest,f.local,{operation:null}),null);});
test('choosing original retry archives fresh server metadata before any send',async()=>{const h=uiFixture('listening',true);h.f.local.snapshot.notes='base';h.data.set(h.ui.key,JSON.stringify(h.f.local));h.f.latest.notes='fresh server note';await fixed.reviewPracticeResume(h.ui);const r=h.radios()[0];r.checked=true;r.change();await h.confirm();assert.equal(h.events.filter(e=>e[0]==='retry').length,1);assert([...h.data.values()].some(raw=>JSON.parse(raw)?.snapshot?.notes==='fresh server note'));});
import vm from 'node:vm';import fs from 'node:fs';
for(const product of ['reading','listening'])test(product+' actual resume routes old partial metadata through review before annotation limits',()=>{const f=fixture(product,'notes','partial edit');f.local.snapshot={sequence:5,notes:'partial edit'};const src=fs.readFileSync(new URL('../'+product+'-practice/app.js',import.meta.url),'utf8');const lines=src.split('\n'),start=lines.findIndex(x=>x.startsWith('function resume(){'));let code;for(let j=start;j<lines.length;j++){const text=lines.slice(start,j+1).join('\n');try{new vm.Script(text);code=text;break}catch{}}let reviewed=0,performed=0;const c={changingStudent:false,navigator:{onLine:true},pendingOperation:null,current:()=>f.latest,identity:f.identity,localStorage:{getItem:()=>JSON.stringify(f.local)},cacheKey:()=> 'synthetic',ownedPracticeDraft:fixed.ownedPracticeDraft,practiceRecovery:fixed.practiceRecovery,reviewResume:()=>reviewed++,perform:()=>performed++,notify(){throw Error('unexpected rejection')},fitsRecovery:()=>{throw Error('partial reached full-snapshot limit')},fitsResume:()=>{throw Error('partial reached full-snapshot limit')},annotationLimit:100};vm.runInNewContext(code,c);c.resume();assert.equal(reviewed,1);assert.equal(performed,0);const p=fixed.practiceReviewPlan(f);assert.equal(p.kind,'choose');const r=fixed.practiceAnswerChoice(p,'device',f.local,a=>a);assert.deepEqual(r.snapshot.answers,f.latest.answers);assert.equal(r.snapshot.notes,'partial edit');});

for(const product of ['reading','listening'])for(const change of ['attempt','operation','storage']){
  test(product+' dismisses a stale same-tab comparison without another click / '+change,async()=>{
    const h=uiFixture(product,true);
    const listeners={addEventListener(){},removeEventListener(){}};
    let next,reads=0;
    const view={...listeners,requestAnimationFrame(fn){next=fn;return 1;},cancelAnimationFrame(){next=null;}};
    const doc=Object.assign(h.box.ownerDocument,listeners,{defaultView:view});
    const modal=Object.assign(h.ui.modal,listeners,{ownerDocument:doc,open:true,setAttribute(){},removeAttribute(){}});
    h.ui.closeModal=()=>{modal.open=false;};
    h.box.replaceChildren=()=>{h.box.children=[];};
    const get=h.ui.storage.getItem;
    h.ui.storage.getItem=k=>{reads++;return get(k);};
    await fixed.reviewPracticeResume(h.ui);
    assert.equal(modal.open,true);
    const r=h.radios()[0];r.checked=true;r.change();
    assert.equal(h.button.textContent,'Gửi lại đúng bài trước');
    reads=0;
    for(let ms=16;ms<1000;ms+=16)next(ms);
    assert.equal(reads,0);
    next(1000);
    assert.equal(reads,1);
    assert.equal(modal.open,true);
    if(change==='attempt')h.f.attempt.notes='late';
    if(change==='operation')h.f.operation.payload.snapshot.notes='late';
    if(change==='storage')h.data.set(h.ui.key,JSON.stringify({...h.f.local,remainingMs:17}));
    next(2000);
    assert.equal(modal.open,false);
    assert.equal(h.box.children.length,0);
    assert.equal(next,null);
    await h.confirm();
    assert.deepEqual(h.events,[]);
  });
}

for(const product of ['reading','listening'])test(product+' resume explains only a pending submission for this attempt',()=>{
  const h=uiFixture(product,true),{operation,attempt}=h.f;
  assert.equal(fixed.practiceSubmissionHint(operation,attempt),'“Tiếp tục” sẽ kiểm tra kết quả và có thể thử lại đúng lần nộp trước. Nếu có bản khác, bạn sẽ được hỏi trước khi gửi lại.');
  for(const op of [null,{action:'submit'},{...operation,action:'reset'},{...operation,action:'resume'},
    {...operation,payload:{...operation.payload,attemptId:'other'}},{...operation,payload:{...operation.payload,operationId:''}}])
    assert.equal(fixed.practiceSubmissionHint(op,attempt),'');
  assert.equal(fixed.practiceSubmissionHint(operation,{...attempt,status:'running'}),fixed.practiceSubmissionHint(operation,attempt));
  for(const status of ['submitted','expired'])assert.equal(fixed.practiceSubmissionHint(operation,{...attempt,status}),'');
  assert.equal(fixed.practiceSubmissionHint(operation,null),'');
});

for(const position of ['above','visible','below','button','tooTall'])test('passive recovery notice inside the resume card / '+position,()=>{
  let created=0,scrolls=0,notice;
  const prior={textContent:'Changed',hidden:false};
  const attrs={};
  const doc={defaultView:{innerHeight:480},createElement:tag=>{
    assert.equal(tag,'p');created++;
    return {style:{},setAttribute:(k,v)=>attrs[k]=v,
      getBoundingClientRect:()=>({top:position==='above'?-1:100,bottom:position==='below'?481:160}),
      scrollIntoView:({block})=>{assert.equal(block,'nearest');scrolls++;}};
  }};
  const button={ownerDocument:doc,
    getBoundingClientRect:()=>({bottom:position==='button'?580:position==='tooTall'?581:position==='below'?640:480}),
    scrollIntoView:({block})=>{assert.equal(position,'button');assert.equal(block,'end');scrolls++;},
    closest:selector=>{
    assert.equal(selector,'.resume-card');return {querySelector:s=>s==='[data-practice-recovery-notice]'?notice:null};
  },before:n=>{notice=n;}};
  const root={querySelector:s=>s==='#listening-recovery-notice'?prior:button};
  assert.equal(fixed.showPracticeRecoveryNotice(null,'Changed'),false);
  assert.equal(fixed.showPracticeRecoveryNotice(root,''),false);
  assert.equal(created,0);
  assert.equal(fixed.showPracticeRecoveryNotice(root,'Changed'),true);
  assert.equal(prior.hidden,true);
  assert.equal(notice.textContent,'Changed');
  assert.equal(attrs.role,'status');
  assert.equal(attrs['aria-live'],'polite');
  assert.equal(attrs['data-practice-recovery-notice'],'');
  assert.equal(notice.style.overflowWrap,'anywhere');
  prior.hidden=false;
  assert.equal(fixed.showPracticeRecoveryNotice(root,'Second'),true);
  assert.equal(prior.hidden,false);
  assert.equal(notice.textContent,'Second');
  assert.equal(created,1);
  assert.equal(scrolls,['visible','tooTall'].includes(position)?0:2);
});

function rejectedFixture(product){
  const h=uiFixture(product,true),{f,ui}=h;
  f.operation.payload.snapshot.answers={1:'refused A'};
  f.local.snapshot.answers={1:'edited B'};
  f.local.pendingOperation=clone(f.operation);
  h.data.set(ui.key,JSON.stringify(f.local));
  assert.equal(fixed.rememberPracticeRejection(ui.storage,product,f.identity,f.attempt,f.operation),true);
  f.operation=fixed.rejectedPracticeReview(ui.storage,product,f.identity,f.attempt);
  assert.equal(f.operation.rejectedDraft,true);
  return h;
}
for(const product of ['reading','listening']){
  for(const choice of [0,1])for(const version of [4,5,6])test(product+' refused copy read only, choose '+choice+' at '+version,async()=>{
    const h=rejectedFixture(product);
    h.f.latest.sequence=version;
    const original=h.data.get(h.ui.key);
    await fixed.reviewPracticeResume(h.ui);
    const radios=h.radios();
    assert.equal(radios.length,2);
    assert.equal(h.box.children.length,3);
    assert.match(h.box.children[2].children.at(-1).textContent,/refused A/);
    assert.equal(h.button.disabled,true);
    assert.deepEqual(h.events,[]);
    radios[choice].checked=true;radios[choice].change();
    await h.confirm();
    assert.equal(h.events.length,1);
    const [[kind,selected]]=h.events;
    assert.equal(kind,'resume');
    if(choice===1)assert.equal(selected,null);
    else {
      assert.equal(selected.snapshot.answers[1],'edited B');
      assert.equal(selected.snapshot.notes,'device note');
      assert.equal(selected.snapshot.sequence,version+1);
      assert.equal(selected.snapshot.activeMs,h.f.latest.activeMs);
    }
    assert.equal(h.data.get(h.ui.key),original);
  });
  for(const change of ['owner','lease','other','new-content','submitted'])test(product+' rechecks after rejection / '+change,async()=>{
    const h=rejectedFixture(product),{f,ui}=h;
    ui.result=()=>h.events.push(['result']);
    await fixed.reviewPracticeResume(ui);
    const first=h.radios()[0];first.checked=true;first.change();
    if(change==='owner')f.state.identity.studentRef='another';
    if(change==='lease')f.latest.leaseId='another';
    if(change==='new-content')f.latest.answers={1:'changed'};
    if(change==='submitted')Object.assign(f.latest,{status:'submitted',submissionId:'fixture-receipt'});
    if(change==='other'){
      const extra=clone(f.local);extra.pendingOperation.payload.operationId='other';
      assert(fixed.practiceBackup(ui.storage,{product,...f.identity,attemptId:f.attempt.id},'other').save(extra));
    }
    await h.confirm();
    assert.deepEqual(h.events.map(([name])=>name),[change==='submitted'?'result':'notice']);
  });
}
for(const product of ['reading','listening']){
  test(product+' never reuses refused content as another local draft',async()=>{
    const h=rejectedFixture(product),{f,ui}=h;
    f.local.snapshot=clone(f.operation.payload.snapshot);
    h.data.set(ui.key,JSON.stringify(f.local));
    await fixed.reviewPracticeResume(ui);
    assert.equal(h.radios().length,1);
    const first=h.radios()[0];first.checked=true;first.change();
    await h.confirm();
    assert.deepEqual(h.events,[['resume',null]]);
  });
  test(product+' another pending command still needs explicit selection',async()=>{
    const h=rejectedFixture(product),{f,ui}=h;
    f.operation=clone(f.local.pendingOperation);
    f.operation.payload.operationId='another';
    f.operation.payload.snapshot=clone(f.local.snapshot);
    f.attempt=clone(f.latest);
    f.attempt.answers=f.local.snapshot.answers;
    f.attempt.notes=f.local.snapshot.notes;
    f.local.pendingOperation=clone(f.operation);
    h.data.set(ui.key,JSON.stringify(f.local));
    await fixed.reviewPracticeResume(ui);
    assert.deepEqual(h.events,[]);
    assert.equal(h.radios().length,1);
    assert.equal(h.button.disabled,true);
    const first=h.radios()[0];first.checked=true;first.change();
    await h.confirm();
    assert.equal(h.events[0][0],'retry');
    assert.equal(h.events[0][1].payload.operationId,'another');
  });
}

for(const product of ['reading','listening']){
 for(const denied of [true,false])test(product+' reserved record after storage fills, denied='+denied,async()=>{
   const h=uiFixture(product,true),{ui,f,data}=h;
   const storage=ui.storage;
   storage.removeItem=k=>data.delete(k);
   const args=[storage,product,f.identity,f.attempt];
   const finish=fixed.rememberPracticeRejection(...args,f.operation,'unique-tab');
   const lookup=()=>fixed.rejectedPracticeReview(...args);
   assert.equal(lookup(),null);
   storage.setItem=()=>{throw Error('quota')};
   assert.equal(finish(denied),true);
   assert.equal(!!lookup(),denied);
   assert.equal(!!fixed.rejectedPracticeReview(...args,f.operation).rejectedDraft,denied);
   assert.equal(data.size,denied?2:1);
   if(!denied)return;
   f.local.pendingOperation=lookup();
   data.set(ui.key,JSON.stringify(f.local));
   await fixed.reviewPracticeResume(ui);
   assert.equal(h.radios().length,2);
   assert.deepEqual(h.events,[]);
 });
 test(product+' never rebind rejected ID',()=>{
   const {ui,f}=rejectedFixture(product);
   const op=clone(f.operation);
   op.payload.snapshot.sequence++;
   assert.equal(fixed.rememberPracticeRejection(ui.storage,product,f.identity,f.attempt,op),false);
 });
}

test('server-only cannot be converted into a device recovery',()=>{
 const plan={kind:'choose',serverOnly:true,latest:{sequence:6},device:{answers:{1:'A'}}};
 assert.throws(()=>fixed.practiceAnswerChoice(plan,'device',{},clone),/REJECTED_DRAFT/);
 assert.equal(fixed.practiceAnswerChoice(plan,'server',{},clone),null);
});
for(const product of ['reading','listening']){
 for(const change of ['id','attempt','lease','empty','bad-sequence','occupied','unwritten','failed-copy','failed-release','failed-removal','rejected','unknown']){
  test(product+' reservation boundary '+change,()=>{
   const {ui,f,data}=uiFixture(product,true),{storage}=ui;
   const args=[storage,product,f.identity,f.attempt],op=f.operation;
   const reserve=()=>fixed.rememberPracticeRejection(...args,op,'only');
   const rejected=()=>fixed.rejectedPracticeReview(...args);
   const gate='practice-review-pending:practice-backup-v1:'+JSON.stringify([product,f.identity.bindingId,f.identity.studentRef,f.attempt.id])+':only';
   const initial=[...data];
   storage.removeItem=k=>data.delete(k);
   if(change==='occupied'){
    data.set(gate,'other');assert.equal(reserve(),false);assert.equal(data.get(gate),'other');return;
   }
   if(['id','attempt','lease','empty'].includes(change)){
    if(change==='id')op.payload.operationId=' ';
    if(change==='attempt')op.payload.attemptId='other';
    if(change==='lease')op.payload.lease.id='other';
    if(change==='empty')delete op.payload.operationId;
    assert.equal(reserve(),false);assert.deepEqual([...data],initial);return;
   }
   if(change==='bad-sequence')op.payload.snapshot.sequence=-1;
   if(change==='unwritten')storage.setItem=()=>{};
   if(change==='failed-copy')storage.setItem=(k,v)=>{if(k===gate)data.set(k,v);else throw Error('quota')};
   if(['unwritten','failed-copy','bad-sequence'].includes(change)){
    assert.throws(reserve,/RESERVE_FAILED|quota/);assert.deepEqual([...data],initial);return;
   }
   const finish=reserve();
   assert.equal(data.get(gate),'1');
   assert.equal(rejected(),null);
   if(change==='failed-release'){
    const key=[...data.keys()].find(k=>k.endsWith(':reviewing:only'));
    data.set(key,'replaced');assert.equal(finish(false),false);
    assert.equal(data.get(gate),'1');assert.equal(data.get(key),'replaced');return;
   }
   if(change==='failed-removal'){
    storage.removeItem=()=>{};assert.equal(finish(true),false);assert.equal(rejected(),null);return;
   }
   const denied=change==='rejected';
   assert.equal(finish(denied),true);assert.equal(data.has(gate),false);
   if(!denied){assert.deepEqual([...data],initial);return;}
   assert.deepEqual(rejected(),{...op,rejectedDraft:true});
   for(const field of ['bindingId','studentRef','assignmentId','classCode']){
    assert.equal(fixed.rejectedPracticeReview(storage,product,{...f.identity,[field]:'other'},f.attempt),null);
   }
   assert.equal(fixed.rejectedPracticeReview(storage,product,f.identity,{...f.attempt,leaseId:'other'}),null);
  });
 }
 test(product+' two rejected operations remain non-selectable',async()=>{
  const h=rejectedFixture(product),{f,ui}=h;
  const other=clone(f.local.pendingOperation);other.payload.operationId='two';
  other.payload.snapshot.answers={1:'refused C'};
  assert.equal(fixed.rememberPracticeRejection(ui.storage,product,f.identity,f.attempt,other),true);
  await fixed.reviewPracticeResume(ui);
  assert.equal(h.radios().length,2);
  assert.equal(h.events.length,0);
  const choose=h.radios()[1];choose.checked=true;choose.change();
  await h.confirm();assert.deepEqual(h.events,[['resume',null]]);
 });
}
