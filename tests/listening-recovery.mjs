import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {ownedPracticeDraft,practiceReplyMatches,practiceSubmitGuard,readPracticeSubmission,rememberPracticeRejection,rejectedPracticeReview,practiceRecovery,observePracticeDraft,savePracticeDraft,retryPracticeDraft,showPracticeComparison,refreshPracticeConnection,deferPracticeResume,practicePauseGuard,reviewPracticeResume} from '../shared/practice-recovery-v1.mjs';
const source=fs.readFileSync(new URL('../listening-practice/app.js',import.meta.url),'utf8');
const section=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
// Chạy hàm UI thật, API giả chỉ tại biên mạng. Bảo vệ lượt hiện có khi người dùng bấm Tiếp tục.
function harness(error,routesAvailable=false){
 const requests=[],session=new Map(),local=new Map(),a={id:'attempt-1',no:1,status:'paused',sequence:1},context=vm.createContext({sessionToken:'demo',changingStudent:false,LESSON:{lesson:8,code:'synthetic-eight'},ownedPracticeDraft,practiceReplyMatches,practiceSubmitGuard,readPracticeSubmission,rememberPracticeRejection,rejectedPracticeReview,practiceRecovery,observePracticeDraft,savePracticeDraft,
  cacheKey:()=>'draft',routesAvailable,navigator:{onLine:true},identity:{bindingId:'binding-1'},TAB:'tab-1',lease:{id:'lease-1'},current:()=>a,
  persist(){return true;},stopLocal(){},notify(){},showActivity:()=>()=>{},clearTimeout(){},crypto:{randomUUID:()=> 'operation-1'},serial:fn=>fn(),
  sessionStorage:{setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)},localStorage:{get length(){return local.size},key:i=>[...local.keys()][i],getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},
  begin(){throw new Error('Unexpected begin');},request:async(path,body)=>{requests.push({path,body});throw error;}
 });
 const helper=source.includes('function clearPendingOperation(')?section('function clearPendingOperation(','async function perform('):'';
 vm.runInContext('let busy=false,activating=false,pendingOperation=null,debounce,lastTick=0,lastPulse=0;\n'+helper+section('async function perform(', 'function stopAudio(')+'\n'+section('function resume(){','function pause('),context);
 return{context,requests,session};
}
for(const available of [false,true]){
test('HTTP 400 từ chối Reset được xóa, Tiếp tục gửi Resume và giữ lượt hiện tại / routes='+available,async()=>{
 const h=harness(Object.assign(new Error('Vị trí không hợp lệ'),{code:'AUDIO_POSITION_INVALID',httpStatus:400}),available);
 await vm.runInContext("perform('reset',{attemptId:'attempt-1'})",h.context);assert.equal(h.session.size,0);
 vm.runInContext('resume()',h.context);await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(h.requests.map(r=>r.path),['/reset','/resume']);
});
test('Tiếp tục không tự phát lại Reset cũ còn lưu trong phiên của học viên / routes='+available,async()=>{
 const h=harness(Object.assign(new Error('offline'),{code:'NETWORK'}),available);
 await vm.runInContext("perform('reset',{attemptId:'attempt-1'})",h.context);assert.equal(h.session.size,1);
 vm.runInContext('resume()',h.context);await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(h.requests.map(r=>r.path),['/reset','/resume']);
});
}
test('Nộp gặp timeout vẫn giữ mã thao tác để đối chiếu/chống nộp trùng',async()=>{
 const h=harness(Object.assign(new Error('timeout'),{code:'NETWORK'}));
 await vm.runInContext("perform('submit',{attemptId:'attempt-1',lease:{id:'lease-1'},snapshot:{sequence:5,answers:{3:'demo'}}})",h.context);assert.equal(h.session.size,1);
 const original=structuredClone(h.requests[0].body);
 Object.assign(h.context,{reviewPracticeResume,route:'resume',modal:{open:false},openModal(){throw Error('Unexpected choice');},snapshotFrom:a=>a});
 Object.assign(h.context.identity,{studentRef:'student',classCode:'demo'});
 Object.assign(h.context.LESSON,{code:'synthetic-8'});
 let complete=false;
 Object.assign(h.context.current(),{answers:{3:'demo'},leaseId:'lease-1'});
 const send=h.context.request;
 h.context.request=async(path,body)=>{
  if(path!=='/state')return send(path,body);
  h.requests.push({path});
  return {identity:{...h.context.identity},...(complete?{lesson:{...h.context.LESSON}}:{}),attempts:[{...h.context.current()}]};
 };
 vm.runInContext('resume()',h.context);await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(h.requests.map(r=>r.path),['/submit','/state','/state']);assert.equal(h.session.size,1);
 complete=true;
 vm.runInContext('resume()',h.context);await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(h.requests.map(r=>r.path),['/submit','/state','/state','/state','/submit','/state']);assert.equal(h.requests[0].body.operationId,h.requests[4].body.operationId);
 assert.deepEqual(structuredClone(h.requests[4].body),original);
});

