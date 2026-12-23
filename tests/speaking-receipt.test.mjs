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
