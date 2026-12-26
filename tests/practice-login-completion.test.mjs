import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

for(const skill of ['reading','listening']){
 const src=readFileSync(new URL('../'+skill+'-practice/app.js',import.meta.url),'utf8');
 const fn=src.slice(src.indexOf('async function loginSelected(')).split('\n}')[0]+'\n}';
 const login=Function('env','with(env){return ('+fn.replace(/await import\([^)]+\)/,'env')+')}');
 for(const scenario of ['later login','class changed','auto class','student changed','automatic','current']){
  for(const result of ['ok','missing','failure']){
   test([skill,scenario,result].join(' '),async()=>{
    const seen=[];
    let student='A',valid=true;
    const form={isConnected:true,querySelector:s=>({value:s==='#student-select'?student:'room'})};
    const env={document:{querySelector:()=>form},sharedEntry:false,rosterGeneration:2,entryInfo:null,
     entryToken:'entry',sessionToken:'',sessionStorage:{setItem(){}},CODE:'lesson',LESSON:{code:'lesson'},
     accountTicket:async()=>true,request:async()=>({token:'tokenA',identity:{studentRef:'A',classCode:'room'}}),
     apply(){},recoverLocal(){},notify:()=>seen.push('notice'),navigate:h=>seen.push(h),current:()=>({status:'running'}),
     courseIdentity:{isCurrent:()=>valid,prepare(){},automaticContext(){},pin(){},async commit(){
      if(scenario==='later login')env.sessionToken='tokenB';
      if(scenario==='class changed'||scenario==='auto class')env.rosterGeneration++;
      if(scenario==='student changed')student='B';
      if(scenario==='automatic')valid=false;
      if(result==='failure')throw Error('offline');
      return {status:result};
     }}};
    const done=await login(env)('A','room',{selection:scenario==='automatic'||scenario==='auto class'?{}:null});
    if(['automatic','current'].includes(scenario)){
     assert.notEqual(done,false);
     assert.deepEqual(seen,result==='ok'?['resume']:['notice','resume']);
    }else{
     assert.equal(done,false);
     assert.deepEqual(seen,[]);
    }
   });
  }
 }
}
