import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as settle} from 'node:timers/promises';
import {createAutoSubmit} from '../speaking-homework/auto-submit.js';

for (const stale of [false,true]) test('lost response, readiness toggles, stale read = '+stale, async t=>{
  const calls=[];
  let ready=true, received=false, reads=0;
  const app=createAutoSubmit({
    key:()=> 'same attempt',ready:()=>ready,busy:()=>false,submitted:()=>received,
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
 s.app=createAutoSubmit({key:()=>s.key,ready:()=>s.ready,submitted:()=>false,busy:()=>false,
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
