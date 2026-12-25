import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=name=>readFile(new URL('../writing-handouts/lesson5-thu/'+name,import.meta.url),'utf8');
const app=await source('app.js'),client=await source('client.mjs');
const handoff=app.slice(app.indexOf('async function continueLesson5Writing()'),app.indexOf('function outlineWritingReady()'));
const factory=client.slice(client.indexOf('export function createClient')).replace('export function','function');
const missing='Điền ô “Giới hạn hoặc điều kiện” rồi xác nhận.';
const changed='Dàn ý đã thay đổi. Em hãy kiểm và xác nhận lại bản hiện tại.';
const generic='Chưa mở được màn viết. Hãy bấm lại để thử.';
for(const [name,alter,expected] of [
 ['matched',()=>{},missing],
 ['other field',c=>c.reply.details.missingField='other',changed],
 ['other source',c=>c.reply.details.baseVersion=9,changed],
 ['no field',c=>delete c.reply.details,changed],
 ['local version',c=>c.state.version++,changed],
 ['editing',c=>c.mutationVersion++,changed],
 ['dirty',c=>c.dirty.a='edit',changed],
 ['conflict',c=>c.conflict=true,changed],
 ['lost access',c=>c.outlineWritingAccessLost=true,changed],
 ['account',c=>c.generation++,''],
 ['session',c=>c.state.ref='other',''],
 ['old frame',c=>c.writingHandoff.isCurrent=()=>false,''],
 ['different lesson',c=>c.lesson.activity='lesson11',generic],
 ['other response',c=>c.reply.code='OTHER',generic],
 ['other status',c=>c.http=500,generic],
 ['retry',c=>c.reply={},generic],
 ['old client',c=>c.trafficHandoff=false,generic]
])test('Young Leaders actual client and handoff / '+name,async()=>{
 const output={textContent:''},calls=[];
 const ctx={state:{ref:'test',version:8},lesson:{activity:'lesson13'},trafficHandoff:true,fixedWritingBar:true,
  generation:1,mutationVersion:0,dirty:{},conflict:false,outlineWritingAccessLost:false,lesson9:false,
  writingHandoffInFlight:false,writingOutlineReady:()=>true,flush:async()=>true,writingHandoff:{isCurrent:()=>true},
  http:409,reply:{code:'LESSON13_OUTLINE_NOT_CONFIRMED',details:{baseVersion:8,missingField:'positionLimit'}},
  $:id=>id==='lesson5-writing-error'?output:null,bodyIndexOf:()=>null,AbortSignal,
  fake:async(url,options)=>{calls.push([url,options.method]);alter(ctx);return Response.json(ctx.reply,{status:ctx.http});}};
 await vm.runInNewContext(factory+'\nconst api=createClient("",fake);\n'+handoff+'\ncontinueLesson5Writing()',ctx);
 assert.deepEqual(calls,[['/sessions/test/continue-writing','POST']]);
 assert.equal(output.textContent,expected);
 assert.equal(ctx.writingHandoffInFlight,false);
});

