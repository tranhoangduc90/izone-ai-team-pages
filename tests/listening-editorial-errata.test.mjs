import test from 'node:test';
import assert from 'node:assert/strict';
import {correctPublishedExplanationLabels} from '../listening-practice/authored-ui.js';

const code = '67-practice-listening_c20_t1_full_test';
const version = 'c20-t1-full-listening-20261203-v2';
const result = () => ({contentVersion:version,definition:{lesson:{code}},key:{17:['A','E'],18:['A','E']},
  explanations:{entries:Object.fromEntries([16,17,18].map(n => [n,{reason:[
    {runs:[{text:'A. What their function is'}]},
    {runs:[{text:'A.',bold:true},{text:' When ',foreground:'#ff0000'},{text:'they were invented'},{text:'\n'}]},
    {runs:[{text:'⇒ Đáp án B là FALSE'}]},
  ]}]))}});

const label = (result, number) => result.explanations.entries[number].reason[1].runs[0];

test('corrects the wrong B label only for the two questions in the pinned version', () => {
  const raw = result();
  const before = structuredClone(raw);
  const corrected = correctPublishedExplanationLabels(raw);
  assert.deepEqual(raw,before);
  assert.deepEqual(label(corrected,17),{text:'B.',bold:true});
  assert.deepEqual(label(corrected,18),{text:'B.',bold:true});
  assert.equal(label(corrected,16).text,'A.');
  assert.equal(corrected.key,raw.key);
  assert.equal(corrected.contentVersion,version);
  assert.equal(correctPublishedExplanationLabels(corrected),corrected);
});

test('a different lesson, content version or edited explanation passes through unchanged', () => {
  const otherVersion = {...result(),contentVersion:'alternate-version'};
  const otherLesson = {...result(),definition:{lesson:{code:'alternate-lesson'}}};
  const edited = result();
  for (const number of [17,18]) edited.explanations.entries[number].reason[1].runs[1].text=' Reviewed wording ';
  for (const raw of [otherVersion,otherLesson,edited]) assert.equal(correctPublishedExplanationLabels(raw),raw);
});
