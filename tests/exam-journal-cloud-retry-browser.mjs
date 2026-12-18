// Real IndexedDB, module workers and committed rows on loopback. Synthetic
// records use fresh databases. No student, cloud, or exam service needed.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const base=fileURLToPath(new URL('../term-tests/shared/exam-journal/', import.meta.url));
const modules=process.env.CODEX_NODE_MODULES||path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules');
const {chromium}=createRequire(path.join(modules,'playwright/package.json'))('playwright');
const publicModules=new Set(['storage-classes-v1.mjs','storage-worker-classes-v1.mjs','outbox-classes-v1.mjs','outbox.mjs','sealed-batch.mjs','sealed-batch-log-renewal-v1.mjs','k67-pilot-browser-policy.mjs','mini-k56-browser-batch-v1.mjs','recorder.mjs','pacing-classes-v1.mjs','k67-pilot-browser-transport-jr1.mjs','k67-pilot-browser-transport-log-renewal-v1-jr1.mjs','transport-mini-browser-cloud-v1-jr1.mjs','k67-paper-pilot-browser-transport-v1-jr1.mjs','pretest-paper-cloud-sender-v1-jr1.mjs']);
const service=createServer((req,res)=>{
  const file=new URL(req.url,'http://127.0.0.1').pathname.slice(1);
  if(!file){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><body>storage test</body>');}
  if(!publicModules.has(file))return res.writeHead(404).end();
  res.setHeader('Content-Type','text/javascript');
  res.end(fs.readFileSync(path.join(base,file)));
});
await new Promise(done=>service.listen(0,'127.0.0.1',done));
const url='http://127.0.0.1:'+service.address().port;
let browser;
test.after(async()=>{await browser?.close();await new Promise(done=>service.close(done));});
browser=await chromium.launch({headless:true,channel:process.env.TERM2_BROWSER_CHANNEL||'msedge',
  args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--no-proxy-server']});
// The browser uses real module workers, durable storage and sealing code.
// Only transport responses and the clock that controls retries are simulated.
for (const entry of ["k67-pilot-browser-transport","k67-pilot-browser-transport-log-renewal-v1","transport-mini-browser-cloud-v1","k67-paper-pilot-browser-transport-v1","pretest-paper-cloud-sender-v1"]) {
  test('class delivery preserves an admitted batch and honors backoff: '+entry,{timeout:30000},async t=>{
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    t.after(()=>page.close());
    await page.goto(url);
    const summary=await page.evaluate(async entry=>{
      const {JournalOutbox}=await import('./storage-classes-v1.mjs');
      const {IndexedOutbox}=await import('./outbox.mjs');
      const {createK67PilotFlush}=await import('./'+entry+'-jr1.mjs');
      const name='fixture-'+crypto.randomUUID();
      const id=crypto.randomUUID(),bindingId='f'.repeat(64);
      const issue=()=>({ticket:'synthetic',ticketId:crypto.randomUUID(),issuedAt:Date.now(),expiresAt:Date.now()+240000});
      let current={bindingId,auth:issue()};
      const proof={examSessionToken:crypto.randomUUID()};
      const nameOfGrant='alpha';
      const outbox=new JournalOutbox({name,background:true});
      const old=new IndexedOutbox({name});
      const health=[],rows=[],stages=[],destinations=[];
      let time=100000;
      Object.defineProperty(performance,'now',{configurable:true,value:()=>time});
      const getCurrent=()=>current,getProof=()=>proof;
      const target=new URL('/api',location.href);
      const ingress=location.origin+'/synthetic-archive';
      const fetcher=async (route,options)=>{
        if(String(route).endsWith('-context')) {
          return Response.json({ok:true,destination:'pubsub-v1',pilotId:nameOfGrant,bindingId,...issue()});
        }
        const body=JSON.parse(options.body);
        const cloud=String(route)===ingress;
        destinations.push(cloud?'archive':'collector');
        rows.push([body.batchId,body.eventPayloadSha256,body.events.map(x=>x.id)]);
        if(rows.length===1)return Response.json({ok:false,error:'JOURNAL_QUEUE_FULL'},{status:503,headers:{'Retry-After':'10'}});
        return Response.json({ok:true,persisted:true,scopeId:bindingId,messageId:'34',storage:cloud?'pubsub':'collector',
          batchId:body.batchId,eventPayloadSha256:body.eventPayloadSha256,
          acknowledgedIds:rows.length===2?[]:body.events.map(x=>x.id)});
      };
      const flush=createK67PilotFlush({target,ingress,fetcher,outbox,getCurrent,getProof,onHealth:r=>health.push(r.errorCode),
        recorder:{idle:()=>Promise.resolve()}});
      const send=async ms=>{
        time+=ms;
        const result=await flush({force:true});
        stages.push([result.status,result.acknowledgedCount,rows.length,(await old.list(bindingId)).length]);
      };
      try {
        await outbox.put(bindingId,{id,type:'page_opened',sequence:1,data:{}},current.auth);
        await send(0);
        await send(9999);
        await send(2000);
        await send(60000);
        current={bindingId,auth:issue()};
        await outbox.renewBinding(bindingId,current.auth);
        await send(100);
        await outbox.put(bindingId,{id:crypto.randomUUID(),type:'content_checkpoint',sequence:2,data:{text:'fixture only'}},current.auth);
        await send(100);
        return {stages,destinations,health,worker:!!outbox.thread,
          stable:rows.slice(0,3).every(x=>JSON.stringify(x)===JSON.stringify(rows[0]))};
      } finally {
        await old.close();await outbox.close();delete performance.now;
      }
    },entry);
    assert.deepEqual(errors,[]);
    assert.deepEqual(summary.stages,[
      ['degraded',0,1,1],['deferred',0,1,1],['degraded',0,2,1],
      ['deferred',0,2,1],['ok',1,3,0],['ok',1,4,0]
    ]);
    assert.deepEqual(summary.destinations,['archive','archive','archive','collector']);
    assert.equal(summary.stable,true);
    assert.equal(summary.worker,true);
    assert.ok(summary.health.includes('SEALED_BATCH_ACK_MISMATCH'));
  });
}
