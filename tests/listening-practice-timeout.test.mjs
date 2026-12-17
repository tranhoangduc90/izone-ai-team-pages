import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../listening-practice/app.js',import.meta.url),'utf8');
const start = code.indexOf('async function confirmOperation(');
const end = code.indexOf('async function perform(action,payload)',start);
assert(start>0 && end>start);

function subject({method='timeout',legacy=false,rejects=2,error='TIME_NOT_EXHAUSTED',onWait=()=>{}}={}) {
  const op={action:'submit',payload:{method,attemptId:'a',operationId:'unchanged',lease:{id:'proof'},snapshot:{answers:{21:'A'}}}};
  const a={id:'a',route:legacy?undefined:{clock:'audio-v1'}};
  const sent=[],delays=[];
  const context={
    current:()=>a,lease:op.payload.lease,pendingOperation:op,navigator:{onLine:true},
    setTimeout(done,ms){delays.push(ms);onWait(context);done();},
    async request(path,body){
      sent.push({path,body});
      if(sent.length<=rejects)throw Object.assign(Error('unconfirmed'),{code:error});
      return {complete:true};
    },
  };
  const confirm=vm.runInNewContext(code.slice(start,end)+'\nconfirmOperation',context);
  return {execute:()=>confirm(op.action,op),sent,delays,op};
}

test('automatic submission waits for the server after a delayed checkpoint, preserving operation and answers',async()=>{
  const h=subject();
  const result=await h.execute();
  assert.equal(result.complete,true);
  assert.equal(h.sent.length,3);
  assert(h.sent.every(s=>s.path==='/submit'&&s.body===h.op.payload));
  assert.deepEqual(h.op.payload.snapshot.answers,{21:'A'});
  assert(h.delays.every(ms=>ms>0));
});

test('manual submit, old attempts, lost session and offline recovery do not replay a different user’s submission',async()=>{
  for(const opt of [{method:'manual'},{legacy:true},{error:'LEASE_LOST'},{onWait:c=>{c.pendingOperation=null;}},
   {onWait:c=>{c.lease={id:'new'};}},{onWait:c=>{c.current=()=>({id:'other'});}},{onWait:c=>{c.navigator.onLine=false;}}]){
    const h=subject(opt);
    await assert.rejects(h.execute(),{code:opt.error||'TIME_NOT_EXHAUSTED'});
    assert.equal(h.sent.length,1);
  }
});

test('if the server does not confirm, attempts stay bounded without reporting success',async()=>{
  const h=subject({rejects:1000});
  await assert.rejects(h.execute(),{code:'TIME_NOT_EXHAUSTED'});
  assert.equal(h.sent.length,5);
  assert(h.delays.reduce((a,b)=>a+b,0)<6000);
});
