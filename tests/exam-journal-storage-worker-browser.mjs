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
const publicModules=new Set(['storage-classes-v1.mjs','storage-worker-classes-v1.mjs','outbox-classes-v1.mjs','outbox.mjs']);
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
for (const mode of ['normal','missing','construction-fails','loss-after-put','dead-thread','quota']) {
  test('journal outbox stays compatible through '+mode,{timeout:20000},async t=>{
    const page=await browser.newPage();
    t.after(()=>page.close());
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url);
    const result=await page.evaluate(async mode=>{
      const {JournalOutbox}=await import('./storage-classes-v1.mjs');
      const {IndexedOutbox}=await import('./outbox.mjs');
      const name='fixture-'+crypto.randomUUID();
      const id=crypto.randomUUID(),scope='a'.repeat(64),other='b'.repeat(64);
      const row={id,sequence:1,type:'page_opened',data:{}};
      const ticket=()=>({ticketId:crypto.randomUUID(),ticket:'synthetic',expiresAt:Date.now()+86400000});
      const auth=ticket(), next=ticket(), alt=ticket();
      const warnings=[];
      const original=window.Worker;
      if(mode==='missing')window.Worker=undefined;
      if(mode==='construction-fails')window.Worker=class {constructor(){throw Error('blocked in lab');}};
      if(mode==='dead-thread')window.Worker=class {terminate(){}postMessage(){}};
      if(mode==='loss-after-put')window.Worker=class extends original {
        constructor(...args){
          super(...args);
          this.addEventListener('message',e=>{
            if(e.data?.id===this.drop){
              e.stopImmediatePropagation();
              this.terminate();
              this.dispatchEvent(new Event('messageerror'));
            }
          });
        }
        postMessage(m){if(m.method==='putMany')this.drop=m.id;super.postMessage(m);}
      };
      const old=new IndexedOutbox({name});
      const box=new JournalOutbox({name,background:true,report:e=>warnings.push(e),
        ...(mode==='quota' ? {maxBytes:2048}:{})});
      await box.ready;
      const workerInitially=!!box.thread;
      try {
        // A stale ticket may be renewed while a write is pending.
        await box.renewBinding(scope,auth);
        if(mode==='quota'){
          const error=await box.put(scope,{...row,data:{field:'x'.repeat(4096)}},auth).then(()=>null,e=>e.message);
          return {error,count:(await old.list(scope)).length,workerInitially};
        }
        const writes=[box.put(scope,row,auth), box.renewBinding(scope,next),box.put(scope,row,next)];
        await Promise.all(writes);
        const size0=await box.size();
        const inOld=await old.list(scope);
        const batch=await box.nextBatch();
        const n=await box.transaction((tx,done)=>{
          const req=tx.objectStore('events').count();
          req.onsuccess=()=>done(req.result);
        });
        const error=await box.put(other,row,alt).then(()=>null,e=>e.message);
        const oversized=await box.putMany(Array(33).fill({binding:scope,event:row,auth})).then(()=>false,()=>true);
        const rejected=await box.acknowledge(other,[id]).then(()=>false,()=>true);
        const untouched=(await old.list(scope)).length;
        await box.blockContext(scope,next.ticketId);
        const blocked=!(await box.nextBatch());
        await box.renewBinding(scope,ticket());
        await box.acknowledge(scope,[id]);
        return {workerInitially,fallback:!box.thread,warnings,readable:inOld.length===1&&inOld[0].id===id,
          n,rejected,error,untouched,blocked,oversized,match:batch.bindingId===scope&&
          batch.auth.ticketId===next.ticketId&&batch.events.length===1&&batch.events[0].id===id,
          consumed:!(await old.list(scope)).length&&await box.size()<size0};
      } finally {await box.close();await old.close();}
    },mode);
    assert.deepEqual(errors,[]);
    if(mode==='quota'){
      assert.deepEqual(result,{workerInitially:true,error:'OUTBOX_BUDGET_REACHED',count:0});
      return;
    }
    assert.equal(result.workerInitially,mode==='normal'||mode==='loss-after-put');
    assert.equal(result.fallback,mode!=='normal');
    if(mode==='loss-after-put'||mode==='dead-thread'||mode==='construction-fails') {
      assert.deepEqual(result.warnings,[{status:'degraded',errorCode:'JOURNAL_OUTBOX_WORKER_FALLBACK'}]);
    }
    assert.equal(result.n,1);
    assert.equal(result.error,'OUTBOX_ID_CONFLICT');
    assert.equal(result.untouched,1);
    for(const field of ['rejected','blocked','oversized','match','readable','consumed'])
      assert.equal(result[field],true,field);
  });
}
