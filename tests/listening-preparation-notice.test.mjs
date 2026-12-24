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
