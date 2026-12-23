import test from 'node:test';
import assert from 'node:assert/strict';
import {outcomes} from '../progress-log/assignment-outcomes.js';
const choices=['11','12','13'].map(classId=>({classId,sessionNumber:2,portalTarget:{id:'slot'+classId,startsAt:'2026-12-23T09:00:00Z'}}));
const [a,b,c]=choices;
const delivery={classId:a.classId,sessionNumber:2,formVersionId:'v',rosterCount:1,publicToken:'token'};
const yes={...a,ok:true,delivery},no={...b,ok:false,error:'ERP_SESSION_NOT_CONFIRMED'};
const check=(rows,version='v',targets=choices)=>outcomes(targets,rows,version,t=>t==='token');
test('partial results are independent of order and gaps',()=>{
  assert.deepEqual(check([no,yes]),[yes,no,null]);
  assert.deepEqual(check([yes,no,no]),[yes,null,null]);
  assert.deepEqual(check([yes,yes,no]),[null,no,null]);
  for(const other of [null,{...c,classId:'34'},{...c,sessionNumber:3}])assert.deepEqual(check([yes,no,other]),[yes,null,null]);
  for(const x of [null,{},undefined])assert.deepEqual(check(x),[null,null,null]);
});
test('unknown is never retryable',()=>{
  for(const delta of [{ok:0},{ok:null},{ok:true},{error:'DELIVERY_FAILED'},{error:'DELIVERY_OPERATION_CONFLICT'},{error:'DELIVERY_READBACK_MISMATCH'},{delivery},{portalTarget:null},
    {portalTarget:{...b.portalTarget,id:'wrong'}},{portalTarget:{...b.portalTarget,startsAt:'later'}}])
    assert.equal(check([{...no,...delta}])[1],null);
  for(const field of ['id','startsAt']){
    const target={...b,portalTarget:{...b.portalTarget,[field]:''}};
    assert.deepEqual(check([{...no,...target}],'v',[target]),[null]);
  }
});
test('receipt is tied to version, link, roster and destination',()=>{
  assert.equal(check([yes],null)[0],yes);
  assert.equal(check([yes],'other')[0],null);
  for(const delta of [{ok:1},{error:'conflict'},{delivery:null},{classId:11},{sessionNumber:3}])
    assert.equal(check([{...yes,...delta}])[0],null);
  for(const delta of [{classId:'12'},{sessionNumber:1},{formVersionId:''},{publicToken:''},{rosterCount:0},{rosterCount:1.1},{rosterCount:'1'}])
    assert.equal(check([{...yes,delivery:{...delivery,...delta}}],null)[0],null);
});
