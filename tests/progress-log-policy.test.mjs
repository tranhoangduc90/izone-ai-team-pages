import assert from 'node:assert/strict';
import test from 'node:test';
import {policyFor,groups,breakdown,reviewPlan} from '../progress-log/answer-policy.js';
import {partScoreNote} from '../progress-log/part-score.js';
test('Effective policy and exact subsets shown on delivery',()=>{
 const choices=['immediate','teacher_release','hidden'];
 const all=['inherit',...choices];
 const q={position:3,displayNumber:'3a',maxScore:1,graderType:'exact_option'};
 for(const a of choices)for(const b of all)for(const c of all){
   const block={title:'Listening',releasePolicy:b,items:[{...q,releasePolicy:c},{...q,maxScore:0},{...q,graderType:'none'}]};
   const form={answerReleasePolicy:a,blocks:[block]};
   const expected=[c,b,a].find(x=>x!=='inherit');
   assert.equal(policyFor(form,block,block.items[0]),expected);
   const by=groups(form,block);
   assert.deepEqual(by[expected],['3a']);
   assert.equal(Object.values(by).flat().length,1);
   assert.ok(reviewPlan(form).includes(breakdown(by)));
   assert.equal(reviewPlan(form).includes('Hiện ngay câu 3a'),expected==='immediate');
   assert.equal(reviewPlan(form).includes('Luôn ẩn câu 3a'),expected==='hidden');
   assert.equal(breakdown(by,true),expected==='hidden'?'0 câu đã mở · 1 câu luôn ẩn':'1 câu đã mở · 0 câu luôn ẩn');
 }
});
test('Partial, hidden and waiting messages stay distinct',()=>{
 const message=(visible,waiting,hidden)=>partScoreNote({status:'scored',reviewCounts:{visible,waiting,hidden,total:10}});
 assert.match(message(1,8,1),/1\/10.*8 câu chờ.*1 câu luôn ẩn/);
 assert.match(message(0,10,0),/chưa mở/);
 assert.match(message(0,0,10),/không công bố/);
 assert.match(message(10,0,0),/toàn bộ/);
});