test('Rời màn khi đang chờ kích hoạt audio vẫn cho Tiếp tục đúng lượt và giữ nháp',()=>{
 const a={id:'attempt-1',status:'running',owner:'tab-1',remainingMs:550000,answers:{21:'B'},notes:'nháp đang nghe'},buttons=[{disabled:true},{disabled:true}],requests=[];
 const context=vm.createContext({changingStudent:false,LESSON:{lesson:8,code:'synthetic-eight'},ownedPracticeDraft,practiceReplyMatches,practiceSubmitGuard,readPracticeSubmission,rememberPracticeRejection,rejectedPracticeReview,practiceRecovery,observePracticeDraft,savePracticeDraft,practicePauseGuard,identity:{bindingId:'b',studentRef:'s'},current:()=>a,TAB:'tab-1',navigator:{onLine:true},document:{querySelectorAll:()=>buttons},isOnline:()=>true,
  consumeTime(){},stopAudio(){},observeListeningAudio(){},journalPauseReason:r=>r,rememberScroll(){},persist(){return true;},snapshot:()=>({answers:a.answers,notes:a.notes}),clearTimeout(){},closeModal(){},serial(){},navigate(){},
  perform:(action,input)=>requests.push({action,input}),sessionStorage:{getItem:()=>null},localStorage:{getItem:()=>null},cacheKey:()=> 'fixture-cache',identity:{bindingId:'binding-1'}});
 vm.runInContext('let activating=true,lease={id:"lease-1"},lastTick=0,debounce,saveError=false,pendingOperation=null;\n'+section('function setActivating(','async function sendPulse(')+'\n'+section('function resume(){','function pause(')+'\n'+section('function pause(','function finish('),context);
 vm.runInContext("pause('leave',false);resume();",context);
 assert.equal(vm.runInContext('activating',context),false);assert.equal(a.status,'paused');assert.equal(a.pauseReason,'leave');
 assert.equal(requests.length,1);assert.equal(requests[0].action,'resume');assert.equal(requests[0].input.attemptId,a.id);
 assert.equal(a.remainingMs,550000);assert.deepEqual(a.answers,{21:'B'});assert.equal(a.notes,'nháp đang nghe');assert.ok(buttons.every(b=>!b.disabled));
});


test('Nháp 201 mục giữ bản sao đầy đủ và chỉ gửi phần tô sáng đã chọn cùng 29 câu',async()=>{
 const annotations=Array.from({length:201},(_,i)=>({id:String(i),quote:'fixture '+i}));
 const answers=Object.fromEntries(Array.from({length:29},(_,i)=>[i+1,String(i)]));
 const proof={id:'lease-1'},a={id:'attempt-1',leaseId:proof.id,no:1,sequence:5};
 const original={attemptId:a.id,lease:proof,snapshot:{sequence:6,answers,annotations,audioPosition:17.5}};
 const copy=new Map([['draft',JSON.stringify(original)]]),requests=[];
 const notice={},confirmButton={},checkboxList={addEventListener(){}};
 let confirm;
 const context=vm.createContext({changingStudent:false,identity:{bindingId:'demo',studentRef:'student',classCode:'C'},LESSON:{lesson:8,code:'synthetic-eight'},ownedPracticeDraft,practiceReplyMatches,practiceSubmitGuard,readPracticeSubmission,rememberPracticeRejection,rejectedPracticeReview,practiceRecovery,observePracticeDraft,savePracticeDraft,navigator:{onLine:true},current:()=>a,TAB:'tab-1',TextEncoder,
  localStorage:{getItem:key=>copy.get(key),setItem:(key,value)=>copy.set(key,value)},cacheKey:()=> 'draft',
  modal:{querySelector(selector){return selector==='ol'?checkboxList:selector==='[data-recovery-status]'?notice:confirmButton;},
   querySelectorAll(){return annotations.slice(0,200).map((_,i)=>({value:String(i)}));}},
  openModal(title,body,label,action){assert.match(body,/201|fixture 200/);confirm=action;},escape:String,
  perform:(action,input)=>requests.push({action,input}),notify(message){throw new Error(message);}
 });
 vm.runInContext("let pendingOperation=null,annotationLimit=200;const MAX_DRAFT_BYTES=512*1024;const jsonBytes=value=>new TextEncoder().encode(JSON.stringify(value)).length;const annotationBackupKey=()=> 'backup';"+section('function resume(){','function pause('),context);
 vm.runInContext('resume()',context);
 assert.deepEqual(requests,[]);
 assert.equal(confirmButton.disabled,false);
 confirm();
 assert.deepEqual(JSON.parse(copy.get('backup')),original);
 assert.equal(requests.length,1);
 assert.equal(requests[0].action,'resume');
 assert.equal(requests[0].input.attemptId,a.id);
 assert.equal(requests[0].input.recovery.snapshot.annotations.length,200);
 assert.deepEqual(JSON.parse(JSON.stringify(requests[0].input.recovery.snapshot.answers)),answers);
 assert.equal(requests[0].input.recovery.snapshot.audioPosition,17.5);
});