function handoffHarness(){
 const output={textContent:''},calls=[],opened=[];
 const ctx={state:{ref:'test',version:8},lesson:{activity:'lesson13'},trafficHandoff:true,fixedWritingBar:true,
  generation:1,mutationVersion:0,dirty:{},conflict:false,outlineWritingAccessLost:false,lesson9:false,
  writingHandoffInFlight:false,writingOutlineReady:()=>true,flush:async()=>true,
  writingHandoff:{isCurrent:()=>true,writingUrl:'/fixture-writing',openWriting:url=>opened.push(url)},
  http:409,reply:{code:'LESSON13_OUTLINE_NOT_CONFIRMED',details:{baseVersion:8,missingField:'positionLimit'}},
  $:id=>id==='lesson5-writing-error'?output:null,bodyIndexOf:()=>null,AbortSignal,
  fake:async(url,options)=>{calls.push([url,options.method]);return ctx.respond?ctx.respond():Response.json(ctx.reply,{status:ctx.http});}};
 vm.runInNewContext(factory+'\nconst api=createClient("",fake);\n'+handoff,ctx);
 return {ctx,output,calls,opened,run:()=>ctx.continueLesson5Writing(),
  call:code=>vm.runInNewContext(code,ctx)};
}
for(const phase of ['flush fails','generation','session','not ready'])test('Young Leaders before dispatch / '+phase,async()=>{
 const h=handoffHarness();
 h.ctx.flush=async()=>{
  if(phase==='generation')h.ctx.generation++;
  if(phase==='session')h.ctx.state.ref='other';
  if(phase==='not ready')h.ctx.writingOutlineReady=()=>false;
  return phase!=='flush fails';
 };
 await h.run();
 assert.deepEqual(h.calls,[]);assert.equal(h.output.textContent,'');
 assert.equal(h.ctx.writingHandoffInFlight,false);
});
test('Young Leaders repeated click while request is in flight',async()=>{
 const h=handoffHarness();let entered,release;
 const started=new Promise(resolve=>entered=resolve),pending=new Promise(resolve=>release=resolve);
 h.ctx.respond=async()=>{entered();await pending;return Response.json(h.ctx.reply,{status:409});};
 const first=h.run();await Promise.race([started,first]);
 assert.equal(h.calls.length,1);
 const second=h.run();
 try{assert.equal(h.ctx.writingHandoffInFlight,true);assert.equal(h.calls.length,1);}
 finally{release();await Promise.all([first,second]);}
 assert.equal(h.calls.length,1);assert.equal(h.ctx.writingHandoffInFlight,false);
});
test('Young Leaders missing isCurrent still shows matching field hint',async()=>{
 const h=handoffHarness();delete h.ctx.writingHandoff.isCurrent;
 await h.run();assert.equal(h.output.textContent,missing);assert.equal(h.calls.length,1);
});
test('Young Leaders code on another endpoint is not an outline rejection',async()=>{
 const h=handoffHarness();let failure;
 try{await h.call('api.save("test",{})');}catch(error){failure=error;}
 assert.equal(failure?.message,'TECHNICAL_FAILURE');assert.equal(failure?.status,409);
 assert.equal(failure?.outlineRejected,undefined);
 assert.deepEqual(h.calls,[['/sessions/test/responses','PUT']]);
});
test('Young Leaders null JSON preserves generic UI and releases flight',async()=>{
 const h=handoffHarness();h.ctx.reply=null;
 await h.run();assert.equal(h.output.textContent,generic);assert.equal(h.ctx.writingHandoffInFlight,false);
});
test('Young Leaders successful handoff opens the verified target once',async()=>{
 const h=handoffHarness();h.ctx.http=200;h.ctx.reply={ok:true,url:'/fixture-writing'};
 await h.run();assert.deepEqual(h.opened,['/fixture-writing']);
 assert.deepEqual(h.calls,[['/sessions/test/continue-writing','POST']]);
 assert.equal(h.output.textContent,'');assert.equal(h.ctx.writingHandoffInFlight,false);
});

test('Young Leaders replaces only the next-step detail during a matching field alert',async()=>{
 const h=handoffHarness(),display=[];
 const detail={dataset:{},classList:{contains:name=>name==='lesson7-writing-detail'},
  style:{setProperty:(...args)=>display.push(args),removeProperty:name=>display.push([name])}};
 h.output.previousElementSibling=detail;
 await h.run();
 assert.equal(h.output.textContent,missing);
 assert.deepEqual(display,[['display','none','important']]);
 h.ctx.reply.details.baseVersion=7;
 await h.run();
 assert.equal(h.output.textContent,changed);
 assert.deepEqual(display.at(-1),['display']);
 assert.equal(detail.dataset.positionHint,undefined);
});

test('Young Leaders delayed field error does not replace work in a saved field under edit',async()=>{
 const h=handoffHarness(),lookup=h.ctx.$;
 let inline=null;
 h.ctx.$=id=>id==='workspace'?{querySelector:selector=>selector==='.inline-edit-box'?inline:null}:lookup(id);
 h.ctx.respond=async()=>{inline={};return Response.json(h.ctx.reply,{status:409});};
 await h.run();
 assert.equal(h.output.textContent,'');
 assert.equal(h.ctx.writingHandoffInFlight,false);
 assert.equal(h.calls.length,1);
 inline=null;h.ctx.respond=null;
 await h.run();
 assert.equal(h.output.textContent,missing);
});
