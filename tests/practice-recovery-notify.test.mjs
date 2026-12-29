import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {showPracticeRecoveryNotice} from '../shared/practice-recovery-v1.mjs';
function notifySource(product){
 const lines=fs.readFileSync(new URL('../'+product+'-practice/app.js',import.meta.url),'utf8').split('\n');
 const start=lines.findIndex(line=>line.startsWith('function notify('));assert(start>=0);
 for(let end=start;end<lines.length;end++){
  const code=lines.slice(start,end+1).join('\n');
  try{new vm.Script(code);return code;}catch{}
 }
 throw Error('notify function not found');
}
function fixture(product,{route='resume',available=true}={}){
 const timers=[],queries=[];let notice,created=0;
 const toast={dataset:{gradingActivity:'grading'},textContent:'Grading in progress',hidden:false};
 const doc={defaultView:{innerHeight:480},createElement(){created++;return {style:{},setAttribute(){},getBoundingClientRect:()=>({top:100,bottom:160}),scrollIntoView(){throw Error('unexpected scroll');}};}};
 const card={querySelector:s=>{assert.equal(s,'[data-practice-recovery-notice]');return notice;}};
 const button={ownerDocument:doc,getBoundingClientRect:()=>({bottom:480}),closest:()=>card,before:n=>{notice=n;}};
 const app={querySelector:s=>{if(s==='#listening-recovery-notice')return null;assert.equal(s,'.resume-card [data-action="resume"],.resume-card [data-action="check-network"]');return available?button:null;}};
 const ctx={route,app,recoveryNotice:'',showPracticeRecoveryNotice,toastTimeout:42,document:{querySelector:s=>{queries.push(s);assert.equal(s,'#toast');return toast;}},clearTimeout:id=>timers.push(['clear',id]),setTimeout:(fn,ms)=>{timers.push(['set',ms]);return 99;}};
 vm.runInNewContext(notifySource(product),ctx);
 return {ctx,toast,timers,queries,notice:()=>notice,created:()=>created};
}
for(const product of ['reading','listening']){
 test(product+' recovery notice preserves an active grading toast and timer',()=>{
  const h=fixture(product),before=structuredClone(h.toast);
  h.ctx.notify('Recovery failed',true);h.ctx.notify('Recovery still failed',true);
  assert.deepEqual(h.toast,before);assert.deepEqual(h.timers,[]);assert.deepEqual(h.queries,[]);assert.equal(h.ctx.toastTimeout,42);assert.equal(h.notice().textContent,'Recovery still failed');assert.equal(h.created(),1);assert.equal(h.notice().className,'note warning');
 });
 for(const mode of ['default','explicit-false','outside-resume','no-card'])test(product+' normal toast behavior preserved / '+mode,()=>{
  const h=fixture(product,{route:mode==='outside-resume'?'result':'resume',available:mode!=='no-card'});
  const message='Grading status — same text must not imply recovery';
  if(mode==='default')h.ctx.notify(message);else h.ctx.notify(message,mode!=='explicit-false');
  assert.equal(h.toast.textContent,message);assert.equal(h.toast.hidden,false);assert.equal(Object.hasOwn(h.toast.dataset,'gradingActivity'),false);assert.deepEqual(h.timers,[['clear',42],['set',4000]]);assert.equal(h.ctx.toastTimeout,99);assert.equal(h.notice(),undefined);
 });
}

function noticeFixture(rect,prior=null){
 let notice,created=0;const scrolls=[];
 const doc={defaultView:{innerHeight:480},createElement:tag=>{
  assert.equal(tag,'p');created++;
  return {style:{},setAttribute(){},getBoundingClientRect:()=>rect,
   scrollIntoView:options=>{assert.deepEqual(options,{block:'nearest'});scrolls.push(options);}};
 }};
 const card={querySelector:s=>{assert.equal(s,'[data-practice-recovery-notice]');return notice;}};
 const button={ownerDocument:doc,getBoundingClientRect:()=>({bottom:480}),closest:s=>{assert.equal(s,'.resume-card');return card;},before:n=>{notice=n;}};
 const root={querySelector:s=>{
  if(s==='#listening-recovery-notice')return prior;
  assert.equal(s,'.resume-card [data-action="resume"],.resume-card [data-action="check-network"]');return button;
 }};
 return {root,prior,scrolls,created:()=>created,notice:()=>notice};
}
for(const [label,top,bottom,count] of [
 ['top boundary',0,160,0],['bottom boundary',100,480,0],
 ['both boundaries',0,480,0],['above',-1,480,1],['below',0,481,1]
])test('recovery notice scroll boundary / '+label,()=>{
 const h=noticeFixture({top,bottom});
 assert.equal(showPracticeRecoveryNotice(h.root,'Changed'),true);
 assert.equal(h.scrolls.length,count);assert.equal(h.notice().textContent,'Changed');
});
test('missing selector or resume button declines safely',()=>{
 for(const root of [null,{}, {querySelector:null},{querySelector:()=>null}])
  assert.equal(showPracticeRecoveryNotice(root,'Changed'),false);
 const h=noticeFixture({top:0,bottom:480});
 assert.equal(showPracticeRecoveryNotice(h.root,''),false);
 assert.equal(h.created(),0);
});
test('same-text Listening notice hides only the duplicate and reuses its card notice',()=>{
 const h=noticeFixture({top:0,bottom:480},{textContent:'Changed',hidden:false});
 assert.equal(showPracticeRecoveryNotice(h.root,'Changed'),true);
 assert.equal(h.prior.hidden,true);const first=h.notice();
 h.prior.hidden=false;
 assert.equal(showPracticeRecoveryNotice(h.root,'Changed'),true);
 assert.equal(h.prior.hidden,true);assert.equal(h.notice(),first);
 h.prior.hidden=false;
 assert.equal(showPracticeRecoveryNotice(h.root,'Different'),true);
 assert.equal(h.prior.hidden,false);assert.equal(h.notice().textContent,'Different');
 assert.equal(h.created(),1);assert.equal(h.scrolls.length,0);
});

