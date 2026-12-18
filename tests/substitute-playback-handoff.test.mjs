// Chạy hàm thực của từng trình phát, kể cả khi bộ ghi nhật ký gặp lỗi.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import {startOfficialAudio} from '../term-tests/shared/preview-recovery-v3.mjs';
const src=p=>readFileSync(new URL('../term-tests/'+p,import.meta.url),'utf8');
for(const route of ['1-k56','2-k56','1-k67','2-k67']){
 const dir='substitute-test-'+route+'-computer-based/';
 for(const attr of ['bootstrap','prior-bootstrap']){
  const entry=src(dir+'index.html').match(new RegExp('data-'+attr+'="([^"]+)"'))[1];
  const file=src(dir+entry).match(/substitute-shared\/(exam-view-[a-z0-9-]+\.js)/)[1];
  const code=src('substitute-shared/'+file);
  const start=code.slice(code.indexOf('async function startListening()'),code.indexOf("startButton.addEventListener('click',startListening)"));
  const bindings=code.slice(code.indexOf('const {playSample,'),code.indexOf('const contentConfig ='));
  const support=code.match(/const report=protectedBootstrap[^;]+;/)[0];
  for(const order of ['listening-first','reading-first']){
   for(const mode of ['normal','logger-error','async-logger-error','blocked','slow-start']){
    test([route,attr,order,mode].join(' '),async t=>{
     const document=new EventTarget();document.hidden=false;
     const previous=globalThis.document;
     globalThis.document=document;
     t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});
     const audio=Object.assign(new EventTarget(),{currentTime:0,paused:true,readyState:4,pause(){this.paused=true;},
      async play(){
       if(mode==='blocked')throw new DOMException('Thử chặn phát','NotAllowedError');
       this.paused=false;this.currentTime=mode==='slow-start' ? .02 : .2;this.dispatchEvent(new Event('timeupdate'));
      }});
     const observed=[],status={};let opened=false,calls=0;
     const noop=()=>{};
     const owner={examSessionId:'fixture',examOrder:order,listeningReportSupport:{view:{},evidence:{}}};
     const win={TERM_TEST_BOOTSTRAP:owner,SUBSTITUTE_STATE:{blocked:false},
      SUBSTITUTE_EXAM:{async startListeningPhase(){calls++;}},
      SUBSTITUTE_AUDIO_RECOVERY:{cancelSample:noop,startOfficialAudio,report(data){
       if(mode==='async-logger-error')return Promise.reject(Error('Mất nhật ký'));
       if(mode==='logger-error')throw Error('Mất nhật ký');
       observed.push(data.event);
      }}};
     const scope={window:win,protectedBootstrap:owner,performance:{now:()=>6000},lastAudioAdvanceAt:0,lastObservedAudioTime:0,audio,downloadStatus:status,
      listeningForm:{form:{hidden:false,isConnected:true}},startButton:{},ready:true,previewHeard:true,
      startPending:false,listeningClosed:false,examStarted:false,startEpoch:0,phaseStarted:false,
      continuity:false,restoreStudentSelection:()=>true,allowPause:false,previewing:false,
      uiState:{audio:{}},deferredPlayback:null,lastSavedSecond:0,lockStudentSelection:noop,
      setListeningVisible:v=>{opened=v;},submitButton:null,cannotHear:{},updateExamStatus:noop,
      saveUiState:noop,updateStartAvailability:noop};
     await runInNewContext(bindings+'\n(async()=>{'+support+'\n'+start+'\nawait startListening()})()',scope);
     assert.equal(calls,order==='reading-first'?1:0);
     assert.equal(opened,mode!=='blocked',status.textContent);
     if(mode==='slow-start'){
      assert.equal(scope.lastAudioAdvanceAt,6000,'Không được tính thời gian chờ vào khoảng ngừng phát');
      assert.equal(scope.lastObservedAudioTime,.02);
     }
     if(mode==='normal')assert.deepEqual(observed,['initial_play_advanced']);
     if(mode==='blocked'){
      assert.match(status.textContent,/Trình duyệt chưa cho phát/);
      assert.doesNotMatch(status.textContent,/Reading/);
     }
    });
   }
  }
 }
}
