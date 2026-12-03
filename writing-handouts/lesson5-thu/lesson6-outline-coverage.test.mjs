import assert from 'node:assert/strict';
import test from 'node:test';
import {outlineSections} from '../shared/body-outline-ui.mjs';

function renderResult(relation, missingDimensions) {
  const state = {
    activity: 'lesson6', relation, missingDimensions,
    responses: {stance: 'partly_agree'},
    steps: {body1_topic: {status: 'passed'}, body2_topic: {status: 'passed'}},
  };
  const html = outlineSections(state, {field: () => '', comments: () => '', statusLabels: {passed: 'Đạt'}});
  return html.slice(html.indexOf('id="relation"'));
}

test('Lesson 6 explains how to add exchange and recheck the edited body', () => {
  const result = renderResult('coverage', ['exchange']);
  assert.match(result, /trao đổi thông tin/iu);
  assert.match(result, /ai chia sẻ thông tin gì, qua kênh nào và ai nhận được/u);
  assert.match(result, /Check lại thân bài bạn vừa sửa/u);
  assert.doesNotMatch(result, /ai tìm thông tin gì/u);
});

test('Lesson 6 gives a distinct action for each other missing criterion', () => {
  const result = renderResult('coverage', ['access', 'rapid', 'uncontrolled']);
  assert.match(result, /ai tìm thông tin gì/u);
  assert.match(result, /đến được với người đọc nhanh ra sao/u);
  assert.match(result, /không được kiểm chứng/u);
  assert.doesNotMatch(result, /ai chia sẻ thông tin gì/u);
});

test('Lesson 6 hides correction guidance once the outline passes', () => {
  const result = renderResult('passed', ['exchange']);
  assert.match(result, /Hai thân bài đã đạt/u);
  assert.doesNotMatch(result, /Check lại thân bài bạn vừa sửa/u);
});
