import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreInput,scoreText,draftSnapshot,reconcileDraft} from '../progress-log/score-draft.js';
import {draftMarker,openDraftRecovery} from '../progress-log/draft-recovery.js';

const config={min:0,max:10,step:1};
const question={itemVersionId:'number',interactionType:'number_score',interactionConfig:config};
const number=correct=>({correct,total:10});
test('Giữ nguyên giá trị đang gõ, kể cả ô trống, hai biên và bước của đề',()=>{
  assert.equal(scoreInput('',config),undefined);
  for(const value of ['0','9','10'])assert.deepEqual(scoreInput(value,config),number(Number(value)));
  for(const value of ['-','-1','11','2.4','8.','3,4','11/10','chưa rõ','1e1','0x1','  ','+3']){
    const local=scoreInput(value,config);
    assert.deepEqual(local,{draftInput:value});
    assert.equal(scoreText(local),value);
  }
  assert.deepEqual(scoreInput('3',{...config,min:1,step:2}),number(3));
  assert.deepEqual(scoreInput('4',{...config,min:1,step:2}),{draftInput:'4'});
});
test('Ô lỗi chỉ ở máy. Các câu khác giữ được và không xóa số 0 máy chủ đã nhận',()=>{
  const raw={number:scoreInput('11',config),text:'mới'};
  for(const base of [{},{number:number(0)},{number:number(10)}]){
    const partial=draftSnapshot([question],raw,base);
    assert.deepEqual(partial,{invalid:['number'],wire:{...base,text:'mới'}});
    assert.equal(raw.number.draftInput,'11');
    assert.deepEqual(draftSnapshot([question],{text:'mới'},base),{invalid:[],wire:{text:'mới'}});
  }
  assert.deepEqual(draftSnapshot([question],{number:{correct:9,total:11}},{}),{wire:{},invalid:['number']});
  assert.deepEqual(draftSnapshot([question],{number:number(9)},{}),{wire:{number:number(9)},invalid:[]});
});
test('Cùng phiên bản và nội dung mới được xác nhận. Chỉ gửi lại khi còn đúng nền',()=>{
  const base={text:'cũ'},pending={revision:4,responses:{text:'mới',number:number(9)}};
  const decide=(draftRevision,draft)=>reconcileDraft(pending,{draftRevision,draft},base);
  assert.equal(decide(4,{number:{total:10,correct:9},text:'mới'}),'accepted');
  assert.equal(decide(3,base),'unwritten');
  for(const [n,draft] of [[3,{}],[4,base],[5,pending.responses],[4,{...pending.responses,text:'khác'}]]){
    assert.equal(decide(n,draft),'conflict');
  }
});
test('Bản giữ trên thiết bị không chứa mã phiên gốc, không trả lời chéo phiên hoặc đề',async t=>{
  const storage=()=>Object.assign(Object.create({
    setItem(k,v){this[k]=v;},getItem(k){return this[k]??null;},removeItem(k){delete this[k];}
  }),{});
  for(const name of ['localStorage','sessionStorage']){
    const before=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value:storage(),configurable:true});
    t.after(()=>{if(before)Object.defineProperty(globalThis,name,before);else delete globalThis[name];});
  }
  const input={key:'bh:class:a',definitionHash:'original',attemptToken:'test-unique-attempt'};
  const first=await openDraftRecovery(input);
  assert.equal(first.marker,await draftMarker(input.attemptToken));
  first.store({revision:1,base:{number:number(0)},responses:{number:{draftInput:'11'}},verifyScore:true});
  assert.ok(!JSON.stringify(localStorage).includes(input.attemptToken));
  assert.equal((await openDraftRecovery(input)).resume().responses.number.draftInput,'11');
  for(const different of [{key:'bh:class:b'},{definitionHash:'different'},{attemptToken:'other'}]){
    assert.equal((await openDraftRecovery({...input,...different})).list().length,0);
  }
  first.remove(first.documentId);
  assert.equal(first.list().length,0);
});
