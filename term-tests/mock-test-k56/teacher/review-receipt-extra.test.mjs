import test from 'node:test';
import assert from 'node:assert/strict';
import {receiptBook} from './review-receipt.mjs';

const key='a'.repeat(64);
const body={examId:'mock-test-k56-a',classId:'C',studentId:'S',attemptId:'A'};
const uuid='abcdef01-2345-4000-8000-000000000001';
const invalid=(fn,message)=>assert.throws(fn,{name:'TypeError',message});

test('account boundaries and exact own fields',()=>{
  for(const k of ['x'+key,key+'x',key+'a'])
    invalid(()=>receiptBook({},k,body),'Invalid scope');
  for(const b of [
    Object.assign(Object.create(null),body),
    Object.assign(Object.create({}),body),
    {examId:body.examId,classId:'C',studentId:'S',extra:'A'}
  ]) invalid(()=>receiptBook({},key,b),'Invalid scope');
});

test('exam boundaries and primitive IDs',()=>{
  for(const examId of ['x'+body.examId,body.examId+'!','mock-test-k56-'+'a'.repeat(33)])
    invalid(()=>receiptBook({},key,{...body,examId}),'Invalid ID');
  for(const studentId of [7,new String('S')])
    invalid(()=>receiptBook({},key,{...body,studentId}),'Invalid ID');
});

test('reject malformed receipt before any storage access',()=>{
  const calls=[];
  const book=receiptBook({
    getItem(){calls.push('read');return null},
    setItem(){calls.push('write')},
    removeItem(){calls.push('remove')}
  },key,body);
  for(const value of ['x'+uuid,uuid+'x',null,undefined,0,'']){
    invalid(()=>book.begin(value),'Invalid receipt');
    invalid(()=>book.clear(value),'Invalid receipt');
  }
  assert.deepEqual(calls,[]);
});
