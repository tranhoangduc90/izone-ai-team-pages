import assert from 'node:assert/strict';
import test from 'node:test';
import {outlineSections} from '../shared/body-outline-ui.mjs';

function renderResult(relation, missingDimensions, recheckSections) {
  const state = {
    activity: 'lesson6', relation, missingDimensions, recheckSections,
    responses: {stance: 'partly_agree'},
    steps: {body1_topic: {status: 'passed'}, body2_topic: {status: 'passed'}},
  };
  const html = outlineSections(state, {field: () => '', comments: () => '', statusLabels: {passed: 'Đạt'}});
  return html.slice(html.indexOf('id="relation"'));
}

test('Lesson 6 explains how to add exchange and recheck the edited body', () => {
  const result = renderResult('coverage', ['exchange']);
  assert.match(result, /trao đổi thông tin/iu);
  assert.match(result, /thông tin được chia sẻ hoặc lan truyền và tác động của nó/u);
  assert.doesNotMatch(result, /qua kênh nào/u);
  assert.match(result, /Check lại thân bài bạn vừa sửa/u);
  assert.doesNotMatch(result, /việc tiếp cận thông tin và tác động của nó/u);
});

test('Lesson 6 gives a distinct action for each other missing criterion', () => {
  const result = renderResult('coverage', ['access', 'rapid', 'uncontrolled']);
  assert.match(result, /việc tiếp cận thông tin và tác động của nó/u);
  assert.match(result, /tốc độ tiếp cận hoặc lan truyền thông tin ảnh hưởng thế nào/u);
  assert.match(result, /chưa được kiểm chứng/u);
  assert.doesNotMatch(result, /thông tin được chia sẻ hoặc lan truyền và tác động của nó/u);
});

test('Lesson 6 hides correction guidance once the outline passes', () => {
  const result = renderResult('passed', ['exchange'], ['body2_topic']);
  assert.doesNotMatch(result, /data-check=/u);
  assert.match(result, /Hai thân bài đã đạt/u);
  assert.doesNotMatch(result, /Check lại thân bài bạn vừa sửa/u);
});

test('Lesson 6 lets students recheck an eligible body without changing the outline', () => {
  const result = renderResult('coverage', ['exchange'], ['body2_topic']);
  assert.match(result, /giữ nguyên nội dung và Check lại thân bài liên quan/u);
  assert.match(result, /data-check="body2_topic">Check lại Thân bài 2/u);
  assert.doesNotMatch(result, /data-check="body1_topic"/u);
});
