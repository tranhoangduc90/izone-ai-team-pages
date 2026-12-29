import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const folders=['reading-skills67','reading-practice','listening-practice','listening-homework'];
const source=read('reading-practice/k67.mjs');
const slice=source.slice(source.indexOf('function secondTry67('),source.indexOf('function answerField('));
const secondTry67=vm.runInNewContext('('+slice+')');
test('Second wrong check follows the active task and never counts a saved draft',()=>{
 const base=Object.freeze({stage:'task',tries:2,round:1,listening:false,heard:false,map:null,pending:false,batch:false});
 const examples=[
  ['reading-choice',{},true],
  ['reading-application',{round:2},true],
  ['listening-application',{listening:true,heard:true,round:2},true],
  ['phrase',{listening:true,heard:true},false],
  ['map',{listening:true,heard:true,map:'map'},false],
  ['map-invalid',{map:'map'},false],
  ['audio-not-finished',{listening:true,heard:false,round:2},false],
  ['unspecified-skill',{listening:null,round:2,heard:true},false],
  ['unset-stage',{stage:undefined},false],
  ['not-a-lesson',{listening:undefined},false],
  ['unset-round',{round:undefined},false],
  ['before-round',{round:0},false],
  ['after-round',{round:3},false],
  ['intro',{stage:'intro'},false],
  ['completed',{stage:'done'},false],
  ['after-timeout',{stage:'expired'},false],
  ['answer-shown',{stage:'feedback'},false],
  ['already-reviewed',{feedback:{ok:false}},false],
  ['waiting-for-batch',{pending:true},false],
  ['first-batch',{batch:true},false],
  ['typed-only',{tries:0},false],
  ['once',{tries:1},false],
  ['third',{tries:3},false],
  ['fourth',{tries:4},false],
  ['no-count',{tries:null},false],
  ['invalid-counter',{tries:'2'},false],
  ['invalid-field',{listening:'false',round:2,heard:true},false],
  ['wrong-round',{round:'2'},false],
  ['saved-two',{rev:50,fields:['new'],typed:'draft'},true]
 ];
 for(const [label,changes,want]of examples){
  const state=Object.freeze({...base,...changes});
  assert.equal(secondTry67(state),want,label);
 }
});
test('Reading and Listening load exactly the same second-try helper',()=>{
 for(const folder of folders)assert.equal(read(folder+'/k67.mjs'),source,folder);
 for(const entry of ['reading-skills67/web-client.js','reading-skills67/learner-client.js','reading-practice/app.js','listening-practice/app.js','listening-homework/app.mjs']){
  const file=read(entry);
  const imports=[...file.matchAll(/\.\/k67\.mjs\?([^'"]+)/g)];
  assert(imports.length>0);
  for(const m of imports)assert.match(m[1],/(?:^|&)hint=[a-f0-9]{12}(?:&|$)/,entry);
 }
});
test('Unreadable network responses keep a useful recovery message in all four clients',()=>{
 for(const folder of folders){
  const text=read(folder+'/k67.mjs');
  const code=text.slice(text.indexOf('function progressMessage67('),text.indexOf('function showError('));
  const message=vm.runInNewContext('('+code+')');
  for(const e of [new SyntaxError('Unexpected token F, Forbidden'),new TypeError('Failed to fetch'),null]){
   assert.match(message(e),/tải lại tiến độ/);
   assert.doesNotMatch(message(e),/Forbidden|token|fetch/);
  }
  assert.equal(message(new Error('Hãy nghe đủ đoạn trước khi kiểm.')),'Hãy nghe đủ đoạn trước khi kiểm.');
  assert.ok(text.includes("node('output',progressMessage67(e),main)"));
 }
});
