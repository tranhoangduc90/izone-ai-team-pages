import {createPreviewRecovery} from '../shared/preview-recovery-v3.mjs';

// This panel owns only the sample. The journey retains the verified MP3,
// the official player, the Reading receipt, and the right to start Listening.
export async function mountContinuityStart({host,start,journey,volume,onStart,onError,stopWhenQualified=false}) {
  let preview=document.createElement('audio');
  const sample=document.createElement('button');
  const status=document.createElement('p');
  const callbacks=new AbortController();
  const {signal}=callbacks;
  const command=(audio,name,reason,run)=>journey.listeningRecoveryEnabled?.()
    ? journey.logListeningPreview(audio,name,reason,run) : run();
  Object.assign(sample,{type:'button',className:'cbt-button',textContent:'Nghe thử',disabled:true});
  Object.assign(preview,{hidden:true,preload:'auto',volume});
  status.setAttribute('role','status');
  start.disabled=true;
  host.append(preview,sample,status,start);
  let entry=null,heard=false,preparing=false,starting=false;
  function update() {
    if(signal.aborted)return;
    sample.disabled=starting||preparing||!entry||preview.readyState<3||Boolean(preview.error);
    start.disabled=starting||!(heard&&entry?.canPlay);
    window.IZONE_CBT_AUDIO_START_LABEL?.(start,!start.disabled);
    recovery.gate(starting?'starting':!heard?'preview_required':'main_not_ready',
      Boolean(entry?.canPlay),preparing?'preparing':'sample_not_ready');
  }
  const recovery=createPreviewRecovery({
    button:sample,start,status,getAudio:()=>preview,replaceAudio:a=>{preview=a;},command,
    isCurrent:token=>!signal.aborted&&token===entry&&sample.isConnected,
    isQualified:()=>heard,canSample:()=>!starting,volume:()=>volume,refresh:update,
    log:data=>journey.logPreviewState?.({...data,route:'after_reading'}),
    onQualified(){
      heard=true;
      if(stopWhenQualified&&!journey.listeningRecoveryEnabled?.()){
        preview.pause();
        sample.textContent='Nghe thử';
      }
      status.textContent='Đã nghe thử đủ 10 giây.';
      update();
    }
  });
  function release() {
    if(signal.aborted)return;
    callbacks.abort();
    recovery.dispose();
    command(preview,'clear_source','discard_preview',()=>preview.removeAttribute('src'));
    command(preview,'load','discard_preview',()=>preview.load());
    preview.remove();sample.remove();status.remove();start.remove();
  }
  journey.ownListeningPreview(release);
  async function prepare() {
    if(preparing||signal.aborted)return;
    preparing=true;
    sample.disabled=true;
    status.textContent='Đang chuẩn bị audio đã tải.';
    try {
      const candidate=await journey.preparePlayer();
      await candidate.ready;
      if(signal.aborted)return;
      entry=candidate;
      command(preview,'set_source','preview_ready',()=>{preview.src=candidate.url+'#t=0,30';});
      sample.textContent='Nghe thử';
      status.textContent='Bấm nút để nghe thử và chỉnh âm lượng.';
      void recovery.monitor(entry,signal).catch(error=>{if(!signal.aborted)onError(error);});
    } catch(error) {
      if(signal.aborted)return;
      entry=null;
      sample.textContent='Thử tải lại audio';
      status.textContent='Chưa chuẩn bị được audio bài thi. Hãy thử tải lại.';
      journey.logPreviewState?.({event:'preview_gate_changed',reason:'main_prepare_failed',
        route:'after_reading',startDisabled:true,previewDisabled:false});
    } finally {
      preparing=false;
      if(!signal.aborted){
        if(entry)update();
        else sample.disabled=false;
      }
    }
  }
  sample.addEventListener('click',event=>{
    if(entry)return;
    event.stopImmediatePropagation();
    void prepare();
  },{capture:true,signal});
  start.addEventListener('click',async()=>{
    if(starting||start.disabled||!heard||!entry?.canPlay)return;
    starting=true;
    update();
    recovery.clear();
    try {
      journey.markListeningStart();
      await journey.start('listening');
      if(signal.aborted)return;
      release();
      await onStart();
    } catch(error) {
      if(!signal.aborted){
        starting=false;
        void recovery.monitor(entry,signal).catch(()=>{});
        update();
      }
      onError(error);
    }
  },{signal});
  await prepare();
}
