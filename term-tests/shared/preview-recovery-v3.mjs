// One controller per listening lobby. It never starts a section, saves answers,
// requests an attempt, or changes the official player/its object URL.
export function createPreviewRecovery({
  button, start, status, getAudio, replaceAudio, refresh, command, log,
  isCurrent, isQualified, onQualified, onPlaying, volume, canSample = () => true,
  limit = 30, minReady = 3, wait = window.IZONE_CBT_AUDIO_WAIT_FOR_PREVIEW
}) {
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = button.className;
  retry.textContent = 'Thử lại nghe thử';
  retry.dataset.previewRetry = '';
  retry.hidden = true;
  button.after(retry);
  const label = button.textContent;
  const life = new AbortController();
  let run, counter = 0, lastGate = '';
  const active = r => !!r && run === r && !r.events.signal.aborted && isCurrent(r.owner);
  const send = (r, event, reason, extra = {}) => {
    if (!active(r)) return;
    try {
      log?.({event, reason, phase:r.phase, previewVersion:3, previewGeneration:r.id,
        readyState:r.audio.readyState, positionMs:Math.round((r.audio.currentTime || 0)*1000),
        elapsedMs:Math.round(performance.now()-r.began), previewQualified:!!isQualified(),
        previewDisabled:button.disabled, startDisabled:start.disabled, retryVisible:!retry.hidden, ...extra});
    } catch { /* Reporting must never decide eligibility. */ }
  };
  function gate(startReason, mainReady, previewReason) {
    const r = run;
    if (!active(r)) return;
    const reason = start.disabled ? startReason : 'available';
    const sample = button.disabled ? (previewReason || 'waiting_for_sample') : 'available';
    if (r.phase === 'ready' && r.audio.readyState < minReady) watch(r,'loading');
    const key = [r.id,reason,sample,!!mainReady,retry.hidden].join('/');
    if (key === lastGate) return;
    lastGate = key;
    send(r, 'preview_gate_changed', reason, {previewReason:sample,mainReady:!!mainReady});
  }
  function stopTimer(r) { clearTimeout(r.timer); r.timer = null; }
  function cancelWait(r) {
    window.IZONE_CBT_AUDIO_CANCEL_PREVIEW_WAIT?.(r.audio);
    stopTimer(r);
    r.sequence++;
  }
  function stop(r, reason) {
    cancelWait(r);
    if (!r.audio.paused) command(r.audio,'pause',reason,()=>r.audio.pause());
  }
  function release(r) {
    r.events.abort();
    stop(r,'discard_preview');
    command(r.audio,'clear_source','discard_preview',()=>r.audio.removeAttribute('src'));
    command(r.audio,'load','discard_preview',()=>r.audio.load());
  }
  function clear() {
    const r = run;
    run = null;
    retry.hidden = true;
    if (!r) return;
    r.events.abort();
    cancelWait(r);
    r.pending?.reject(new DOMException('Đã đổi lần chuẩn bị','AbortError'));
    if (!r.audio.paused) command(r.audio,'pause','discard_preview',()=>r.audio.pause());
  }
  function watch(r, phase) {
    stopTimer(r);
    r.phase = phase;
    if (document.hidden || !active(r)) return;
    const position = r.audio.currentTime;
    if (phase === 'playing') r.watchedPosition = position;
    r.timer = setTimeout(() => {
      if (!active(r) || document.hidden) return;
      if (phase === 'loading' && ready(r)) return;
      if (phase === 'playing' && r.audio.currentTime > position + 0.01) {
        watch(r, phase);
        return;
      }
      recover(r, {loading:'sample_not_ready',requesting:'play_pending',playing:'play_stalled'}[phase]);
    }, phase === 'loading' ? 10000 : 5000);
  }
  function ready(r) {
    if (!active(r)) return false;
    const a = r.audio;
    if (Number.isFinite(a.duration) && a.duration > 0 && a.readyState >= 1) {
      r.pending?.resolve();
      r.pending = null;
    }
    if (r.pending || a.readyState < minReady || a.error) return false;
    if (r.phase === 'loading' || (r.phase === 'failed' && r.failure === 'sample_not_ready')) {
      stopTimer(r);
      r.phase = 'ready';
      refresh();
      if (!retry.hidden && !isQualified() && !button.disabled) status.textContent = 'Đã mở lại audio. Bấm Nghe thử để tiếp tục.';
      send(r,'preview_ready','ready');
    }
    return true;
  }
  function replace(r, automatic) {
    if (!active(r)) return;
    const next = document.createElement('audio');
    next.hidden = true;
    next.preload = 'auto';
    next.volume = r.audio.volume;
    release(r);
    r.audio.replaceWith(next);
    replaceAudio(next);
    install(next, r.source, r.owner, r.pending, automatic, r.signal);
  }
  function recover(r, reason, allowAuto = true) {
    if (!active(r) || r.phase === 'failed') return;
    const automatic = allowAuto && !r.retried;
    r.failure = reason;
    r.phase = 'failed';
    stop(r, 'preview_stopped');
    retry.hidden = false;
    button.textContent = label;
    refresh();
    status.textContent = automatic ? 'Đang mở lại đoạn nghe thử…'
      : reason === 'NotAllowedError' ? 'Trình duyệt cần bạn bấm Nghe thử để phát.'
      : 'Âm thanh chưa phát được. Bấm Thử lại nghe thử. Bài đã làm vẫn được giữ.';
    send(r,'preview_recovery',reason,{automatic});
    if (automatic) replace(r,true);
  }
  function install(audio,source,owner,pending,retried,signal) {
    const r = run = {audio,source,owner,pending,retried,signal,events:new AbortController(),
      phase:'loading',id:++counter,sequence:0,began:performance.now()};
    const event = (type,fn) => audio.addEventListener(type,fn,{signal:r.events.signal});
    signal?.addEventListener('abort',()=>{ if (run === r) clear(); },{once:true,signal:r.events.signal});
    for (const name of ['loadedmetadata','loadeddata','canplay','canplaythrough']) event(name,()=>ready(r));
    event('error',()=>recover(r,'media_error'));
    event('pause',()=>{
      if (!active(r) || !audio.paused || r.phase !== 'playing') return;
      stopTimer(r);
      r.phase = 'paused';
      button.textContent = label;
    });
    function finish() {
      if (!active(r) || r.phase === 'ended') return;
      r.phase = 'ended';
      stop(r,'preview_reached_limit');
      button.textContent = 'Nghe lại '+limit+' giây đầu';
      status.textContent = 'Đã phát hết đoạn nghe thử.';
    }
    event('ended',finish);
    event('timeupdate',()=>{
      if (!active(r)) return;
      if (audio.currentTime >= limit) { finish(); return; }
      if (r.phase !== 'playing' || audio.paused) return;
      // Only forward motion extends the deadline. A stalled media element
      // can still emit timeupdate with the same position.
      if (audio.currentTime > r.watchedPosition + 0.01) watch(r,'playing');
      const sec = Math.floor(audio.currentTime);
      if (sec !== r.lastSecond && !isQualified()) {
        r.lastSecond = sec;
        status.textContent = 'Đang nghe thử · '+sec+' / '+limit+' giây';
      }
    });
    watch(r,'loading');
    if (retried || !retry.hidden) {
      button.disabled = true;
      command(audio,'set_source','preview_retry',()=>{audio.src=source;});
      command(audio,'load','preview_retry',()=>audio.load());
    }
    if (audio.error) recover(r,'media_error');
    else ready(r);
  }
  function monitor(owner, signal) {
    clear();
    signal?.throwIfAborted();
    const a = getAudio();
    const source = a.getAttribute('src');
    if (!source) throw new Error('Chưa có audio nghe thử.');
    return new Promise((resolve,reject)=>install(a,source,owner,{resolve,reject},false,signal));
  }
  async function play() {
    const r = run;
    if (!active(r) || button.disabled || !canSample() || r.phase === 'requesting') return;
    const a = r.audio;
    if (!a.paused) {
      stop(r,'user_stopped_preview');
      r.phase = 'paused';
      button.textContent = label;
      status.textContent = 'Đã tạm dừng nghe thử.';
      return;
    }
    if (r.pending || a.readyState < minReady || a.error) {
      if (r.phase === 'failed') replace(r,false);
      else recover(r,'sample_not_ready');
      return;
    }
    cancelWait(r);
    r.retried = false;
    retry.hidden = true;
    const seq = r.sequence;
    const current = () => active(r) && r.sequence === seq;
    status.textContent = 'Đang mở đoạn nghe thử…';
    watch(r,'requesting');
    send(r,'preview_play_requested','user_preview');
    try {
      if (volume) a.volume = volume();
      command(a,'seek','preview_restarted',()=>{a.currentTime=0;});
      await command(a,'play','user_preview',()=>a.play());
      if (!current()) return;
      watch(r,'playing');
      button.textContent = 'Dừng nghe thử';
      onPlaying?.();
      send(r,'preview_play_resolved','user_preview');
      if (!isQualified()) wait(a,start,()=>{
        if (!current() || !canSample()) return;
        onQualified();
        send(r,'preview_qualified','verified_playback');
      });
    } catch (error) {
      if (current()) recover(r,error?.name === 'NotAllowedError' ? 'NotAllowedError' : 'play_rejected',false);
    }
  }
  button.addEventListener('click',play,{signal:life.signal});
  retry.addEventListener('click',()=>{
    const r = run;
    if (!active(r) || retry.hidden) return;
    send(r,'preview_retry_clicked','manual');
    status.textContent = 'Đang mở lại đoạn nghe thử…';
    replace(r,false);
  },{signal:life.signal});
  document.addEventListener('visibilitychange',()=>{
    const r = run;
    if (!active(r)) return;
    if (document.hidden) stopTimer(r);
    else if (['playing','loading','requesting'].includes(r.phase)) watch(r,r.phase);
  },{signal:life.signal});
  return {monitor,clear,gate,dispose(){clear();life.abort();retry.remove();}};
}

