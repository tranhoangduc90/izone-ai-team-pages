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
function scenario(t,stage=fill){
 const field={value:'local'},signal=new AbortController(),state={writes:0,inspect:0,render:0,confirmed:0,cleared:0},app={append(d){this.dialog=d;}};
 const original=globalThis.document;
 globalThis.document={createElement(tag){return {tag,style:{},children:[],setAttribute(){},append(...n){this.children.push(...n);},addEventListener(){},close(){this.open=false;},showModal(){this.open=true;},remove(){this.removed=true;}};}};
 t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document;});
 const resolver=createPreparationResolver({app,signal:signal.signal,q:()=>field,selections:()=>['A','B','C','D'],
  draftNotice:{capture:()=>8,saved:n=>{assert.equal(n,8);state.confirmed++;}},display:()=>state.render++,saveDraft:()=>state.writes++,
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
  const [device,server]=dlg.children.slice(2);
  assert.equal(device.children[1].textContent,stage===fill?'local':'1. A · 2. B · 3. C · 4. D');
  assert.equal(server.children[1].textContent,stage===fill?'a':'1. A · 2. B · 3. C · 4. Chưa chọn');
  const button=(local?device:server).children[2];
  button.onclick();button.onclick();
  assert.equal(dlg.removed,true);
  assert.equal(resolver.busy(),false);
  assert.equal(state.writes,local?1:0);
  assert.equal(state.cleared,3);
  assert.equal(field.value,local||stage!==fill?'local':'a');
  assert.equal(state.render,Number(!local&&stage===mini));
  assert.equal(state.confirmed,Number(!local&&stage===fill));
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
