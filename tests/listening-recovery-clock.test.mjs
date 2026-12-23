import test from 'node:test';
import assert from 'node:assert/strict';
import {listeningSnapshotPosition} from '../listening-practice/recovery-clock.mjs';
const route={clock:'audio-v1',variant:'full'};
const short={...route,variant:'parts34'};
const lesson={readAheadMs:30000};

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
