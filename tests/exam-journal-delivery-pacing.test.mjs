// Synthetic proofs and a controllable clock. No network or student data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {retryAfterMs,retryDelay,proofPacing} from '../term-tests/shared/exam-journal/pacing-classes-v1.mjs';
import * as standard from '../term-tests/shared/exam-journal/recorder-classes-v1.mjs';
import * as pretest from '../term-tests/shared/exam-journal/recorder-pretest-content-classes-v1.mjs';
import {connectExamJournal} from '../term-tests/shared/exam-journal/bridge-lobby-classes-v1.mjs';

const response = (status, json, retry) => ({ok: status===200, status,
  headers: {get: k => k==='Retry-After' ? retry : null}, json: async () => json});
test('server minimum, HTTP dates, jitter, bounded exponential and per-proof isolation',()=>{
  let t=Date.UTC(2026,11,1), schedule=proofPacing(()=>t,()=>0.5);
  assert.equal(retryAfterMs(response(503,{},new Date(t+60000).toUTCString()),t),60000);
  assert.equal(retryAfterMs(response(503,{},'bad'),t),0);
  assert.ok(retryDelay(1,6000,()=>0.8)>retryDelay(1,6000,()=>0));
  assert.ok(retryDelay(22,0,()=>1)<=20000);
  schedule.failed('A',response(503,{},'12'));
  assert.ok(!schedule.waiting('B'));
  t+=12000;
  assert.ok(schedule.waiting('A'));
  t+=1000;
  assert.ok(!schedule.waiting('A'));
  for(const status of [400,401,403,409,413,422]) {
    schedule.failed('A',response(status,{}));
    t+=3600000;
    assert.ok(schedule.waiting('A'));
    schedule.clear('A');
    assert.ok(!schedule.waiting('A'));
  }
  for(const status of [408,425,429,500,503,504]) {
    schedule.failed('A',response(status,{}));
    assert.ok(schedule.waiting('A'));
    t+=20001;
    assert.ok(!schedule.waiting('A'));
  }
  schedule.failed('x',null,true);
  schedule.reset();
  assert.ok(!schedule.waiting('x'));
});

function fixture(api, status, broken=false) {
  const captured=[], rows=[], commits=[], refused=[], health=[];
  const bindingId='b'.repeat(64), ticketId=crypto.randomUUID();
  const auth={ticketId, ticket:'fixture'}, proof={bindingId,auth};
  let time=100000, blocked=false;
  const outbox={put:async (_,event)=>rows.push(event),
    nextBatch:async()=>blocked?null:{...proof,events:[...rows]},
    list:async()=>{throw Error('blocked events must never enter via the legacy list')},
    blockContext:async (b,t)=>{refused.push([b,t]);blocked=true;},
    acknowledge:async (b,ids)=>{assert.equal(b,bindingId);commits.push(...ids);rows.splice(0,rows.length);},
    size:async()=>rows.length};
  const transport=api.fetchTransport('https://fixture.invalid/send',async (_,options)=>{
    const body=JSON.parse(options.body);
    captured.push(body.events.map(e=>e.id));
    if (captured.length===1 && status!==200) return response(status,{},'8');
    return response(200,{ok:true,persisted:true,scopeId:bindingId,
       acknowledgedIds:broken?['unknown']:body.events.map(e=>e.id)});
  });
  const recorder=api.createRecorder({outbox,context:()=>proof,transport,clock:()=>time,onHealth:x=>health.push(x)});
  return {captured,rows,commits,refused,health,recorder,advance:n=>time+=n};
}
for (const [label,api] of [['standard',standard],['pretest',pretest]]) {
  test(label+': force/exit cannot bypass Retry-After, ACK keeps original IDs',async()=>{
    const f=fixture(api,503);
    const id=f.recorder.record('page_opened',{});
    await f.recorder.idle();
    assert.equal((await f.recorder.flush()).status,'degraded');
    f.advance(7999);
    assert.equal((await f.recorder.flush({force:true,keepalive:true})).status,'deferred');
    assert.equal(f.rows.length,1);assert.equal(f.commits.length,0);
    f.advance(2000);
    await f.recorder.flush();
    assert.deepEqual(f.captured,[[id],[id]]);
    assert.deepEqual(f.commits,[id]);
    assert.equal(f.rows.length,0);
  });
  for (const status of [400,403,200]) test(label+': '+status+' rejected payload or ACK never acknowledged or blindly replayed',async()=>{
    const f=fixture(api,status,status===200);
    const id=f.recorder.record('page_opened',{});
    await f.recorder.idle();
    await f.recorder.flush();
    for(let n=0;n<3;n++){f.advance(120000);await f.recorder.flush({force:true});}
    assert.deepEqual(f.captured,[[id]]);
    assert.equal(f.rows[0].id,id);
    assert.equal(f.commits.length,0);
    assert.equal(f.refused.length,1);
    assert.ok(f.health.some(h=>h.errorCode==='JOURNAL_DELIVERY_REJECTED'));
  });
}

test('failed initialization deduplicates, changed proof proceeds, no context reuse across learners',async t=>{
  const calls=[], health=[];
  const document=new EventTarget();
  Object.assign(document,{body:{},querySelectorAll:()=>[],visibilityState:'visible'});
  const window=new EventTarget();
  Object.assign(window,{location:{href:'https://fixture.invalid'},performance,navigator:{userAgent:'Synthetic',languages:[],onLine:true},
    screen:{width:1000,height:800},MutationObserver:class{observe(){}disconnect(){}}});
  const outbox={async renewBinding(){},async put(){},async size(){return 0;},async list(){return [];},async close(){}};
  const bridge=connectExamJournal({enabled:true,endpoint:'https://fixture.invalid/api',testSlug:'fixture',document,window,outbox,
    onHealth:data=>health.push(data),getState:()=>({classCode:'ROOM-A',stage:'reading',drafts:{}}),
    fetcher:async(url,options)=>{
      const proof=JSON.parse(options.body);
      calls.push(proof.classCode);
      if(proof.classCode==='ROOM-A')return response(503,{},'90');
      return response(200,{ok:true,bindingId:'a'.repeat(64),ticket:'synthetic',ticketId:crypto.randomUUID(),
        expiresAt:Date.now()+3600000,identityConfirmed:false});
    }});
  t.after(()=>bridge.stop());
  const results=await Promise.allSettled(Array.from({length:50},()=>bridge.prepareInitialization({classCode:'ROOM-A'})));
  assert.ok(results.every(r=>r.status==='rejected'));
  await assert.rejects(bridge.prepareInitialization({classCode:'ROOM-A'}),/DEFERRED/);
  const context=await bridge.prepareInitialization({classCode:'ROOM-B'});
  assert.equal(context.bindingId,'a'.repeat(64));
  assert.deepEqual(calls,['ROOM-A','ROOM-B']);
  assert.ok(!JSON.stringify(health).match(/ROOM-|ticket|synthetic/));
});
