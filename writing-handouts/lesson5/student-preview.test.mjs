import assert from 'node:assert/strict';
import {test} from 'node:test';
import {copyLesson5, localStudentCopy} from './student-preview-state.mjs';

const lesson={activity:'lesson5',classes:['IC2404']};
const row={studentRef:'learner-fixture',displayName:'Học viên mẫu',sessionRef:'original'};
const source={
  ref:'original',studentRef:row.studentRef,activity:'lesson5',classRef:'IC2404',
  responses:{idea1:'An unnecessary purchase can create waste.',idea2:'Unplanned spending uses up savings.'},
  steps:{
    topic:{status:'pending',history:[]},
    b1:{status:'draft',history:[]}
  },
  processing:{topic:{jobRef:'original-job'}},
  vocabulary:{},commentThreads:[{ref:'thread-fixture',messages:[]}]
};
const take=(overrides={})=>copyLesson5({lesson,classRef:'IC2404',row,source,...overrides},'copy-ref');

test('A teacher preview uses the selected IC2404 snapshot and drops pending jobs',()=>{
  const copy=take();
  assert.equal(copy.session.responses.idea1,source.responses.idea1);
  assert.equal(copy.session.steps.topic.status,'draft');
  assert.equal(copy.session.ref,'copy-ref');
  assert.equal(copy.session.studentRef,'copy-ref');
  assert.deepEqual(copy.session.processing,{});
  assert.notEqual(copy.session.commentThreads,source.commentThreads);
  const blank=take({row:{...row,sessionRef:null},source:null});
  assert.equal(blank.empty,true);
  assert.equal(blank.session.responses.idea1,'');
  for(const wrong of [
    {classRef:'IC2405'}, {source:{...source,classRef:'IC2405'}},
    {source:{...source,studentRef:'other'}}, {source:{...source,activity:'lesson7'}},
    {source:{...source,ref:'old'}}, {source:null}, {row:{...row,sessionRef:null}},
    {row:{...row,displayName:''}}, {lesson:{...lesson,activity:'lesson7'}}
  ]) assert.throws(()=>take(wrong));
});

test('The editor saves and checks only the copy, and a fresh copy restores the original',()=>{
  const original=structuredClone(source);
  const editor=localStudentCopy(take());
  const path=editor.base+'/sessions/copy-ref';
  const call=(suffix,method,body)=>editor.request(path+suffix,{method,body:JSON.stringify(body)});
  const edits={baseVersion:1,requestId:'save-1',responses:{
    idea1:'For practice, replace this idea.',
    topicSentence:'Unnecessary purchases can create waste and strain a household budget.'
  }};
  const save=call('/responses','PUT',edits);
  assert.equal(save.status,200);
  assert.equal(save.data.session.version,2);
  assert.equal(call('/responses','PUT',edits).data.session.version,2);
  assert.equal(call('/responses','PUT',{...edits,requestId:'save-2'}).status,409);
  const checked=call('/checks','POST',{baseVersion:2,section:'topic',requestId:'check-1'});
  assert.equal(checked.status,200);
  assert.equal(checked.data.session.steps.topic.status,'passed');
  assert.match(checked.data.session.steps.topic.history[0].feedback,/mô phỏng/);
  assert.equal(call('/threads','POST',{action:'reply',body:'test'}).status,422);
  assert.equal(editor.request('/lesson5-copy/sessions/original',{method:'GET'}).status,404);
  assert.deepEqual(source,original);
  assert.equal(localStudentCopy(take()).request(path).data.session.responses.idea1,source.responses.idea1);
  editor.drafts.setItem('draft','copy text');
  assert.equal(localStudentCopy(take()).drafts.getItem('draft'),null);
});
