import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=file=>readFileSync(new URL('../writing-handouts/'+file,import.meta.url),'utf8');
const start=read('lesson9/start.mjs');
test('Lesson 9 launches the guarded editor from both entry points',()=>{
 assert.match(read('lesson9/index.html'),/start\.mjs\?[^"]*save9=3&amp;direct=3/);
 assert.match(start,/lesson4\/start\.mjs\?[^']*&save9=3'/);
 assert.match(start,/direct\.mjs\?v=20261225-3'/);
 for(const file of ['lesson9/direct.mjs','lesson4/start.mjs']){
  const source=read(file);
  assert.match(source,/shared\/lesson9-draft\.mjs\?v=2'/);
  assert.match(source,/shared\/loader\.mjs\?[^']*&save9=3'/);
 }
 const loader=read('shared/loader.mjs');
 assert.match(loader,/activity==='lesson9'&&handoff\?'[^']*&save9=3'/);
 assert.match(loader,/lesson5-thu\/app\.js\?v='\+editorVersion/);
});
