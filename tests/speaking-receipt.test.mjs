import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as settle} from 'node:timers/promises';
import {createAutoSubmit, submissionState} from '../speaking-homework/auto-submit.js';

for (const stale of [false,true]) test('lost response, readiness toggles, stale read = '+stale, async t=>{
  const calls=[];
  let ready=true, received=false, reads=0;
  const app=createAutoSubmit({
    key:()=> 'same attempt',ready:()=>ready,canSend:()=>true,busy:()=>false,submitted:()=>received,
    send:async()=>{ calls.push('send'); throw Error('lost'); },
    readBack:async()=>{
      calls.push('read');
      if (++reads===1) throw Error('offline');
      if (stale && reads===2) return false;
      received=true;
      return true;
    },
    onSubmitted:()=>calls.push('confirmed'),onState:()=>{},
  });
  t.after(()=>app.reset());
  app.consider();
  await settle();
  assert.deepEqual(calls,['send','read']);
  ready=false;app.consider();
  ready=true;app.consider();app.consider();
  await settle();
  assert.deepEqual(calls,stale?['send','read','read','read','confirmed']:['send','read','read','confirmed']);
  app.retry();app.consider();
  assert.equal(calls.filter(c=>c==='send').length,1);
});

function setup(t,send,readBack){
 t.mock.timers.enable({apis:['setTimeout']});
 const s={key:'A',ready:true,states:[],done:[]};
 s.app=createAutoSubmit({key:()=>s.key,ready:()=>s.ready,submitted:()=>false,canSend:()=>true,busy:()=>false,
 send:()=>send(s.key),readBack,onSubmitted:r=>s.done.push(r.id),onState:(state,error)=>s.states.push([state,error?.message])});
 t.after(()=>s.app.reset());
 return s;
}
test('key change isolates pending receipt and active readiness',async t=>{
 const pending=Promise.withResolvers(), calls=[];
 const s=setup(t,async key=>{calls.push(key);return key==='A'?pending.promise:{receipt:{id:key}}},async()=>true);
 s.app.consider();s.ready=false;s.app.consider();
 assert.equal(s.states.at(-1)[0],'sending');
 s.ready=true;s.key='B';s.app.consider();await settle();
 pending.resolve({receipt:{id:'A'}});await settle();
 assert.deepEqual(calls,['A','B']);assert.deepEqual(s.done,['B']);
});
test('debounce until 15s then applied but unsubmitted read allows resend',async t=>{
 const calls=[];let sends=0;
 const s=setup(t,async()=>{calls.push('send');if(!sends++)throw Error('lost');return {receipt:{id:'ok'}}},
 async()=>{calls.push('read');return true});
 s.app.consider();s.app.consider();await settle();
 t.mock.timers.tick(14999);s.app.consider();await settle();
 assert.deepEqual(calls,['send','read']);
 t.mock.timers.tick(1);s.app.consider();await settle();
 assert.deepEqual(calls,['send','read','read','send']);assert.deepEqual(s.done,['ok']);
});
test('stale reads exhaust retries and readiness loss restores idle',async t=>{
 let sends=0;
 const s=setup(t,async()=>{sends++;throw Error('lost')},async()=>false);
 s.app.consider();await settle();
 for(const ms of [15000,30000]){t.mock.timers.tick(ms);await settle()}
 assert.equal(sends,1);
 assert.deepEqual(s.states.at(-1),['failed','']);
 s.ready=false;s.app.consider();assert.equal(s.states.at(-1)[0],'idle');
 s.ready=true;s.app.consider();await settle();assert.equal(s.states.at(-1)[0],'waiting');
});

for (const [status,receipt,expected] of [
 ['draft',null,'draft'],['draft',undefined,'unknown'],['draft',{id:'R'},'unknown'],
 ['submitted',{id:'R'},'submitted'],['submitted',null,'unknown'],['submitted',{id:' '},'unknown'],
 ['submitted',{id:1},'unknown'],['other',{id:'R'},'unknown'],['other',null,'unknown']
]) test('receipt consistency '+status+' '+JSON.stringify(receipt),()=>{
 assert.equal(submissionState({status,receipt}),expected);
});
for(const initial of [true,false]) test('mixed snapshot, then confirmed submission, initial='+initial,async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let canSend=!initial, submitted=false, sends=0, reads=0, done=0;
 const app=createAutoSubmit({key:()=> 'A',ready:()=>true,canSend:()=>canSend,busy:()=>false,
  submitted:()=>submitted,send:async()=>{sends++;throw Error('lost')},
  readBack:async()=>{canSend=false;submitted=++reads>=3;return false},
  onSubmitted:()=>done++,onState:()=>{}});
 t.after(()=>app.reset());
 app.consider();await settle();
 t.mock.timers.tick(15000);await settle();
 assert.deepEqual([sends,reads,done],[initial?0:1,3,1]);
});
for(const verdict of [undefined,false,true]) test('do not resend on incomplete confirmation '+verdict,async t=>{
 const calls=[];
 const s=setup(t,async()=>{calls.push('send');return {receipt:{id:' '}}},async()=>verdict);
 s.app.consider();await settle();
 t.mock.timers.tick(15000);await settle();
 assert.equal(calls.length,verdict===true?2:1);
 assert.deepEqual(s.done,[]);
});