for(const product of ['reading','listening'])test(product+' login uses normal toast even for recovery-labelled messages',()=>{
 const h=fixture(product,{route:'login'});h.ctx.notify('Synthetic login message',true);
 assert.equal(h.notice(),undefined);assert.equal(h.toast.textContent,'Synthetic login message');
 assert.deepEqual(h.timers,[['clear',42],['set',4000]]);assert.equal(h.ctx.toastTimeout,99);
 assert.equal(Object.hasOwn(h.toast.dataset,'gradingActivity'),false);
});

test('Reading giữ lỗi đọc lại biên nhận tại thẻ qua hai lần và giữ thông báo chấm',async()=>{
 const source=fs.readFileSync(new URL('../reading-practice/app.js',import.meta.url),'utf8');
 const start=source.indexOf('let readingStatusPending=false;');
 const end=source.indexOf('function resume(){',start);
 assert(start>=0&&end>start);
 const h=fixture('reading');
 const operation={action:'submit',payload:{operationId:'a',attemptId:'b'}};
 let reads=0;
 const paths=[];
 Object.assign(h.ctx,{busy:false,changingStudent:false,identity:{bindingId:'demo'},resumeGeneration:1,
  pendingOperation:operation,request:async path=>{
   paths.push(path);if(++reads<=2)throw Error('Không đọc được biên nhận');return {};
  }});
 vm.runInNewContext(source.slice(start,end),h.ctx);
 for(let i=0;i<3;i++){
  await h.ctx.retryPendingOperation(operation);
  assert.match(h.notice().textContent,i<2?/Không đọc được biên nhận/:/Chưa xác nhận/);
  assert.equal(h.created(),1);
  assert.equal(h.toast.dataset.gradingActivity,'grading');
  assert.equal(h.toast.textContent,'Grading in progress');
  assert.equal(h.ctx.pendingOperation,operation);
 }
 assert.deepEqual(paths,['/state','/state','/state']);
 assert.deepEqual(h.timers,[]);
});

// The resume route can be pending (hashchange) or already rendered.
function playbackFixture(overrides={}){
 const h=fixture('listening',{route:overrides.route||'exercise'});
 Object.assign(h.ctx,{
  recoveryNotice:'Playback blocked',failedPlaybackAttempt:'A',current:()=>({id:'A'}),
  saveError:false,location:{hash:'#resume'},...overrides
 });
 return h;
}
for(const [label,overrides] of [
 ['pending',{}],['visible',{route:'resume'}],['classroom',{location:{hash:'#resume?assignment=sample'}}]
])test('listening shows one playback notice / '+label,()=>{
 const h=playbackFixture(overrides);
 h.ctx.notify('Playback blocked',overrides.route==='resume');
 assert.deepEqual(h.queries,[]);assert.deepEqual(h.timers,[]);
 assert.equal(h.created(),0);assert.equal(h.toast.textContent,'Grading in progress');
});
for(const [label,overrides,message='Playback blocked'] of [
 ['different message',{},'Network interrupted'],['save error',{saveError:true}],
 ['attempt changed',{current:()=>({id:'B'})}],['attempt gone',{current:()=>null}],
 ['audio ready',{failedPlaybackAttempt:null}],['no attempt',{failedPlaybackAttempt:undefined,current:()=>null}],
 ['cleared notice',{recoveryNotice:''}],['different screen',{location:{hash:'#exercise'}}],
 ['similar route',{location:{hash:'#resume-other'}}],['no text',{recoveryNotice:''},'']
])test('listening keeps the fallback toast / '+label,()=>{
 const h=playbackFixture(overrides);
 h.ctx.notify(message);
 assert.equal(h.toast.hidden,false);assert.equal(h.toast.textContent,message);
 assert.deepEqual(h.timers,[['clear',42],['set',4000]]);
});
test('listening leaves a pending submission attached to its own command',()=>{
 const h=playbackFixture(),op={id:'X'};
 h.ctx.notify('Playback blocked',true,op);
 assert.equal(h.ctx.notify.held.submission,op);
 assert.equal(h.ctx.notify.held.message,'Playback blocked');
 assert.deepEqual(h.queries,[]);assert.deepEqual(h.timers,[]);
});
