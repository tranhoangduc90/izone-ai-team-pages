import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=file=>readFileSync(new URL('../writing-handouts/'+file,import.meta.url),'utf8');
const start=read('lesson9/start.mjs');
test('Lesson 9 launches the guarded editor from both entry points',()=>{
 assert.match(read('lesson9/index.html'),/start\.mjs\?[^"]*save9=5&amp;direct=6/);
 assert.match(start,/lesson4\/start\.mjs\?[^']*&save9=5'/);
 assert.match(start,/direct\.mjs\?v=20261231-verify1'/);
 for(const file of ['lesson9/direct.mjs','lesson4/start.mjs']){
  const source=read(file);
  assert.match(source,/shared\/lesson9-draft\.mjs\?v=2'/);
  assert.match(source,/shared\/loader\.mjs\?[^']*&save9=5'/);
 }
 const loader=read('shared/loader.mjs');
 assert.match(loader,/activity==='lesson9'&&handoff\?'[^']*&save9=5'/);
 assert.match(loader,/lesson5-thu\/app\.js\?v='\+editorVersion/);
});

test('Only the standalone Lesson 9 route opts in to caret scrolling',()=>{
 const direct=read('lesson9/direct.mjs');
 assert.match(direct,/if \(window\.top === window\) \{[^}]*caret\.dataset\.handout9Caret[^}]*shared\/learner-field-view\.js\?v=2[^}]*document\.head\.append\(caret\)/);
 for (const file of ['lesson9/index.html','lesson9/start.mjs','lesson4/start.mjs'])
  assert.doesNotMatch(read(file),/handout9Caret|data-handout9-caret/);
 assert.match(read('../homework-writing/index.html'),/data-writing-caret src="\.\.\/shared\/learner-field-view\.js\?v=2"/);
});
