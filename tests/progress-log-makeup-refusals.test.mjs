import test from 'node:test';
import assert from 'node:assert/strict';
import {outcomes,refreshErrors} from '../progress-log/assignment-outcomes.js';
const choice={classId:'42',sessionNumber:6,portalTarget:{id:'31',startsAt:'2026-12-31 19:00:00'}};
const result=rows=>outcomes([choice],rows,'version',()=>true)[0];
test('Only an explicit rejection for this exact class and slot permits recovery',()=>{
  for(const error of ['MAKEUP_NOT_ALLOWED','MAKEUP_EXPIRED','MAKEUP_ROSTER_UNVERIFIED','ROSTER_SOURCE_UNAVAILABLE',
      'ROSTER_READ_SUPERSEDED','ROSTER_SOURCE_INCOMPLETE','PROGRESS_ROSTER_IDENTITY_CONFLICT']){
    const row={...choice,ok:false,error};
    assert.equal(refreshErrors.has(error),true);
    assert.equal(result([row]),row);
    for(const bad of [[],[row,row],[{...row,delivery:{}}],[{...row,classId:'41'}],[{...row,sessionNumber:7}],
        [{...row,portalTarget:{...row.portalTarget,id:'32'}}],[{...row,error:'DELIVERY_FAILED'}]]){
      assert.equal(result(bad),null);
    }
  }
});
