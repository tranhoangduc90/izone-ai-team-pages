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
 const hooks={},calls=[],fonts=[],scrolls=[];
 function node(tag){
  return {tag,style:{},isConnected:true,clientWidth:320,clientHeight:60,selectionStart:0,selectionEnd:0,
   get scrollTop(){return this.top||0;},set scrollTop(value){this.top=value;if(tag==='textarea')scrolls.push(value);},
   getBoundingClientRect:()=>({top:tag==='span'?150:10,height:20}),
   focus(){assert.fail('review must not focus');},scrollIntoView(){},
   querySelector(selector){const find=n=>n?.tag===selector?n:n?.children?.map(find).find(Boolean);return this.children.map(find).find(Boolean)||null;},
   hidden:false,children:[],setAttribute(k){if(k==='hidden')this.hidden=true;},
   replaceChildren(...items){this.children=items;},append(...items){this.children.push(...items);},remove(){}};
 }
 const nodes={};
 const document={head:node(),body:node(),fonts:{ready:{then:fn=>fonts.push(fn)}},createElement:node,getElementById:id=>nodes[id]??=node(),
  addEventListener:(type,fn)=>hooks[type]=fn};
 const env={URL,Headers,AbortSignal,document,window:document,load:async()=>draft9,getComputedStyle:()=>({}),
  fetch:async(path,opts)=>{calls.push([path,opts.method||'GET']);return env.respond(path);}};
 runInNewContext(source+String.raw`
  globalThis.api={
   enter,revealLine,stamp:()=>({epoch,reviewing}),deny(){return handout67WritingHandoff.request(handout67WritingHandoff.apiBase+'/sessions/one');},
   hold(value){handout67WritingHandoff.onPause(()=>value);card.hidden=true;},
   review:(room,lib)=>review('new',room,epoch,lib),pauseReview,
   visible:()=>root.children.at(-1)?.children?.[0]?.children?.[0],status:()=>status.textContent
  };`,env);
 return {env,api:env.api,document,hooks,calls,nodes,fonts,scrolls};
}
async function denied(stored=false,fields=[['Topic',draft]]){
 const f=fixture();
 await f.api.enter({ticket:'expired',room},0);
 f.api.hold({owner:draft9.lesson9Scope(scope,scope.studentRef),ref:'one',fields,stored});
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

for(const change of ['unchanged','scroll','selection','focus','hidden','stale']){
 test('direct: late fonts preserve '+change,async()=>{
  const f=await denied(false,[['Latest',draft,4]]);
  f.env.respond=()=>reply(scope);await f.api.review(room,draft9);
  const input=f.api.visible();assert.equal(input.readOnly,true);assert.equal(f.scrolls.length,1);
  if(change==='scroll')input.scrollTop+=40;
  if(change==='selection'){input.selectionStart=1;input.selectionEnd=3;}
  if(change==='focus')f.document.activeElement=input;
  if(change==='hidden')f.document.hidden=true;
  if(change==='stale'){f.api.pauseReview();await beginVerification(f);}
  const before=f.scrolls.length,top=input.scrollTop;
  f.fonts[0]();
  assert.equal(f.scrolls.length,before+(change==='unchanged'?1:0));
  assert.equal(input.scrollTop,top);
  if(change==='selection')assert.deepEqual([input.selectionStart,input.selectionEnd],[1,3]);
  assert.ok(!f.calls.some(([path])=>/responses|checks|attest/.test(path)));
 });
}
test('direct: same-epoch verification may temporarily remove the textarea',async()=>{
 const f=await denied(false,[['Latest',draft,4]]);f.env.respond=()=>reply(scope);
 await f.api.review(room,draft9);
 let resolve;f.env.respond=()=>new Promise(r=>{resolve=r;});
 const pending=f.api.review(room,draft9),before=f.scrolls.length;
 assert.equal(f.nodes['lesson-access-body'].querySelector('textarea'),null);
 assert.doesNotThrow(()=>f.fonts[0]());assert.equal(f.scrolls.length,before);
 resolve(reply(scope));await pending;
});
for(const change of ['detached','zero-width','invalid-end'])test('direct: reveal ignores '+change,()=>{
 const f=fixture(),input=f.document.createElement('textarea');input.value=draft;
 if(change==='detached')input.isConnected=false;
 if(change==='zero-width')input.clientWidth=0;
 f.api.revealLine(input,change==='invalid-end'?1.5:4);assert.equal(f.scrolls.length,0);
});

test('direct: stale reverified epoch cannot scroll even when the same textarea remains',async()=>{
 const f=await denied(false,[['Latest',draft,4]]);f.env.respond=()=>reply(scope);
 await f.api.review(room,draft9);
 const input=f.api.visible(),root=f.nodes['lesson-access-body'],children=root.children,query=root.querySelector;
 const old=f.api.stamp();f.api.pauseReview();await beginVerification(f);
 // Retain the exact old field in the synthetic DOM so missing/different DOM cannot mask the epoch guard.
 root.replaceChildren(...children);root.querySelector=query;
 assert.equal(root.querySelector('textarea'),input);assert.equal(f.api.stamp().reviewing,true);
 assert.notEqual(f.api.stamp().epoch,old.epoch);
 const before=f.scrolls.length;f.fonts[0]();assert.equal(f.scrolls.length,before);
 assert.equal(input.readOnly,true);assert.equal(input.value,draft);
});
test('direct: visibility conceal hides the copy and a late font callback cannot restore it',async()=>{
 const f=await denied(false,[['Latest',draft,4]]);f.env.respond=()=>reply(scope);
 await f.api.review(room,draft9);const before=f.scrolls.length;
 f.document.hidden=true;f.hooks.visibilitychange();assert.equal(f.api.visible(),undefined);
 assert.equal(f.api.stamp().reviewing,false);f.fonts[0]();assert.equal(f.scrolls.length,before);
 f.document.hidden=false;f.hooks.visibilitychange();assert.equal(f.api.visible(),undefined);
 assert.match(f.api.status(),/chỉ còn trong thẻ/);
});
test('direct: delayed scope reply then delayed fonts preserve manual scroll and selection',async()=>{
 const f=await denied(false,[['Latest',draft,4]]);let resolve;
 f.env.respond=()=>new Promise(r=>{resolve=r;});const pending=f.api.review(room,draft9);
 assert.equal(f.api.visible(),undefined);resolve(reply(scope));await pending;
 const input=f.api.visible();input.scrollTop+=85;input.selectionStart=2;input.selectionEnd=6;
 const before=f.scrolls.length,top=input.scrollTop;f.fonts[0]();
 assert.equal(f.scrolls.length,before);assert.equal(input.scrollTop,top);
 assert.deepEqual([input.selectionStart,input.selectionEnd],[2,6]);assert.equal(input.value,draft);
 assert.deepEqual(f.calls.map(([,method])=>method),['GET','GET']);
});
test('direct: older same-epoch scope reply preserves a manually scrolled reviewed copy',async()=>{
 const f=await denied(false,[['Latest',draft,4]]);let resolve;
 f.env.respond=()=>new Promise(r=>{resolve=r;});const older=f.api.review(room,draft9);
 f.env.respond=()=>reply(scope);await f.api.review(room,draft9);
 const chosen=f.api.visible();chosen.scrollTop+=85;chosen.selectionStart=2;chosen.selectionEnd=6;
 const top=chosen.scrollTop,stamp=f.api.stamp();resolve(reply(scope));await older;
 assert.equal(f.api.stamp().epoch,stamp.epoch);assert.equal(f.api.visible(),chosen);
 assert.equal(f.api.visible().scrollTop,top);
 assert.deepEqual([f.api.visible().selectionStart,f.api.visible().selectionEnd],[2,6]);
 assert.deepEqual(f.calls.map(([,method])=>method),['GET','GET','GET']);
});

for(const result of ['success','mismatch','denial','network-error','json-error']){
 test('direct: stale '+result+' cannot replace or reject the newer same-epoch review',async()=>{
  const f=await denied(false,[['Latest',draft,4]]);let resolve,reject;
  if(result==='json-error')f.env.respond=()=>({ok:true,json:()=>new Promise((yes,no)=>{resolve=yes;reject=no;})});
  else f.env.respond=()=>new Promise((yes,no)=>{resolve=yes;reject=no;});
  const old=f.api.review(room,draft9);
  f.env.respond=()=>reply(scope);await f.api.review(room,draft9);
  const input=f.api.visible();input.scrollTop+=85;input.selectionStart=2;input.selectionEnd=6;
  const top=input.scrollTop;
  if(result==='network-error'||result==='json-error')reject(Error('old synthetic rejection'));
  else if(result==='denial')resolve({ok:false,json:async()=>({ok:false})});
  else resolve(reply(result==='mismatch'?{...scope,studentRef:'another-fictional-person'}:scope));
  await assert.doesNotReject(old);
  assert.equal(f.api.visible(),input);assert.equal(input.value,draft);assert.equal(input.readOnly,true);
  assert.equal(input.scrollTop,top);assert.deepEqual([input.selectionStart,input.selectionEnd],[2,6]);
  assert.deepEqual(f.calls.map(([,method])=>method),['GET','GET','GET']);
 });
}
test('direct: rejection from an old epoch is ignored without revealing text',async()=>{
 const f=await denied(false,[['Latest',draft,4]]);let reject;
 f.env.respond=()=>new Promise((yes,no)=>{reject=no;});const pending=f.api.review(room,draft9);
 f.api.pauseReview();reject(Error('old epoch rejection'));await assert.doesNotReject(pending);
 assert.equal(f.api.visible(),undefined);assert.match(f.api.status(),/chỉ còn trong thẻ/);
});
for(const result of ['network-error','json-error'])test('direct: current '+result+' is not swallowed',async()=>{
 const f=await denied(false,[['Latest',draft,4]]);
 f.env.respond=result==='network-error'?()=>Promise.reject(Error('current rejection')):
  ()=>({ok:true,json:()=>Promise.reject(Error('current rejection'))});
 await assert.rejects(f.api.review(room,draft9),/current rejection/);assert.equal(f.api.visible(),undefined);
});
test('direct: old font continuation cannot scroll a newer same-epoch textarea',async()=>{
 const f=await denied(false,[['Latest',draft,4]]);f.env.respond=()=>reply(scope);
 await f.api.review(room,draft9);await f.api.review(room,draft9);
 const input=f.api.visible(),before=f.scrolls.length;f.fonts[0]();
 assert.equal(f.api.visible(),input);assert.equal(f.scrolls.length,before);
 f.fonts[1]();assert.equal(f.scrolls.length,before+1);
});
test('direct: Google callback is one-shot before and after fresh review',async()=>{
 const f=await denied(),flow=await beginVerification(f);
 const first=flow.submit(),duplicate=flow.submit();
 assert.equal(f.calls.filter(([url])=>url.endsWith('/student/handout9')).length,1);
 flow.complete();await Promise.all([first,duplicate]);
 assert.equal(f.api.visible().value,draft);assert.equal(f.api.visible().readOnly,true);
 await flow.submit();
 assert.equal(f.calls.filter(([url])=>url.endsWith('/student/handout9')).length,1);
 assert.equal(f.calls.filter(([url])=>url.endsWith('/practice-scope')).length,1);
 assert.ok(!f.calls.some(([url])=>/responses|checks|attest/.test(url)));
});
