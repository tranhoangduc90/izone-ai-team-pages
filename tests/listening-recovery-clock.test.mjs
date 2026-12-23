import test from 'node:test';
import assert from 'node:assert/strict';
import {alignListeningClock,listeningSnapshotPosition} from '../listening-practice/recovery-clock.mjs';
const snapshot=Object.freeze({phase:'listening',sequence:2,audioPosition:1.23456,activeMs:1234,
  answers:{one:'A',two:'B'},annotations:[{note:'a'},{note:'b'}]});
const draft=Object.freeze({...snapshot,activeMs:1235,audioPosition:1.235,answers:{two:'B',one:'A'}});
const route={clock:'audio-v1',variant:'full'};
const short={...route,variant:'parts34'};
const lesson={readAheadMs:30000};
const base=Object.freeze({draft,route});
function run(attempt=base, change={}, meta, expected) {
  const input=Object.freeze({lease:{id:'a'},snapshot:Object.freeze({...snapshot,...change})});
  const result=alignListeningClock(attempt,input,meta);
  if(expected===undefined)assert.equal(result,input);
  else {
    assert.notStrictEqual(result,input);
    assert.deepEqual(result,{...input,snapshot:{...input.snapshot,audioPosition:expected}});
  }
}
test('Full and short keep lease, sequence, active time and classroom content',()=>{
 run(base,{},undefined,1.235);
 run({...base,route:short},{},lesson,1.235);
 run({...base,draft:{...draft,audioPosition:1.234}},{audioPosition:1.2344},undefined,1.234);
});
test('Read ahead cannot be completed by rounding',()=>{
 const a={route:short,draft:{...draft,audioPosition:30}};
 run(a,{audioPosition:29.9996},lesson);
 run(a,{audioPosition:30},lesson,30);
 run({...base,draft:{...draft,audioPosition:0}},{audioPosition:0});
 run(a,{audioPosition:30.0001},lesson,30);
 run({...base,route:short});
 run({...base,route:short},{},{readAheadMs:0});
 run(base,{},lesson);
 run({...base,route:{...route,variant:'unknown'}});
});
test('Keep genuine conflicts, unverified clocks and different playback positions unchanged',()=>{
 for(const patch of [{route:null},{route:{...route,clock:'other'}},{draft:null},{progressRecovery:{}},
   {draft:{...draft,phase:'review'}},{draft:{...draft,sequence:1}},{draft:{...draft,audioPosition:1.4}}])
   run({...base,...patch});
 for(const change of [{phase:'review'},{notes:'changed'},{answers:{one:'A',two:'C'}},
   {annotations:[...snapshot.annotations].reverse()},{audioPosition:'1.23456'},{audioPosition:1.23449}])run(base,change);
 run({...base,draft:{...draft,audioPosition:0}},{audioPosition:-0.0001});
});

test('only the final fractional millisecond of short read-ahead is bounded',()=>{
 const at=(audioPosition,meta=lesson,way=short,phase='listening')=>
   listeningSnapshotPosition(Object.freeze({audioPosition,route:way,phase}),meta);
 assert.equal(at(29.9996),29.999);
 assert.equal(at(29.9995),29.999);
 assert.equal(at(29.99949),29.99949);
 assert.equal(at(30),30);
 assert.equal(at(30.0001),30.0001);
 assert.equal(at(undefined),0);
 assert.equal(at(29.9996,null),29.9996);
 assert.equal(at(29.9996,lesson,null),29.9996);
 assert.equal(at(29.9996,lesson,route),29.9996);
 assert.equal(at(29.9996,lesson,{...short,clock:'other'}),29.9996);
 assert.equal(at(29.9996,lesson,short,'review'),29.9996);
 assert.equal(at(14.9999,{readAheadMs:15000}),14.999);
});

test('an invalid negative offset cannot become an earlier saved time without a gate',()=>{
 for(const readAheadMs of [0,-1]){
   const audioPosition=(readAheadMs-0.1)/1000;
   const attempt={audioPosition,route:short,phase:'listening'};
   assert.equal(listeningSnapshotPosition(attempt,{readAheadMs}),audioPosition);
 }
});
