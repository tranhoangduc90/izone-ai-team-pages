import {practiceSubmissionReceipt,practiceSubmitGuard,readPracticeSubmission as resolve} from '../shared/practice-recovery-v1.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
test('submit: accept only a scoped receipt, no blind retry',async()=>{
 const identity={bindingId:'b',studentRef:'s',classCode:'c'},lesson={code:'R',lesson:16};
 const attempt={id:'a',no:1},operation={action:'submit',payload:{operationId:'o',attemptId:'a'}};
 const ack={identity,lesson,attempts:[{...attempt,status:'submitted',submissionId:'ok'}]};
 let live=true,posts=0,reads=0;
 const opts={identity,lesson,attempt,operation,tab:'t',live:()=>live,
   send:async()=>{posts++;return ack},read:async()=>{reads++;return ack}};
 for(const bad of [{attempt:null},{operation:{action:"submit"}},{attempt:{...attempt,no:0}},{attempt:{...attempt,no:1.2}},{attempt:{...attempt,id:''}},
   {operation:null},{operation:{...operation,action:'reset'}},{operation:{...operation,payload:{attemptId:'a'}}},
   {operation:{...operation,payload:{operationId:'o',attemptId:'b'}}},{live:()=>false}]){
   assert.equal(await resolve({...opts,...bad}),undefined);
 }
 assert.equal(posts+reads,0);
 assert.equal(await resolve(opts),ack);
 assert.equal(posts,1);assert.equal(reads,0);
 for(const status of [400,401,403,409,499,500,408,503]){
   const error=Object.assign(Error('network'),{status});
   const arg={...opts,send:async()=>{throw error}};
   if(status>=500||status===408){
     assert.equal(await resolve(arg),ack);
     await assert.rejects(resolve({...arg,read:async()=>{throw Error('state')}}),e=>e===error);
   }else await assert.rejects(resolve(arg),e=>e===error);
 }
 assert.equal(reads,3);
   const denied=Object.assign(Error('denied'),{httpStatus:403});
   await assert.rejects(resolve({...opts,send:async()=>{throw denied}}),e=>e===denied);
   assert.equal(await resolve({...opts,send:async()=>{throw Error('network')}}),ack);
   assert.equal(await resolve({...opts,send:async()=>{throw Object.assign(Error('bad'),{status:399})}}),ack);
 for(const change of [{no:2},{id:'x'},{status:'running'},{submissionId:''}]){
   const other={...ack,attempts:[{...ack.attempts[0],...change}]};
   assert.equal(await resolve({...opts,send:async()=>other,read:async()=>other}),undefined);
 }
 for(const phase of ['send','throw','read','read-error']){
   live=true;reads=0;
   const result=await resolve({...opts,send:async()=>{
     if(phase==='send'){live=false;return ack}
     if(phase==='throw')live=false;
     throw Error('offline');
   },read:async()=>{reads++;live=false;if(phase==='read-error')throw Error('state');return ack}});
   assert.equal(result,undefined);
   assert.equal(reads,Number(phase.startsWith('read')));
 }
});

test('a queued submission survives object renewal but never a change of owner, attempt or lease',()=>{
 const operation={action:'submit'};
 const owner=()=>({changingStudent:false,token:'s',scope:'a',operation,attempt:{no:1,status:'running'},lease:{id:'x'}});
 let now=owner();
 const live=practiceSubmitGuard(operation,()=>now);
 assert.equal(live(),true);
 now.attempt.no=2;assert.equal(live(),false);
 now=owner();assert.equal(live(),true);
 for(const change of [{token:'t'},{scope:'b'},{changingStudent:true},{operation:{...operation}},
   {attempt:null},{attempt:{no:1,status:'submitted'}},{lease:null},{lease:{id:'t'}}]){
   now={...owner(),...change};assert.equal(live(),false);
 }
 for(const attempt of [null,{no:0},{no:1.5},{no:-1}]){
   now={...owner(),attempt};
   assert.equal(practiceSubmitGuard(operation,()=>now)(),false);
 }
 now={...owner(),lease:null};
 assert.equal(practiceSubmitGuard(operation,()=>now)(),true);
});

test('terminal state needs the correct lesson, ordinal and receipt',()=>{
 const identity={bindingId:'b',studentRef:'s',classCode:'c'},lesson={code:'R',lesson:16};
 const valid=(no,changes={})=>practiceSubmissionReceipt(identity,lesson,{id:'a',no},
  {identity,lesson,attempts:[{id:'a',no,status:'submitted',submissionId:'receipt',...changes}]},'tab');
 assert.equal(valid(1),true);
 for(const no of [0,1.5,-1,undefined])assert.equal(valid(no),false);
 for(const changes of [{no:2},{status:'running'},{submissionId:''},{id:'other'}])assert.equal(valid(1,changes),false);
});
