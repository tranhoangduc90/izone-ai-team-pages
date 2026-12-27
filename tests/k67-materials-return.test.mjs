import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync('reading-skills67/prototype.js','utf8');
const helpers=src.slice(src.indexOf('function describeReturnToDraft('),src.indexOf('function updateProgressLabel('))+
 src.slice(src.indexOf('function materialsReceiptView('),src.indexOf('function materialsDraftHint('));
const progress=src.split('\n').find(line=>line.includes('!describeReturnToDraft(grade)'));
const change=src.split('\n').find(line=>line.includes("b.textContent='Quay lại nháp'"));
for(const threshold of [16,20]){
 test('return '+threshold,()=>{
   const button={dataset:{action:'grade'},setAttribute(name,value){this[name]=value;}};
   const ctx=vm.createContext({serverMode:true,teacher:false,localDemo:false,homeworkDemo:false,minimumRequired:()=>threshold,count:threshold,
    notice:{},document:{querySelector:q=>q==='.lesson-head'?{after(){}}:button,body:{hasAttribute:n=>n==='data-receipt-tabs'}}});
   vm.runInContext(helpers,ctx);
   const refresh=()=>vm.runInContext('{'+progress+'}',ctx);
   refresh(); assert.match(button['aria-description'],/Đã đủ/);
   vm.runInContext('{'+change+'}',ctx);
   for(let n=0;n<=5;n++){
     if(n)refresh();
     assert.equal(button.textContent,'Quay lại nháp');
     assert.equal(button.dataset.action,'server-return-draft');
     assert.equal(button['aria-description'],'Mở lại nháp hiện tại, không nộp bài.');
   }
   button.dataset.action='grade';refresh();assert.match(button['aria-description'],/Đã đủ/);
   button.dataset.action='server-return-draft';ctx.document.body.hasAttribute=()=>false;refresh();assert.match(button['aria-description'],/Đã đủ/);
 });
}
