import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as draft9 from '../writing-handouts/shared/lesson9-draft.mjs';

const read=p=>readFileSync(new URL('../writing-handouts/'+p,import.meta.url),'utf8');
const source=read('lesson9/direct.mjs').replace(/^import .*$/m,'')
 .replaceAll('import.meta.url',"'https://example.invalid/'")
 .replaceAll('await import(', 'await load(').replace(/start\(\)\.catch\(retry\);\s*$/,'');
const scope={classRef:'IC1234',activity:'lesson9',studentRef:'student-a',ref:'one'};
const room={classRef:scope.classRef,students:[{studentRef:scope.studentRef}]};
const draft='Unsent <b>local</b>';
function fixture(){
 const hooks={},calls=[];
 function node(){
  return {hidden:false,children:[],setAttribute(k){if(k==='hidden')this.hidden=true;},
   replaceChildren(...items){this.children=items;},append(...items){this.children.push(...items);},remove(){}};
 }
 const nodes={};
 const document={head:node(),createElement:node,getElementById:id=>nodes[id]??=node(),
  addEventListener:(type,fn)=>hooks[type]=fn};
 const env={URL,Headers,AbortSignal,document,window:document,load:async()=>draft9,
  fetch:async(path,opts)=>{calls.push([path,opts.method||'GET']);return env.respond(path);}};
 runInNewContext(source+String.raw`
  globalThis.api={
   enter,deny(){return handout67WritingHandoff.request(handout67WritingHandoff.apiBase+'/sessions/one');},
   hold(value){handout67WritingHandoff.onPause(()=>value);card.hidden=true;},
   review:(room,lib)=>review('new',room,epoch,lib),pauseReview,
   visible:()=>root.children.at(-1)?.children?.[0]?.children?.[0],status:()=>status.textContent
  };`,env);
 return {env,api:env.api,document,hooks,calls,nodes};
}
async function denied(stored=false){
 const f=fixture();
 await f.api.enter({ticket:'expired',room},0);
 f.api.hold({owner:draft9.lesson9Scope(scope,scope.studentRef),ref:'one',fields:[['Topic',draft]],stored});
 f.env.respond=()=>({status:403});
 await f.api.deny();
 assert.ok(f.nodes.workspace.hidden);
 assert.match(f.api.status(),stored?/Có nháp/:/chỉ còn trong thẻ/);
 assert.equal(f.api.visible(),undefined);
 return f;
}
const reply=s=>({ok:true,json:async()=>({ok:true,scope:s})});
test('direct: verified same owner can only read and copy, leaving hides immediately',async()=>{
 for(const stored of [true,false]){
  const f=await denied(stored);
  f.env.respond=()=>reply(scope);
  await f.api.review(room,draft9);
  assert.equal(f.api.visible().value,draft);
  assert.equal(f.api.visible().readOnly,true);
  assert.deepEqual(f.calls.map(c=>c[1]),['GET','GET']);
  assert.ok(f.calls[1][0].endsWith('/editor/practice-scope'));
  f.document.hidden=true;
  f.hooks.visibilitychange();
  assert.equal(f.api.visible(),undefined);
 }
});
test('direct: no display after account changes, missing evidence, or mismatched scope',async()=>{
 for(const patch of [{ref:'two'},{activity:'lesson8'},{classRef:'IC1000'},{studentRef:'b'},{ref:''}]){
  const f=await denied();
  f.env.respond=()=>reply({...scope,...patch});
  await assert.rejects(f.api.review(room,draft9));
  assert.equal(f.api.visible(),undefined);
 }
 const f=await denied();
 await assert.rejects(f.api.review({...room,students:[{studentRef:'b'}]},draft9));
 assert.equal(f.calls.length,1);
 for(const event of ['pagehide','storage']){
  let resolve;
  f.env.respond=()=>new Promise(r=>resolve=r);
  const pending=f.api.review(room,draft9);
  f.hooks[event]();
  resolve(reply(scope));
  await pending;
  assert.equal(f.api.visible(),undefined);
 }
});
test('a second delayed denial cannot close a verified review',async()=>{
 const f=fixture();
 await f.api.enter({ticket:'initial',room},0);
 f.api.hold({owner:draft9.lesson9Scope(scope,scope.studentRef),ref:'one',fields:[['Topic',draft]],stored:false});
 let resolve;
 f.env.respond=()=>new Promise(r=>resolve=r);
 const late=f.api.deny();
 f.env.respond=()=>({status:401});
 await f.api.deny();
 f.env.respond=()=>reply(scope);
 await f.api.review(room,draft9);
 resolve({status:403});
 await late;
 assert.equal(f.api.visible().value,draft);
 f.hooks.storage();
 assert.equal(f.api.visible(),undefined);
});

async function beginVerification(f){
 const {env,nodes,document}=f;
 const root=nodes['lesson-access-body'];
 const group={value:scope.classRef,add(){}};
 root.querySelector=()=>group;
 let callback,resolve;
 Object.assign(env,{nameFields:()=>()=>{},Option:class{},location:{search:''},URLSearchParams});
 document.google={accounts:{id:{initialize(options){callback=options.callback;},renderButton(){}}}};
 env.respond=path=>{
  if(path.endsWith('/practice-scope'))return reply(scope);
  if(path.endsWith('/student/handout9'))return new Promise(r=>{resolve=r;});
  return {ok:true,json:async()=>({classes:[scope.classRef],nonce:'fixture',googleClientId:'fixture'})};
 };
 await root.children.at(-1).onclick();
 await root.children.at(-1).children[0].onclick();
 assert.equal(typeof callback,'function');
 return {submit:()=>callback({credential:'fixture'}),complete:()=>resolve({ok:true,json:async()=>({ticket:'fresh',room})})};
}
for(const event of ['storage','pagehide','visibilitychange']){
 for(const phase of ['challenge','identity']){
  test('direct recovery cancels '+phase+' on '+event,async()=>{
   const f=await denied();
   const flow=await beginVerification(f);
   const pending=phase==='identity'?flow.submit():null;
   if(event==='visibilitychange')f.document.hidden=true;
   f.hooks[event]();
   if(event==='visibilitychange'){f.document.hidden=false;f.hooks[event]();}
   if(pending){flow.complete();await pending;}
   else {const stale=flow.submit();assert.ok(!f.calls.some(([url])=>url.endsWith('/student/handout9')));await stale;}
   assert.equal(f.api.visible(),undefined);
   assert.ok(!f.calls.some(([url])=>url.endsWith('/practice-scope')));
   assert.equal(f.calls.filter(([url])=>url.endsWith('/student/handout9')).length,pending?1:0);
   assert.match(f.api.status(),/chỉ còn trong thẻ/);
  });
 }
}
test('direct recovery displays a copy only after a fresh confirmation',async()=>{
 const f=await denied();
 const flow=await beginVerification(f);
 const pending=flow.submit();
 assert.equal(f.api.visible(),undefined);
 flow.complete();
 await pending;
 assert.equal(f.api.visible().value,draft);
 assert.equal(f.api.visible().readOnly,true);
 f.hooks.storage();
 assert.equal(f.api.visible(),undefined);
 assert.deepEqual(f.calls.filter(([url])=>url.endsWith('/practice-scope')).map(c=>c[1]),['GET']);
});
