import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readLegacyMiniReceipt} from '../tools/build-k67-draft-shell.mjs';

for(const section of ['listening','reading']){
  const pending={section,operationId:'id-'+section,answers:['local']};
  const absent={ok:true,persisted:false,receipt:null};
  test(section+' · tra đúng phần, không gửi đáp án',async()=>{
    for(const result of [absent,{ok:true,persisted:true,receipt:{operationId:pending.operationId}}]){
      let reads=0;
      const actual=await readLegacyMiniReceipt(async(route,body)=>{
        assert.equal(route,'status');
        assert.deepEqual(body,{section,operationId:'id-'+section});
        reads++;
        return result;
      },pending);
      assert.equal(actual,result);
      assert.equal(reads,1);
    }
  });
  test(section+' · không coi lỗi hay phản hồi thiếu là chưa nộp',async()=>{
    for(const result of [null,undefined,{}, {persisted:false}, {...absent,ok:1},
      {...absent,persisted:0},{...absent,persisted:'false'}, {...absent,conflict:true},
      {...absent,receipt:{id:'other'}},{...absent,held:{}}]){
      await assert.rejects(readLegacyMiniReceipt(async()=>result,pending),/Chưa xác nhận được biên nhận/);
    }
    await assert.rejects(readLegacyMiniReceipt(async()=>{throw Error('offline');},pending),/offline/);
  });
}