// Adapters keep ownership and eligibility decisions in their existing exam.
export function createLobbyPreview({elements, owner, getAudio, replaceAudio, command, refresh,
  resumed, heard, qualify, log, minReady = 3, allow = () => true}) {
  const {bootstrapPreview:button,bootstrapStart:start,bootstrapPreviewStatus:status} = elements;
  return createPreviewRecovery({
    button,start,status,getAudio,replaceAudio,command,refresh,minReady,log,
    volume:()=>Number(elements.bootstrapVolume.value),
    isCurrent:token=>Boolean(token && token === owner() && !resumed() && button.isConnected),
    isQualified:heard,canSample:allow,
    onPlaying(){
      elements.bootstrapPreviewStep.dataset.state = 'complete';
      elements.bootstrapStartStep.dataset.state = 'active';
      status.textContent = 'Đang nghe thử · tối đa 30 giây.';
      refresh();
    },
    onQualified(){
      qualify();
      status.textContent = 'Đã nghe đủ 10 giây.';
      refresh();
    }
  });
}

// A player may leave play() pending without emitting a media error. While
// position is still zero, return control to the existing initial-play button.
// Once playback has begun the official interruption controller owns the stream.
export async function startOfficialAudio(audio, play, current, report) {
  let timer;
  let started=false;
  const events=new AbortController();
  const firstFrame=new Promise((resolve,reject)=>{
    function check() {
      if (!current()) { resolve();return; }
      if (audio.currentTime>0 && !audio.paused) {started=true;resolve();}
    }
    audio.addEventListener('timeupdate',check,{signal:events.signal});
    function verify() {
      if (!current() || audio.ended || audio.currentTime>0) { resolve();return; }
      if (document.hidden) return;
      if (!audio.paused) audio.pause();
      report?.({event:'initial_play_wait_expired',reason:'no_progress'});
      reject(new DOMException('Chưa phát được audio. Hãy bấm Phát audio.','TimeoutError'));
    }
    function arm(){
      clearTimeout(timer);
      if (!document.hidden) timer=setTimeout(verify,5000);
    }
    document.addEventListener('visibilitychange',arm,{signal:events.signal});
    arm();
  });
  try {
    const ticket=play();
    // Resolution alone is not evidence of elapsed audio.
    await Promise.race([firstFrame,Promise.resolve(ticket).then(()=>firstFrame)]);
    if (started && current()) report?.({event:'initial_play_advanced',positionMs:Math.round(audio.currentTime*1000)});
  } finally {
    clearTimeout(timer);
    events.abort();
  }
}

