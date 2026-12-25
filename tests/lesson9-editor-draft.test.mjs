import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import * as draft9 from '../writing-handouts/shared/lesson9-draft.mjs';

const app=readFileSync(new URL('../writing-handouts/lesson5-thu/app.js',import.meta.url),'utf8');
function section(start,end){
 const i=app.indexOf(start),j=end instanceof RegExp?app.search(end):app.indexOf(end,i+1);
 assert.ok(i>=0&&j>i,start);
 return app.slice(i,j);
}
function editor(){
 const state={activity:'lesson9',classRef:'C',studentRef:'A',ref:'one',version:1,responses:{idea1:'new'}};
 const key='izone-handout67:draft:one:verified9';
 const primary=JSON.stringify({ref:'one',owner:draft9.lesson9Scope(state,'A'),version:1,changes:{idea1:'old'}});
 const store=new Map([[key,primary]]);
 const controls={},events=[];
 const $=id=>controls[id]??={hidden:false,after(){},append(el){events.push(el.textContent);},
  addEventListener(name,cb){this[name]=cb;}};
 const c={$,state,lastInput9:undefined,toastTimer:0,clearTimeout(){},window:{addEventListener(){}},dirty:{idea1:'new'},draft9,owned9:null,entryRevoked9:false,
  document:{getElementById:id=>controls[id],createElement:()=>({style:{},addEventListener(){}})},
  localStorage:{getItem:k=>store.get(k)??null,setItem(){throw Error('quota')}},
  writingHandoff:{verifiedDocsStudent:'A',isCurrent:()=>true},
  labels:{idea1:'Idea'},busy:false,editingLocked:false,rosterBlock:null,
  message:t=>events.push(t),note:t=>events.push(t),flush:()=>assert.fail('unexpected save'),
  fixedOutlineWritingBar:false,verifiedOpening:{querySelector:()=>null},generation:0,lesson:{activity:'lesson9'},
  conflict:false,fieldControls:()=>[],names:{},displayHandout:()=>events.push('display')};
 // Instrumentation adds runtime helpers before the first import.
 const prelude=app.slice(0,app.search(/^import\s/m));
 if(prelude.trim())c.process={env:Object.fromEntries(Object.entries(process.env).filter(([key])=>/stryker/i.test(key)))};
 vm.runInNewContext([prelude,
  section('function earlierForReview9()', /const\s+sharePractice\s*=/),
  section('function draftKey()', 'function enqueue('),
  section('function currentEditStored9()', 'async function flush()'),
  section('async function openHandout(', 'async function startLesson5Verified('),
  section('async function openVerifiedHandout()', 'function students()'),
  section("$('read-latest').addEventListener", "$('workspace').addEventListener('input'")
 ].join('\n'),c);
 c.entryCurrent=c.active9;
 c.writingHandoff.onPause=read=>{c.capture9=read;};
 c.handoutAccessLost=()=>events.push('revoked');
 const pause=app.slice(app.indexOf('writingHandoff.onPause?.('));
 vm.runInNewContext(prelude+'\n'+pause.slice(0,pause.search(/const recheck\s*=/)),c);
 return {c,$,key,primary,store,events};
}

