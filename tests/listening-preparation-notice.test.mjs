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