function receiptRig(t){
 t.mock.timers.enable({apis:['setTimeout']});
 const s={key:'A',ready:true,allowed:true,log:[],states:[],read:()=>true,
  send:()=>({receipt:{id:s.key}}),tick:async ms=>{t.mock.timers.tick(ms);await settle()}};
 s.app=createAutoSubmit({
  key:()=>s.key,ready:()=>s.ready,canSend:()=>s.allowed,busy:()=>!!s.busy,submitted:()=>!!s.done,
  send:async()=>{s.log.push('send '+s.key);return s.send()},
  readBack:async()=>{s.log.push('read');return s.read()},
  onState:(phase,e)=>s.states.push([phase,e?.status]),
  onSubmitted:r=>{s.done=true;s.log.push('ok '+(r?.id??s.key))}
 });
 t.after(()=>s.app.reset());
 return s;
}
const lost=()=>{throw Error('lost')};

for(const stage of ['send','read']) test('definitive '+stage,async t=>{
 const s=receiptRig(t);
 for(const status of [400,401,403,404,409,422]){
  s.key=String(status);s.log=[];
  s.send=lost;s[stage]=()=>{throw Object.assign(Error(),{status})};
  s.app.consider();await settle();s.app.consider();await s.tick(60000);
  assert.deepEqual(s.log,['send '+status,...(stage==='read'?['read']:[])]);
  assert.deepEqual(s.states.at(-1),['failed',status]);
 }
});

test('retry verifies even when read returns true and permission is absent',async t=>{
 const s=receiptRig(t);s.allowed=false;
 s.app.consider();await settle();
 assert.deepEqual(s.log,['read','read']);
 s.allowed=true;s.app.retry();await settle();await s.tick(60000);
 assert.deepEqual(s.log,['read','read','read','send A','ok A']);
 assert.deepEqual(s.states.map(x=>x[0]),['idle','verifying','verifying','waiting','verifying','sending']);
});

test('three sends per round, backoff and manual restart',async t=>{
 const s=receiptRig(t);
 s.send=()=>{throw Object.assign(Error(),{retryAfterMs:18000})};
 s.app.consider();await settle();
 for(const delay of [18000,30000]){
  const n=s.log.length;await s.tick(delay-1);assert.equal(s.log.length,n);
  await s.tick(1);assert.deepEqual(s.log.slice(n),['read','send A','read']);
 }
 s.app.consider();await s.tick(90000);
 assert.equal(s.log.length,8);assert.equal(s.states.at(-1)[0],'failed');
 s.app.retry();await settle();assert.equal(s.states.at(-1)[0],'waiting');
 await s.tick(18000);assert.equal(s.log.length,14);
});

for(const flag of ['busy','done','ready','key']) test('timer guard '+flag,async t=>{
 const s=receiptRig(t);s.send=lost;s.app.consider();await settle();
 s[flag]=({busy:true,done:true,ready:false,key:'B'})[flag];
 if(flag!=='key')s.app.retry();
 await s.tick(15000);assert.deepEqual(s.log,['send A','read']);
});

for(const change of ['ready','key','reset']) test('cancel pending verification '+change,async t=>{
 const s=receiptRig(t),p=Promise.withResolvers();
 s.allowed=false;s.read=()=>p.promise;s.app.consider();
 if(change==='reset')s.app.reset();else s[change]=change==='key'?'B':false;
 s.allowed=true;p.resolve(true);await settle();
 assert.deepEqual(s.log,['read']);
 assert.equal(s.states.at(-1)[0],({ready:'failed',key:'verifying',reset:'idle'})[change]);
});

for(const outcome of ['lost','read','denied']) test('ignore stale '+outcome,async t=>{
 const s=receiptRig(t),p=Promise.withResolvers();
 s.send=outcome==='lost'?()=>p.promise:lost;s.read=()=>p.promise;
 s.app.consider();await settle();s.key='B';
 if(outcome==='read'){s.done=true;p.resolve(true)}
 else p.reject(Object.assign(Error(),{status:403}));
 await settle();
 assert.deepEqual(s.log,outcome==='lost'?['send A']:['send A','read']);
 assert.equal(s.states.at(-1)[0],outcome==='lost'?'sending':'verifying');
});

test('empty key, reset and overlapping sends',async t=>{
 const s=receiptRig(t),a=Promise.withResolvers(),b=Promise.withResolvers();
 s.key='';s.app.consider();assert.deepEqual(s.log,[]);
 s.key='A';s.send=()=>a.promise;s.app.consider();
 s.app.reset();s.send=()=>b.promise;s.app.consider();
 a.resolve({receipt:{id:'old'}});await settle();s.app.retry();s.app.consider();
 b.resolve({receipt:{id:'new'}});await settle();
 assert.deepEqual(s.log,['send A','send A','ok new']);
});


for(const flag of ['busy','done','ready']) test('blocked retry preserves timer '+flag,async t=>{
 const s=receiptRig(t);s.send=lost;s.read=lost;
 s.app.consider();await settle();
 const before=s[flag];s[flag]=flag!=='ready';s.app.retry();s[flag]=before;
 await s.tick(15000);
 assert.deepEqual(s.log,['send A','read','read','read']);
});

for(const action of ['reset','submitted','retry']) test('cancel old timer '+action,async t=>{
 const s=receiptRig(t);s.send=lost;s.app.consider();await settle();
 await s.tick(5000);
 if(action==='reset'){s.app.reset();s.app.consider()}
 if(action==='submitted'){s.done=true;s.app.consider();s.done=false}
 if(action==='retry'){s.app.retry();await settle();s.app.consider()}
 await settle();const count=s.log.length;
 await s.tick(10000);assert.equal(s.log.length,count);
});

test('active retry cannot force a second verification after success',async t=>{
 const s=receiptRig(t),p=Promise.withResolvers();
 s.send=()=>p.promise;s.app.consider();s.app.retry();
 p.resolve({receipt:{id:'A'}});await settle();assert.equal(s.done,true);
 s.done=false;s.app.consider();await settle();
 assert.deepEqual(s.log,['send A','ok A','send A','ok A']);
});