test('unreadable comparison leaves the valid primary intact',()=>{
 const {c,key,store,primary,events}=editor();
 store.set(key+':compare','{');
 c.showEarlier9();
 assert.equal(c.readDraft(),primary);
 assert.match(events.at(-1),/đối chiếu/);
});
test('clean restore accepts this version only, even after archive corruption',()=>{
 const {c,$,key,store,events}=editor();
 c.dirty={};
 store.set(key+':compare','{');
 c.showEarlier9();
 let saves=0;
 Object.assign(c,{ORDER:['idea'],FIELDS:{idea:['idea1']},canChangeField:()=>true,
  render(){},flush(){saves++;}});
 c.state.version=2;
 $('restore-draft').click();
 assert.match(events.at(-1),/old/);
 assert.equal(c.state.responses.idea1,'new');
 assert.equal(saves,0);
 c.state.version=1;
 $('restore-draft').click();
 assert.equal(c.dirty.idea1,'old');
 assert.equal(saves,1);
});
test('foreign draft cannot be read, restored or overwritten',()=>{
 const {c,$,store,key,primary,events}=editor();
 const other=JSON.stringify({...JSON.parse(primary),owner:'other'});
 store.set(key,other);
 c.localStorage.setItem=(k,v)=>store.set(k,v);
 assert.equal(c.readDraft(),null);
 $('restore-draft').click();
 assert.deepEqual(events,[]);
 assert.equal(c.keepDraft(),false);
 assert.equal(store.get(key),other);
 assert.equal(c.currentEditStored9(),false);
});
for(const status of [409,503]){
 test('durable draft on '+status,()=>{
  const {c,$,events,store,key,primary}=editor();
  store.delete(key);
  c.localStorage.setItem=(k,v)=>store.set(k,v);
  assert.equal(c.keepDraft(),true);
  assert.equal(c.currentEditStored9(),true);
  c.failure({status});
  assert.match(events.at(-1),/được giữ trên thiết bị/);
  assert.doesNotMatch(events.at(-1),/sao chép/);
  store.set(key,primary);
  assert.equal(c.currentEditStored9(),false);
 });
 test('storage full and save '+status+' never restore over new text',()=>{
  const {c,$,key,store,primary,events}=editor();
  assert.equal(c.keepDraft(),false);
  $('restore-draft').click();
  assert.equal(c.state.responses.idea1,'new');
  assert.equal(c.dirty.idea1,'new');
  assert.equal(store.get(key),primary);
  assert.match(events.at(-1),/old/);
  const field={disabled:false};
  c.fieldControls=()=>[field];
  $('read-latest').hidden=true;
  c.failure({status});
  assert.equal(c.conflict,status===409);
  assert.equal(field.disabled,status===409);
  assert.equal($('read-latest').hidden,status!==409);
  assert.match(events.at(-1),status===409?/tab khác/:/máy chủ/);
  assert.match(events.at(-1),/sao chép/);
  assert.doesNotMatch(events.at(-1),/vẫn được giữ/);
 });
}
test('only current durable edits can be reported as saved locally',()=>{
 const {c,key,store}=editor();
 const raw=JSON.stringify({...JSON.parse(store.get(key)),changes:{...c.dirty}});
 store.set(key,raw);
 assert.equal(c.currentEditStored9(),false);
 store.set(key,'{');
 assert.equal(c.currentEditStored9(),false);
 store.delete(key);
 c.owned9=raw;
 assert.equal(c.currentEditStored9(),false);
 store.set(key,raw);
 assert.equal(c.currentEditStored9(),true);
 c.dirty.idea1='';
 assert.equal(c.currentEditStored9(),false);
});
test('no dirty edit needs a copy warning',()=>{
 const {c,events}=editor();
 c.dirty={};
 c.failure({status:503});
 assert.doesNotMatch(events.at(-1),/sao chép/);
});
for(const change of ['before','roster','open','none','optional','superseded','late','owner']){
 test('verified opening rechecks identity at '+change,async()=>{
  const {c,events}=editor();
  let valid=change!=='before';
  c.writingHandoff.isCurrent=()=>valid;
  if(change==='optional')delete c.writingHandoff.isCurrent;
  c.writingHandoff.showOpeningError=(_,error)=>events.push([error.message,error.status]);
  c.api={
   async roster(){
    events.push('roster');
    if(change==='roster')valid=false;
    return {classes:[{classRef:'C',students:[{studentRef:'A',displayName:'Fictional'}]}]};
   },
   async open(){
    events.push('open');
    if(change==='open')valid=false;
    if(change==='superseded')c.generation++;
    if(change==='owner')return {token:'synthetic',session:{...c.state,studentRef:'B'}};
    return {token:'synthetic',session:c.state};
   }
  };
  c.lesson7=false;c.lesson9=true;c.document.querySelector=()=>null;
  // Supersede after validation but before the caller consumes the result.
  if(change==='late'){
   const open=c.openHandout;
   c.openHandout=async(...args)=>{const result=await open(...args);c.generation++;return result;};
  }
  await c.openVerifiedHandout();
  const expected=change==='before'?[]:change==='roster'?['roster']:['roster','open'];
  if(['before','roster','open'].includes(change))expected.push(['ACCOUNT_CHANGED',401]);
  if(change==='owner')expected.push(['SESSION_OWNER_MISMATCH',403]);
  if(['none','optional'].includes(change))expected.push('display');
  assert.deepEqual(events,expected);
 });
}

