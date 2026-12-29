import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const app=fs.readFileSync(new URL('../listening-practice/app.js',import.meta.url),'utf8');
function script(name){
 const lines=app.split('\n');
 const start=lines.findIndex(x=>x.startsWith('function '+name+'(')||x.startsWith('async function '+name+'('));
 assert.notEqual(start,-1);
 for(let i=start;i<lines.length;i++){
  try{return new vm.Script(lines.slice(start,i+1).join('\n'));}catch{}
 }
 throw Error(name);
}
const native={code:'67-practice-listening_mcq_flowchart',lesson:8,title:'Science experiment for Year 12 students',authored:false,totalMs:579207};
const authored={code:'demo6',lesson:6,title:'Recycling footwear',authored:true,totalMs:530776,audioMs:410776,reviewMs:120000,questionIds:Array.from({length:10},(_,i)=>i+21)};
const longer={...authored,code:'demo14',lesson:14,title:'A < B',variant:'parts34',parts:[{},{}],totalMs:1300000,audioMs:1100000,reviewMs:200000,questionIds:Array.from({length:20},(_,i)=>i+21)};
const noop=()=>{};
function make(){
 const el={},badge={},css={},originalKeys=Object.fromEntries(Array.from({length:10},(_,i)=>[i+21,[]]));
 const c=vm.createContext({CODE:native.code,KEY:originalKeys,FULL_TIME:579207,AUDIO_DURATION:459.207,REVIEW_TIME:120000,LESSON:null,
  document:{body:{dataset:{},classList:{toggle:(k,v)=>css[k]=v}},querySelectorAll:q=>q==='[data-lesson-title]'?[badge]:[],querySelector:q=>q==='.topbar h1'?el:null},
  css,el,badge,window:{},app:{},teacherReads:{begin:()=>({submissionId:'current',current:()=>true})},
  closeModal:noop,modal:{replaceChildren:noop},clearTeacherResult:noop,
  request:async()=>({lesson:c.selected,identity:{name:'Demo',classCode:'demo'},attempt:{id:'x',no:1,finalScore:1},definition:{},supportReport67:c.report}),
  apply:r=>{c.setAuthoredLesson(r.lesson);c.identity=r.identity;},resultCache:new Map(),AuthoredUI:{correctPublishedExplanationLabels:x=>x},
  textBtn:noop,escape:s=>String(s).replaceAll('<','&lt;'),completionCopy:noop,dateLabel:noop,teacherHistory:noop,resultTable:noop,footer:noop,warmReviewResult:noop,
  total:()=>Object.keys(c.KEY).length});
 vm.runInContext(app.split('\n').find(l=>l.startsWith('const originalListening=')),c);
 for(const n of ['hero','setAuthoredLesson','teacherScreen'])script(n).runInContext(c);
 return c;
}
test('first teacher open and same-tab transitions use current lesson scope and notes',async()=>{
 const c=make();
 for(const x of [native,longer,native,authored,native,longer,authored]){
  c.selected=x;c.report=x.authored?'Tiến độ riêng của '+x.lesson:'';
  await c.teacherScreen();
  const markup=c.app.innerHTML;
  assert.match(markup,/Giảng viên xem bài/);assert.ok(markup.includes('BUỔI '+x.lesson+' · KẾT QUẢ LISTENING'));
  assert.ok(markup.includes('>'+String(x.lesson).padStart(2,'0')+'</span>'));
  assert.ok(markup.includes(c.escape(x.title)));assert.ok(markup.includes('1/'+(x.questionIds?.length??10)+' câu đúng'));
  assert.equal(markup.includes('Tiến độ riêng'),x.authored);assert.equal(c.LESSON,x.authored?x:null);
  assert.equal(c.CODE,x.code);assert.deepEqual(Object.keys(c.KEY).map(Number),x.questionIds??authored.questionIds);
  assert.equal(c.FULL_TIME,x.totalMs);assert.equal(c.REVIEW_TIME,x.reviewMs??120000);assert.equal(c.AUDIO_DURATION,(x.audioMs??459207)/1000);
  for(const key of Object.values(c.KEY))assert.equal(key.length,0);
  if(x.authored||c.document.body.dataset.teacherCode){
   assert.equal(c.document.title,'Listening thực chiến · Buổi '+x.lesson+' · '+x.title);
   assert.equal(c.badge.textContent,'Listening thực chiến · Buổi '+x.lesson);
   assert.equal(c.el.textContent,'Listening thực chiến · Buổi '+x.lesson);
   assert.equal(c.document.body.dataset.teacherCode,x.code);
   assert.equal(c.css['listening-full-test'],!!x.parts);assert.equal(c.css['listening-short'],!!x.variant);
  }
  if(x.authored){
   const q=c.document.querySelector;
   c.document.querySelector=()=>null;
   c.setAuthoredLesson(x);
   assert.equal(c.badge.textContent,'Listening thực chiến · Buổi '+x.lesson);
   c.document.querySelector=q;
  }
  c.setAuthoredLesson(undefined);c.setAuthoredLesson({code:'unrelated'});assert.equal(c.CODE,x.code);
 }
});
