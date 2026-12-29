import test from 'node:test';
import assert from 'node:assert/strict';
import {assignedRanges} from '../shared/practice-ranges.mjs';
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>String(a+i));
test('assigned question numbers include the jump, not omitted questions',()=>{
 for(const [lo,hi,out] of [[13,27,40],[10,21,40],[1,3,3]]){
  const ids=range(1,lo).concat(range(hi,out));
  const r=assignedRanges(ids);
  assert.equal(r.label,(lo===1?'1':'1–'+lo)+' và '+(hi===out?hi:hi+'–'+out));
  assert.equal(r.skipped,'Sau câu '+lo+', em chuyển thẳng sang câu '+hi+'.');
 }
 for(const ids of [range(1,40),range(14,40),range(11,30),range(21,30)])assert.deepEqual(assignedRanges(ids),{label:ids[0]+'–'+ids.at(-1),skipped:''});
 for(const invalid of [[0],[1,41],[2,2],[3,2],[1.1],['?']])assert.throws(()=>assignedRanges(invalid),/Invalid question order/);
 assert.equal(assignedRanges([1,4,7,8]).skipped,'Sau câu 1, em chuyển thẳng sang câu 4. Sau câu 4, em chuyển thẳng sang câu 7.');
});
