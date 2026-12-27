import test from 'node:test';
import assert from 'node:assert/strict';
import {createTeacherCommentSession,isTeacherSessionChange} from '../shared/teacher-comment-session.mjs';
import {commentOwnerKey} from '../writing-handouts/js/teacher-comment-recovery.mjs';

const auth = email => ({reviewer:{email}});
const learner = {id:'one',classRef:'room'};
const attempt = {studentRef:'one',classRef:'room',sessionRef:'first',activitySlug:'lesson'};
test('two teachers sharing a learner never share unsent comments',()=>{
 const tab=createTeacherCommentSession('lesson');
 assert.equal(tab.matches(auth(null)),false);
 for(const value of [null,{},auth(' '),auth(123)])assert.throws(()=>tab.verify(value));
 tab.verify(auth('A'));
 assert.equal(tab.matches(auth('A')),true);
 assert.equal(tab.matches(auth('B')),false);
 const a=tab.select(learner,attempt,null);
 a.drafts.set('reply','private');
 const composer={quote:'exact'};
 assert.equal(tab.reset(composer).drafts.size,0);
 assert.equal(tab.matches(auth('A')),false);
 assert.throws(()=>tab.select(learner,attempt,null));
 tab.verify(auth('B'));
 const b=tab.select(learner,attempt,null);
 assert.equal(b.composer,null);
 assert.equal(b.drafts.size,0);
 b.drafts.set('reply','B');
 tab.reset(null);
 tab.verify(auth('A'));
 const restored=tab.select(learner,attempt,null);
 assert.equal(restored.composer,composer);
 assert.equal(restored.drafts.get('reply'),'private');
 restored.drafts.delete('reply');
 tab.reset(null);
 tab.verify(auth('A'));
 assert.equal(tab.select(learner,attempt,null).drafts.size,0);
});
test('require exact student, class, lesson and attempt',()=>{
 const tab=createTeacherCommentSession('lesson');
 tab.verify(auth('A'));
 tab.select(learner,attempt,null).drafts.set('body','text');
 for(const change of [{classRef:'other'},{activitySlug:'other'},{studentRef:'other'},{sessionRef:''},{readOnly:true}]){
  assert.throws(()=>tab.select(learner,{...attempt,...change},null));
 }
 assert.equal(tab.select(learner,{...attempt,sessionRef:'second'},null).drafts.size,0);
 assert.equal(tab.select(learner,null,null).drafts.size,0);
 assert.equal(tab.select(learner,attempt,null).drafts.get('body'),'text');
 for(const field of ['classRef','studentRef','sessionRef'])assert.equal(commentOwnerKey('A','lesson',{...attempt,[field]:' '}),null);
 assert.equal(commentOwnerKey('A','',attempt),null);
 assert.equal(commentOwnerKey('A','lesson',attempt),JSON.stringify(['A','room','lesson','one','first']));
});
test('both shared sign-in and sign-out invalidate the other teacher tab',()=>{
 for(const event of ['login','logout'])assert.equal(isTeacherSessionChange('izone:teacher-sso-'+event),true);
 for(const event of ['other',null,'login'])assert.equal(isTeacherSessionChange(event),false);
});
test('reject incomplete identity with the expected recovery reason',()=>{
 const tab=createTeacherCommentSession('lesson');
 for(const value of [null,{},auth(' '),auth(123)])assert.throws(()=>tab.verify(value),{message:'Chưa xác minh được tài khoản giảng viên.'});
 tab.verify(auth('A'));
 assert.equal(tab.matches(null),false);
 assert.equal(tab.matches({}),false);
 for(const who of [null,{},learner, {id:'one',classRef:'two'}]){
  const raw=who===learner?{...attempt,classRef:'two'}:attempt;
  assert.throws(()=>tab.select(who,raw,null),{message:'SESSION_OWNER_MISMATCH'});
 }
});