// The probe uses a unique, disposable key in one transaction. No attempt data
// is ever read, overwritten or removed by the probe.
export async function diagnoseAudioWrite(store, cause) {
  const names = new Set(['QuotaExceededError','SecurityError','NotAllowedError',
    'AbortError','InvalidStateError','DataCloneError','UnknownError','NotReadableError']);
  const safe = error => names.has(error?.name) ? error.name : null;
  const db = store?.db;
  if (!db) return safe(cause) || 'storage_unavailable';
  return new Promise(resolve => {
    let tx, problem;
    const timeout = setTimeout(()=>{
      try { tx?.abort(); } catch {}
      resolve('storage_timeout');
    },3000);
    function finish(reason){ clearTimeout(timeout);resolve(safe(cause)||reason); }
    try {
      const key='preview-probe:'+crypto.randomUUID();
      tx=db.transaction('records','readwrite');
      tx.onabort=()=>finish(problem||safe(tx.error)||'AbortError');
      tx.onerror=e=>{problem ||= safe(e.target.error);};
      tx.oncomplete=()=>finish(problem||'storage_probe_ok');
      const records=tx.objectStore('records');
      records.put({blob:new Blob([new Uint8Array(1024)],{type:'audio/mpeg'})},key);
      records.get(key).onsuccess=e=>{
        if (e.target.result?.blob?.size !== 1024) problem='storage_readback_failed';
      };
      records.delete(key);
    } catch(error) {
      try { tx?.abort(); } catch {}
      finish(safe(error)||'storage_unknown');
    }
  });
}
export function storageMessage(reason) {
  if (reason==='QuotaExceededError') return 'Trang thi đã chạm giới hạn lưu trữ của trình duyệt.';
  if (['SecurityError','NotAllowedError','storage_unavailable'].includes(reason))
    return 'Không truy cập được kho lưu bài của trình duyệt.';
  if (reason==='AbortError') return 'Trình duyệt đã ngắt lần lưu audio.';
  return 'Chưa ghi và đọc lại được audio trên thiết bị.';
}

