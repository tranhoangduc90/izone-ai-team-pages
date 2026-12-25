import test from 'node:test';
import assert from 'node:assert/strict';
import {useVerifiedPractice,responseAction} from '../writing-handouts/shared/course-route.mjs';
test('direct practice preserves separate entry points',()=>{
  for(const key of ['assignment','documentId','from','embedded','ticket']){
    for(const value of ['','test'])assert.equal(useVerifiedPractice(new URLSearchParams({[key]:value})),false);
  }
  for(const input of ['mode=teacher','class=CODEXID261018','class=DEMO123','class=DEMO'])
    assert.equal(useVerifiedPractice(new URLSearchParams(input)),false);
  for(const input of ['','class=IC1001','mode=student','class=CODEXID2610182','class=ICDEMO','mode=teacherX'])
    assert.equal(useVerifiedPractice(new URLSearchParams(input)),true);
});
test('ignore stale results without hiding a later session',()=>{
 for(const status of [200,304,400,401,402,403,404,500]){
  for(const opened of [false,true]){
   assert.equal(responseAction(1,2,status,opened),'ignore');
   assert.equal(responseAction(2,2,status,opened),opened&&[401,403].includes(status)?'verify':'accept');
  }
 }
});
