import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../writing-handouts/js/task1-ui-app.js',import.meta.url),'utf8');
function part(start,end) {
  const at=source.indexOf(start), stop=source.indexOf(end,at);
  assert.ok(at>=0 && stop>at);
  return source.slice(at,stop);
}
function setup(){
  const pending=[], applied=[], noop=()=>{};
  const wait=()=>new Promise((resolve,reject)=>pending.push({resolve,reject}));
  const app={activitySlug:'task',identity:{classRef:'class',studentRef:'student'},sessionRef:'A',teacherCommentsEtag:'initial',teacherComments:['initial'],
    api:{teacherComments:wait,attempt:wait},pendingAttempts:new Map()};
  const ctx={document:{hidden:false},app,clearTimeout:noop,scheduleTeacherComments:noop,
    renderTeacherCommentPanels:()=>applied.push(app.teacherCommentsEtag),
    activeAttempts:()=>[...app.pendingAttempts.values()],schedulePoll:noop,
    terminalResult:()=>true,applyTerminalAttempt:v=>applied.push(v.ref),renderAll:noop,
    showNotice:e=>assert.fail(e)};
  runInNewContext(part('function studentReplyScope','function renderTeacherCommentsForField')+'\n'+part('let commentRead','function renderDraftFields')+'\n'+part('async function pollAttempts','async function openSession'),ctx);
  return {ctx,app,pending,applied};
}
const msg=etag=>({etag,data:{threads:[etag]}});
for(const kind of ['new','unchanged','failed','switched','class','student','task'])test('teacher comments: '+kind,async()=>{
  const {ctx,app,pending,applied}=setup();
  const first=ctx.refreshTeacherComments(),second=ctx.refreshTeacherComments(true);
  if(kind==='switched')app.sessionRef='B';
  if(kind==='class')app.identity.classRef='other';
  if(kind==='student')app.identity.studentRef='other';
  if(kind==='task')app.activitySlug='other';
  if(kind==='failed')pending[1].reject(new Error('offline'));
  else pending[1].resolve(kind==='unchanged'?{notModified:true}:msg('new'));
  await second;
  pending[0].resolve(msg('old'));await first;
  const wanted=kind==='failed'?'old':kind==='new'?'new':'initial';
  assert.deepEqual(app.teacherComments,[wanted]);
  assert.equal(app.teacherCommentsEtag,wanted);
  assert.deepEqual(applied,wanted==='initial'?[]:[wanted]);
});
for(const kind of ['duplicate','superseded','unchanged','switched'])test('attempt: '+kind,async()=>{
  const {ctx,app,pending,applied}=setup();
  const attempt={ref:'x',section:'outline'};
  app.pendingAttempts.set('x',attempt);
  const one=ctx.pollAttempts();
  if(kind==='duplicate'){
    const two=ctx.pollAttempts();
    pending[1].resolve({data:{ref:'latest'}});await two;
  }
  if(kind==='superseded')app.pendingAttempts.set('x',{...attempt});
  if(kind==='switched')app.sessionRef='B';
  pending[0].resolve(kind==='unchanged'?{notModified:true}:{data:{ref:'old'}});
  await one;
  assert.deepEqual(applied,kind==='duplicate'?['latest']:[]);
  assert.equal(app.pendingAttempts.size,kind==='duplicate'?0:1);
});
