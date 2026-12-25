import test from 'node:test';
import assert from 'node:assert/strict';
import {copiedPracticeLink} from '../writing-handouts/lesson9/copied-link.mjs';
test('copied handoff may reopen practice, never override a personal link',()=>{
 const check=(assignment,extra={},context=null)=>copiedPracticeLink(new URLSearchParams({from:'lesson8',mode:'student',workspace:'k67',assignment,...extra}),context);
 for(const a of ['hw-classroom-writing-lesson8-71234-85678','hw-k67-writing-lesson8-101']){
  assert.equal(check(a),true);
  for(const invalid of [{mode:'teacher'},{workspace:'k56'},{from:'lesson6'},{documentId:''},{documentId:'other'}])assert.equal(check(a,invalid),false);
  assert.equal(check(a,{},{assignmentId:a}),false);
  for(const b of ['x'+a,a+'x',a.replace('lesson8','lesson9'),a.replace(/\d+$/,'0'),a+'0'.repeat(24)])assert.equal(check(b),false);
 }
 assert.equal(check('hw-classroom-writing-lesson8-0-8'),false);
 assert.equal(check(''),false);
});
