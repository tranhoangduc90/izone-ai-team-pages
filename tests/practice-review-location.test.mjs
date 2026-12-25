import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../shared/practice-recovery-v1.mjs',import.meta.url),'utf8');
const api=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {safeLocation,studentDraft};').toString('base64'));
const item=rootKey=>({rootKey,start:4,end:9,quote:'SYNTHETIC_PRIVATE_QUOTE'});
for(const [root,expected] of [
 ['reading-passage-0','Bài đọc 1'],['reading-questions-0','Nhóm câu hỏi 1'],['listening-section-0','Phần nghe 1'],
 ['listening-section-p1','Phần nghe 1'],['reading-passage-p1','Bài đọc 1'],['reading-passage-p2','Bài đọc 2'],['reading-questions-p1','Nhóm câu hỏi 1'],
 ['listening-part1-left','Phần nghe 1 · Khung trái'],['listening-part1-right','Phần nghe 1 · Khung phải'],
 ['listening-part-1-right','Phần nghe 1 · Khung phải'],['listening-p1-right','Phần nghe 1 · Khung phải'],
 ['arbitrary-private-root','Vị trí đã lưu']])test(expected,()=>assert.equal(api.safeLocation(item(root)),expected+' · ký tự 4–9'));
test('same offsets on different known roots remain distinct',()=>{
 const roots=['reading-passage-p1','reading-passage-p2','reading-questions-p1','listening-part1-left','listening-part1-right','listening-part2-right'];
 const labels=roots.map(r=>api.safeLocation(item(r)));assert.equal(new Set(labels).size,roots.length);
});
test('actual student display projection emits no raw root or quote',()=>{
 const root='listening-part1-right';const data=api.studentDraft({annotations:[item(root)]});
 const out=JSON.stringify(data);assert(!out.includes(root));assert(!out.includes('SYNTHETIC_PRIVATE_QUOTE'));
});
import vm from 'node:vm';
for(const product of ['reading','listening'])test(product+' actual legacy annotation generator is zero based',()=>{
 const code=fs.readFileSync(new URL('../'+product+'-practice/annotations.js',import.meta.url),'utf8');
 const method=code.slice(code.indexOf('  function ensureRootKey('),code.indexOf('  function textNodes('));
 const classes=new Set([product==='reading'?'cbt-reading-passage':'cbt-listening-section']);
 const root={dataset:{},classList:{contains:k=>classes.has(k)},closest:()=>({dataset:{}})};
 const key=vm.runInNewContext(method+';ensureRootKey(root)',{root});
 assert.equal(api.safeLocation(item(key)),(product==='reading'?'Bài đọc 1':'Phần nghe 1')+' · ký tự 4–9');
});
test('actual Reading root assignments retain the selected one-based passage identifier',()=>{
 const app=fs.readFileSync(new URL('../reading-practice/app.js',import.meta.url),'utf8');
 const lines=app.split('\n').filter(l=>l.includes("dataset.annotationRootKey='reading-"));
 const passage={dataset:{}},questions={dataset:{}};
 vm.runInNewContext(lines.join('\n'),{selected:{id:'p1'},document:{querySelector:s=>s==='#passage-scroll'?passage:questions}});
 assert.equal(api.safeLocation(item(passage.dataset.annotationRootKey)),'Bài đọc 1 · ký tự 4–9');
 assert.equal(api.safeLocation(item(questions.dataset.annotationRootKey)),'Nhóm câu hỏi 1 · ký tự 4–9');
});
test('actual Listening root assignments distinguish the two panes',()=>{
 const app=fs.readFileSync(new URL('../listening-practice/app.js',import.meta.url),'utf8');
 const line=app.split('\n').find(l=>l.includes('if(part){left.dataset.annotationRootKey='));
 const left={dataset:{}},right={dataset:{}};
 vm.runInNewContext(line,{part:{id:'part1'},left,right});
 assert.notEqual(api.safeLocation(item(left.dataset.annotationRootKey)),api.safeLocation(item(right.dataset.annotationRootKey)));
});
