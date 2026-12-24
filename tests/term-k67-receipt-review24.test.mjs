import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
for(const i of [1,2]){
 const src=readFileSync(new URL('../term-tests/shared/app-term'+i+'-k67-preview-recovery-v3-jr1-review24.js',import.meta.url),'utf8');
 new vm.Script(src);
 const start=src.indexOf('async function apiRequest(');
 const end=src.indexOf('if (options.method === \'POST\' && activeMiniOffline())',start);
 assert.ok(start>0 && end>start);
 const run=(official,miniJourney)=>new Function('officialTerm'+i+'Identity','miniJourney','rawApiRequest','testConfig',src.slice(start,end)+'return "other"; } return apiRequest;')(()=>official,miniJourney, (p,o)=>[p,JSON.parse(o.body)],{slug:'term-test-'+i});
 const options={method:'POST',body:JSON.stringify({attemptToken:'initial-session'})};
 const result='/api/term-tests/result';
 for (const suffix of ['','/review','/explanations']){
  const path=result+suffix;
  test('Term '+i+path+' binds final receipt or retains official identity',async()=>{
   const identity={studentRef:'person',classCode:'test'};
   const first=run(null,{resultToken:()=> 'attempt-A'});
   assert.deepEqual(await first(path,options),[path,{attemptToken:'attempt-A'}]);
   assert.deepEqual(await run(null,{resultToken:()=> 'attempt-B'})(path,options),[path,{attemptToken:'attempt-B'}]);
   await assert.rejects(run(null,{resultToken:()=>null})(path,options),/Bài vẫn lưu trên máy/);
   assert.deepEqual(await run(identity,{resultToken:()=>{throw Error('unexpected')}})(path,options),[path,{['officialTerm'+i]:identity}]);
   assert.equal(await first(path,{...options,method:'GET'}),'other');
   assert.equal(await run(null,null)(path,options),'other');
  });
 }
 test('Term '+i+' keeps other operations out',async()=>{
  const api=run(null,{resultToken:()=>{throw Error('unexpected')}});
  for(const path of [result+'/review/other',result+'/stream','/api/term-tests/writing','/api/term-tests/resultx',''])assert.equal(await api(path,options),'other');
 });
}
