// Buổi 5/7 nhiều lớp chờ học viên chọn. Buổi 9 cũ và cấu hình một lớp vẫn dùng mặc định.
import test from 'node:test';
import assert from 'node:assert/strict';
import {lessonEntryClass} from '../writing-handouts/shared/test-class-entry.mjs';
for(const number of [5,7,9]) {
 const lesson={activity:'lesson'+number,defaultClass:'IC2304',classes:['IC2304','CODEXID261018']};
 test(`Lesson ${number}: lớp được chỉ rõ phải khớp cấu hình`,()=>{
  assert.equal(lessonEntryClass(lesson,'?class=IC2304'),'IC2304');
  if(number===9){
   assert.equal(lessonEntryClass(lesson),'IC2304');
   assert.equal(lessonEntryClass(lesson,'?class=unknown'),'IC2304');
   return;
  }
  assert.equal(lessonEntryClass(lesson),'');
  assert.throws(()=>lessonEntryClass(lesson,'?class=unknown'),/CLASS_NOT_OPEN/);
  const many={...lesson,classes:['IC2304','IC9999']};
  assert.equal(lessonEntryClass(many),'');
  assert.equal(lessonEntryClass(many,'?class=ic9999'),'IC9999');
  assert.throws(()=>lessonEntryClass({...many,classes:['IC9999','ic9999']},'?class=IC9999'),/CLASS_NOT_OPEN/);
 });
 test(`Lesson ${number}: một lớp cũ vẫn mở lớp mặc định`,()=>{
  assert.equal(lessonEntryClass({...lesson,classes:['IC2304']}),'IC2304');
 });
 test(`Lesson ${number}: lớp thử phải có trong cấu hình được mở`,()=>{
  assert.equal(lessonEntryClass(lesson,'?class=CODEXID261018'),'CODEXID261018');
  assert.throws(()=>lessonEntryClass({...lesson,classes:['IC2304']},'?class=CODEXID261018'),/TEST_CLASS_NOT_OPEN/);
 });
}
