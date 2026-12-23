import assert from 'node:assert/strict';
import test from 'node:test';
import {wordCount} from '../shared/writing/word-count-v1.mjs';
import {wordCount as homework} from '../homework-writing/guided-writing.js';

test('Writing Homework uses the pinned counter', () => assert.equal(homework,wordCount));
test('count whitespace-delimited tokens without normalizing student input', () => {
  for (const [input,expected] of [
    ['',0],[' \n\t\r\u00a0',0],['one',1],[' well-being ',1],["can\u2019t",1],
    ['alpha,beta',1],['a\u200bb',1],['a\u00a0b',2],['a\tb\r\nc\td',4],
    ['  ông  bà\n\n   anh ',3],['e\u0301',1],['1,234.56 %',2],
  ]) assert.equal(wordCount(input),expected,JSON.stringify(input));
  for (const n of [149,150,151,249,250,251]) assert.equal(wordCount('x  '.repeat(n)),n);
});
