import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readWritingReceipt} from '../tools/build-k67-draft-shell.mjs';

const owner={slug:'term-test-1',classCode:'CLASS',studentRef:'A',attemptToken:'T',examSessionToken:'E'};
const stamp='2026-12-26T00:00:00.000Z';
const full={ok:true,attemptToken:'T',examSessionToken:'E',completedAt:stamp,writingSubmittedAt:stamp};
for(const slug of ['term-test-1','term-test-2']){
  for(const received of [true,false])test(slug+' · đối chiếu lượt '+received,async()=>{
    let reads=0;
    assert.equal(await readWritingReceipt(async(url,options)=>{
      reads++;
      assert.equal(url,'/api/term-tests/'+slug+'/session/resume-attempt');
      assert.equal(options.method,'POST');
      assert.equal(options.headers['Content-Type'],'application/json');
      assert.deepEqual(JSON.parse(options.body),{classCode:'CLASS',studentRef:'A',attemptToken:'T'});
      return {...full,writingSubmittedAt:received?stamp:null};
    },{...owner,slug},()=>true),received);
    assert.equal(reads,1);
  });
}
for(const [key,values] of Object.entries({studentRef:['B'],classCode:['C'],testSlug:['X'],ok:[false,1,undefined],attemptToken:['X',undefined],
  examSessionToken:['X',undefined],completedAt:[null,'2026','2026-12-26T?',undefined],
  writingSubmittedAt:['2026-02-31T00:00:00Z','2026','',false,0,undefined,'2026-12-26T?']})){
  for(const value of values)test('Chưa rõ · '+key+' '+String(value),async()=>{
    await assert.rejects(readWritingReceipt(async()=>({...full,[key]:value}),owner,()=>true),/Chưa xác nhận được trạng thái nộp Writing/);
  });
}
test('Đổi phiên trong lúc đọc và mất mạng',async()=>{
  let active=true;
  await assert.rejects(readWritingReceipt(async()=>{active=false;return full;},owner,()=>active),/Chưa xác nhận/);
  await assert.rejects(readWritingReceipt(async()=>{throw Error('offline');},owner,()=>true),/offline/);
});

test('Đọc thời điểm tròn giây và lượt cũ không có mã phiên',async()=>{
  assert.equal(await readWritingReceipt(async()=>({...full,studentRef:'A',classCode:'CLASS',testSlug:owner.slug,
    writingSubmittedAt:'2026-12-26T00:00:00Z',examSessionToken:null}),{...owner,examSessionToken:''},()=>true),true);
});

test('Không có biên nhận hoặc định dạng ngày không thuộc hợp đồng',async()=>{
  for(const result of [null,undefined,{...full,writingSubmittedAt:[stamp]},
    {...full,writingSubmittedAt:'+002026-12-26T00:00:00.000Z'}]){
    await assert.rejects(readWritingReceipt(async()=>result,owner,()=>true),/Chưa xác nhận/);
  }
});
