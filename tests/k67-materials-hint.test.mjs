// node --test H48-hint.test.mjs from Pages root. No requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const s=readFileSync('reading-skills67/prototype.js','utf8');
const code=s.slice(s.indexOf('function materialsReceiptView()'),s.indexOf('function materialsAttemptText('));
const received={status:'needs_review',attemptId:'one',runNo:1,draftRevision:1};
function hint({revision=1,runNo=1,attempts=[received],latest=null,save='saved',count=20,teacher=false,student=true,conflict=false,writable=true}={}){
 const serverClient={identity:{ownerId:'p',courseId:'c'},state:{status:save,conflict},revision,runNo,initialHistory:{attempts}};
 return vm.runInNewContext(code+'\nmaterialsDraftHint(count)',{serverMode:true,teacher,localDemo:false,homeworkDemo:false,document:{body:{hasAttribute:n=>student&&n==='data-receipt-tabs'}},state:{status:'draft'},writable:()=>writable,minimumRequired:()=>20,serverClient,latestServerAttempt:latest,count});
}
for(const revision of [1,2])test('saved '+revision,()=>{
 const msg=hint({revision});assert.match(msg,new RegExp('Nháp #'+revision+' .*Đã nhận #1'));assert.match(msg,/giáo viên/);assert.doesNotMatch(msg,/khác|trùng|đã đổi/i);
});
test('editing',()=>assert.match(hint({save:'dirty'}),/Nháp đang sửa/));
test('return',()=>assert.match(hint({attempts:[],latest:received}),/Đã nhận #1/));
for(const [id,data] of Object.entries({teacher:{teacher:true},other:{student:false},locked:{writable:false},low:{count:19},conflict:{conflict:true},run:{runNo:2},unknown:{revision:null},completed:{latest:{...received,status:'done'}},later:{attempts:[received,{...received,draftRevision:2,status:'done',attemptId:'two'}]}})){
 test(id,()=>assert.equal(hint(data),''));
}
