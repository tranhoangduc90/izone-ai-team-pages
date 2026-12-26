import assert from 'node:assert/strict';
import {test} from 'node:test';
import {restorePassageQuestion} from '../reading-practice/passage-position.mjs';
test('Reading 16 / passage jump respects the original numbers',()=>{
 const p3={id:'p3',start:27,end:40};
 for(const n of [13,14,26,0,41,27.2,'28',undefined,NaN])assert.equal(restorePassageQuestion(p3,n),27);
 for(const n of [27,28,39,40])assert.equal(restorePassageQuestion(p3,n),n);
 const p1={id:'p1',start:1,end:13};
 assert.equal(restorePassageQuestion(p1,27),1);
 assert.equal(restorePassageQuestion(p1,13),13);
});
