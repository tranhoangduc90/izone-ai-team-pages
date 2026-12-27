import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync('reading-skills67/repair-experience.js','utf8').split('\n').find(l=>l.includes('grade.textContent=repair?'));
assert.ok(code);
for(const [name,dataset,repair,status,expected] of [
 ['editing',{beforeHint:'Nộp bài'},null,'draft','Nộp nháp hiện tại'],
 ['new',{},null,'draft','Nộp bài'],
 ['repair',{},true,'draft','Nộp lại bài'],
 ['pending',{receipt:'pending'},null,'draft','Kiểm tra biên nhận'],
 ['confirmed',{receipt:'received'},null,'draft','Xem Lịch sử'],
 ['return',{},null,'grading-error','Quay lại nháp']
]){
 test(name,()=>{
 const b={dataset,textContent:dataset.receipt||dataset.beforeHint||status!=='draft'?expected:'',disabled:false};
 for(let n=0;n<5;n++)vm.runInNewContext(code,{document:{querySelector:()=>b},repair,state:{status}});
 assert.equal(b.textContent,expected);assert.equal(b.disabled,false);
 });
}