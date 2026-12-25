import test from 'node:test';
import assert from 'node:assert/strict';
import {lesson9Entry,rememberLesson9Entry} from '../writing-handouts/shared/lesson9-context.mjs';

test('Lesson 9 reload keeps the exact same Lesson 8 personal Docs context in the tab',t=>{
  const values=new Map();
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    setItem:(key,value)=>values.set(key,value),getItem:key=>values.get(key),
  }});
  t.after(()=>{delete globalThis.sessionStorage;});
  const documentId='fixture-personal-doc-12345';
  const storageKey='izone:writing67:lesson9-entry';
  for(const assignmentId of ['hw-k67-writing-lesson8-101','hw-classroom-writing-lesson8-71234-85678']){
    const url='?from=lesson8&mode=student&workspace=k67&assignment='+assignmentId;
    const entry={assignmentId,documentId};
    rememberLesson9Entry(entry);
    assert.deepEqual(lesson9Entry(url),entry);
    assert.deepEqual(JSON.parse(values.get(storageKey)),entry);
    assert.equal(lesson9Entry(url+'0'),null);
    assert.equal(lesson9Entry(url+'&documentId=a-different-fixture-doc'),null);
    assert.equal(lesson9Entry(url.replace('mode=student','mode=teacher')),null);
    assert.equal(lesson9Entry(url.replace('workspace=k67','workspace=k56')),null);
    assert.equal(lesson9Entry(url.replace('from=lesson8','from=lesson6')),null);
  }
  const current='hw-classroom-writing-lesson8-71234-85678';
  const currentUrl='?from=lesson8&mode=student&workspace=k67&assignment='+current;
  for(const assignmentId of ['hw-classroom-writing-lesson9-71234-85678','extra-'+current,current+'-extra']){
    assert.throws(()=>rememberLesson9Entry({assignmentId,documentId}),/WRITING_ENTRY_REQUIRED/);
  }
  for(const invalid of [null,{assignmentId:current,documentId:'!'+documentId},
    {assignmentId:current,documentId:documentId+'!'}]){
    assert.throws(()=>rememberLesson9Entry(invalid),/WRITING_ENTRY_REQUIRED/);
  }
  values.set(storageKey,'{corrupt');
  assert.equal(lesson9Entry(currentUrl),null);
});