test('persist, pulse and read-ahead use the same side of the boundary',async()=>{
 const {listeningSnapshotPosition}=await import('../listening-practice/recovery-clock.mjs');
 const a={id:'attempt',route:{clock:'audio-v1',variant:'parts34'},sequence:1,
          phase:'listening',remainingMs:80000,answers:{},annotations:[{note:'keep'}]};
 const local=new Map();
 const context=vm.createContext({practiceRecovery,observePracticeDraft,savePracticeDraft,current:()=>a,cacheKey:()=>'draft',listeningSnapshotPosition,
   identity:{bindingId:'demo',studentRef:'student',classCode:'C'},TAB:'tab',localStorage:{getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v)},activeMs:29999.6,pendingOperation:null,
   lease:{id:'lease'},LESSON:{readAheadMs:30000},performance:{now:()=>100}});
 vm.runInContext(section('const inReadAhead=', 'const attemptTotal=')+
   section('function snapshot()', 'function showStorageError()')+
   'this.locked=()=>inReadAhead(current());',context);
 for(const [raw,expected,locked] of [[29.9994,29.9994,true],[29.9996,29.999,true],[30,30,false],[30.0002,30.0002,false]]){
   a.audioPosition=raw;
   assert.equal(context.persist(false),true);
   const saved=JSON.parse(local.get('draft')).snapshot;
   assert.equal(saved.audioPosition,expected);
   assert.equal(context.snapshot().audioPosition,expected);
   assert.deepEqual(saved.annotations,a.annotations);
   assert.equal(a.audioPosition,raw);
   assert.equal(context.locked(),locked);
   assert.equal(Math.round(saved.audioPosition*1000)<30000,locked);
 }
});

test('missing optional clock file does not block the existing student or teacher startup',async()=>{
 const prelude=section('const [{renderGradingStatus}', 'const {expandPracticePulseAck}');
 const warnings=[];
 const load=async path=>{
   if(path.includes('recovery-clock.mjs'))throw Error('asset unavailable');
   if(path.includes('grading-status.mjs'))return {renderGradingStatus:()=>42};
   if(path==='../shared/practice-recovery-v1.mjs?v=27&k67=2612q&receipt=2712b')return {ownedPracticeDraft,practiceReplyMatches,practiceSubmitGuard,readPracticeSubmission,rememberPracticeRejection,rejectedPracticeReview,practiceRecovery,observePracticeDraft,savePracticeDraft,retryPracticeDraft,showPracticeComparison,refreshPracticeConnection,deferPracticeResume,practicePauseGuard,reviewPracticeResume};
   throw Error('unexpected asset');
 };
 const code=prelude.replaceAll('import(', 'load(');
 const state=await vm.runInNewContext('(async()=>{'+code+
  'return [renderGradingStatus(),listeningSnapshotPosition({audioPosition:1.23456}),listeningSnapshotPosition({})]})()',
  {load,console:{warn:msg=>warnings.push(msg)}});
 assert.deepEqual(Array.from(state),[42,1.23456,0]);
 assert.deepEqual(warnings,['LISTENING_CLOCK_UNAVAILABLE']);
});
