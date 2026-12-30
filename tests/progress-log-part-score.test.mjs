import test from 'node:test';
import assert from 'node:assert/strict';
import {partScoreText,partScoreNote,partSummary} from '../progress-log/part-score.js';
const listening={blockId:'l',status:'scored',answerRelease:'hidden',summary:{scoreEarned:0,maxScore:10}};
const reading={blockId:'r',status:'scored',answerRelease:'released',summary:{scoreEarned:2,maxScore:3}};
const speaking={blockId:'s',status:'unscored'};
test('real zeros survive, mismatched and ungraded results never show as a numeric grade',()=>{
  assert.equal(partScoreText(listening),'0/10 điểm');
  assert.equal(partScoreText(reading),'2/3 điểm');
  assert.equal(partScoreText(speaking),'');
  assert.match(partScoreNote(listening),/chưa mở/);
  assert.equal(partScoreNote(reading),'Đã mở đáp án');
  for(const summary of [{scoreEarned:1,maxScore:0},{scoreEarned:null,maxScore:10},{scoreEarned:-1,maxScore:10},{scoreEarned:11,maxScore:10},{}])
    assert.equal(partScoreText({...listening,summary}),'Chưa xác nhận được điểm');
  for (const status of ['pending','unavailable']) assert.doesNotMatch(partScoreText({...listening,status}),/0\/10/);
});
test('final receipt separates skills, excludes foreign ids and uses their assigned denominator',()=>{
  const blocks=[{blockId:'r',title:'Reading'},{blockId:'l',title:'Listening'},{blockId:'s',title:'Speaking'}];
  assert.deepEqual(partSummary([listening,reading,speaking,{...listening,blockId:'other'}],blocks),
    ['Listening · 0/10 điểm','Reading · 2/3 điểm','Speaking · Đã nộp']);
});
