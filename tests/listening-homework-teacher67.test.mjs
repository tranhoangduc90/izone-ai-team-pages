import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const file=readFileSync(new URL('../listening-homework/app.mjs',import.meta.url),'utf8');
const start=file.indexOf('function teacherStatus67(');
const end=file.indexOf('function downloadDraft(',start);
const source=file.slice(start<0?file.indexOf('async function teacherWork('):start,end);
const data=(who,report='Đang ôn · Đã kiểm 1/8')=>({
 readonly:true,identity:{ownerId:who,courseId:7,name:who},content:{code:'book'},
 draft:{body:'work '+who},supportReport67:report
});
function delayed(){
 let release,fail;
 const wait=new Promise((yes,no)=>{release=yes;fail=no});
 return {wait,release,fail};
}
function setup(){
 const nodes=new Map();
 const $=id=>{
  if(!nodes.has(id))nodes.set(id,{value:'A',textContent:'old',hidden:false,disabled:false,open:id==='history-dialog',
   replaceChildren(){this.textContent=''},close(){this.open=false}});
  return nodes.get(id);
 };
 const state={
  $,teacherReadGeneration:3,identityGeneration:5,accessRevoked:true,readonly:true,
  person:{ownerId:'X'},draft:{body:'old'},view:{destroy(){state.destroyed++}},content:{},
  lastAttempt:12,visibleAttempt:12,feedbackRevision:'7',historySignature:'X',pollTimer:1,
  stopped:0,destroyed:0,requests:[],loaded:[],details:[],reads:0,code:'book',
  stopObservation(){state.stopped++},clearTimeout(){},text:(key,value)=>{$(key).textContent=value},
  showWork(yes){$('lesson').hidden=!yes},
  params:{get:key=>key==='attemptId'?state.attemptId:null},
  request:async path=>{state.requests.push(path);return state.read(path.split('/').pop())},
  read:data,
  render:async()=>{$('lesson').hidden=false;$('history-button').disabled=false;state.view={destroy(){state.destroyed++}}},
  fillBody:body=>state.loaded.push(body), history:async()=>{state.reads++}, historyDetail:async id=>state.details.push(id)
 };
 vm.runInNewContext(source,state);
 return state;
}
function hidden(s){
 const {$}=s;
 assert.ok($('lesson').hidden);
 assert.equal(s.view,null);
 assert.equal(s.person,null);assert.equal(s.draft,null);
 assert.equal(s.lastAttempt,null);assert.equal(s.visibleAttempt,null);
 assert.equal(s.feedbackRevision,'');assert.equal(s.historySignature,'');
 assert.ok($('history-button').disabled);assert.ok(!$('history-dialog').open);
 assert.ok($('history-view').hidden);assert.ok($('global-error').hidden);
 for(const k of ['history-title','history','history-detail','history-status','grade-status','docs-status','threshold'])assert.equal($(k).textContent,'',k);
}
function open(s,who,label){
 const {$}=s;
 assert.equal(s.person.ownerId,who);
 assert.equal(s.draft.body,'work '+who);
 assert.equal(s.content.code,'book');assert.equal(s.accessRevoked,false);
 assert.equal($('teacher-pick').hidden,false);
 assert.equal($('save-status').textContent,'Nháp học viên · Chỉ xem');
 assert.equal($('teacher-support67').textContent,label);
 assert.equal($('teacher-support67').hidden,false);
 assert.equal($('lesson').hidden,false);
}
test('Teacher reads the report for a matching owner, class and lesson twice without writing',async()=>{
 const s=setup();s.$('teacher-pick').hidden=true;
 for(let i=0;i<2;i++){
  await s.teacherWork('7','A');
  open(s,'A','Ôn trước bài · Đang ôn · Đã kiểm 1/8');
 }
 assert.deepEqual(s.loaded,['work A','work A']);assert.equal(s.reads,2);
 assert.deepEqual(s.requests,['/teacher/work/7/A','/teacher/work/7/A']);
 assert.deepEqual(s.details,[]);
 assert.equal(s.teacherReadGeneration,5);assert.equal(s.identityGeneration,7);
 assert.equal(s.destroyed,2);assert.equal(s.stopped,2);
});
test('Both blank selectors clear previous work without opening a student',async()=>{
 for(const [c,p] of [['','A'],['7','']]){
  const s=setup();await s.teacherWork(c,p);hidden(s);assert.deepEqual(s.requests,[]);
  assert.equal(s.$('person').textContent,'Chọn lớp và học viên để xem bài.');
  assert.equal(s.$('teacher-support67').textContent,'');assert.ok(s.$('teacher-support67').hidden);
 }
});
test('A slow read or error from A cannot replace B or clear a fresh selection',async()=>{
 for(const fail of [false,true]){
  const s=setup(),wait=delayed();s.read=id=>id==='A'?wait.wait:data(id,'');
  const a=s.teacherWork('7','A');
  hidden(s);assert.equal(s.stopped,1);assert.equal(s.destroyed,1);
  assert.equal(s.$('person').textContent,'Đang mở bài…');
  assert.equal(s.$('teacher-support67').textContent,'Đang tải bài và tiến độ ôn…');
  s.$('teacher-student').value='B';
  await s.teacherWork('7','B');if(fail)wait.fail(Error());else wait.release(data('A'));
  await a;open(s,'B','Chưa có dữ liệu ôn trước cho lượt này.');
  assert.deepEqual(s.loaded,['work B']);assert.equal(s.reads,1);assert.equal(s.$('teacher-student').value,'B');
 }
});
test('A mismatched report never reveals work and can be followed by a clean read',async()=>{
 for(const alter of [d=>d.identity.ownerId='B',d=>d.identity.courseId=8,d=>d.content.code='other',d=>d.readonly=false,d=>d.readonly=1]){
  const s=setup();s.read=id=>{const d=data(id);alter(d);return d};
  await s.teacherWork('7','A');hidden(s);
  assert.deepEqual(s.loaded,[]);assert.equal(s.reads,0);assert.equal(s.$('teacher-student').value,'');
  assert.equal(s.$('teacher-support67').textContent,'Chưa mở được đúng bài. Hãy chọn lại tên học viên để thử lại.');
  s.read=data;await s.teacherWork('7','B');open(s,'B','Ôn trước bài · Đang ôn · Đã kiểm 1/8');
 }
});
test('A missing report is distinct from not started and unsafe text stays text',async()=>{
 for(const report of [null,1,{},' ','Chưa bắt đầu · 0 giây','<img>']){
  const s=setup();s.read=id=>data(id,report);
  await s.teacherWork('7','A','submitted');
  open(s,'A',typeof report==='string'&&report.trim()?'Ôn trước bài · '+report:'Chưa có dữ liệu ôn trước cho lượt này.');
  assert.deepEqual(s.details,['submitted']);
 }
});
test('An access failure hides all work and explains which action can recover it',async()=>{
 for(const status of [401,403,503]){
  const s=setup();s.history=async()=>{throw {status}};
  await s.teacherWork('7','A');hidden(s);
  const label=status===503?'Chưa mở được đúng bài. Hãy chọn lại tên học viên để thử lại.':'Chưa xác nhận được quyền xem. Hãy đăng nhập lại bằng tài khoản giảng viên có quyền với lớp này.';
  assert.equal(s.$('teacher-support67').textContent,label);
  assert.equal(s.$('teacher-support67').hidden,false);
 }
});
test('Access checks use the same safe error for missing and mismatching records',()=>{
 const s=setup();
 for(const value of [null,{},data('B'),{...data('A'),identity:null},{...data('A'),content:null}]){
  assert.throws(()=>s.checkedTeacherReport67(value,'7','A'),/Bài trả về chưa khớp với học viên và lớp đã chọn\./);
 }
});
test('Clearing a second time does not disturb a closed dialog',async()=>{
 const s=setup(),d=s.$('history-dialog');d.open=false;
 let closed=0;d.close=()=>{closed++};
 await s.teacherWork('','');assert.equal(closed,0);
});
test('A delayed render or history read cannot open a previous attempt',async()=>{
 for(const phase of ['render','history']){
  for(const next of ['','B']){
   const wait=delayed(),s=setup(),original=s[phase];s.attemptId='old';
   let entered=false;
   s[phase]=async()=>{entered=true;await wait.wait};
   const before=s.teacherWork('7','A','old');await new Promise(setImmediate);
   assert.equal(entered,true);
   s[phase]=original;
   s.read=id=>data(id,'B progress');
   await s.teacherWork('7',next);
   assert.deepEqual(s.details,[]);
   const changes={body:s.loaded.slice(),reads:s.reads,detail:s.details.slice()};
   wait.release();await before;
   if(next)open(s,'B','Ôn trước bài · B progress');
   else{hidden(s);assert.equal(s.$('teacher-support67').textContent,'')}
   assert.deepEqual(s.details,changes.detail);assert.equal(s.reads,changes.reads);assert.deepEqual(s.loaded,changes.body);
  }
 }
});

test('Only the matching initial teacher link may open a specific attempt',async()=>{
 const s=setup();s.attemptId='link-A';
 await s.teacherWork(7,'A','link-A');
 await s.teacherWork('7','B');
 assert.deepEqual(s.details,['link-A']);
 assert.match(file,/await teacherWork\(classId,studentRef,params\.get\('attemptId'\)\)/);
 assert.match(file,/onchange=\(\)=>teacherWork\(\$\('teacher-class'\)\.value,\$\('teacher-student'\)\.value\)/);
});
