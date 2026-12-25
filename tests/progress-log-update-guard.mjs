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

for(const change of ['draft','route','hidden','safe','storage','digest','minimal']){
 test('Browser adapter after asynchronous route digest: '+change,{timeout:2500},async t=>{
  const entered=Promise.withResolvers(),resume=Promise.withResolvers(),moves=[],writes=[];
  const location=new URL('https://fixture.invalid/progress-log/teacher.html?class=test#work');
  location.replace=url=>moves.push(String(url));
  let safe=true,click,notice;
  const globals={
   window:{
    addEventListener(){},PROGRESS_LOG_RELEASE:{version,entry:'teacher.html',root:'/progress-log/'},
    progressLogUpdateGuard:()=>safe,progressLogCapturePresentation:()=>({pane:2})
   },
   document:{
    hidden:false,activeElement:{id:'last'},querySelectorAll:q=>q==='details[id][open]'?[{id:'rubric'}]:[],
    body:{append(bar){notice=bar.text;}},addEventListener(){},
    createElement:()=>({setAttribute(){},append(text){this.text=text;},addEventListener(event,fn){if(event==='click')click=fn;}})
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
    if(change==='digest')throw Error('digest unavailable');
    return new Uint8Array([1,17]).buffer;
   }}},
   sessionStorage:{getItem:()=>null,setItem:(key,value)=>{
    if(change==='storage')throw Error('unavailable');
    writes.push([key,JSON.parse(value)]);
   }}
  };
  if(change==='minimal'){
   delete globals.window.progressLogCapturePresentation;
   globals.document.activeElement=null;
  }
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
  const allowed=['safe','storage','digest','minimal'].includes(change);
  if(!allowed)assert.match(notice.textContent,/Hãy lưu xong/);
  assert.deepEqual(moves,allowed?['https://fixture.invalid/progress-log/releases/'+next+'/progress-log/teacher.html?class=test#work']:[]);
  if(change==='minimal'){assert.equal(writes.length,1);assert.equal(writes[0][1].route,'0111');}
  else if(change!=='safe')assert.deepEqual(writes,[]);
  else {
   assert.equal(writes.length,1);
   const [[key,{at,...position}]]=writes;
   assert.equal(key,'progress-log:update-position');
   assert.ok(Number.isFinite(at));
   assert.deepEqual(position,{route:'0111',x:7,y:614,focus:'last',details:['rubric'],presentation:{pane:2}});
  }
 });
}

test('Auto update does not suppress a rollback check during digest',{timeout:2500},async t=>{
 const entered=Promise.withResolvers(),release=Promise.withResolvers(),rollback=Promise.withResolvers();
 let reads=0;
 const moves=[],notices=[];
 const updater=createReleaseUpdater({version,visible:()=>true,canApply:()=>true,
  readVersion:()=>++reads===1?next:rollback.promise,
  navigate:async (v,allowed)=>{entered.resolve();await release.promise;if(!allowed())return false;moves.push(v);},
  notify:({available})=>notices.push(available)
 });
 t.after(()=>updater.stop());
 const moving=updater.check();
 await entered.promise;
 const checking=updater.check(),joined=updater.check();
 await Promise.resolve();
 assert.equal(reads,2);
 release.resolve();
 await moving;
 assert.deepEqual(moves,[]);
 rollback.resolve(version);
 await Promise.all([checking,joined]);
 assert.deepEqual(notices,[true,false]);
 assert.equal(await updater.apply(),false);
 assert.deepEqual(moves,[]);
});

test('Ignore invalid announcements and discard reads after stop',async t=>{
 let offered,visible=false,reads=0;
 const seen=[],moves=[];
 const updater=createReleaseUpdater({version,visible:()=>visible,canApply:()=>true,
  readVersion:()=>{reads++;return offered;},navigate:v=>moves.push(v),notify:event=>seen.push(event.available)});
 t.after(()=>updater.stop());
 await updater.check();
 assert.equal(reads,0);
 visible=true;
 for(offered of ['x'+next,next+'x','1','',null])await updater.check();
 assert.equal(reads,5);
 const last=Promise.withResolvers();
 offered=last.promise;
 const pending=updater.check();
 await Promise.resolve();
 updater.stop();
 last.resolve(next);
 await pending;
 await updater.check();
 assert.deepEqual(seen,[]);
 assert.deepEqual(moves,[]);
 assert.equal(reads,6);
});
