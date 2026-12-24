import test from 'node:test';
import assert from 'node:assert/strict';
import {preparationDraftNotice} from '../listening-practice/preparation-draft-notice.mjs';

function setup(){
 let retry={},text='error';
 const node={querySelector:key=>key==='[data-study="retry"]'?retry:null,
  style:{},getBoundingClientRect:()=>({height:44}),
  set textContent(value){text=value;retry=null;this.firstChild={};}};
 let target=node;
 const status=preparationDraftNotice(()=>target);
 return {status,node,read:()=>text,replace:()=>{retry={};},remove:()=>{target=null;},clear:()=>{retry=null;}};
}
test('successful draft without a draft error leaves existing notice intact',()=>{
 const {status,read}=setup();
 status.saved(status.capture());
 assert.equal(read(),'error');
});
test('only a save covering the latest edit clears the exact failed button',()=>{
 const {status,read}=setup();
 status.failed();
 const first=status.capture();
 status.changed();
 status.saved(first);
 assert.equal(read(),'error');
 status.saved(status.capture());
 assert.equal(read(),'Đã lưu tiến độ.');
});
for(const operation of ['replace','remove','clear']){
 test('keep unrelated notice after '+operation,()=>{
  const sample=setup();
  const {status,read}=sample;
  status.failed();
  sample[operation]();
  status.saved(status.capture());
  assert.equal(read(),'error');
 });
}
test('no error node when leaving preparation',()=>{
 const {status,read,remove}=setup();
 remove();
 status.failed();
 status.saved(status.capture());
 assert.equal(read(),'error');
});
test('hide a stale confirmation until the latest edit is saved, keeping the line box',()=>{
 const {status,node,read}=setup();
 status.failed();
 const old=status.capture();
 status.saved(old);
 assert.equal(node.style.minHeight,'44px');
 status.changed();
 assert.equal(read().trim(),'');
 assert.notEqual(read(),'');
 status.saved(old);
 assert.equal(read().trim(),'');
 status.changed();
 status.saved(status.capture());
 assert.equal(read(),'Đã lưu tiến độ.');
});
for(const before of [true,false]){
 test('a different message takes precedence over recovery, before edit: '+before,()=>{
  const {status,node,read}=setup();
  status.failed();
  status.saved(status.capture());
  if(before)node.textContent='Audio';
  status.changed();
  if(!before)node.textContent='Audio';
  status.saved(status.capture());
  assert.equal(read(),'Audio');
 });
}
import {preparationNoticeMarkup,showPreparationAudioFailure,clearPreparationAudioFailure} from '../listening-practice/preparation-draft-notice.mjs';
test('independent retry targets, absent audio stays invisible',()=>{
 assert.match(preparationNoticeMarkup(),/data-study-notice role="status"><\/p><p class="small" data-study-audio role="status" hidden><\/p>/);
 const missing=()=>null;
 showPreparationAudioFailure(missing,()=>{throw Error('unmounted');});
 clearPreparationAudioFailure(missing);
});
for(const first of [true,false]){
 test('audio and draft errors resolve independently, audio first: '+first,()=>{
  const {status,node,read}=setup();
  const audio={hidden:true,set innerHTML(value){this.textContent=value;}};
  const q=key=>key==='[data-study-audio]'?audio:node;
  const fail=()=>showPreparationAudioFailure(q,(text,action)=>text+' '+action);
  if(first)fail();
  status.failed();
  if(!first)fail();
  assert.equal(audio.hidden,false);
  assert.equal(audio.textContent,'Chưa tải được audio. Thử lại reload-audio');
  assert.equal(read(),'error');
  if(first){
   status.saved(status.capture());
   assert.equal(audio.hidden,false);
   assert.match(audio.textContent,/reload-audio/);
  }
  clearPreparationAudioFailure(q);
  assert.equal(audio.hidden,true);
  assert.equal(audio.textContent,'');
  assert.equal(read(),first?'Đã lưu tiến độ.':'error');
  if(!first)status.saved(status.capture());
  assert.equal(read(),'Đã lưu tiến độ.');
 });
}
for(const when of ['edit','save']){
 test('leaving after confirmation before next '+when+' does not touch the detached notice',()=>{
  const {status,read,remove}=setup();
  status.failed();
  status.saved(status.capture());
  if(when==='save')status.changed();
  const prior=read();
  remove();
  if(when==='edit')status.changed();
  else status.saved(status.capture());
  assert.equal(read(),prior);
 });
}
test('typing before any confirmation leaves an empty notice hidden',()=>{
 const empty={firstChild:null,textContent:''};
 const status=preparationDraftNotice(()=>empty);
 status.changed();
 assert.equal(empty.textContent,'');
});
import {comparePreparationDraft as compare} from '../listening-practice/preparation-draft-notice.mjs';
const fill={stage:'fill',index:3,revision:2,typed:'a',audio:{id:'a'}};
const mini={...fill,stage:'mini',checks:0,checked:[],answers:['A','B','C','']};
test('keep both phrases even when one is blank and distinguish equal answers',()=>{
 assert.deepEqual(compare(fill,{...fill,typed:'',revision:3},'new'),{local:'new',saved:'',same:false});
 assert.equal(compare(fill,fill,'a').same,true);
 assert.equal(compare(fill,fill,'').same,false);
});
test('only compare the same editable step',()=>{
 for(const fields of [{stage:'intro'},{index:1},{guided:true},{audio:{id:'b'}}])assert.equal(compare(fill,{...fill,...fields},'new'),null);
 const other={...fill,stage:'intro'};
 assert.equal(compare(other,other,'x'),null);
 for(const fields of [{complete:true},{score:4},{checks:1},{checked:['A']}])assert.equal(compare(mini,{...mini,...fields},mini.answers),null);
});
test('compare four Mini answers in order',()=>{
 const local=['A','B','C','D'];
 assert.deepEqual(compare(mini,mini,local),{local,saved:mini.answers,same:false});
 assert.equal(compare(mini,mini,mini.answers.slice()).same,true);
});
test('ambiguous responses cannot be selected',()=>{
 for(const revision of [1,2.5,null,undefined])assert.throws(()=>compare(fill,{...fill,revision},'a'),/phiên bản/);
 assert.throws(()=>compare(fill,{...fill,typed:null},'a'),/cụm đã lưu/);
 assert.throws(()=>compare(fill,fill,null),/cụm đã lưu/);
 for(const bad of [null,['A'],['A','B','C','D','E'],['A','B','C','G'],['','A',null,'F'],['AA','A','A','B']]){
  assert.throws(()=>compare(mini,mini,bad),/bốn câu/);
  assert.throws(()=>compare(mini,{...mini,answers:bad},mini.answers),/bốn câu/);
 }
});
test('only the current draft retry opens comparison',()=>{
 const {node,status,replace}=setup();
 const button=node.querySelector('[data-study="retry"]');
 assert.equal(status.isRetry(null),false);
 status.failed();
 assert.equal(status.isRetry(button),true);
 replace();
 assert.equal(status.isRetry(node.querySelector('[data-study="retry"]')),false);
 status.saved(status.capture());
 assert.equal(status.isRetry(node.querySelector('[data-study="retry"]')),false);
});
import {createPreparationResolver} from '../listening-practice/preparation-draft-notice.mjs';
function scenario(t,stage=fill,device){
 const field={value:'local'},signal=new AbortController(),state={writes:0,inspect:0,render:0,confirmed:0,cleared:0},app={addEventListener(){},querySelectorAll(){return [{
  focus(){state.focused=state.render;},
  ownerDocument:{defaultView:{innerHeight:500}},
  getBoundingClientRect:()=>({top:490,bottom:530}),
  scrollIntoView(){state.scrolled=true;}
 }];},append(d){this.dialog=d;}};
 const original=globalThis.document;
 globalThis.document={createElement(tag){return {tag,style:{},children:[],setAttribute(){},append(...n){this.children.push(...n);},addEventListener(){},close(){this.open=false;},showModal(){this.open=true;},remove(){this.removed=true;}};}};
 t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document;});
 const resolver=createPreparationResolver({device,notify:()=>{},app,signal:signal.signal,q:()=>field,selections:()=>['A','B','C','D'],
  draftNotice:{changed(){},capture:()=>8,saved:n=>{assert.equal(n,8);state.confirmed++;}},display:data=>{state.render++;state.shown=data;},saveDraft:()=>state.writes++,
  clearDraft:()=>state.cleared++,adopt:data=>{state.data=data;},active:data=>state.data===data,inspect:()=>state.inspect++});
 resolver.inspectFailedDraft();
 resolver.inspectFailedDraft();
 assert.equal(state.inspect,1);
 assert.equal(resolver.busy(),true);
 assert.equal(state.cleared,1);
 return {field,signal,state,app,resolver,run:(data=stage)=>resolver.compareReply(stage,data)};
}
for(const stage of [fill,mini])for(const local of [true,false]){
 test('choice '+stage.stage+' local='+local,t=>{
  const {field,state,app,resolver,run}=scenario(t,stage);
  assert.equal(run(),true);
  assert.equal(state.data,stage);
  assert.equal(state.writes,0);
  assert.equal(resolver.busy(),true);
  const dlg=app.dialog;
  assert.equal(dlg.open,true);
  assert.equal(dlg.children[0].tabIndex,-1);
  assert.equal(dlg.children[0].autofocus,true);
  const [device,server]=dlg.children.slice(2);
  assert.equal(device.children[1].textContent,stage===fill?'local':'1. A · 2. B · 3. C · 4. D');
  assert.equal(server.children[1].textContent,stage===fill?'a':'1. A · 2. B · 3. C · 4. Chưa chọn');
  const button=(local?device:server).children[2];
  button.onclick();button.onclick();
  assert.equal(dlg.removed,true);
  assert.equal(resolver.busy(),false);
  assert.equal(state.writes,local?1:0);
  assert.equal(state.cleared,3);
  assert.equal(state.focused,state.render);
  assert.equal(state.scrolled,true);
  assert.equal(field.value,local||stage!==fill?'local':'a');
  assert.equal(state.render,Number(!local&&stage===mini));
  assert.equal(state.confirmed,Number(!local));
 });
}
test('equal latest response needs no dialog or write',t=>{
 const {field,state,app,resolver,run}=scenario(t);
 field.value='a';
 assert.equal(run(),true);
 assert.equal(state.confirmed,1);
 assert.equal(state.writes,0);
 assert.equal(app.dialog,undefined);
 assert.equal(resolver.busy(),false);
});
test('moved step drops comparison and never writes',t=>{
 const {state,app,resolver,run}=scenario(t);
 assert.equal(run({...fill,index:4}),false);
 assert.equal(state.data,undefined);
 assert.equal(app.dialog,undefined);
 assert.equal(resolver.busy(),false);
});
for(const abort of [true,false])test('stale choice ignored after '+(abort?'close':'change'),t=>{
 const {signal,state,app,resolver,run}=scenario(t);
 run();
 if(abort){signal.abort();assert.equal(app.dialog.removed,true);}else state.data=null;
 app.dialog.children[2].children[2].onclick();
 assert.equal(state.writes,0);
 resolver.reset();assert.equal(resolver.busy(),false);
});
const phraseState={stage:'fill',index:1,revision:1,typed:'saved'};
test('stage switch and absent audio',()=>{
 const base={...phraseState,audio:{id:'x'}};
 assert.equal(compare({...base,stage:'mini'},base,'saved'),null);
 assert.equal(compare(phraseState,base,'saved'),null);
 assert.equal(compare(base,phraseState,'saved'),null);
 assert.equal(compare(phraseState,phraseState,'saved').same,true);
});
test('reject array coercion',()=>{
 const answers=['A','B','C','D'],mini={...phraseState,stage:'mini',answers};
 assert.throws(()=>compare(mini,mini,[['A'],'B','C','D']),/bốn câu/);
});
function setupChoice(field){
 const controller=new AbortController(),app={addEventListener(){},querySelectorAll(){return [];},append(d){this.dialog=d}};
 const noop=()=>{};
 const resolver=createPreparationResolver({app,signal:controller.signal,q:s=>s==='[data-word]'?field:null,clearDraft:noop,adopt:noop,active:()=>true,draftNotice:{saved:noop,capture:noop}});
 return {controller,app,resolver};
}
test('missing field',()=>{
 const {resolver}=setupChoice(null);
 assert.throws(()=>resolver.compareReply(phraseState,phraseState),/cụm đã lưu/);
});
test('dialog and choice',t=>{
 const old=globalThis.document;
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
 let closes=0;
 globalThis.document={createElement(tag){return {tag,children:[],style:{},attrs:{},listeners:{},setAttribute(k,v){this.attrs[k]=v},append(...a){this.children.push(...a)},addEventListener(k,f){this.listeners[k]=f},showModal(){this.open=true},close(){closes++;this.open=false},remove(){}}}};
 const field={value:''}, {app,resolver,controller}=setupChoice(field);
 resolver.compareReply(phraseState,phraseState);
 const d=app.dialog;
 assert.equal(d.tag,'dialog');assert.equal(d.className,'card card-pad study-card');
 assert.match(d.style.cssText,/overflow:auto/);
 assert.equal(d.attrs['aria-label'],'Đối chiếu bản nháp');
 const [h,p,a,b]=d.children;
 assert.deepEqual([h.tag,h.textContent,p.tag,p.textContent],['h2','Bạn muốn dùng bản nào?','p','Hai bản khác nhau. Bài đang tạm dừng lưu cho đến khi bạn chọn.']);
 for(const [box,title,value,action] of [[a,'Trên thiết bị này','Chưa nhập','Lưu bản đang gõ'],[b,'Trên máy chủ','saved','Dùng bản đã lưu']]){
  const [label,body,button]=box.children;
  assert.deepEqual([box.tag,box.className,label.tag,label.textContent,body.tag,body.style.whiteSpace,body.textContent,button.tag,button.type,button.className,button.textContent],['section','study-tip','strong',title,'p','pre-wrap',value,'button','button','study-choice',action]);
 }
 const cancel=new Event('cancel',{cancelable:true});d.listeners.cancel(cancel);assert.ok(cancel.defaultPrevented);
 b.children[2].onclick();assert.equal(field.value,'saved');
 controller.abort();assert.equal(closes,1);
});
import {preparationAnswerFocus} from '../listening-practice/preparation-draft-notice.mjs';
test('return to the same answer after replacing controls and scroll only if obscured',()=>{
 const signal=new AbortController().signal;
 const focused=[],scrolled=[];
 let listener;
 const view={innerHeight:850,visualViewport:{offsetTop:20,height:490}};
 function field(n,top,disabled=false){
  return {matches:s=>s==='[data-word],.study-exam select',disabled,ownerDocument:{defaultView:view},
   focus:opts=>focused.push([n,opts]),getBoundingClientRect:()=>({top,bottom:top+30}),scrollIntoView:opts=>scrolled.push([n,opts])};
 }
 let fields=[field(1,10),field(2,30)];
 const app={addEventListener(name,fn,opts){assert.equal(name,'input');assert.deepEqual(opts,{capture:true,signal});listener=fn;},
  querySelectorAll:s=>{assert.equal(s,'[data-word],.study-exam select');return fields;}};
 const remember=preparationAnswerFocus(app,signal);
 listener({target:fields[1]});
 listener({target:{matches:()=>false}});
 const restore=remember();
 fields=[field(3,19),field(4,480)];
 restore();
 assert.deepEqual(focused,[[4,{preventScroll:true}]]);
 assert.deepEqual(scrolled,[]);
 fields=[field(5,20),field(6,481)];
 restore();
 fields=[field(7,19),field(8,200,true)];
 restore();
 assert.deepEqual(scrolled,[[6,{block:'nearest'}],[7,{block:'nearest'}]]);
 fields=[field(9,20,true)];
 restore();
 fields=[];
 restore();
 assert.equal(focused.length,3);
});
test('no focus after closing and fallback when visual viewport is absent',()=>{
 const c=new AbortController();
 let focused=0,scrolled=0;
 const app={addEventListener(){},querySelectorAll(){return [{focus(){focused++;},getBoundingClientRect:()=>({top:0,bottom:20}),ownerDocument:{defaultView:{innerHeight:20}},scrollIntoView(){scrolled++;}}];}};
 const restore=preparationAnswerFocus(app,c.signal)();
 restore();c.abort();restore();
 assert.equal(focused,1);assert.equal(scrolled,0);
});
for(const step of [fill,mini])for(const same of [true,false]){
 test('queued intermediate draft cannot inherit new '+step.stage+' revision, identical='+same,t=>{
  const {resolver,app,run,state}=scenario(t,step);
  const queued=resolver.guard('draft'),read=resolver.guard('inspect');
  assert.equal(queued(),true);
  const remote={...step,revision:12};
  if(same){
   if(step===fill)remote.typed='local';
   else remote.answers=['A','B','C','D'];
  }
  run(remote);
  if(!same)app.dialog.children[2].children[2].onclick();
  assert.equal(state.writes,same?0:1);
  assert.equal(resolver.busy(),false);
  assert.equal(queued(),false);
  assert.equal(read(),true);
  assert.equal(resolver.guard('draft')(),true);
 });
}
import {sameHiddenDraft,updateMiniSelections} from '../listening-practice/preparation-draft-notice.mjs';
test('closing a clean step skips only identical drafts, including listening progress',()=>{
 assert.equal(sameHiddenDraft(fill,{text:'a'}),true);
 assert.equal(sameHiddenDraft(fill,{text:'b'}),false);
 assert.equal(sameHiddenDraft({...fill,typed:undefined},{}),false);
 const p={answers:[...mini.answers],seek:0};
 assert.equal(sameHiddenDraft(mini,p,[]),true);
 assert.equal(sameHiddenDraft(mini,p),true);
 assert.equal(sameHiddenDraft(mini,{...p,seek:3}),false);
 assert.equal(sameHiddenDraft({...mini,seek:3},p),false);
 assert.equal(sameHiddenDraft({...mini,seek:3},{...p,seek:3}),true);
 assert.equal(sameHiddenDraft(mini,p,[[0,2]]),false);
 assert.equal(sameHiddenDraft({...mini,listened:[[0,2]]},p,[[0,2]]),true);
 assert.equal(sameHiddenDraft({...mini,listened:[[0,2]]},p,[]),false);
 assert.equal(sameHiddenDraft(mini,{...p,answers:['A','B','C','F']}),false);
 assert.equal(sameHiddenDraft({...mini,stage:'summary'},p),false);
 assert.equal(sameHiddenDraft({...mini,answers:[]},{answers:[],seek:0}),false);
 assert.equal(sameHiddenDraft({...mini,answers:null},{answers:null,seek:0}),false);
});
test('use existing Mini controls, refresh labels and respect one-question correction mode',()=>{
 let seen=[],refresh=0;
 const fields=Array.from({length:4},()=>({refreshLabel(){seen.push(this.value);}}));
 const app={querySelectorAll:key=>{assert.equal(key,'.study-exam select');return fields;}};
 updateMiniSelections(app,mini,()=>refresh++);
 assert.deepEqual(seen,mini.answers);
 fields.length=1;
 fields[0].value='F';
 updateMiniSelections(app,mini,()=>refresh++);
 assert.equal(fields[0].value,'F');
 assert.equal(refresh,2);
});
test('Mini refresh tolerates ordinary controls without a label hook',()=>{
 const fields=[{},{refreshLabel:null},{},{}];
 let refresh=0;
 updateMiniSelections({querySelectorAll:()=>fields},mini,()=>refresh++);
 assert.deepEqual(fields.map(f=>f.value),mini.answers);
 assert.equal(refresh,1);
});
import {preparationSeek} from '../listening-practice/preparation-draft-notice.mjs';
test('do not turn absent audio into a seek back to zero',()=>{
 const state={seek:17};
 assert.equal(preparationSeek(null,state),17);
 assert.equal(preparationSeek(null,{}),0);
 assert.equal(preparationSeek({readyState:0,currentTime:0},state),17);
 assert.equal(preparationSeek({readyState:1,currentTime:0},state),0);
 assert.equal(preparationSeek({readyState:4,currentTime:21},state),21);
 assert.equal(preparationSeek({readyState:2,error:{code:3},currentTime:0},state),17);
});
import {preparationDeviceDraft,preparationKey} from '../listening-practice/preparation-draft-notice.mjs';
const owner={binding:'b',student:'s',classCode:'c',lesson:'l',attempt:'before-first',assignment:'a',tab:'tab1'};
const phrase={...fill,audio:{sha256:'v1'},typed:'saved'};
const match={...mini,audio:phrase.audio};
function fixture(){
 const map=new Map(),warnings=[];
 const storage={get length(){return map.size;},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,
  setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const open=(changes={})=>preparationDeviceDraft({...owner,...changes},msg=>warnings.push(msg),()=>storage);
 return {map,warnings,open,storage};
}
test('store edits immediately, reopen only in identical scope',()=>{
 const {open,map}=fixture(),writer=open();
 assert.equal(writer.remember(phrase,'a'),true);
 writer.remember(phrase,'latest');
 writer.confirm({...phrase,revision:3,typed:'a'});
 assert.equal(map.size,1);
 assert.equal(open({tab:'new'}).read(phrase)[0].value,'latest');
 for(const field of ['binding','student','classCode','lesson','attempt','assignment'])
  assert.deepEqual(open({[field]:'other'}).read(phrase),[]);
 for(const change of [{stage:'mini'},{index:2},{audio:{sha256:'v2'}},{guided:true},{revision:1},{checked:['A']}])
  assert.deepEqual(writer.read({...phrase,...change}),[]);
 writer.confirm({...phrase,revision:1,typed:'latest'});
 assert.equal(map.size,1);
 writer.confirm({...phrase,revision:3,typed:'latest'});
 assert.equal(map.size,0);
});
test('no mixed tabs, no stale deletion, manual selection only',()=>{
 const {open,map}=fixture(),a=open(),b=open({tab:'two'});
 a.remember(phrase,'one');b.remember(phrase,'two');
 const items=b.read(phrase);
 assert.deepEqual(items.map(x=>x.value),['one','two']);
 a.remember(phrase,'three');
 b.discard(items);
 assert.equal(map.size,1);assert.equal(a.read(phrase)[0].value,'three');
 b.forgetCurrent(phrase);assert.equal(map.size,1);
 a.forgetCurrent(phrase);assert.equal(map.size,0);
});
test('missing owner or incomplete step cannot open or write a draft',()=>{
 const {open,map}=fixture();
 for(const field of ['binding','student','classCode','lesson','attempt','tab']){
  for(const v of ['',null,42]){
   const d=open({[field]:v});
   d.remember(phrase,'x');assert.deepEqual(d.read(phrase),[]);
  }
 }
 for(const patch of [{revision:-1},{revision:0.5},{index:-1},{index:0.5},{stage:'compare'},{audio:null}])
  assert.equal(preparationKey(owner,{...phrase,...patch}),null);
 for(const patch of [{score:4},{complete:true},{checks:-1},{checks:0.5}])
  assert.equal(preparationKey(owner,{...match,...patch}),null);
 assert.equal(preparationKey(owner,null),null);
 assert.equal(preparationKey(null,match),null);
 assert.equal(map.size,0);
});
test('Mini answer shape, correction locks, and empty choices',()=>{
 const {open}=fixture(),d=open(),answer=['','B','C','D'];
 assert.equal(d.remember(match,answer),true);
 assert.deepEqual(d.read(match)[0].value,answer);
 const corrected={...match,checks:1,answers:['A','B','C','D'],checked:['A','B','C','D'],feedback:[{ok:true},{ok:false},{ok:true},{ok:true}]};
 for(const guided of [true,false]){
  const s={...corrected,guided};
  assert.equal(d.remember(s,answer),undefined);
  assert.equal(d.remember(s,['A','F','C','D']),true);
  assert.deepEqual(d.read(s)[0].value,['A','F','C','D']);
  assert.deepEqual(d.read({...s,checks:2}),[]);
 }
 for(const v of [[],null,'ABCD',['G','','',''],[['A'],'','','']])assert.equal(d.remember(match,v),undefined);
 assert.equal(d.remember(phrase,'x'.repeat(140)),true);
 assert.equal(d.remember(phrase,'x'.repeat(141)),undefined);
 assert.equal(d.remember(phrase,42),undefined);
});
test('corrupt or foreign slots stay unread, unavailable storage warns once',()=>{
 const {open,map,warnings}=fixture(),d=open();
 d.remember(phrase,'x');
 const [k]=map.keys();
 for(const row of ['bad','null',...[{id:'other',revision:1,value:'x'},{id:k,revision:-1,value:'x'},{id:k,revision:1.5,value:'x'},{id:k,revision:1,value:5}].map(v=>JSON.stringify(v))]){
  map.set(k,row);assert.deepEqual(d.read(phrase),[]);
 }
 const blocked=preparationDeviceDraft(owner,m=>warnings.push(m),()=>{throw Error('storage unavailable');});
 blocked.remember(phrase,'x');blocked.confirm(phrase);blocked.forgetCurrent(phrase);blocked.discard([]);
 assert.deepEqual(blocked.read(phrase),[]);
 assert.equal(warnings.length,1);assert.match(warnings[0],/giữ thẻ mở/);
});
for(const action of ['saved','first','second','stale','blocked']){
 test('offer after reopening: '+action,t=>{
  const {open,map}=fixture(),device=open({tab:'current'}),first=open(),second=open({tab:'two'});
  first.remember(phrase,'one');
  second.remember(phrase,'two');
  open({tab:'three'}).remember(phrase,'one');
  const {app,state,resolver,field}=scenario(t,phrase,device);
  state.data=phrase;
  field.value=phrase.typed;
  resolver.offerRecovery(phrase);
  const dlg=app.dialog;
  assert.equal(dlg.children.length,5);
  assert.equal(dlg.children[2].children[0].textContent,'Nháp trên thiết bị 1');
  assert.equal(dlg.children[3].children[1].textContent,'two');
  assert.equal(dlg.children[2].children[2].textContent,'Dùng và lưu nháp này');
  assert.equal(state.writes,0);
  assert.equal(resolver.busy(),true);
  if(action==='blocked')device.remember=()=>false;
  if(action==='stale')state.data=null;
  if(action==='saved')first.remember(phrase,'newer');
  dlg.children[action==='saved'?4:action==='second'?3:2].children[2].onclick();
  assert.equal(state.writes,['saved','stale'].includes(action)?0:1);
  assert.equal(field.value,action==='second'?'two':['saved','stale'].includes(action)?'saved':'one');
  if(action==='first'||action==='second'){
   assert.equal(map.size,4);
   assert.equal(open({tab:'after-failure'}).read(phrase).length,4);
   device.confirm({...phrase,typed:'wrong'});
   assert.equal(map.size,4);
   device.confirm({...phrase,typed:field.value});
   assert.equal(map.size,0);
  }else assert.equal(map.size,action==='saved'?1:3);
  if(action==='saved')assert.equal(device.read(phrase)[0].value,'newer');
  if(action!=='stale')assert.equal(resolver.busy(),false);
 });
}
test('no choice for matching data; old confirmed values cannot reappear after a later edit',t=>{
 const {open,map}=fixture(),device=open({tab:'current'});
 open().remember(phrase,'saved');
 const {app,state,resolver}=scenario(t,phrase,device);
 resolver.reset();resolver.offerRecovery(phrase);
 assert.equal(state.writes,0);assert.equal(app.dialog,undefined);
 assert.equal(map.size,0);
 assert.deepEqual(device.read({...phrase,typed:'different'}),[]);
});
test('recover a Mini selection only after explicit choice',t=>{
 const {open}=fixture(),device=open({tab:'current'});
 open().remember(match,['D','C','B','A']);
 const {app,state,resolver}=scenario(t,match,device);
 state.data=match;
 resolver.offerRecovery(match);
 assert.equal(app.dialog.children[2].children[0].textContent,'Nháp trên thiết bị');
 assert.equal(state.render,0);
 app.dialog.children[2].children[2].onclick();
 assert.equal(state.render,1);
 assert.deepEqual(state.shown.answers,['D','C','B','A']);
 assert.equal(state.writes,1);
});
import * as m from '../listening-practice/preparation-draft-notice.mjs';
{
const fill={stage:'fill',typed:'server',index:0,revision:0,audio:{sha256:'v'}};
const mini={...fill,stage:'mini',answers:['A','B','C','D'],checks:0};
const owner={binding:'b',student:'s',lesson:'l',classCode:'c',attempt:'a',tab:'t'};
test('guided first unseen error',()=>{
 for(const i of [0,2,-1]){
 let refresh=0,label=0;
 const field={refreshLabel(){label++}};
 const feedback=mini.answers.map((_,j)=>({ok:j!==i&&j!==1,seen:j===1}));
 m.updateMiniSelections({querySelectorAll:()=>[field]},{...mini,guided:true,checks:1,feedback},()=>refresh++);
 assert.deepEqual([field.value,label,refresh],[mini.answers[i],+(i>=0),+(i<0)]);
 }
});


test('single, multiple and unchecked fields',()=>{
 for(const [n,guided,checks] of [[4,true,1],[1,false,1],[1,true,0],[1,true,1]]){
 const fields=Array.from({length:n},()=>({value:'x'}));let count=0;
 m.updateMiniSelections({querySelectorAll:()=>fields},{...mini,guided,checks,feedback:[{ok:true},{ok:false}]},()=>count++);
 assert.deepEqual([fields[0].value,count],n===4?['A',1]:guided&&checks?['B',0]:['x',1]);
 }
});
test('public choice token and revision',t=>{
 const old=globalThis.document;t.after(()=>{globalThis.document=old;});
 globalThis.document={createElement:tag=>({tag,style:{},children:[],append(...x){this.children.push(...x)},setAttribute(){},addEventListener(){},showModal(){this.open=true},close(){this.open=false},remove(){}})};

 const d=m.preparationDraftNotice(()=>null),n=d.capture();d.changed();assert.equal(d.capture(),n+1);
 let selected,dialog;
 m.choosePreparationDraft({append(x){this.d=x;dialog=x}},{local:'x',saved:'y'},new AbortController().signal,x=>selected=x);
 dialog.children[2].children[2].onclick();assert.equal(selected,'local');
});
test('device boundaries',t=>{
 const old=globalThis.window;t.after(()=>{globalThis.window=old;});
 const key=m.preparationKey(owner,fill);
 assert.equal(key,'listening:preparation:v1:[\"b\",\"s\",\"c\",\"l\",\"a\",\"v\",null,\"fill\",0,false,0,[]]:');
 assert.equal(m.preparationKey({...owner,binding:'  '},fill),null);
 assert.equal(m.preparationKey(owner,{...fill,guided:false,checked:[]}),key);
 const map=new Map(),warnings=[],calls=[];
 const store={get length(){return map.size},key:i=>{calls.push(i);return [...map.keys()][i]??null},getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 globalThis.window={localStorage:store};
 const d=m.preparationDeviceDraft(owner,x=>warnings.push(x));
 assert.equal(d.remember(fill,'x'),true);
 assert.equal(d.read(fill)[0].value,'x');assert.deepEqual(calls,[0]);
 d.confirm({...fill,typed:'x'});assert.equal(map.size,0);
 map.set(key+'t',JSON.stringify({id:'foreign',revision:0,value:'server'}));d.confirm(fill);assert.equal(map.size,1);map.clear();
 d.remember(mini,mini.answers);assert.deepEqual(d.read(mini),[]);d.confirm(mini);assert.equal(map.size,0);
 d.remember(fill,'x');assert.deepEqual(m.preparationDeviceDraft({...owner,tab:''},()=>{}).read(fill),[]);
 store.key=()=>null;d.read(fill);assert.deepEqual(warnings,[]);
 assert.equal(d.remember(fill,['x']),undefined);
 for(const patch of [{checks:1},{checks:1,feedback:[]},{feedback:[{ok:true}]}])assert.equal(d.remember({...mini,...patch},['B','B','C','D']),true);
});
test('independent storage failures',()=>{
 for(const op of ['remember','discard','confirm','read','forgetCurrent']){
 let warns=0;const d=m.preparationDeviceDraft(owner,()=>warns++,()=>{throw Error()});
 d[op](op==='discard'?[]:fill,'x');assert.equal(warns,1);
 }
 let calls=0,warns=0;
 const d=m.preparationDeviceDraft({...owner,tab:''},()=>warns++,()=>{calls++;throw Error()});
 d.confirm(fill);d.forgetCurrent(fill);assert.equal(calls,0);
 m.preparationDeviceDraft(owner,()=>warns++,()=>({getItem:()=>null})).confirm(fill);assert.equal(warns,0);
});

}

for(const s of [phrase,match])test('recovery '+s.stage,t=>{
 const {app}=scenario(t),field={},notes=[];
 let clears=0,edits=0;
 const value=s===phrase?'new':['F','','',''];
 const r=createPreparationResolver({app,signal:new AbortController().signal,
  device:{read:()=>[{value}],remember(){},discard(){}},active:()=>true,
  clearDraft:()=>clears++,draftNotice:{changed:()=>edits++},saveDraft(){},
  q:k=>k==='[data-word]'?field:null,notify:x=>notes.push(x)});
 r.offerRecovery(s);
 assert.equal(clears,1);
 const [, ,local,server]=app.dialog.children;
 assert.equal(server.children[1].textContent,s===phrase?'saved':'1. A · 2. B · 3. C · 4. Chưa chọn');
 (s===phrase?local:server).children[2].onclick();
 assert.equal(clears,2);
 if(s===phrase)assert.deepEqual([field.value,edits],['new',1]);
 else assert.deepEqual(notes,['Đã dùng bản trên máy chủ.']);
});
test('reject invalid tabs before storage',()=>{
 const {open,warnings}=fixture();
 open({tab:42}).read(phrase);
 assert.deepEqual(warnings,[]);
 assert.equal(open({tab:'  '}).remember(phrase,'x'),undefined);
});
test('confirm Mini directly',()=>{
 const {open,map}=fixture(),d=open();
 d.remember(match,match.answers);d.confirm(match);
 assert.equal(map.size,0);
});
for(const edit of [true,false])test('pending alternatives after edit='+edit,()=>{
 const {open,map}=fixture(),a=open(),b=open({tab:'b'});
 b.remember(phrase,'old');
 a.remember(phrase,'picked',a.read(phrase));
 if(edit)a.remember(phrase,'new');
 a.confirm({...phrase,typed:edit?'new':'picked'});
 assert.equal(map.size,0);
 b.remember(phrase,'old');
 a.remember(phrase,'later');a.confirm({...phrase,typed:'later'});
 assert.equal(map.size,1);
});
test('avoid spurious storage access',()=>{
 const {storage,warnings}=fixture();
 const get=storage.getItem;
 storage.getItem=k=>{if(typeof k!=='string')throw Error('foreign key');return get(k)};
 let calls=0;
 const d=preparationDeviceDraft(owner,x=>warnings.push(x),()=>{calls++;return storage});
 d.read(phrase);assert.equal(calls,1);
 d.remember(phrase,'saved');d.confirm(phrase);
 assert.deepEqual(warnings,[]);
});
for(const source of ['local','saved'])test('reopen Mini focuses changed fourth answer: '+source,t=>{
 const {open}=fixture(),device=open({tab:'fresh'});
 open().remember(match,['A','B','C','F']);
 const {app,state,resolver}=scenario(t,match,device);
 const [field]=app.querySelectorAll();
 const focus=[];
 app.querySelectorAll=()=>[1,2,3,4].map(n=>({...field,focus:()=>focus.push(n)}));
 state.data=match;
 resolver.offerRecovery(match);
 assert.deepEqual(focus,[]);
 app.dialog.children[source==='local'?2:3].children[2].onclick();
 assert.deepEqual(focus,[4]);
 assert.equal(state.scrolled,true);
 assert.equal(state.writes,source==='local'?1:0);
});

test('second Mini draft focuses its own first difference', t => {
 const {app,state,resolver}=scenario(t,match,{
  read:()=>[
   {value:['F','B','C','']},
   {value:['A','B','C','F']}
  ],
  remember(){}
 });
 state.data=match;
 const [field]=app.querySelectorAll(),focus=[];
 app.querySelectorAll=()=>[1,2,3,4].map(n=>({
  ...field,focus:()=>focus.push(n)
 }));
 resolver.offerRecovery(match);
 app.dialog.children[3].children[2].onclick();
 assert.deepEqual(state.shown.answers,['A','B','C','F']);
 assert.deepEqual(focus,[4]);
});

import {getEventListeners} from 'node:events';

test('abort listener detaches before close', t => {
  const {app, signal, run} = scenario(t);
  run();
  let count;
  app.dialog.close = () => {
    count = getEventListeners(signal.signal, 'abort').length;
  };
  signal.abort();
  assert.equal(count, 0);
});
