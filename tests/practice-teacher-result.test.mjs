import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTeacherResultScope} from '../shared/practice-teacher-result.mjs';

for(const product of ['reading','listening']) {
  test(product+' invalidates only the relevant teacher events',()=>{
    const scope=createTeacherResultScope(product,()=>null);
    for(const key of ['izone:teacher-sso-login','izone:teacher-sso-logout',product+'-teacher-logout'])
      assert.equal(scope.changed(key),true);
    for(const key of [null,'','student', (product==='reading'?'listening':'reading')+'-teacher-logout'])
      assert.equal(scope.changed(key),false);
  });
  test(product+' checks the actual location and the last read, even after A-B-A',()=>{
    let selected='first';
    const scope=createTeacherResultScope(product,()=>selected);
    const old=scope.begin();
    assert.equal(old.submissionId,'first');assert.equal(old.current(),true);
    selected='second';assert.equal(old.current(),false);
    const second=scope.begin();assert.equal(second.current(),true);
    selected='first';const fresh=scope.begin();
    assert.equal(old.current(),false);assert.equal(second.current(),false);assert.equal(fresh.current(),true);
    const switched=scope.begin();assert.equal(fresh.current(),false);assert.equal(switched.current(),true);
    selected=null;assert.equal(scope.begin().submissionId,null);assert.equal(switched.current(),false);
  });
}
