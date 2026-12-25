import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

import {createDraftRefresh} from '../shared/writing-draft-refresh.mjs';
for(const product of ['shops-writing','sw-task2-writing']){
  const source=readFileSync(new URL('../'+product+'/writing-handouts/shops-review/connected-app.mjs',import.meta.url),'utf8');
  function setup(){
    const make=(draftVersion,text)=>({draftVersion,sessionRef:'s',responses:{body:text},sectionDefinitions:[{inputFields:['body']}]});
    const reads=[],writes=[],messages=[];
    const ctx={
      createDraftRefresh,root:{contains:el=>!!el,addEventListener(){}},
      generation:1,teacher:false,current:make(1,'A'),responses:{body:'A'},dirty:false,
      conflict:false,editor:null,attestKey:null,saveTimer:0,busy:false,threads:[],
      document:{activeElement:{matches:()=>true,dataset:{field:'body'}}},
      cache(){},draw(){},clearTimeout(){},id:()=>1,$:()=>null,
      message:x=>messages.push(x),
      api:async (path,method='GET',payload)=>{
        if(method==='PUT'){writes.push(payload);return {session:make(2,payload.responses.body)};}
        if(path.endsWith('/teacher-comments'))return {threads:[]};
        return new Promise(resolve=>reads.push(session=>resolve({session})));
      }
    };
    const begin=source.indexOf('const draftReads=createDraftRefresh');
    const end=source.indexOf('function startPoll()',begin);
    assert(begin>0 && end>begin);
    runInNewContext(source.slice(begin,end),ctx);
    return {make,ctx,reads,writes,messages};
  }
  test(product+' · newer server revision while editing',async()=>{
    const {make,ctx,reads,writes}=setup();
    const read=ctx.refresh({background:true});
    reads.shift()(make(2,'B'));
    await read;
    assert.equal(ctx.current.draftVersion,1);
    assert.equal(ctx.responses.body,'A');
    assert.equal(ctx.conflict,true);
    ctx.document.activeElement=null;
    ctx.responses.body='A+';
    ctx.dirty=true;
    await assert.rejects(ctx.save(),/đối chiếu/);
    assert.equal(writes.length,0);
  });

  test(product+' · other device changed draft between save and refresh',async()=>{
    const {make,ctx,reads,writes}=setup();
    ctx.responses.body='A+';
    ctx.dirty=true;
    const pending=ctx.save();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(writes[0].baseVersion,1);
    ctx.responses.body='A++';
    reads.shift()(make(3,'B'));
    await pending.catch(()=>{});
    assert.equal(ctx.responses.body,'A++');
    assert.equal(ctx.conflict,true);
    await assert.rejects(ctx.save(),/đối chiếu/);
    assert.equal(writes.length,1);
  });
  test(product+' · previous learner cannot replace current session during save',async()=>{
    const {ctx,reads,make}=setup();
    ctx.dirty=true;
    const pending=ctx.save();
    await new Promise(resolve=>setImmediate(resolve));
    ctx.generation++;
    ctx.current={...make(1,'C'),sessionRef:'next'};
    reads.shift()(make(3,'B'));
    await pending;
    assert.equal(ctx.current.sessionRef,'next');
    assert.equal(ctx.current.responses.body,'C');
  });
}
test('read order and focus changes',()=>{
  const handlers={};
  const root={contains:el=>!!el,addEventListener:(name,f)=>handlers[name]=f};
  const r=createDraftRefresh(root,{teacher:false});
  const a=r.begin(null),b=r.begin(null);
  const status={version:1,incoming:1};
  assert.equal(r.reconcile(b,status),'normal');
  assert.equal(r.reconcile(a,status),'ignore');
  const c=r.begin(null);
  handlers.focusin({target:{matches:()=>true}});
  assert.equal(r.reconcile(c,{...status,incoming:2}),'compare');
  const d=r.begin(null);
  r.invalidate();
  assert.equal(r.reconcile(d,status),'ignore');
  assert.equal(r.reconcile(r.begin(null),{...status,incoming:2}),'replace');
});