// Some IndexedDB implementations can store binary buffers but reject Blob
// values even when a 1 KB write is attempted. Keep the same database/key and
// only fall back on a failed audio write. All other records pass through.
const protectedStores = new WeakSet();
export function protectAudioStore(store) {
  if (protectedStores.has(store)) return store;
  protectedStores.add(store);
  const put=store.put.bind(store), get=store.get.bind(store);
  store.get=async key=>{
    const row=await get(key);
    if (!key.endsWith(':audio') || row?.audioEncoding !== 'mpeg-buffer-v1') return row;
    const {audioEncoding, audioBuffer, ...meta}=row;
    if (!(audioBuffer instanceof ArrayBuffer) || !audioBuffer.byteLength)
      throw Object.assign(new Error('Chưa đọc được audio đã lưu.'),{code:'LOCAL_PERSIST_FAILED'});
    return {...meta,blob:new Blob([audioBuffer],{type:'audio/mpeg'})};
  };
  store.put=async (key,value)=>{
    if (!key.endsWith(':audio') || !(value?.blob instanceof Blob)) return put(key,value);
    const db=store.db;
    let cause;
    const capture=e=>{cause ||= e.target.error;};
    db?.addEventListener('error',capture,true);
    try { return await put(key,value); }
    catch (error) {
      if (!db || (error?.code!=='LOCAL_PERSIST_FAILED' && !['DataCloneError','UnknownError'].includes(error?.name))) throw error;
      const reason=cause?.name || await diagnoseAudioWrite(store,error);
      if (!['UnknownError','DataCloneError','NotReadableError'].includes(reason)) throw error;
      const {blob,...meta}=value;
      const bytes=await blob.arrayBuffer();
      const saved=await put(key,{...meta,audioEncoding:'mpeg-buffer-v1',audioBuffer:bytes});
      const read=await get(key);
      if (!(read?.audioBuffer instanceof ArrayBuffer) || read.audioBuffer.byteLength!==bytes.byteLength ||
          read.audioEncoding!=='mpeg-buffer-v1' || read._revision!==saved?._revision) throw error;
      const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).join(',');
      if (await hash(bytes)!==await hash(read.audioBuffer)) throw error;
      store.previewStorageReason=reason;
      return {...value,_revision:saved?._revision};
    } finally {db?.removeEventListener('error',capture,true);}
  };
  return store;
}
