import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceRecovery, restorePracticeView} from '../shared/practice-recovery-v1.mjs';

const attempt = Object.freeze({id:'attempt', leaseId:'a', sequence:3});
const local = Object.freeze({attemptId:'attempt', lease:Object.freeze({id:'a',token:'synthetic'}),
  snapshot:Object.freeze({sequence:3, answers:{21:'demo'}, notes:'keep',activeMs:5}),
  pendingOperation:{action:'pause'},remainingMs:5000});

test('only the same attempt and lease may offer recovery', () => {
  for (const a of [null,{}, {...attempt,id:'other'}, {...attempt,leaseId:'b'}]) {
    assert.equal(practiceRecovery(a,local),null);
  }
  for (const value of [null,{}, {...local,lease:null},{...local,snapshot:null}]) {
    assert.equal(practiceRecovery(attempt,value),null);
  }
  for (const empty of [null,undefined,'']) {
    assert.equal(practiceRecovery({...attempt,id:empty},{...local,attemptId:empty}),null);
    assert.equal(practiceRecovery({...attempt,leaseId:empty},{...local,lease:{id:empty}}),null);
  }
});

test('do not coerce sequence values or roll back a newer server snapshot', () => {
  for (const sequence of [-1, 3.5, '3', Infinity, NaN, null, undefined, 2**53]) {
    assert.equal(practiceRecovery({...attempt,sequence},local),null);
    assert.equal(practiceRecovery(attempt,{...local,snapshot:{sequence}}),null);
  }
  assert.equal(practiceRecovery(attempt,{...local,snapshot:{sequence:2}}),null);
  assert.equal(practiceRecovery({...attempt,sequence:-1},{...local,snapshot:{sequence:-1}}),null);
});

test('keep exact snapshots, including Notes and Listening fields, with no pending operations', () => {
  for (const [server,sequence] of [[0,0],[3,3],[3,4]]) {
    for(const fields of [{},{phase:'review',audioPosition:880090}]){
      const snapshot=Object.freeze({...local.snapshot,...fields,sequence});
      const result=practiceRecovery({...attempt,sequence:server},{...local,snapshot});
      assert.deepEqual(result,{lease:local.lease,snapshot});
      assert.equal(result.snapshot,snapshot);
    }
  }
});

const reading = a => ({answers:a.answers, notes:a.notes, sequence:a.sequence});
const listening = a => ({...reading(a), audioPosition:a.audioPosition, phase:a.phase});
const stored = Object.freeze({...local.snapshot, sequence:4, audioPosition:2, phase:'listening',
  id:'other', leaseId:'other', owner:'other', draft:{}, route:{}, status:'submitted', remainingMs:90000});
const server = Object.freeze({...attempt, draft:{sequence:3}, status:'paused', route:{variant:'full'},
  remainingMs:60000, notes:'old', answers:{}, owner:null});

test('only fields in the product view may replace server values', () => {
  for (const view of [reading,listening]) {
    const a={...server};
    const recovery=practiceRecovery(a,{...local,snapshot:stored});
    restorePracticeView(a,recovery,43000,view);
    assert.deepEqual(a,{...server,...view(stored),remainingMs:43000});
    assert.equal(a.draft,server.draft);
  }
});
test('partial legacy drafts keep missing fields, explicit empty text and zero time survive', () => {
  const a={...server};
  restorePracticeView(a,{snapshot:{notes:'',sequence:3}},0,reading);
  assert.deepEqual(a,{...server,notes:'',remainingMs:0});
});
test('a cached timer cannot increase server time or poison it with invalid data', () => {
  for(const value of [undefined,null,-1,'4',NaN,Infinity,60001]) {
    const a={...server};
    restorePracticeView(a,{snapshot:{}},value,reading);
    assert.deepEqual(a,server);
  }
});