function installInput(c){
 Object.assign(c,{ORDER:['topic'],FIELDS:{topic:['idea1','idea2']},canChangeField:()=>true,
  supplementalField:()=>false,checkFeedback:{sync(){}},saveTimer:0,setTimeout:()=>1,
  lesson6:false,lesson8:false,lesson9:true,outlineWritingAccessLost:false});
 c.document.querySelector=()=>null;
 const input=section("$('workspace').addEventListener('input'", "$('workspace').addEventListener('click'");
 vm.runInNewContext(input,c);
}
test('latest actual input is first on pause and toast is hidden without saving',()=>{
 const {c,$,events}=editor();
 installInput(c);
 $('workspace').input({target:{dataset:{field:'idea2'},value:'Latest synthetic text',selectionEnd:7}});
 $('toast').hidden=false;events.length=0;
 const held=c.capture9();
 assert.deepEqual(JSON.parse(JSON.stringify(held.fields)),[['idea2','Latest synthetic text',7],['Idea','new']]);
 assert.equal($('toast').hidden,true);assert.equal(c.lastInput9,undefined);
 assert.deepEqual(events,['revoked']);
});
test('last input in another session cannot reorder the captured fields',()=>{
 const {c}=editor();c.dirty.idea2='second';c.lastInput9={field:'idea2',end:3,ref:'other'};
 assert.deepEqual(JSON.parse(JSON.stringify(c.capture9().fields)),[['Idea','new'],['idea2','second']]);
 assert.equal(c.lastInput9,undefined);
});

test('pause before any input preserves field order and handles absent caret',()=>{
 const {c}=editor();assert.deepEqual(JSON.parse(JSON.stringify(c.capture9().fields)),[['Idea','new']]);
});
for(const disabled of ['draft9','onPause'])test('input does not track caret without '+disabled,()=>{
 const {c,$}=editor();installInput(c);
 if(disabled==='draft9')c.draft9=null;else c.writingHandoff.onPause=undefined;
 $('workspace').input({target:{dataset:{field:'idea2'},value:'Synthetic',selectionEnd:2}});
 assert.equal(c.lastInput9,undefined);
});

test('Giữ nháp cùng thẻ khi đọc bản mới và khi không đủ dung lượng',async()=>{
 const {c,$,key,store}=editor();
 let reads=0;
 Object.assign(c,{mutationVersion:0,api:{read:async()=>{reads++;return {session:{version:2}};}},apply:s=>Object.assign(c.state,s)});
 await $('read-latest').click();
 assert.equal(reads,0);
 assert.equal(c.dirty.idea1,'new');
 c.localStorage.setItem=(k,v)=>store.set(k,v);
 store.delete(key);
 await $('read-latest').click();
 assert.equal(reads,1);
 assert.equal(c.state.version,2);
 assert.equal(c.owned9,null);
 c.dirty={idea1:'next'};
 assert.ok(c.keepDraft());
 assert.equal(c.earlierForReview9().length,1);
 assert.equal(c.earlierForReview9()[0].changes.idea1,'new');
 assert.equal(JSON.parse(store.get(key)).changes.idea1,'next');
});
