import test from 'node:test';
import assert from 'node:assert/strict';
import {createReleaseUpdater} from '../progress-log/release-updater.js';

const version='1111111111111111',next='2222222222222222';
for(const change of ['draft','hidden','stop','target','rollback','automatic','manual','double']){
 test('Recheck update after route digest: '+change,{timeout:2000},async t=>{
  const entered=Promise.withResolvers(),resume=Promise.withResolvers(),moves=[];
  let safe=true,visible=true,auto=change==='automatic',offered=next;
  const updater=createReleaseUpdater({
   version,readVersion:async()=>offered,visible:()=>visible,
   canApply:()=>safe,canAutoApply:()=>auto,
   navigate:async (v,allowed)=>{
    entered.resolve();
    await resume.promise;
    if(!allowed())return false;
    moves.push(v);
   }
  });
  t.after(()=>updater.stop());
  let running=updater.check();
  if(!auto){await running;running=updater.apply();}
  await entered.promise;
  if(change==='draft')safe=false;
  if(change==='hidden')visible=false;
  if(change==='stop')updater.stop();
  if(change==='automatic')auto=false;
  if(change==='target'||change==='rollback'){
   offered=change==='target'?'3333333333333333':version;
   await updater.check();
  }
  if(change==='double')assert.equal(await updater.apply(),false);
  resume.resolve();
  const result=await running;
  const success=change==='manual'||change==='double';
  if(change!=='automatic')assert.equal(result,success);
  assert.deepEqual(moves,success?[next]:[]);
  if(change==='draft'||change==='target'){
   safe=true;
   assert.equal(await updater.apply(),true);
   assert.deepEqual(moves,[offered]);
  }
 });
}
