// Playback supervision for exams which already own their verified sample,
// qualification rule and retry UI. This module never calls start or submit.
const active=new WeakMap();
export function cancelSample(audio) { active.get(audio)?.cancel(); }

export function playSample(audio,{signal,current=()=>true,recover,report,requireMovement=false}={}) {
  if(signal?.aborted||!current()||active.get(audio)?.requesting)return Promise.resolve(false);
  cancelSample(audio);
  const events=new AbortController();
  const began=performance.now();
  let finish;
  const result=new Promise(resolve=>{finish=resolve;});
  const run={requesting:true,cancel};
  active.set(audio,run);
  let timer,position=audio.currentTime;
  const valid=()=>active.get(audio)===run&&!events.signal.aborted&&current();
  function record(event,reason) {
    try{report?.({event,reason,previewVersion:3,readyState:audio.readyState,
      positionMs:Math.round((audio.currentTime||0)*1000),elapsedMs:Math.round(performance.now()-began)});}catch{}
  }
  function cancel() {
    if(active.get(audio)!==run)return;
    active.delete(audio);
    clearTimeout(timer);
    events.abort();
    finish(false);
  }
  function fail(reason) {
    if(!valid()){cancel();return;}
    record('preview_recovery',reason);
    cancel();
    window.IZONE_CBT_AUDIO_CANCEL_PREVIEW_WAIT?.(audio);
    try { recover?.(reason); } catch {}
  }
  function arm() {
    clearTimeout(timer);
    if(!valid()||document.hidden)return;
    timer=setTimeout(()=>{
      if(!valid()){cancel();return;}
      if(document.hidden)return;
      if(run.requesting)return fail('play_pending');
      if(audio.currentTime>position+0.01){
        position=audio.currentTime;
        if(requireMovement)finish(true);
        arm();
      } else fail('play_stalled');
    },5000);
  }
  const listen=(target,type,fn)=>target?.addEventListener(type,fn,{signal:events.signal});
  listen(signal,'abort',cancel);
  listen(document,'visibilitychange',()=>{position=audio.currentTime;arm();});
  listen(audio,'error',()=>fail('media_error'));
  listen(audio,'pause',()=>{if(audio.paused&&!run.requesting)cancel();});
  listen(audio,'ended',cancel);
  listen(audio,'timeupdate',()=>{
    if(!valid()||run.requesting||audio.paused)return;
    if(requireMovement&&audio.currentTime>0)finish(true);
    // Reset the stall timer only when the playhead really moves.
    if(audio.currentTime>position+0.01){
      position=audio.currentTime;
      arm();
    }
  });
  record('preview_play_requested','user_preview');
  arm();
  function rejected(error){fail(error?.name==='NotAllowedError'?'play_not_allowed':'play_rejected');}
  try{
    Promise.resolve(audio.play()).then(()=>{
      if(!valid()){cancel();return;}
      run.requesting=false;
      record('preview_play_resolved','user_preview');
      if(!requireMovement||(!audio.paused&&audio.currentTime>0))finish(true);
      arm();
    },rejected);
  } catch(error){rejected(error);}
  return result;
}

// Keep the same object URL, volume and listeners. load() cancels any queued
// native play request. A fresh user action is always required to play again.
export function retrySample(audio,button,status,reason) {
  cancelSample(audio);
  const source=audio.getAttribute('src');
  if(!audio.paused)audio.pause();
  if(source&&reason!=='play_not_allowed'){
    audio.removeAttribute('src');
    audio.load();
    audio.src=source;
    audio.load();
  }
  button.textContent='Thử lại nghe thử';
  button.disabled=false;
  status.textContent=reason==='play_not_allowed'?'Trình duyệt cần bạn bấm nghe thử để phát.':
    'Đoạn nghe thử chưa phát được. Bấm Thử lại nghe thử để tiếp tục.';
}


export function requestShellActivation(registration,target,signal){
  const notify=()=>{
    if(signal?.aborted)return;
    const worker=[registration.waiting,registration.installing].find(w=>w?.scriptURL===target&&w?.state==='installed');
    if(worker)worker.postMessage({type:'REQUEST_SHELL_ACTIVATION'});
  };
  registration.installing?.addEventListener('statechange',notify,signal?{signal}:{});
  notify();
}
