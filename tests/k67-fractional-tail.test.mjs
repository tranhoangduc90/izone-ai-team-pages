import assert from 'node:assert/strict';
import {awaitingNativeEnd as wait} from '../term-tests/shared/first-frame-preview-recovery-v1-jr1-end80-tail28.mjs';
import {ListeningRecoveryState as State} from '../term-tests/shared/listening-recovery-state-v1.mjs';
const s=new State({durationMs:972000});
const sample=(positionMs, extra={})=>({positionMs,rate:1,seeking:false,paused:false,at:positionMs,...extra});
assert(s.start(sample(0)));
s.sample(sample(971739));
const before=s.snapshot();
for(const [p,end,expected] of [[971999,972048,false],[972000,972048,true],[972034,972048,true],[972048,972048,true],[972049,972048,false],[972000,972000,true],[972000,974000,true],[972000,974001,false],[972000,NaN,false],[972000,971999,false],[972000,Infinity,false]]){
 assert.equal(wait(s,sample(p),972000,end),expected);
}
for(const x of [{paused:true},{seeking:true},{rate:2},{at:0,positionMs:972400}])assert.equal(wait(s,sample(972009,x),972000,972500),false);
assert.deepEqual(before,s.snapshot());
assert.equal(s.phase,'running');
assert(s.canEnd(sample(972048),972048));
s.interrupt('pause');
assert.equal(wait(s,sample(972009),972000,972048),false);
console.log('tail checks passed');
