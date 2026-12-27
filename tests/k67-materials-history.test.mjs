// node --test G47-history.test.mjs, working directory = Pages root
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync('reading-skills67/prototype.js','utf8');
const extract=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
new vm.Script(source);
const code=extract('function materialsReceiptView()', 'function review(){')+
  extract('async function serverHistoryModal()', 'async function serverAction(');
async function history(statuses,overrides={}){
  let html,reads=0;
  const attempts=statuses.map((status,i)=>({status,runNo:i+1,attemptId:'test'+i,draftRevision:i+1,createdAt:0}));
  const ctx={teacher:false,serverMode:true,homeworkDemo:false,localDemo:false,
    serverClient:{historyDetail:async()=>{reads++;return {attempts,firstCompleted:overrides.firstCompleted}}},
    document:{body:{hasAttribute:k=>k==='data-receipt-tabs'}},butterflies:()=>null,content:{},modal:{},
    receiptPending:()=>false,e:String,showModal:(_,s)=>{html=s},toast:assert.fail,...overrides};
  await vm.runInNewContext(code+'\nserverHistoryModal()',ctx);
  assert.equal(reads,1);
  assert.equal((html.match(/data-server-attempt=/g)||[]).length,attempts.length);
  return html;
}
for(const [status,match] of Object.entries({queued:/Đã nhận bài, đang chờ chấm/,processing:/Đã nhận bài, đang chấm/,needs_review:/chưa có điểm.*giáo viên.*Không nộp lại/,failed:/chấm chưa thành công/,done:/Đã có kết quả/})){
  test(status,async()=>{const html=await history([status]);assert.match(html,match);assert.doesNotMatch(html,/Chưa có lần hoàn thành/);});
}
test('old result and pending receipt',async()=>{
  const s=await history(['done','needs_review'],{firstCompleted:{runNo:1,finishedAt:1},receiptPending:()=>true});
  for(const p of [/Kiểm tra biên nhận/,/Lần hoàn thành đầu: lượt 1/,/chưa có điểm/,/Đã có kết quả/])assert.match(s,p);
});
test('empty is not rejected',async()=>{
  assert.match(await history([]),/chưa hiển thị/);
  assert.match(await history([],{receiptPending:()=>true}),/Kiểm tra biên nhận/);
});
for(const key of ['teacher','localDemo','homeworkDemo','otherLesson']){
  test(key,async()=>assert.match(await history(['needs_review'],key==='otherLesson'?{document:{body:{hasAttribute:()=>false}}}:{[key]:true}),/Chưa có lần hoàn thành.*Cần đối chiếu/));
}
