import test from 'node:test';
import assert from 'node:assert/strict';
import {createReleaseUpdater} from '../progress-log/release-updater.js';

const version='1111111111111111',next='2222222222222222';
for(const change of ['draft','hidden','stop','target','rollback','automatic','manual','double']){
 test('Recheck update after route digest: '+change,{timeout:2000},async t=>{
  const entered=Promise.withResolvers(),resume=Promise.withResolvers(),moves=[];
  let safe=true,visible=true,auto=change==='automatic',offered=next;
  const updater=createReleaseUpdater({
   version,readVersion:async()=>offered,visible:()=>visible,
   canApply:()=>safe,canAutoApply:()=>auto,
   navigate:async (v,allowed)=>{
    entered.resolve();
    await resume.promise;
    if(!allowed())return false;
    moves.push(v);
   }
  });
  t.after(()=>updater.stop());
  let running=updater.check();
  if(!auto){await running;running=updater.apply();}
  await entered.promise;
  if(change==='draft')safe=false;
  if(change==='hidden')visible=false;
  if(change==='stop')updater.stop();
  if(change==='automatic')auto=false;
  if(change==='target'||change==='rollback'){
   offered=change==='target'?'3333333333333333':version;
   await updater.check();
  }
  if(change==='double')assert.equal(await updater.apply(),false);
  resume.resolve();
  const result=await running;
  const success=change==='manual'||change==='double';
  if(change!=='automatic')assert.equal(result,success);
  assert.deepEqual(moves,success?[next]:[]);
  if(change==='draft'||change==='target'){
   safe=true;
   assert.equal(await updater.apply(),true);
   assert.deepEqual(moves,[offered]);
  }
 });
}

for(const change of ['draft','route','hidden','safe','storage']){
 test('Browser adapter after asynchronous route digest: '+change,{timeout:2500},async t=>{
  const entered=Promise.withResolvers(),resume=Promise.withResolvers(),moves=[],writes=[];
  const location=new URL('https://fixture.invalid/progress-log/teacher.html?class=test#work');
  location.replace=url=>moves.push(String(url));
  let safe=true,click;
  const globals={
   window:{
    addEventListener(){},PROGRESS_LOG_RELEASE:{version,entry:'teacher.html',root:'/progress-log/'},
    progressLogUpdateGuard:()=>safe,progressLogCapturePresentation:()=>({pane:2})
   },
   document:{
    hidden:false,activeElement:{id:'last'},querySelectorAll:()=>[{id:'rubric'}],
    body:{append(){}},addEventListener(){},
    createElement:()=>({setAttribute(){},append(){},addEventListener(event,fn){if(event==='click')click=fn;}})
   },
   location,scrollX:7,scrollY:614,
   fetch:async(url,opts)=>{
    assert.equal(opts.cache,'no-store');
    return {ok:true,json:async()=>({ok:true,version:next})};
   },
   setTimeout:()=>0,
   crypto:{subtle:{digest:async()=>{
    entered.resolve();
    await resume.promise;
    return new Uint8Array([1,17]).buffer;
   }}},
   sessionStorage:{getItem:()=>null,setItem:(key,value)=>{
    if(change==='storage')throw Error('unavailable');
    writes.push([key,JSON.parse(value)]);
   }}
  };
  for(const [key,value] of Object.entries(globals)){
   const descriptor=Object.getOwnPropertyDescriptor(globalThis,key);
   t.after(()=>{if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];});
   Object.defineProperty(globalThis,key,{value,configurable:true});
  }
  await import('../progress-log/release-updater.js?guard='+change);
  await globals.window.progressLogCheckUpdate();
  const moving=click();
  await entered.promise;
  if(change==='draft')safe=false;
  if(change==='route')location.hash='#next';
  if(change==='hidden')globals.document.hidden=true;
  resume.resolve();
  await moving;
  const allowed=change==='safe'||change==='storage';
  assert.deepEqual(moves,allowed?['https://fixture.invalid/progress-log/releases/'+next+'/progress-log/teacher.html?class=test#work']:[]);
  if(change!=='safe')assert.deepEqual(writes,[]);
  else {
   assert.equal(writes.length,1);
   const [[key,{at,...position}]]=writes;
   assert.equal(key,'progress-log:update-position');
   assert.ok(Number.isFinite(at));
   assert.deepEqual(position,{route:'0111',x:7,y:614,focus:'last',details:['rubric'],presentation:{pane:2}});
  }
 });
}
