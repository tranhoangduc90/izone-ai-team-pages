import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import * as draft9 from '../writing-handouts/shared/lesson9-draft.mjs';

const app=readFileSync(new URL('../writing-handouts/lesson5-thu/app.js',import.meta.url),'utf8');
function section(start,end){
 const i=app.indexOf(start),j=app.indexOf(end,i+1);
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
 const c={$,state,dirty:{idea1:'new'},draft9,owned9:null,entryRevoked9:false,
  document:{getElementById:id=>controls[id],createElement:()=>({style:{}})},
  localStorage:{getItem:k=>store.get(k)??null,setItem(){throw Error('quota')}},
  writingHandoff:{verifiedDocsStudent:'A',isCurrent:()=>true},
  labels:{idea1:'Idea'},busy:false,editingLocked:false,rosterBlock:null,
  message:t=>events.push(t),note:t=>events.push(t),flush:()=>assert.fail('unexpected save'),
  fixedOutlineWritingBar:false,verifiedOpening:{querySelector:()=>null},generation:0,lesson:{activity:'lesson9'},
  conflict:false,fieldControls:()=>[],names:{},displayHandout:()=>events.push('display')};
 vm.runInNewContext([
  section('function earlierForReview9()', 'const sharePractice='),
  section('function draftKey()', 'function enqueue('),
  section('function currentEditStored9()', 'async function flush()'),
  section('async function openHandout(', 'async function startLesson5Verified('),
  section('async function openVerifiedHandout()', 'function students()'),
  section("$('restore-draft').addEventListener", "$('workspace').addEventListener('input'")
 ].join('\n'),c);
 c.entryCurrent=c.active9;
 return {c,$,key,primary,store,events};
}

test('unreadable comparison leaves the valid primary intact',()=>{
 const {c,key,store,primary,events}=editor();
 store.set(key+':compare','{');
 c.showEarlier9();
 assert.equal(c.readDraft(),primary);
 assert.match(events.at(-1),/đối chiếu/);
});
for(const status of [409,503]){
 test('storage full and save '+status+' never restore over new text',()=>{
  const {c,$,key,store,primary,events}=editor();
  assert.equal(c.keepDraft(),false);
  $('restore-draft').click();
  assert.equal(c.state.responses.idea1,'new');
  assert.equal(c.dirty.idea1,'new');
  assert.equal(store.get(key),primary);
  assert.match(events.at(-1),/old/);
  c.failure({status});
  assert.match(events.at(-1),/sao chép/);
  assert.doesNotMatch(events.at(-1),/vẫn được giữ/);
 });
}
test('only current durable edits can be reported as saved locally',()=>{
 const {c,key,store}=editor();
 const raw=JSON.stringify({...JSON.parse(store.get(key)),changes:{...c.dirty}});
 c.owned9=raw;
 assert.equal(c.currentEditStored9(),false);
 store.set(key,raw);
 assert.equal(c.currentEditStored9(),true);
 c.dirty.idea1='';
 assert.equal(c.currentEditStored9(),false);
});
for(const change of ['before','roster','open','none']){
 test('verified opening rechecks identity at '+change,async()=>{
  const {c,events}=editor();
  let valid=change!=='before';
  c.writingHandoff.isCurrent=()=>valid;
  c.writingHandoff.showOpeningError=(_,error)=>events.push(error.message);
  c.api={
   async roster(){
    events.push('roster');
    if(change==='roster')valid=false;
    return {classes:[{classRef:'C',students:[{studentRef:'A',displayName:'Fictional'}]}]};
   },
   async open(){
    events.push('open');
    if(change==='open')valid=false;
    return {token:'synthetic',session:c.state};
   }
  };
  c.lesson7=false;c.lesson9=true;c.document.querySelector=()=>null;
  await c.openVerifiedHandout();
  assert.deepEqual(events,[...(change==='before'?[]:['roster']),
    ...(['open','none'].includes(change)?['open']:[]),change==='none'?'display':'ACCOUNT_CHANGED']);
 });
}
