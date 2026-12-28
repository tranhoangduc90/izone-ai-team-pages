import test from 'node:test';
import assert from 'node:assert/strict';
import {receiptBook} from './review-receipt.mjs';

const a='a'.repeat(64), b='b'.repeat(64);
const body={examId:'mock-test-k56-future',classId:'C',studentId:'S',attemptId:'A'};
const r='abcdef01-2345-4000-8000-000000000001', s=r.replace(/1$/,'2');
function setup(){
  const m=new Map(), store={
    getItem:k=>m.has(k)?m.get(k):null,
    setItem:(k,v)=>m.set(k,v),
    removeItem:k=>m.delete(k)
  };
  return {m,store,p:receiptBook(store,a,body)};
}

test('persist only receipt, recover, exact clear',()=>{
  const {m,store,p}=setup();
  assert.equal(p.read(),null);
  assert.equal(p.clear(r),false);
  assert.equal(p.begin(r),true);
  assert.deepEqual([...m],[[JSON.stringify(['mock56-review',a,...Object.values(body)]),r]]);
  const q=receiptBook(store,a,body);
  store.setItem=()=>assert.fail();
  assert.equal(q.begin(r),false);
  assert.equal(q.begin(s),false);
  assert.equal(q.clear(s),false);
  assert.equal(q.read(),r);
  assert.equal(q.clear(r),true);
  assert.equal(p.read(),null);
});

test('scope and key order',()=>{
  const {store,p}=setup();
  p.begin(r);
  assert.equal(receiptBook(store,b,body).read(),null);
  for(const k of Object.keys(body)){
    const q=receiptBook(store,a,{...body,[k]:body[k]+'2'});
    assert.equal(q.read(),null);
    assert.equal(q.clear(r),false);
  }
  const reversed=Object.fromEntries(Object.entries(body).reverse());
  assert.equal(receiptBook(store,a,reversed).read(),r);
});

test('invalid scope',()=>{
  const {store}=setup();
  for(const key of [a.toUpperCase(),a.slice(1),null,[a]])
    assert.throws(()=>receiptBook(store,key,body),TypeError);
  for(const x of [null,[],{...body,score:6},{...body,examId:'term-test-1-k56'}])
    assert.throws(()=>receiptBook(store,a,x),TypeError);
  for(const k of Object.keys(body)){
    const x={...body};delete x[k];
    assert.throws(()=>receiptBook(store,a,x),TypeError);
    for(const v of [null,1,' ',''])
      assert.throws(()=>receiptBook(store,a,{...body,[k]:v}),TypeError);
  }
});

test('reject malformed arguments and corrupt storage',()=>{
  for(const v of [undefined,0,'',r.toUpperCase(),r+'x',r.replace('-4','-1'),r.replace('-8','-7'),[r]]){
    const {store,p}=setup();
    assert.throws(()=>p.begin(v),TypeError);
    assert.throws(()=>p.clear(v),TypeError);
    store.getItem=()=>v;
    assert.throws(p.read,TypeError);
    assert.throws(()=>p.begin(r),TypeError);
    assert.throws(()=>p.clear(r),TypeError);
  }
});

test('storage exceptions propagate',()=>{
  const fail=()=>{throw Error('denied')};
  for(const k of ['getItem','setItem','removeItem']){
    const {store,p}=setup();
    if(k==='removeItem')p.begin(r);
    store[k]=fail;
    assert.throws(()=>k==='removeItem'?p.clear(r):p.begin(r),/denied/);
    if(k==='getItem')assert.throws(p.read,/denied/);
  }
});

test('silent failures and wrong readback',()=>{
  const {store,p,m}=setup();
  store.setItem=()=>{};
  assert.throws(()=>p.begin(r),/Write failed/);
  store.setItem=k=>m.set(k,s);
  assert.throws(()=>p.begin(r),/Write failed/);
  store.removeItem=()=>{};
  assert.throws(()=>p.clear(s),/Removal failed/);
  assert.equal(p.read(),s);
});

test('forced interleaving demonstrates lack of atomic reservation',()=>{
  const {store,p}=setup(), q=receiptBook(store,a,body);
  const write=store.setItem;
  store.setItem=(k,v)=>{store.setItem=write;assert.equal(q.begin(s),true);write(k,v)};
  assert.equal(p.begin(r),true);
  assert.equal(q.read(),r);
});
