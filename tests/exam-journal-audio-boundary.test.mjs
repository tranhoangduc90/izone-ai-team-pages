// A real Chromium timeupdate can arrive before its trusted ended signal.
// Reproduce the observed order independently of the exam timer and network.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bindListeningRecovery} from '../term-tests/shared/first-frame-preview-recovery-v1-jr1.mjs';

function tail(t) {
  const abort = new AbortController();
  t.after(()=>abort.abort());
  const document=Object.assign(new EventTarget(),{visibilityState:'visible'});
  const audio=Object.assign(new EventTarget(),{
    currentTime:0.017,duration:13,playbackRate:1,seeking:false,paused:false,ended:false,
    pause(){this.paused=true;}
  });
  let time=17,alive=true;
  const history=[];
  const player=bindListeningRecovery({audio,document,active:()=>alive,durationMs:13000,
    clock:{now:()=>time},signal:abort.signal,render(){},save(){},
    command:(_action,_why,fn)=>fn(),emit:(action,data)=>history.push([action,data])});
  const tick=(ms,seconds,event='timeupdate')=>{
    time=ms;audio.currentTime=seconds;audio.dispatchEvent(new Event(event));
  };
  tick(17,.017,'playing');
  tick(12744,12.744);
  assert.equal(player.state.phase,'running');
  return {player,audio,history,tick,abort,leave:()=>{alive=false;}};
}

test('K56 và K67 · chờ tín hiệu hết tệp thực khi timeupdate đi trước 17 ms',t=>{
  const {player,audio,history,tick}=tail(t);
  tick(13000,13);
  assert.equal(audio.paused,false);
  assert.equal(player.state.phase,'running');
  assert.equal(player.state.positionMs,12744);
  assert.equal(player.acceptEnd({isTrusted:true}),false);
  tick(13017,13);
  audio.ended=audio.paused=true;
  assert.equal(player.acceptEnd({isTrusted:false}),false);
  assert.equal(player.acceptEnd({isTrusted:true}),true);
  assert.equal(player.state.phase,'ended');
  assert.equal(player.acceptEnd({isTrusted:true}),false);
  assert.ok(!history.some(([action])=>action==='listening_recovery_interrupted'));
});
for(const [label,changes,reason] of [
  ['tua',{seeking:true},'unexpected_seek'],
  ['đổi tốc độ',{playbackRate:2},'unexpected_rate'],
  ['tệp sai độ dài',{duration:17},'unexpected_position'],
  ['dừng sớm',{paused:true},'pause']
]){
  test('Vẫn phát hiện '+label+' ở mẫu cuối',t=>{
    const {player,audio,tick}=tail(t);
    Object.assign(audio,changes);
    tick(13000,13);
    if(changes.paused)player.interrupt('pause');
    assert.equal(player.state.phase,'paused');
    assert.equal(player.state.interruption.reason,reason);
    audio.ended=true;
    assert.equal(player.acceptEnd({isTrusted:true}),false);
  });
}
test('Không cập nhật checkpoint của người cũ khi đã chuyển lượt',t=>{
  const {player,audio,tick,leave}=tail(t);
  leave();
  tick(13000,13);
  assert.equal(player.state.positionMs,12744);
  assert.equal(audio.paused,false);
});

test('Đổi lượt phải giải phóng bộ đếm kể cả lúc đang chờ khung âm thanh đầu tiên',t=>{
  const scheduled = new Set();
  const install=globalThis.setInterval, clear=globalThis.clearInterval;
  globalThis.setInterval=(fn,ms)=>{const task={fn,ms};scheduled.add(task);return task;};
  globalThis.clearInterval=task=>scheduled.delete(task);
  try{
    const {abort}=tail(t);
    assert.equal(scheduled.size,1);
    abort.abort();
    assert.equal(scheduled.size,0);
    const beforePlay=new AbortController();
    const audio=Object.assign(new EventTarget(),{currentTime:0,duration:13,playbackRate:1,seeking:false,paused:false,ended:false});
    bindListeningRecovery({audio,active:()=>true,document:new EventTarget(),signal:beforePlay.signal,durationMs:13000});
    audio.dispatchEvent(new Event('playing'));
    assert.equal(scheduled.size,2);
    beforePlay.abort();
    assert.equal(scheduled.size,0);
  } finally {
    globalThis.setInterval=install;
    globalThis.clearInterval=clear;
  }
});
