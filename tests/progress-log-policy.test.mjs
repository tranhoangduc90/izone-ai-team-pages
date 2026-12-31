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
import {canReview,modeNames,graded} from '../progress-log/answer-policy.js';
import {partScoreText,partSummary} from '../progress-log/part-score.js';
test('Access requires explicit confirmation, missing values inherit and invalid policies close',()=>{
 for(const [mode,states] of Object.entries({teacher_release:[false,false,false,true],immediate:[false,false,true,true],hidden:[false,false,false,false],bad:[false,false,false,false]})){
   for(const [i,[s,o]] of [[false,false],[false,true],[true,false],[true,true]].entries())assert.equal(canReview(mode,s,o),states[i]);
   assert.equal(canReview(mode,1,true),false);
 }
 assert.equal(canReview('teacher_release',true,1),false);
 const f={answerReleasePolicy:'immediate'}, bad={releasePolicy:'bad'};
 assert.equal(policyFor(f,{},{}),'immediate');
 assert.equal(policyFor({}, {},{releasePolicy:'immediate'}),'hidden');
 assert.equal(policyFor(f,bad,{releasePolicy:'immediate'}),'hidden');
 assert.equal(policyFor(f,{},bad),'hidden');
 assert.deepEqual(modeNames,{hidden:'Luôn ẩn',teacher_release:'Giảng viên mở',immediate:'Sau khi nộp'});
 assert.equal(graded({maxScore:0,graderType:'auto'}),false);
 assert.equal(graded({maxScore:1,graderType:'none'}),false);
 const items=['immediate','teacher_release','hidden','hidden','immediate'].map((releasePolicy,i)=>({position:i+1,maxScore:1,graderType:'auto',releasePolicy}));
 const b={items}, empty={items:[],title:'S'};
 assert.equal(reviewPlan({...f,blocks:[b,empty]}),'Phần 1 — 2 câu mở ngay · 1 câu chờ mở · 2 câu luôn ẩn\nHiện ngay câu 1, 5\nLuôn ẩn câu 3, 4\n\nS — Không có câu tự chấm');
 assert.equal(breakdown(groups(f,b),true),'3 câu đã mở · 2 câu luôn ẩn');
 for(const key of ['immediate','teacher_release','hidden']){
  const by=groups(f,{items:items.filter(x=>x.releasePolicy===key)});
  assert.equal(breakdown(by),[key==='immediate'?2:0,'câu mở ngay ·',key==='teacher_release'?1:0,'câu chờ mở ·',key==='hidden'?2:0,'câu luôn ẩn'].join(' '));
 }
});
test('Server points only, old and new notes, matching block only',()=>{
 const scored={status:'scored'}, pending={status:'pending'};
 assert.equal(partScoreText(pending),'Đã nhận bài · Đang chấm điểm');
 assert.equal(partScoreText({status:'unavailable'}),'Đã nhận bài · Chưa tải được điểm. Mở lại phiếu để xem.');
 for(const x of [undefined,{}, {status:'unscored'}]){assert.equal(partScoreText(x),'');assert.equal(partScoreNote(x),'')}
 for(const [scoreEarned,maxScore] of [[0,0],[0,-1],[-1,1],[2,1],[NaN,1],[0,NaN],[Infinity,Infinity],['2',3],[1,'3'],[0,Infinity]]){
  assert.equal(partScoreText({...scored,summary:{scoreEarned,maxScore}}),'Chưa xác nhận được điểm');
 }
 assert.equal(partScoreText(scored),'Chưa xác nhận được điểm');
 for(const scoreEarned of [0,8,10])assert.equal(partScoreText({...scored,summary:{scoreEarned,maxScore:10}}),scoreEarned+'/10 điểm');
 assert.deepEqual(partSummary(undefined,[{title:'Chưa ghép'}]),[]);
 assert.deepEqual(partSummary([{blockId:2},{blockId:3},{...pending,blockId:1}],[{blockId:1,title:'L'},{blockId:2,title:'R'}]),['R · Đã nộp','L · Đã nhận bài · Đang chấm điểm']);
 assert.equal(partScoreNote(scored),'Giảng viên chưa mở đáp án.');
 assert.equal(partScoreNote({...scored,answerRelease:'released'}),'Đã mở đáp án');
 const note=(visible,waiting,hidden)=>partScoreNote({...scored,reviewCounts:{visible,waiting,hidden,total:10}});
 assert.equal(note(0,10,0),'Giảng viên chưa mở đáp án.');
 assert.equal(note(0,0,10),'Phần này không công bố đáp án.');
 assert.equal(note(10,0,0),'Đã mở toàn bộ đáp án.');
 assert.equal(note(1,8,1),'Đã mở 1/10 câu. Còn 8 câu chờ giảng viên mở. 1 câu luôn ẩn.');
 assert.equal(note(9,0,1),'Đã mở 9/10 câu. 1 câu luôn ẩn.');
 assert.equal(note(1,9,0),'Đã mở 1/10 câu. Còn 9 câu chờ giảng viên mở.');
});
