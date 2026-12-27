import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const p=readFileSync('reading-skills67/prototype.js','utf8');
const w=readFileSync('reading-skills67/web-client.js','utf8');
const part=(s,a,b)=>{const i=s.indexOf(a);return s.slice(i,s.indexOf(b,i))};
const code=p.slice(0,p.indexOf('const gradeStatusView'))+w.slice(0,w.indexOf('(function'))+part(w,"async function submitReviewed","const command")+'boundary++;return {}; }\n'+part(p,"async function serverGrade","function trackServerAttempt");
for(const when of [1,2])for(const kind of ['confirmed','marker','review','normal','legacy',...(when===1?['early','earlyMarker']:[])]){
 test(when+' '+kind,async()=>{
  const b={dataset:{},disabled:false,isConnected:true};
  const state={status:'draft',answers:{a:'x'}}, content={code:'A',version:'V'};
  let n=0,marker=false,peer=false,ref=null;
  async function flush(){
   if(++n!==when)return;
   marker=kind==='marker'||kind==='earlyMarker';peer=kind==='confirmed'||kind==='early';if(kind==='review')ref={status:'needs_review'};
  }
  const wip={state,content,gradeSending:false,teacher:false,writable:()=>true,useGradeDialog:()=>false,closeModal(){},document:{querySelector:()=>b},
   draftGuidance:()=>null,draftNotice:()=>'',receiptPending:()=>marker,pendingSubmission:()=>marker,waitingReceipt:()=>Object.assign(Error(),{code:'SUBMIT_UNKNOWN'}),pending:null,processing:null,
   serverClient:{flush,peerReceived:kind==='legacy'?undefined:()=>peer,identity:{ownerId:'o',courseId:'c'},runNo:1,revision:2},flush,materialsReceiptView:()=>true,reviewReference:()=>kind.startsWith('early')?{}:ref,startMaterialsNotice:()=>()=>{},
   completed:()=>20,minimumRequired:()=>20,butterflies:()=>false,boundary:0,stopReview(){wip.out='stop'},historyModal(){wip.out='history'},
   receiptControl(msg){wip.hint=msg;wip.out=marker?'marker':peer?'history':'other'},trackServerAttempt(){},toast(){},window:{},updateProgressLabel(){},out:'',reviewContext:()=>({}),stillReviewing:()=>!peer&&!marker,
   checkReviewedDraft:async()=>{wip.out='history';return false}};
  wip.process={env:process.env};vm.runInNewContext(code,wip);
  Object.assign(wip.serverClient,{submit:wip.submit,submitReviewed:wip.submitReviewed});
  let calls=0;const go=wip.submitReviewed;wip.serverClient.submitReviewed=(...args)=>{calls++;return go(...args)};
  await wip.serverGrade();
  if(when===1&&['confirmed','marker','early'].includes(kind))assert.equal(calls,0);
  if(kind==='early')assert.equal(wip.out,'history');
  assert.equal(wip.boundary,['normal','legacy'].includes(kind)?1:0);
  if(kind==='earlyMarker'){assert.equal(wip.out,'marker');assert.equal(wip.hint,undefined);}
  if(kind==='confirmed')assert.equal(wip.out,'history');
  if(kind==='marker')assert.equal(wip.out,'marker');
 });
}
