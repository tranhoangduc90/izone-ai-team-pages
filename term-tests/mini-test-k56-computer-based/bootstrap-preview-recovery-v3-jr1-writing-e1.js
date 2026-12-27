(async function () {
  'use strict';
  const {protectAudioStore} = await import('../shared/preview-recovery-v3.mjs');

  const {createListeningPlayer,recordListeningPreparationCommand}=await import('../shared/listening-player-lifecycle-v2.mjs');

  const {beginAudioDownloadStatus} = await import('../shared/cbt-audio-download-status.mjs?v=20261111-audio-status-v1');

  const testConfig = window.TERM_TEST_CONFIG;
  const appConfig = window.TERM_TEST_APP_CONFIG;
  const audioLoader = window.TERM_TEST_AUDIO_LOADER;
  const root = document.getElementById('app');
  const query = new URLSearchParams(window.location.search);
  let classCode = (query.get('class') || '').trim().toUpperCase();
  const localPreview = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (!localPreview && (query.has('demo') || query.has('grading'))) {
    query.delete('demo');
    query.delete('grading');
    const cleanQuery = query.toString();
    try{history.replaceState(null, '', `${location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${location.hash}`);}catch{/* URL không được chặn xử lý bài hoặc màn đang xem. */}
  }
  const demoMode = localPreview ? (query.get('demo') || '') : '';
  const localDemo = localPreview && demoMode === 'exam' && classCode === 'CODEXDEMO56';
  const storageSuffix = localDemo && query.get('grading') === 'server' ? ':server-grade' : '';
  const demoStudentRef = classCode === 'CODEXDEMO56' ? (query.get('demoStudent') || '').trim() : '';
  const demoAttemptToken = classCode === 'CODEXDEMO56' ? (query.get('demoAttempt') || '').trim() : '';
  if (!testConfig || !appConfig || !audioLoader || !root) return;
  const cbtStorageKey = `izone-test:${testConfig.slug}:${classCode}${storageSuffix}:cbt`;
  const demoOfflineEntry = !localDemo && classCode === 'CODEXDEMO56' && !demoStudentRef && !demoAttemptToken;
  const freshDemoEntry = demoOfflineEntry && navigator.onLine !== false
    && performance.getEntriesByType('navigation')[0]?.type !== 'reload';
  function keepShellPreparing(runtime) {
    const shell = {prepareCache: runtime.prepareCache.bind(runtime)};
    runtime.prepareCache = () => prepareExamShell(shell);
    warmExamShell(shell);
  }
  const {prepareExamShell,warmExamShell} = await import('../shared/early-exam-shell-v1.mjs');
  let miniOffline = null;
  const supportsOffline=Boolean(navigator.locks?.request&&navigator.serviceWorker&&globalThis.crypto?.subtle);
  if (supportsOffline && !localDemo && classCode && (classCode !== 'CODEXDEMO56' || demoOfflineEntry)) {
    const {OfflineRuntime, ExamStore} = await import('./runtime-preview-recovery-v3-jr1.mjs');
    const store=demoOfflineEntry
      ? (await import('../k56-offline-shared/demo-store-audio-status-v1.mjs?v=20261111-mini-cbt-v1')).createDemoStore(ExamStore,testConfig.slug,classCode,query,cbtStorageKey)
      : new ExamStore();
    miniOffline = new OfflineRuntime({apiBase:appConfig.API_BASE_URL,classCode,store:protectAudioStore(store)});
    miniOffline.workerPath = './offline-worker-preview-recovery-v3-jr1-writing-e1.js';
    try { await miniOffline.open(); window.K56_MINI_OFFLINE = miniOffline; }
    catch (error) { root.textContent=error.message; return; }
    keepShellPreparing(miniOffline);
  }
  if(!window.IZONE_EXAM_DEVICE_CHECKED)await loadScript('../shared/desktop-exam-guard.js?v=20261027-v1&resilience=20261027-v1');
  if(window.IZONE_EXAM_DEVICE_BLOCKED)return;
  const {downloadWhole} = await import('./audio-whole-audio-status-v1.mjs?v=20261111-audio-status-v1');
  if(!window.IZONE_EXAM_CLOCK)await loadScript('../shared/exam-clock.js?v=20261026-v1&resilience=20261027-v1');
  document.body.classList.add('cbt-mode');
  if ('serviceWorker' in navigator && !localDemo && !miniOffline) {
    navigator.serviceWorker.register('../k56-listening-offline-worker.js?rev=20261023-master170-v3', { scope: './' })
      .catch(() => { /* Nháp vẫn được lưu; trình duyệt có thể không hỗ trợ mở vỏ trang offline. */ });
  }

  // Demo phải hoạt động không cần mã lớp hoặc backend. Đây cũng là đường QA
  // an toàn cho đồng nghiệp trước khi kết nối môi trường Portal thật.
  if (['complete', 'listening-only', 'writing-prep', 'writing', 'reading', 'listening'].includes(demoMode)) {
    if (!window.K56_TERM_TEST_CONTENT) {
      root.innerHTML = '<main class="page-shell"><section class="panel"><h1>Không tải được nội dung demo K56.</h1></section></main>';
      return;
    }
    window.TERM_TEST_CONTENT = Object.freeze(window.K56_TERM_TEST_CONTENT);
    Promise.resolve()
      .then(() => loadScript('../k56-mini-shared/app-mini-demo-journal-v1-jr1-writing-e1.js?v=20261023-submit-v1&ui=20261023-master170-v3&journal=20261024-startup-v2&ej=20261024-production-r1&resilience=20261027-v1&diagnostics=20261105-v2&writingSubmit=20261105-v1&outline=20261106-v1&offline=mini-20261107-v1&miniAudio=20261108-v1&offlineNotice=20261108-v1&audioSeal=20261113-v1&pendingSeal=20261113-v1'))
      .then(() => loadScript('../k56-audio-recovery.js?rev=20261014-audio-terminal-v1&resilience=20261027-v1&miniAudio=20261108-v1'))
      .then(() => loadScript('enhance.js?release=20261112-mini-recovery&offline=mini-20261107-v1&v=20261023-submit-v1&ui=20261023-master170-v3&resilience=20261027-v1&miniAudio=20261108-v1&previewWait=20261109-preview-10s-v1'))
      .then(() => loadScript('annotations.js?v=20261018-identity-v1'))
      .catch(error => {
        root.innerHTML = `<main class="page-shell"><section class="panel"><h1>Không mở được demo.</h1><p>${escapeText(error.message)}</p></section></main>`;
      });
    return;
  }

  let storageKey = cbtStorageKey;
  let uiStorageKey = `izone-test-ui:${testConfig.slug}:${classCode}${storageSuffix}`;
  let annotationStorageKey = `izone-test-annotations:${testConfig.slug}:${classCode}${storageSuffix}`;
  let sharedIdentity = null, entryIdentity = null, rememberedClasses = [];
  if (!localDemo && classCode !== 'CODEXDEMO56') {
    try {
      const module = await import('../../shared/test-student-identity.js?v=20261018-identity-v1');
      const createIdentity = () => module.createTestStudentIdentity({ product: testConfig.slug, classCode,
        getStorages: availableStorages, legacyKeys: {
          state: `izone-test:${testConfig.slug}:${classCode}${storageSuffix}:cbt`,
          ui: `izone-test-ui:${testConfig.slug}:${classCode}${storageSuffix}`,
          annotations: `izone-test-annotations:${testConfig.slug}:${classCode}${storageSuffix}` },
        requestIdentity: input => apiRequest(`/api/term-tests/${testConfig.slug}/student-identity`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input)
        }) });
      sharedIdentity = createIdentity();
      await sharedIdentity.migrateLegacy();
      if (!classCode && sharedIdentity.read().status === 'ok') {
        root.innerHTML = '<main class="page-shell"><section class="panel" role="status">Đang tìm lớp của bạn trong bài test...</section></main>';
        entryIdentity = await sharedIdentity.resolveRemembered();
        if (entryIdentity.status === 'unique') {
          classCode = entryIdentity.resolution.aliases[0].classCode;
          query.set('class', classCode);
          try{history.replaceState(history.state, '', `${location.pathname}?${query.toString()}${location.hash}`);}catch{/* URL không được chặn xử lý bài hoặc màn đang xem. */}
          sharedIdentity = createIdentity();
        } else if (entryIdentity.status === 'ambiguous') {
          rememberedClasses = [...new Set(entryIdentity.resolution.aliases.map(alias => alias.classCode))];
        }
      }
      applyStorageBinding(sharedIdentity.current());
    } catch {
      root.textContent = 'Chưa tải đủ phần mở bài. Hãy tải lại; nháp và lượt thi đã lưu vẫn được giữ.';
      return;
    }
  }
  // Entry không có mã lớp có thể vừa được identity resolver gắn đúng lớp.
  if(supportsOffline&&!miniOffline&&!localDemo&&classCode&&classCode!=='CODEXDEMO56'){
    const {OfflineRuntime,ExamStore}=await import('./runtime-preview-recovery-v3-jr1.mjs');
    miniOffline=new OfflineRuntime({apiBase:appConfig.API_BASE_URL,classCode,store:protectAudioStore(new ExamStore())});
    miniOffline.workerPath = './offline-worker-preview-recovery-v3-jr1-writing-e1.js';
    try{await miniOffline.open();window.K56_MINI_OFFLINE=miniOffline;}catch(error){root.textContent=error.message;return;}
    keepShellPreparing(miniOffline);
  }
  function applyStorageBinding(binding) {
    window.TERM_TEST_STORAGE_SCOPE = binding.scope;
    storageKey = binding.keys?.state || ''; uiStorageKey = binding.keys?.ui || '';
    annotationStorageKey = binding.keys?.annotations || '';
  }
  function availableStorages() {
    const stores = [];
    for (const name of ['sessionStorage', 'localStorage']) {
      try { if (window[name]) stores.push(window[name]); } catch { /* Không chặn chọn tay khi một kho bị chặn. */ }
    }
    return stores;
  }
  if (classCode === 'CODEXDEMO56' && query.get('reset') === '1') {
    for (const storage of availableStorages()) {
      try {
        storage.removeItem(storageKey);
        storage.removeItem(uiStorageKey);
        storage.removeItem(annotationStorageKey);
      } catch {
        // Bản demo vẫn chạy được nếu trình duyệt chặn bộ nhớ cục bộ.
      }
    }
    query.delete('reset');
    history.replaceState(null, '', `${location.pathname}?${query.toString()}`);
  }
  let state = freshDemoEntry ? {} : sharedIdentity ? sharedIdentity.current().state : readState();
  let legacyUiState = readLegacyUiState();
  let legacyListeningResume = Boolean(state.studentRef && !state.attemptToken && legacyUiState.audioStarted);
  let roster = [];
  let encryptedAudio = null;
  let publicAudioManifest = null;
  let previewObjectUrl = '';
  let officialObjectUrl = '';
  let preparedPlayer = null;
  let previewHeard = false;
  let preparing = false;
  let downloadController = null;
  const localDemoRoster = Object.freeze([
    { ref: 'a5237d46-6b8a-4dd9-930f-8c694db3b6a1', name: 'Học viên Demo 01' },
    { ref: '3f59e9c1-1974-476a-8be8-f228d3dc9375', name: 'Học viên Demo 02' },
    { ref: 'e681972c-a64b-457b-9db4-c69c91adbf52', name: 'Học viên Demo 03' }
  ]);

  root.innerHTML = `
    <header class="topbar cbt-bootstrap-topbar">
      <h1>Mini Test · Khóa 56</h1>
    </header>
    <main class="page-shell cbt-bootstrap-shell">
      <section class="panel cbt-bootstrap-card" aria-labelledby="securePrepTitle">
        <header class="cbt-lobby-header">
          <span class="cbt-lobby-badge">Phòng chờ Listening</span>
          <h2 id="securePrepTitle">Kiểm tra âm thanh trước khi bắt đầu</h2>
          <p>Đề thi đang được khóa. Hãy xác nhận họ tên, tải đủ audio và nghe thử trước khi bắt đầu.</p>
        </header>
        <div class="cbt-bootstrap-identity">
          <strong id="bootstrapClass">Lớp ${escapeText(classCode)}</strong>
          <label>Họ và tên
            <select id="bootstrapStudent" required>
              <option value="">Nhấn để chọn</option>
            </select>
          </label>
        </div>
        <div class="cbt-lobby-steps">
          <section class="cbt-lobby-step" id="bootstrapDownloadStep" data-state="locked">
            <span class="cbt-lobby-step-number">1</span>
            <div class="cbt-lobby-step-body">
              <h3>Tải đủ audio</h3>
              <p>Chọn họ tên rồi chờ thanh tải đạt 100%.</p>
              <strong class="cbt-audio-status cbt-lobby-download-status" id="bootstrapDownloadStatus" role="status">Đang tải danh sách lớp...</strong>
              <progress class="cbt-audio-progress" id="bootstrapDownloadProgress" max="1" value="0"></progress>
            </div>
          </section>
          <section class="cbt-lobby-step" id="bootstrapPreviewStep" data-state="locked">
            <span class="cbt-lobby-step-number">2</span>
            <div class="cbt-lobby-step-body">
              <h3>Nghe thử 30 giây</h3>
              <p>Bản nghe thử chỉ có 30 giây đầu. Âm lượng này được giữ cho bài thi chính.</p>
              <div class="cbt-lobby-preview-controls">
                <button class="button button-secondary" id="bootstrapPreview" type="button" disabled>Nghe thử 30 giây đầu</button>
                <label class="cbt-volume cbt-lobby-volume"><span>Âm lượng</span><input id="bootstrapVolume" type="range" min="0.1" max="1" step="0.1" value="${Number(state.audioVolume) || legacyUiState.audioVolume || 1}" disabled></label>
              </div>
              <span class="cbt-preview-status" id="bootstrapPreviewStatus" role="status">Chờ tải audio xong.</span>
            </div>
          </section>
          <section class="cbt-lobby-step" id="bootstrapStartStep" data-state="locked">
            <span class="cbt-lobby-step-number">3</span>
            <div class="cbt-lobby-step-body">
              <h3>Bắt đầu thi</h3>
              <p id="bootstrapStartStatus">Đề và audio chính chỉ mở sau nút này.</p>
              <button class="button button-primary" id="bootstrapStart" data-preview-completion-status="external" type="button" disabled>Bắt đầu thi Listening</button>
            </div>
          </section>
        </div>
        <button class="button button-secondary" id="bootstrapRetry" type="button" hidden>Thử tải lại</button>
        <div class="notice" id="bootstrapNotice" role="status" hidden></div>
      </section>
    </main>
    <dialog class="cbt-identity-confirm" id="identityConfirm" aria-labelledby="identityConfirmTitle" aria-describedby="identityConfirmHelp">
      <p class="cbt-confirm-eyebrow">Kiểm tra trước khi vào bài</p>
      <h2 id="identityConfirmTitle">Xác nhận thông tin học viên</h2>
      <p id="identityConfirmHelp">Vui lòng kiểm tra đúng họ tên và lớp của bạn trước khi tiếp tục.</p>
      <dl><div><dt>Họ và tên</dt><dd id="confirmStudentName"></dd></div><div><dt>Lớp</dt><dd id="confirmClassName"></dd></div></dl>
      <p class="cbt-confirm-warning">Nếu thông tin chưa đúng, hãy quay lại và chọn lại tên.</p>
      <div class="cbt-confirm-actions"><button class="button button-secondary" id="cancelIdentity" type="button">Quay lại chọn tên</button><button class="button button-primary" id="confirmIdentity" type="button">Xác nhận, tiếp tục</button></div>
    </dialog>`;

  const elements = Object.fromEntries([
    'bootstrapStudent', 'bootstrapClass', 'bootstrapDownloadStep', 'bootstrapDownloadStatus',
    'bootstrapDownloadProgress', 'bootstrapRetry', 'bootstrapPreviewStep', 'bootstrapPreview',
    'bootstrapVolume', 'bootstrapPreviewStatus', 'bootstrapStartStep', 'bootstrapStartStatus',
    'bootstrapStart', 'bootstrapNotice'
  ].map(id => [id, document.getElementById(id)]));
  let previewAudio = document.createElement('audio');
  previewAudio.preload = 'auto';
  const {createLobbyPreview, diagnoseAudioWrite, storageMessage, startOfficialAudio} = await import('../shared/preview-recovery-v3.mjs');
  let pendingAudioSave = null;
  function reportPreview(data) {
    if (miniOffline?.record && miniOffline.owned) {
      miniOffline.observe('audio_diagnostic',{section:'listening',...data});
    } else if (state.examSessionToken) {
      startObservation(0,'online')('preview_lobby',data);
    }
  }
  const previewRecovery = createLobbyPreview({
    elements, owner:()=>previewObjectUrl, getAudio:()=>previewAudio,
    replaceAudio:audio=>{previewAudio=audio;}, command:runAudioCommand,
    resumed:()=>Boolean(state.listeningStartedAt || legacyListeningResume),
    heard:()=>previewHeard, qualify:()=>{previewHeard=true;},
    refresh:setStartAvailability, log:reportPreview
  });

  async function finishAudioSave(blob) {
    const runtime = miniOffline;
    const record = runtime.record;
    const db = runtime.store?.db;
    let cause;
    const capture = event=>{cause ||= event.target.error;};
    db?.addEventListener('error',capture);
    try {
      await runtime.finishPreparation(blob);
      if (runtime.store?.previewStorageReason) reportPreview({event:'preview_storage_recovered',reason:runtime.store.previewStorageReason});
      pendingAudioSave = null;
      elements.bootstrapRetry.textContent = 'Thử tải lại';
    } catch (error) {
      if (error.code !== 'LOCAL_PERSIST_FAILED' && !error.message?.includes('Chưa lưu được audio')) throw error;
      const reason = await diagnoseAudioWrite(runtime.store,cause || error);
      if (runtime.record !== record || !runtime.owned) throw error;
      pendingAudioSave = {record,blob};
      elements.bootstrapRetry.textContent = 'Thử lưu lại audio';
      reportPreview({event:'preview_storage_failed',reason,errorCode:error.code || 'LOCAL_PERSIST_FAILED'});
      throw Object.assign(new Error(storageMessage(reason)+' Hãy bấm Thử lưu lại audio. Nếu vẫn lỗi, giữ trang này và báo giảng viên.'),{code:'LOCAL_PERSIST_FAILED'});
    } finally {
      db?.removeEventListener('error',capture);
    }
  }


  function showLobby(skill) {
    const reading = skill === 'reading';
    document.querySelector('.cbt-lobby-steps').hidden = reading;
    document.querySelector('.cbt-lobby-badge').textContent = reading ? 'Chuẩn bị Reading' : 'Phòng chờ Listening';
    document.getElementById('securePrepTitle').textContent = reading ? 'Xác nhận học viên trước khi bắt đầu Reading' : 'Kiểm tra âm thanh trước khi bắt đầu';
    document.querySelector('.cbt-lobby-header > p').textContent = reading
      ? 'Sau khi xác nhận, bạn tự bấm bắt đầu Reading. Audio chỉ mở khi chuyển sang Listening.'
      : 'Audio được tải đủ và kiểm tra trước khi bạn bấm Bắt đầu.';
  }
  showLobby((state.examMode || window.K56_EXAM_ORDER.requested()) === 'read_first' && !state.readingSubmitted ? 'reading' : 'listening');
  previewAudio.hidden = true;
  document.body.append(previewAudio);
  const identityDialog = document.getElementById('identityConfirm');
  let pendingStudent = null;
  let confirmedCurrentTab = localDemo;
  if (sharedIdentity) {
    const change = document.createElement('button'); change.type = 'button';
    change.id = 'bootstrapChangeStudent'; change.className = 'button button-secondary'; change.textContent = 'Đổi người học';
    document.querySelector('.cbt-bootstrap-identity').append(change);
    const changeStudentNow = async () => {
      if(miniOffline?.record)try{await miniOffline.persist();}catch{return false;}
      if ((await sharedIdentity.forget()).status !== 'empty') return false;
      if(miniOffline?.record)await miniOffline.detachLatest();
      window.TERM_TEST_ALLOW_NAVIGATION = true; location.reload(); return true;
    };
    const changeStudent = () => miniOffline?.departureSkill
      ? miniOffline.requestDeparture('leave', changeStudentNow) : changeStudentNow();
    change.addEventListener('click', async () => {
      if (preparing) { showNotice('Đang kiểm phiên. Hãy chờ xong trước khi đổi người học.'); return; }
      if (!await changeStudent()) showNotice('Chưa đổi được lựa chọn chung. Nháp vẫn được giữ.', true);
    });
    window.TERM_TEST_CHANGE_STUDENT = changeStudent;
    sharedIdentity.subscribe(() => {
      if (state.studentRef) showNotice('Lựa chọn chung trên trình duyệt đã đổi. Tab này vẫn giữ lượt của người đã chọn.');
    });
  }

  function selectSharedStudent(student, resolution = null) {
    const binding = sharedIdentity.select(student, { resolution });
    applyStorageBinding(binding); state = binding.state;
    legacyUiState = readLegacyUiState();
    legacyListeningResume = Boolean(state.studentRef && !state.attemptToken && legacyUiState.audioStarted);
    confirmedCurrentTab = true;
    saveState({ studentRef: student.ref, studentName: student.name, identityConfirmed: true,
      annotationRunId: state.annotationRunId || crypto.randomUUID() });
    elements.bootstrapStudent.value = student.ref;
  }
  function rememberPreparedStudent(studentRef) {
    sharedIdentity?.prepared(studentRef).then(result => {
      if (['ok', 'empty', 'not_selected'].includes(result.status)) return;
      let notice = document.getElementById('termIdentityMemoryNotice');
      if (!notice) { notice = document.createElement('p'); notice.id = 'termIdentityMemoryNotice';
        notice.className = 'notice'; notice.setAttribute('role', 'status'); root.before(notice); }
      notice.textContent = 'Lượt thi vẫn giữ đúng người. Trình duyệt chưa ghi nhớ được cho bài khác; lần sau bạn có thể cần chọn lại tên.';
    }).catch(() => {});
  }

  function runAudioCommand(audio,command,reason,run){
    if(miniOffline?.record && miniOffline.owned){
      const role=audio===previewAudio?'listening_preview':'listening_official';
      return miniOffline.listeningPreparationCommand(audio,command,reason,run,{role});
    }
    return run();
  }

  function resetPreparation() {
    pendingAudioSave = null;
    elements.bootstrapRetry.textContent = 'Thử tải lại';
    downloadController?.abort();
    discardPreparedPlayer();
    runAudioCommand(previewAudio,'pause','preview_stopped',()=>previewAudio.pause());
    runAudioCommand(previewAudio,'clear_source','preview_discarded',()=>previewAudio.removeAttribute('src'));
    revokePreview();
    encryptedAudio = null;
    previewHeard = false;
    elements.bootstrapPreview.disabled = true;
    elements.bootstrapVolume.disabled = true;
    elements.bootstrapStart.disabled = true;
    window.IZONE_CBT_AUDIO_START_LABEL?.(elements.bootstrapStart);
    elements.bootstrapRetry.hidden = true;
    elements.bootstrapNotice.hidden = true;
    elements.bootstrapPreview.textContent = 'Nghe thử 30 giây đầu';
    elements.bootstrapPreviewStatus.textContent = 'Chờ xác nhận học viên và tải audio.';
    elements.bootstrapDownloadProgress.max = 1;
    elements.bootstrapDownloadProgress.value = 0;
    elements.bootstrapDownloadStatus.textContent = 'Hãy chọn và xác nhận học viên để tải audio.';
    for (const step of ['bootstrapDownloadStep', 'bootstrapPreviewStep', 'bootstrapStartStep']) elements[step].dataset.state = 'locked';
  }

  function recoverFromServerReset(error) {
    if (error?.status !== 404 || !(['ATTEMPT_NOT_FOUND', 'EXAM_SESSION_NOT_FOUND'].includes(error?.code)
      || (classCode === 'CODEXDEMO56' && error?.code === 'DEMO_ATTEMPT_NOT_FOUND'))) return false;
    const audioVolume = state.audioVolume;
    for (const storage of availableStorages()) {
      try {
        storage.removeItem(storageKey);
        storage.removeItem(uiStorageKey);
        storage.removeItem(annotationStorageKey);
      } catch {
        // Vẫn mở lại được phòng chờ nếu một loại storage bị trình duyệt chặn.
      }
    }
    state = { audioVolume };
    legacyListeningResume = false;
    elements.bootstrapStudent.value = '';
    resetPreparation();
    showNotice('Lượt làm trước đã được reset. Hãy chọn lại học viên để bắt đầu lượt mới.', false);
    // Lượt khôi phục có thể chỉ giữ một tên; sau reset phải đọc lại danh sách mới.
    roster = [];
    queueMicrotask(async () => {
      try {
        const data = await apiRequest(`/api/term-tests/roster?class=${encodeURIComponent(classCode)}&test=${encodeURIComponent(testConfig.slug)}`);
        if (state.studentRef || state.attemptToken) return;
        roster = data.students || [];
        elements.bootstrapStudent.replaceChildren(new Option('Nhấn để chọn', ''),
          ...roster.map(student => new Option(student.name, student.ref)));
        elements.bootstrapStudent.disabled = false;
      } catch (error) {
        showNotice(`Chưa tải lại được danh sách sau reset: ${error.message}. Hãy thử lại.`, true);
        elements.bootstrapRetry.hidden = false;
      }
    });
    return true;
  }

  async function cancelIdentity() {
    const retainedStudent = !confirmedCurrentTab && roster.length === 1
      && roster[0].ref === state.studentRef
      && (isUuid(state.attemptToken) || isUuid(state.examSessionToken)) ? roster[0] : null;
    pendingStudent = null;
    identityDialog.close();
    elements.bootstrapStudent.value = '';
    resetPreparation();
    if (retainedStudent) {
      elements.bootstrapStudent.disabled = true;
      elements.bootstrapDownloadStatus.textContent = 'Đang tải lại danh sách lớp...';
      try {
        await loadRosterChoices(retainedStudent);
        elements.bootstrapDownloadStatus.textContent = 'Hãy chọn và xác nhận học viên để tiếp tục.';
      } catch (error) {
        elements.bootstrapRetry.hidden = false;
        showNotice(`Chưa tải được danh sách lớp: ${error.message}. Bạn vẫn có thể chọn lại tên cũ để tiếp tục; nháp được giữ.`, true);
      } finally {
        elements.bootstrapStudent.disabled = false;
      }
    }
    elements.bootstrapStudent.focus();
  }
  document.getElementById('cancelIdentity').addEventListener('click', cancelIdentity);
  identityDialog.addEventListener('cancel', event => { event.preventDefault(); cancelIdentity(); });
  document.getElementById('confirmIdentity').addEventListener('click', () => {
    if (!pendingStudent || preparing) return;
    const student = pendingStudent;
    const resumingSameStudent=state.studentRef===student.ref&&Boolean(state.examSessionToken||state.attemptToken||state.listeningStartedAt||legacyListeningResume);
    pendingStudent = null;
    identityDialog.close();
    if (sharedIdentity) {
      selectSharedStudent(student); prepareSelectedStudent(); return;
    }
    if(!resumingSameStudent) for (const storage of availableStorages()) {
      try { storage.removeItem(annotationStorageKey); storage.removeItem(uiStorageKey); } catch { /* Lượt mới vẫn có mã riêng nếu storage bị chặn. */ }
    }
    if(!resumingSameStudent) state = { audioVolume: state.audioVolume };
    confirmedCurrentTab=true;
    saveState({ studentRef: student.ref, studentName: student.name, identityConfirmed: true, annotationRunId: state.annotationRunId || crypto.randomUUID() });
    elements.bootstrapStudent.value = student.ref;
    if(!resumingSameStudent)legacyListeningResume = false;
    prepareSelectedStudent();
  });

  function escapeText(value) {
    return String(value || '').replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
  }

  function isUuid(value) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  }

  function readState() {
    if (miniOffline?.active && miniOffline.record.snapshot) return structuredClone(miniOffline.record.snapshot);
    if (!storageKey) return {};
    for (const storage of availableStorages()) {
      try {
        const parsed = JSON.parse(storage.getItem(storageKey) || '{}');
        if (Object.keys(parsed).length) return parsed;
      } catch {
        // Tiếp tục với nguồn bộ nhớ còn lại.
      }
    }
    // Kho cũ dùng chung Paper/CBT: chỉ đọc làm ứng viên, không tự mở bài.
    // Sau xác nhận, API kiểm mode và giữ nguyên thời gian của lượt CBT cũ.
    for(const storage of [sessionStorage,localStorage]) {
      try{const old=JSON.parse(storage.getItem(`izone-test:${testConfig.slug}:${classCode}${storageSuffix}`)||'{}');
        if(old.studentRef && old.attemptMode!=='answer_sheet')return old;}catch{}
    }
    if (localDemo && history.state?.k56MiniDemoState) return { ...history.state.k56MiniDemoState };
    return {};
  }

  function readLegacyUiState() {
    if (!uiStorageKey) return { audioStarted: false, audioTime: 0, audioVolume: 1 };
    for (const storage of availableStorages()) {
      try {
        const parsed = JSON.parse(storage.getItem(uiStorageKey) || '{}');
        if (Object.keys(parsed).length) {
          return {
            audioStarted: Boolean(parsed.audio?.started),
            audioTime: Math.min(7200, Math.max(0, Number(parsed.audio?.time) || 0)),
            audioVolume: Math.min(1, Math.max(0.1, Number(parsed.audio?.volume) || 1))
          };
        }
      } catch {
        // Dữ liệu giao diện cũ lỗi thì bắt đầu theo phòng chờ mới.
      }
    }
    return { audioStarted: false, audioTime: 0, audioVolume: 1 };
  }

  function saveState(patch = {}) {
    if (window.K56_DEMO_RESETTING) return;
    state = { ...state, ...patch };
    if (!storageKey) return;
    const serialized = JSON.stringify(state);
    for (const storage of availableStorages()) {
      try {
        storage.setItem(storageKey, serialized);
      } catch {
        // Phiên thi chính vẫn nằm trên máy chủ nếu bộ nhớ trình duyệt bị chặn.
      }
    }
    if (localDemo) {
      history.replaceState({ ...(history.state || {}), k56MiniDemoState: state }, '', window.location.href);
    }
  }

  function showNotice(message, error = false) {
    elements.bootstrapNotice.hidden = false;
    elements.bootstrapNotice.className = `notice${error ? ' error' : ''}`;
    elements.bootstrapNotice.textContent = message;
  }

  async function apiRequest(path, options = {}, timeoutMs = 30_000) {
    if (window.K56_DEMO_RESETTING) throw new Error('Lượt demo đang được reset. Hãy chọn lại học viên sau khi tải trang.');
    let initializationRequest, initializationStatus;
    try { initializationRequest = window.EXAM_JOURNAL_STARTUP?.startRequest(path, options); } catch {}
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(appConfig.API_BASE_URL + path, { ...options, signal: controller.signal });
      initializationStatus = response.status;
      const data = await response.json().catch(() => ({}));
      if (window.K56_DEMO_RESETTING) throw new Error('Phản hồi thuộc lượt demo vừa reset đã được bỏ qua.');
      if (!response.ok) {
        const requestError = new Error(data.message || `Lỗi HTTP ${response.status}`);
        requestError.status = response.status;
        requestError.code = data.error || '';
        throw requestError;
      }
      try { initializationRequest?.done(data, undefined, initializationStatus); } catch {}
      return data;
    } catch (error) {
      try { initializationRequest?.done(undefined, error, initializationStatus); } catch {}
      if (error.name === 'AbortError') throw new Error('Máy chủ phản hồi quá chậm. Hãy thử lại.');
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function formatBytes(bytes) {
    return `${(Number(bytes || 0) / 1024 / 1024).toFixed(1)} MB`;
  }

  function formatTime(seconds) {
    const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
    return `${String(Math.floor(safeSeconds / 60)).padStart(2, '0')}:${String(safeSeconds % 60).padStart(2, '0')}`;
  }

  function setStartAvailability() {
    const resumed = Boolean(state.listeningStartedAt || legacyListeningResume);
    const needsPreparedPlayer = Boolean(miniOffline?.record?.prepared?.offline && !resumed);
    const audioReady = Boolean(encryptedAudio
      && (!needsPreparedPlayer || (miniOffline.active && preparedPlayer?.ready))
      && (!miniOffline?.record?.prepared?.offline || miniOffline.active));
    const ready = audioReady && (previewHeard || resumed);
    const previewStep = elements.bootstrapPreviewStep.dataset.state;
    const hasPreview = !resumed && previewObjectUrl && (previewStep === 'active' || previewStep === 'complete');
    elements.bootstrapPreview.disabled = !hasPreview || !encryptedAudio || previewAudio.readyState < 3;
    if (hasPreview && previewStep === 'active') {
      elements.bootstrapPreviewStatus.textContent = !elements.bootstrapPreview.disabled
        ? 'Bấm nút để nghe thử và chỉnh âm lượng.'
        : 'Đang mở 30 giây đầu của audio bài thi…';
    }
    elements.bootstrapStart.disabled = !ready || preparing || Boolean(pendingAudioSave);
    previewRecovery.gate(pendingAudioSave ? 'storage_failed'
      : !encryptedAudio ? 'audio_missing'
      : !previewHeard && !resumed ? 'preview_required'
      : !audioReady ? (miniOffline?.active ? 'main_not_ready' : 'offline_not_ready')
      : preparing ? 'preparing' : 'available', audioReady,
      !hasPreview ? 'sample_locked' : 'sample_not_ready');
    elements.bootstrapRetry.disabled = preparing;
    elements.bootstrapStart.textContent = resumed ? 'Tiếp tục bài thi Listening' : 'Bắt đầu thi Listening';
    window.IZONE_CBT_AUDIO_START_LABEL?.(elements.bootstrapStart, previewHeard && !resumed);
    elements.bootstrapStartStatus.textContent = previewHeard && !resumed && elements.bootstrapStart.disabled
      ? (!elements.bootstrapRetry.hidden
        ? 'Đã nghe đủ 10 giây. Hãy bấm Thử tải lại để hoàn tất chuẩn bị bài thi.'
        : needsPreparedPlayer && !miniOffline.active
          ? 'Đã nghe đủ 10 giây. Đang hoàn tất gói làm bài offline. Nút sẽ tự bật khi xong.'
          : 'Đã nghe đủ 10 giây. Đang chuẩn bị trình phát chính. Nút sẽ tự bật khi xong.')
      : miniOffline?.active
      ? (resumed ? 'Tiếp tục đúng mốc nghe đã lưu.' : 'Đề sẽ mở và bản audio đã lưu sẽ bắt đầu phát.')
      : resumed
      ? 'Đồng hồ máy chủ vẫn đang chạy. Tiếp tục ngay sau khi audio tải đủ.'
      : 'Sau khi bấm, audio phát từ đầu và đề mới được mở.';
  }

  function discardPreparedPlayer() {
    preparedPlayer?.discard();
    preparedPlayer = null;
  }

  function preloadExamAudio(blob) {
    discardPreparedPlayer();
    preparedPlayer = miniOffline.preloadListening(blob, setStartAvailability, () => {
      discardPreparedPlayer();
      miniOffline.observe('audio_diagnostic', { event: 'preview_main_player_prepare_failed' });
      elements.bootstrapRetry.hidden = false;
      showNotice('Trình phát chính chưa sẵn sàng. Hãy bấm Thử tải lại audio.', true);
      setStartAvailability();
    });
    setStartAvailability();
  }

  function revokePreview() {
    previewRecovery.clear();
    window.IZONE_CBT_AUDIO_CANCEL_PREVIEW_WAIT?.(previewAudio);
    if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = '';
  }

  function waitForAudioMetadata(audioElement) {
    if (Number.isFinite(audioElement.duration) && audioElement.duration > 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      audioElement.addEventListener('loadedmetadata', resolve, { once: true });
      audioElement.addEventListener('error', () => reject(new Error('Trình duyệt không đọc được audio khóa 56.')), { once: true });
      runAudioCommand(audioElement,'load','wait_for_audio_metadata',()=>audioElement.load());
    });
  }

  async function downloadLocalDemoAudio(retry = false) {
    downloadController?.abort();
    downloadController = new AbortController();
    const signal = downloadController.signal;
    encryptedAudio = null;
    const resuming = Boolean(state.listeningStartedAt);
    window.IZONE_CBT_AUDIO_CANCEL_PREVIEW_WAIT?.(previewAudio);
    previewHeard = resuming;
    elements.bootstrapDownloadStep.dataset.state = 'active';
    elements.bootstrapPreviewStep.dataset.state = 'locked';
    elements.bootstrapStartStep.dataset.state = 'locked';
    elements.bootstrapRetry.hidden = true;
    elements.bootstrapPreview.disabled = true;
    elements.bootstrapVolume.disabled = true;
    elements.bootstrapStart.disabled = true;
    window.IZONE_CBT_AUDIO_START_LABEL?.(elements.bootstrapStart);
    const audioStatus = beginAudioDownloadStatus(elements.bootstrapDownloadStatus,
      elements.bootstrapDownloadProgress, {signal, formatBytes, retry, preparing: true});
    try {
      const source = window.K56_TERM_TEST_CONTENT?.audio?.src;
      if (!source) throw new Error('Không tìm thấy đường dẫn audio khóa 56.');
      const audioBlob = await audioLoader.downloadAudio(source, {
        signal,
        onProgress: audioStatus.progress,
        onPhase: audioStatus.phase
      });
      encryptedAudio = audioBlob;
      signal.throwIfAborted();
      audioStatus.phase('Đang chuẩn bị trình phát…');
      revokePreview();
      previewObjectUrl = URL.createObjectURL(audioBlob);
      runAudioCommand(previewAudio,'set_source','preview_ready',()=>{previewAudio.src=previewObjectUrl+'#t=0,30';});
      previewAudio.volume = Number(elements.bootstrapVolume.value) || 1;
      if (resuming) await waitForAudioMetadata(previewAudio);
      else await previewRecovery.monitor(previewObjectUrl,signal);
      signal.throwIfAborted();
      audioStatus.finish(`Đã tải đủ audio · 100% · ${formatBytes(audioBlob.size)}`, {ready:true});
      elements.bootstrapDownloadStep.dataset.state = 'complete';
      elements.bootstrapPreviewStep.dataset.state = resuming ? 'skipped' : 'active';
      elements.bootstrapPreview.hidden = resuming;
      elements.bootstrapVolume.disabled = false;
      elements.bootstrapPreviewStatus.textContent = resuming
        ? 'Bài thi đã bắt đầu nên chế độ nghe thử đã đóng.'
        : 'Bấm nút để nghe thử đúng 30 giây đầu của audio khóa 56.';
      if (resuming) elements.bootstrapStartStep.dataset.state = 'active';
      setStartAvailability();
    } catch (error) {
      if (signal.aborted) return;
      elements.bootstrapDownloadStep.dataset.state = 'error';
      elements.bootstrapPreviewStep.dataset.state = 'locked';
      elements.bootstrapStartStep.dataset.state = 'locked';
      audioStatus.finish('Chưa tải đủ audio. Bài thi vẫn đang khóa.');
      elements.bootstrapRetry.hidden = false;
      showNotice(error.userMessage || error.message, true);
    }
  }

  async function downloadForSession(session, audioDownload, retry = false) {
    downloadController?.abort();
    downloadController = new AbortController();
    const signal = downloadController.signal;
    encryptedAudio = null;
    const resuming = Boolean(session.listeningStartedAt || legacyListeningResume);
    window.IZONE_CBT_AUDIO_CANCEL_PREVIEW_WAIT?.(previewAudio);
    previewHeard = resuming;
    elements.bootstrapDownloadStep.dataset.state = 'active';
    elements.bootstrapPreviewStep.dataset.state = 'locked';
    elements.bootstrapStartStep.dataset.state = 'locked';
    elements.bootstrapRetry.hidden = true;
    elements.bootstrapPreview.disabled = true;
    elements.bootstrapVolume.disabled = true;
    const audioStatus = beginAudioDownloadStatus(elements.bootstrapDownloadStatus,
      elements.bootstrapDownloadProgress, {signal, formatBytes, retry, preparing: true});
    try {
      const audioUrl = appConfig.API_BASE_URL + session.encryptedAudioUrl;
      const previewUrl = appConfig.API_BASE_URL + session.previewAudioUrl;
      publicAudioManifest = session.audioManifest?.envelopeVersion === 'MP3' ? session.audioManifest : null;
      const publicStore = miniOffline?.record?.prepared?.offline ? true : publicAudioManifest
        ? await import('../k56-shared/public-audio-audio-status-v1.mjs?v=20261024-cf512-1&journal=20261024-startup-v2&audio=20261111-audio-status-v1') : null;
      const [encrypted, previewResponse] = await Promise.all([
        (miniOffline?.record?.prepared?.offline ? downloadWhole : publicStore ? publicStore.downloadSessionAudio.bind(null,publicAudioManifest) : audioLoader.downloadAudio.bind(null,audioUrl))({
          audioDownload,
          signal,
          onProgress: audioStatus.progress,
          onPhase: audioStatus.phase
        }),
        publicStore ? Promise.resolve(null) : fetch(previewUrl, { cache: 'no-store', signal })
      ]);
      if (!publicStore && !previewResponse.ok) throw new Error('Không tải được bản nghe thử.');
      encryptedAudio = encrypted;
      if (miniOffline?.record?.prepared?.offline && !resuming) {
        miniOffline.observe('audio_downloaded', { bytes: encrypted.size });
        preloadExamAudio(encrypted);
      }
      const previewBlob = publicStore ? encrypted : await previewResponse.blob();
      signal.throwIfAborted();
      audioStatus.phase('Đang chuẩn bị trình phát…');
      revokePreview();
      previewObjectUrl = URL.createObjectURL(previewBlob);
      runAudioCommand(previewAudio,'set_source','preview_ready',()=>{previewAudio.src=previewObjectUrl+'#t=0,30';});
      previewAudio.volume = Number(elements.bootstrapVolume.value) || 1;
      if (resuming) await waitForAudioMetadata(previewAudio);
      else await previewRecovery.monitor(previewObjectUrl,signal);
      signal.throwIfAborted();
      audioStatus.finish(`Đã tải đủ audio · 100% · ${formatBytes(encrypted.size)}`, {ready:true});
      elements.bootstrapDownloadStep.dataset.state = 'complete';
      elements.bootstrapVolume.disabled = false;
      if (resuming) {
        elements.bootstrapPreviewStep.dataset.state = 'skipped';
        elements.bootstrapPreview.hidden = true;
        elements.bootstrapPreviewStatus.textContent = 'Bài thi đã bắt đầu nên chế độ nghe thử đã đóng.';
        elements.bootstrapStartStep.dataset.state = 'active';
      } else {
        elements.bootstrapPreviewStep.dataset.state = 'active';
        elements.bootstrapPreviewStatus.textContent = 'Bấm nút để nghe thử và chỉnh âm lượng.';
      }
      setStartAvailability();
    } catch (error) {
      if (signal.aborted) return;
      elements.bootstrapDownloadStep.dataset.state = 'error';
      audioStatus.finish('Chưa tải đủ audio. Bài thi vẫn đang khóa.');
      elements.bootstrapRetry.hidden = false;
      showNotice(error.userMessage || error.message, true);
      if (miniOffline?.record?.prepared?.offline) throw error;
    }
  }

  async function prepareSelectedStudent(retry = false) {
    const studentRef = elements.bootstrapStudent.value;
    const student = roster.find(item => item.ref === studentRef);
    if (!student || preparing || !confirmedCurrentTab) return;
    preparing = true;
    if ((retry || !elements.bootstrapRetry.hidden) && elements.bootstrapNotice.classList.contains('error')) {
      elements.bootstrapNotice.hidden = true;
      elements.bootstrapNotice.textContent = '';
      elements.bootstrapNotice.classList.remove('error');
    }
    const preparationStatus = beginAudioDownloadStatus(elements.bootstrapDownloadStatus,
      elements.bootstrapDownloadProgress, {formatBytes, retry, preparing:true});
    saveState({ studentRef, studentName: student.name, annotationRunId: state.annotationRunId || crypto.randomUUID() });
    elements.bootstrapStudent.disabled = true;
    try {
      if (localDemo) {
        if (state.attemptToken) {
          const serverNow = new Date().toISOString();
          await enterExam({
            content: window.K56_TERM_TEST_CONTENT,
            serverNow,
            listeningStartedAt: state.listeningStartedAt || serverNow,
            listeningDeadlineAt: state.listeningDeadlineAt || serverNow,
            listeningSubmitted: true
          });
          return;
        }
        if (!state.listeningStartedAt) {
          saveState({
            examSessionToken: 'local-demo-session',
            attemptToken: '',
            listeningStartedAt: '',
            listeningDeadlineAt: ''
          });
        }
        await downloadLocalDemoAudio(retry);
        return;
      }
      if (miniOffline && !miniOffline.active && !state.attemptToken && await miniOffline.reopenDepartedAttempt(studentRef)) {
        await restoreOffline(preparationStatus);
        return;
      }
      const prepared = await apiRequest(`/api/term-tests/${testConfig.slug}/attempt/prepare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classCode,
          studentRef,
          mode: window.K56_EXAM_ORDER.requested(),
          attemptMode:'cbt',
          attemptToken: state.attemptToken || undefined,
          examSessionToken: state.examSessionToken || undefined,
          miniCbtContinuationVersion: 1,
          publicAudioVersion: 1,
          legacyElapsedSeconds: legacyListeningResume ? legacyUiState.audioTime : 0
        })
      });
      if(prepared.attemptMode!=='cbt'||prepared.policy?.timed!==true) throw new Error('Máy chủ chưa xác nhận lượt thi CBT. Bài chưa được mở.');
      if (!isUuid(prepared.attemptToken) || !isUuid(prepared.examSessionToken)
          || (prepared.studentRef && prepared.studentRef !== studentRef)
          || (state.attemptToken && state.attemptToken !== prepared.attemptToken)
          || (state.examSessionToken && state.examSessionToken !== prepared.examSessionToken))
        throw new Error('Thông tin phiên chưa khớp người học. Bài cũ được giữ nguyên.');
      let audioDownload;
      if(miniOffline && await miniOffline.restorePrepared(prepared,studentRef)){
        await restoreOffline(preparationStatus);return;
      }
      if(miniOffline && !prepared.listeningStartedAt && !prepared.readingStartedAt && !prepared.writingStartedAt && !prepared.completed){
        try{
          const {audioDownload:grant,...admitted}=await miniOffline.prepare(prepared,{classCode,studentRef,mode:prepared.examMode});
          audioDownload=grant;Object.assign(prepared,admitted);
        }catch(error){
          if(error.code!=='OFFLINE_NEW_DISABLED'&&!(demoOfflineEntry&&error.code==='OFFLINE_LEGACY'))throw error;
          if(miniOffline.record)await miniOffline.detachLatest();
          miniOffline=null;window.K56_MINI_OFFLINE=null;
        }
      }
      rememberPreparedStudent(studentRef);
      const sameAttempt = !state.attemptToken || state.attemptToken === prepared.attemptToken;
      const keepLocal = skill => sameAttempt && !prepared[skill + 'Submitted'] && !prepared.completed
        && (Number(state.draftRevisions?.[skill] || 0) > Number(prepared[skill + 'DraftRevision'] || 0)
          || Number(state.draftRevisions?.[skill] || 0) > Number(state.draftAckRevisions?.[skill] || 0));
      const draftPatch = {
        listening: keepLocal('listening') ? state.drafts.listening : prepared.listeningDraft || {},
        reading: keepLocal('reading') ? state.drafts.reading : prepared.readingDraft || {}
      };
      const revisionPatch = {
        listening: keepLocal('listening') ? state.draftRevisions.listening : prepared.listeningDraftRevision || 0,
        reading: keepLocal('reading') ? state.draftRevisions.reading : prepared.readingDraftRevision || 0
      };
      const modeChanged = window.K56_EXAM_ORDER.apply(state, prepared);
      showLobby(prepared.nextSection === 'reading' ? 'reading' : 'listening');
      saveState({
        ...state,
        preparedAttempt: prepared,
        drafts: {
          ...(state.drafts || {}),
          ...draftPatch
        },
        draftRevisions: revisionPatch,
        draftAckRevisions: {
          listening: keepLocal('listening') ? state.draftAckRevisions?.listening || 0 : prepared.listeningDraftRevision || 0,
          reading: keepLocal('reading') ? state.draftAckRevisions?.reading || 0 : prepared.readingDraftRevision || 0
        }
      });
      if (modeChanged) showNotice('Lượt đang làm giữ thứ tự đã chọn trước đó; link đã được cập nhật.');
      saveState({
        examSessionToken: prepared.examSessionToken,
        generation: Number(prepared.generation) || 0,
        listeningStartedAt: prepared.listeningStartedAt,
        listeningDeadlineAt: prepared.listeningDeadlineAt,
        attemptToken: prepared.attemptToken || state.attemptToken || ''
      });
      if(miniOffline?.record?.prepared?.offline&&!miniOffline.record.ready){
        await downloadForSession(prepared,audioDownload,retry);
        const expected=Number(prepared.timing?.listeningDurationSeconds);
        if(!encryptedAudio||!Number.isFinite(expected)||!Number.isFinite(previewAudio.duration)||Math.abs(previewAudio.duration-expected)>2)
          throw Error('Audio chưa khớp đề. Bài chưa bắt đầu; hãy thử lại.');
        await finishAudioSave(encryptedAudio);
      }
      if(miniOffline?.active&&prepared.miniCbtParallelEntry)Object.assign(prepared,miniOffline.sectionResponse());
      if (prepared.nextSection !== 'listening') {
        await enterExam(prepared);
        return;
      }
      const pendingListening = state.pendingSubmissions?.listening;
      const owner = JSON.stringify([storageKey, studentRef, prepared.examSessionToken, prepared.attemptToken, Number(prepared.generation) || 0]);
      if (!miniOffline?.active && pendingListening?.owner === owner) {
        await loadScript('../k56-audio-recovery-mini-online-protected-v1.js');
        const reconcileListening = () => window.K56AudioRecovery.acquireForSubmission({ apiBase: appConfig.API_BASE_URL, classCode,
          slug: testConfig.slug, studentRef, token: prepared.examSessionToken, generation: prepared.generation });
        await reconcileListening();
        await enterExam(prepared, null, null, reconcileListening);
        return;
      }
      if(!miniOffline?.active)await downloadForSession(prepared,undefined,retry);
    } catch (error) {
      elements.bootstrapStudent.disabled = false;
      if (!recoverFromServerReset(error)) {
        elements.bootstrapRetry.hidden = false;
        showNotice(`Chưa chuẩn bị được bài thi: ${error.message}`, true);
      }
    } finally {
      preparationStatus.restore();
      preparing = false;
      elements.bootstrapStudent.disabled = Boolean(state.listeningStartedAt);
      setStartAvailability();
    }
  }

  function base64Bytes(value) {
    const binary = atob(value);
    return Uint8Array.from(binary, character => character.charCodeAt(0));
  }

  async function decryptOfficialAudio(blob, response) {
    if (miniOffline?.record?.prepared?.offline) return blob.arrayBuffer(); // Whole MP3 đã kiểm đủ hash/byte.
    if (publicAudioManifest) {
      const {plaintextAudio} = await import('../k56-shared/public-audio-audio-status-v1.mjs?v=20261024-cf512-1&journal=20261024-startup-v2&audio=20261111-audio-status-v1');
      return plaintextAudio(blob, publicAudioManifest);
    }
    const envelope = new Uint8Array(await blob.arrayBuffer());
    const magic = new TextDecoder().decode(envelope.subarray(0, 5));
    if (magic !== response.audioEnvelope.magic) throw new Error('Gói audio mã hóa không hợp lệ.');
    const ivStart = 5;
    const ivEnd = ivStart + response.audioEnvelope.ivBytes;
    const key = await crypto.subtle.importKey('raw', base64Bytes(response.audioKey), 'AES-GCM', false, ['decrypt']);
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: envelope.subarray(ivStart, ivEnd) }, key, envelope.subarray(ivEnd));
  }

  function loadScript(src) {
    if (src.includes('k56-audio-recovery') && window.K56AudioRecovery &&
      (!src.includes('mini-online-protected-v1')||window.K56AudioRecovery.onlineProtectionVersion===1)) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timeout=setTimeout(()=>reject(new Error(`Nạp thành phần quá lâu: ${src}`)),20000);
      script.src = src;
      script.addEventListener('load', () => {clearTimeout(timeout);resolve();}, { once: true });
      script.addEventListener('error', () => {clearTimeout(timeout);reject(new Error(`Không nạp được ${src}.`));}, { once: true });
      document.body.append(script);
    });
  }

  async function enterExam(started, audioElement = null, onlinePlayback = null, reconcileListening = null) {
    window.TERM_TEST_CONTENT = Object.freeze(started.content);
    window.TERM_TEST_BOOTSTRAP = Object.freeze({
      // Chỉ chuyển danh tính từ phản hồi máy chủ khớp mã lượt; không tin tên lưu cục bộ.
      restoredIdentity: !localDemo && classCode !== 'CODEXDEMO56'
        && isUuid(state.studentRef) && isUuid(state.attemptToken)
        && started.attemptToken === state.attemptToken && started.studentName
        ? Object.freeze({testSlug:testConfig.slug,classCode,studentRef:state.studentRef,
          studentName:started.studentName,attemptToken:state.attemptToken}) : null,
      examSessionToken: state.examSessionToken,
      attemptToken: state.attemptToken,
      studentRef: state.studentRef,
      sessionState: sharedIdentity ? structuredClone(state) : null,
      generation: Number(started.generation ?? state.generation) || 0,
      audioRecoveryInitial: started,
      onlinePlayback,
      reconcileListening,
      listeningDeadlineAt: started.listeningDeadlineAt,
      serverNow: started.serverNow,
      audioVolume: Number(state.audioVolume) || 1,
      officialAudioElement: audioElement,
      officialAudioHash: miniOffline?.record?.audioHash || onlinePlayback?.assetHash || '',
      officialAudioUrl: officialObjectUrl,
      skipListeningAudio: Boolean(reconcileListening || started.listeningSubmitted || started.listeningInterrupted || started.nextSection === 'reading' || started.completed),
      preparedAttempt: state.preparedAttempt ? {
        ...state.preparedAttempt,
        listeningStartedAt: started.listeningStartedAt || state.listeningStartedAt || '',
        listeningDeadlineAt: started.listeningDeadlineAt || state.listeningDeadlineAt || '',
        serverNow: started.serverNow,
        modeMismatch: state.preparedAttempt.modeMismatch
      } : null,
      annotationRunId: state.annotationRunId
    });
    if(previewAudio.hasAttribute('src')){
      if(!previewAudio.paused)runAudioCommand(previewAudio,'pause','preview_finished',()=>previewAudio.pause());
      runAudioCommand(previewAudio,'clear_source','preview_finished',()=>previewAudio.removeAttribute('src'));
      runAudioCommand(previewAudio,'load','preview_finished',()=>previewAudio.load());
    }
    previewAudio.remove();
    revokePreview();
    await loadScript('listening-view-mini-parallel-v1-protected-v1-online-media-v1.js');
    await loadScript('../k56-mini-shared/app-listening-mini-cbt-recovery-v2-jr1-writing-e1.js?v=20261023-submit-v1&ui=20261023-master170-v3&journal=20261024-startup-v2&ej=20261024-production-r1&resilience=20261027-v1&diagnostics=20261105-v2&writingSubmit=20261105-v1&outline=20261106-v1&offline=mini-20261107-v3&miniAudio=20261108-v1&offlineNotice=20261108-v1&audioSeal=20261113-v1&pendingSeal=20261113-v1');
    if(miniOffline?.active){
      const began=performance.now();
      while(!window.K56_MINI_APP_READY){
        if(performance.now()-began>20000)throw Error('Màn làm bài chưa sẵn sàng. Bài được giữ.');
        await new Promise(ok=>setTimeout(ok,30));
      }
    }
    await loadScript('../k56-audio-recovery.js?rev=20261014-audio-terminal-v1&resilience=20261027-v1&miniAudio=20261108-v1');
    if (onlinePlayback) {
      // The app restores the current section asynchronously before the enhancer mounts its controls.
      const began = performance.now();
      while (document.getElementById('listeningView')?.hidden !== false) {
        if (!onlinePlayback.isCurrent() || performance.now() - began > 20000) {
          throw new Error('Màn làm bài chưa sẵn sàng. Hãy tải lại để tiếp tục đúng lượt.');
        }
        await new Promise(resolve => setTimeout(resolve, 30));
      }
    }
    const began = performance.now();
    while (!window.K56_MINI_CBT_VIEW?.isMounted()) {
      if (performance.now() - began > 20000) throw new Error('Màn làm bài chưa sẵn sàng. Bài được giữ.');
      await new Promise(resolve => setTimeout(resolve, 30));
    }
    await window.K56_MINI_CBT_VIEW.attach();
    await loadScript('annotations.js?v=20261018-identity-v1');
  }

  async function enterOfflineListening() {
    const runtime=miniOffline, run=runtime.record, prepared=run.prepared;
    let audio;
    if (!runtime.record.sections.listening?.startedAt) {
      if (!preparedPlayer?.ready) throw new Error('Trình phát chính chưa sẵn sàng.');
      ({ audio, url: officialObjectUrl } = preparedPlayer);
      preparedPlayer = null;
      audio.volume = Number(elements.bootstrapVolume.value) || 1;
    } else {
      const blob=await runtime.audio();
      officialObjectUrl=URL.createObjectURL(blob);
      audio=document.createElement('audio');audio.hidden=true;runAudioCommand(audio,'set_source','restore_verified_audio',()=>{audio.src=officialObjectUrl;});document.body.append(audio);
      await waitForAudioMetadata(audio);
    }
    const progress=runtime.record.player.position||0;
    if (progress>0 && !runtime.listeningRecoveryEnabled) audio.currentTime=Math.min(progress,audio.duration);
    const started=await runtime.start('listening');
    state.preparedAttempt={...prepared,...started};
    saveState({...started,studentRef:runtime.record.studentRef,identityConfirmed:true});
    try {
      await enterExam({...prepared,...started},audio);
      if (!runtime.playerReady) throw new Error('Bộ điều khiển audio chưa sẵn sàng. Bài được giữ.');
    } catch (error) {
      const listening=run.sections.listening;
      // Only the current attempt with no attached player can prove this startup failed before play.
      if (runtime.record!==run || !runtime.owned || runtime.playerReady || !listening?.startedAt
          || listening.sealed || listening.interrupted || run.player.ended || !audio.paused || audio.currentTime!==0) throw error;
      run.player.initialPlayBlocked=true;
      runtime.observe('audio_diagnostic',{event:'view_load_failed_before_play',position:0});
      try { await runtime.persist(true); }
      catch { throw error; }
      throw new Error('Chưa mở được giao diện Listening. Hãy tải lại trang để tiếp tục lượt.',{cause:error});
    }
    if (!run.sections.listening.sealed && !run.player.ended && !run.player.held
      && !(runtime.listeningRecoveryEnabled && run.listeningCheckpoint)) {
      const controller=window.K56_LISTENING_AUDIO;
      if(run.player.initialPlayBlocked===true)controller.playBlocked();
      else if(!runtime.listeningRecoveryEnabled)await controller.playInitial();
      else {
        try{await startOfficialAudio(audio,()=>controller.play('exam_start'),
          ()=>controller===window.K56_LISTENING_AUDIO && runtime.record===run && runtime.owned,reportPreview);}
        catch(error){
          if(runtime.record===run && runtime.owned && run.sections.listening?.startedAt && !run.sections.listening.sealed){
            run.player.initialPlayBlocked=true;
            runtime.observe('audio_diagnostic',{event:'initial_play_blocked',position:audio.currentTime,errorCode:error.name});
            void runtime.persist(false,true).catch(()=>{});
            controller.playBlocked();
          }
        }
      }
    } else if(runtime.record.player.ended&&!runtime.record.sections.listening.sealed) {
      const form=document.getElementById('listeningView'),submit=document.createElement('button');submit.type='submit';submit.hidden=true;submit.dataset.autoSubmit='true';form.append(submit);form.requestSubmit(submit);
    }
  }

  async function restoreOffline(preparationStatus) {
    const runtime=miniOffline;
    await runtime.refreshOfficialProgress();
    if(navigator.onLine!==false)void runtime.prepareCache().catch(()=>{
      runtime.observe('offline_shell_update_failed',{errorCode:'OFFLINE_SHELL_UPDATE_FAILED'});
    });
    const listening = runtime.record.sections.listening;
    if (listening?.startedAt && !listening.sealed && !listening.interrupted && !runtime.record.player.ended
        && runtime.record.player.initialPlayBlocked !== true) {
      if(!(runtime.listeningRecoveryEnabled&&runtime.record.listeningCheckpoint))await runtime.interruptListening('page_interrupted');
    }
    const p=runtime.record.prepared,current=runtime.sectionResponse();
    state={...state,...(runtime.record.snapshot||{}),...current,studentRef:runtime.record.studentRef,identityConfirmed:true};
    showLobby(current.nextSection==='reading'?'reading':'listening');
    roster=[{ref:state.studentRef,name:p.studentName}];
    elements.bootstrapStudent.replaceChildren(new Option(p.studentName,state.studentRef));
    elements.bootstrapClass.textContent='Lớp '+classCode;
    if (current.nextSection==='listening' && runtime.record.sections.listening?.startedAt) { await enterOfflineListening(); return; }
    state.preparedAttempt={...p,...current};
    if (current.nextSection!=='listening') { await enterExam({...p,...current});return; }
    if (runtime.record.departure || (runtime.submissionRecovery && runtime.pending)) {
      runtime.mount({snapshot:()=>runtime.record.snapshot||{},host:root.querySelector('.page-shell')||root});
    }
    const audioStatus = preparationStatus || beginAudioDownloadStatus(elements.bootstrapDownloadStatus,
      elements.bootstrapDownloadProgress, {formatBytes, preparing:true});
    try {
      encryptedAudio=await runtime.audio();publicAudioManifest=null;
      audioStatus.phase('Đang chuẩn bị trình phát…');
      preloadExamAudio(encryptedAudio);
      revokePreview();previewObjectUrl=URL.createObjectURL(encryptedAudio);runAudioCommand(previewAudio,'set_source','restore_preview',()=>{previewAudio.src=previewObjectUrl+'#t=0,30';});
      previewHeard=false;
      await previewRecovery.monitor(previewObjectUrl);
      elements.bootstrapDownloadStep.dataset.state='complete';elements.bootstrapPreviewStep.dataset.state='active';
      elements.bootstrapVolume.disabled=false;
      audioStatus.finish('Đã khôi phục đủ bài và audio trên thiết bị',{ready:true});
      setStartAvailability();
    } finally {
      audioStatus.restore();
    }
  }

  async function resumeAfterListening() {
    const started = await apiRequest(`/api/term-tests/${testConfig.slug}/session/resume-attempt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        classCode,
        studentRef: state.studentRef,
        attemptToken: state.attemptToken
      })
    });
    saveState({
      examSessionToken: started.examSessionToken || state.examSessionToken || '',
      listeningStartedAt: started.listeningStartedAt || state.listeningStartedAt || '',
      listeningDeadlineAt: started.listeningDeadlineAt || state.listeningDeadlineAt || '',
      readingStartedAt: started.readingStartedAt || state.readingStartedAt || '',
      readingDeadlineAt: started.readingDeadlineAt || state.readingDeadlineAt || '',
      writingStartedAt: started.writingStartedAt || state.writingStartedAt || '',
      writingDeadlineAt: started.writingDeadlineAt || state.writingDeadlineAt || '',
      serverTimeOffsetMs: (window.IZONE_EXAM_CLOCK?.offset(started.serverNow) ?? (Date.parse(started.serverNow) - Date.now())),
      attemptToken: started.attemptToken || state.attemptToken || ''
    });
    await enterExam(started);
  }

  elements.bootstrapVolume.addEventListener('input', () => {
    const volume = Number(elements.bootstrapVolume.value) || 1;
    previewAudio.volume = volume;
    saveState({ audioVolume: volume });
  });
  let onlineStartEpoch = 0;
  window.addEventListener('pagehide', () => { onlineStartEpoch++; });
  function startObservation(commandSequence, mode = 'online') {
    if (appConfig.EXAM_JOURNAL_ENABLED !== true || localDemo) return () => {};
    try {
      const endpoint = appConfig.EXAM_JOURNAL_BASE_URL || appConfig.API_BASE_URL + '/api/term-tests/' + testConfig.slug;
      const key = JSON.stringify([new URL(endpoint, location.href).href, testConfig.slug]);
      const {examSessionToken, generation} = state;
      const classAtStart = classCode;
      const began = performance.now();
      const queued = [];
      let scheduled = false;
      let commandStep = 0;
      function flush() {
        scheduled = false;
        try {
          const elapsedMs = performance.now() - began;
          const owner = window.TERM_TEST_BOOTSTRAP;
          const bridge = window[Symbol.for('izone.examJournal.connections.v1')]?.get(key);
          if (examSessionToken && owner?.examSessionToken === examSessionToken && Number(owner.generation || 0) === Number(generation || 0)) {
            while (queued.length && bridge?.recordK56Submission?.(owner, queued[0].type, queued[0].data)) queued.shift();
          }
          if (!queued.length) return;
          if (elapsedMs < 12_000) { schedule(); return; }
          const remaining = queued.splice(0);
          if (classCode === classAtStart) void bridge?.recordInitialization?.(remaining, {classCode: classAtStart})?.catch(() => {});
        } catch { /* The exam does not depend on the journal. */ }
      }
      function schedule() {
        if (!scheduled) { scheduled = true; setTimeout(flush, 500); }
      }
      return (phase, details = {}) => {
        try {
          queued.push({type: 'audio_observed', data: {action: 'mini_k56_start_observation', checkpointState: {
            telemetryVersion: 1, assetId: testConfig.slug, mode, phase, commandSequence, commandStep: ++commandStep,
            elapsedPageMs: Math.round(performance.now()), ...details
          }}});
          schedule();
        } catch { /* Diagnostics are best effort. */ }
      };
    } catch { return () => {}; }
  }

  elements.bootstrapStart.addEventListener('click', async () => {
    if (elements.bootstrapStart.disabled || !encryptedAudio || preparing) return;
    preparing = true;
    elements.bootstrapStart.disabled = true;
    elements.bootstrapStart.textContent = 'Đang mở đề và audio...';
    let startingAudio = null, entered = false, startingLifecycle, releaseSource;
    const epoch = ++onlineStartEpoch;
    const attemptToken = state.attemptToken, examSessionToken = state.examSessionToken;
    const generation = Number(state.generation) || 0;
    const isCurrent = () => onlineStartEpoch === epoch && state.attemptToken === attemptToken
      && state.examSessionToken === examSessionToken && (Number(state.generation) || 0) === generation;
    const observe = startObservation(epoch, miniOffline?.active ? 'offline' : 'online');
    observe('start_requested');
    const emitPlayer=(action,fields)=>{
      const {previous,...data}=fields;
      const playerHistory=previous?.map(({action,sequence,elapsedPageMs,positionMs,command,reason,rate,readyState})=>
        ({action,sequence,elapsedPageMs,positionMs,command,reason,rate,readyState}));
      observe(action,{action,...data,...(playerHistory?{playerHistory}:{})});
    };
    const command=(audio,name,reason,run)=>recordListeningPreparationCommand(audio,name,reason,run,
      {skill:()=> 'listening',emit:emitPlayer});
    runAudioCommand(previewAudio,'pause','preview_stopped',()=>previewAudio.pause());
    try {
      if (miniOffline?.active) {
        miniOffline.listeningStartIntent = performance.now();
        await enterOfflineListening();observe('view_ready');entered=true;return;
      }
      if (localDemo) {
        officialObjectUrl = URL.createObjectURL(encryptedAudio);
        const officialAudio = document.createElement('audio');
        officialAudio.hidden = true;
        officialAudio.src = officialObjectUrl;
        officialAudio.volume = Number(elements.bootstrapVolume.value) || 1;
        document.body.append(officialAudio);
        await waitForAudioMetadata(officialAudio);
        const existingStart = Date.parse(state.listeningStartedAt || '');
        const elapsedSeconds = Number.isFinite(existingStart) && legacyUiState.audioStarted ? Math.max(0, legacyUiState.audioTime) : 0;
        officialAudio.currentTime = Math.min(elapsedSeconds, Math.max(0, officialAudio.duration - 0.05));
        await officialAudio.play();
        const serverNow = new Date();
        const listeningStartedAt = Number.isFinite(existingStart) ? new Date(existingStart) : serverNow;
        const existingDeadline = Date.parse(state.listeningDeadlineAt || '');
        const listeningDeadlineAt = Number.isFinite(existingDeadline)
          ? new Date(existingDeadline)
          : new Date(listeningStartedAt.getTime() + Number(testConfig.listening.durationSeconds || 1848) * 1000);
        const started = {
          content: window.K56_TERM_TEST_CONTENT,
          serverNow: serverNow.toISOString(),
          listeningStartedAt: listeningStartedAt.toISOString(),
          listeningDeadlineAt: listeningDeadlineAt.toISOString(),
          listeningSubmitted: false
        };
        saveState({
          listeningStartedAt: started.listeningStartedAt,
          listeningDeadlineAt: started.listeningDeadlineAt,
          serverTimeOffsetMs: 0,
          audioVolume: officialAudio.volume
        });
        legacyListeningResume = false;
        const cleanQuery = new URLSearchParams(window.location.search);
        cleanQuery.delete('reset');
        try{history.replaceState(history.state, '', window.location.pathname + '?' + cleanQuery.toString() + window.location.hash);}catch{/* URL không được chặn xử lý bài hoặc màn đang xem. */}
        await enterExam(started, officialAudio);
        return;
      }
      await loadScript('../k56-audio-recovery-mini-online-protected-v1.js');
      const recovery = await window.K56AudioRecovery.prepare({ apiBase: appConfig.API_BASE_URL, classCode,
        slug: testConfig.slug, studentRef: state.studentRef, token: state.examSessionToken, generation: state.generation });
      const savedHeardSeconds = recovery.heardSeconds;
      const started = await apiRequest(`/api/term-tests/${testConfig.slug}/session/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examSessionToken: state.examSessionToken,
          heardSeconds: savedHeardSeconds,
          recoveryId: recovery.recoveryId,
          audioOwnerId: recovery.ownerId, audioStateRevision: recovery.revision, generation: Number(state.generation) || 0
        })
      });
      observe('native_start_received');
      if (started.audioRecoveryVersion !== 2 || !Number.isFinite(started.listeningResumeAtSeconds)
          || !Number.isFinite(Date.parse(started.listeningHardDeadlineAt))) {
        throw new Error('API chưa hỗ trợ đúng phiên bản khôi phục audio. Nháp được giữ; chưa thể tự tua theo đồng hồ.');
      }
      const loading = window.K56AudioRecovery.beginLoading({ apiBase: appConfig.API_BASE_URL, classCode,
        slug: testConfig.slug, studentRef: state.studentRef, token: state.examSessionToken, generation: started.generation }, started);
      const loadingResponse = await apiRequest(`/api/term-tests/${testConfig.slug}/session/audio-progress`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examSessionToken: state.examSessionToken, state: 'pause',
          heardSeconds: started.listeningResumeAtSeconds, recoveryId: loading.recoveryId,
          audioOwnerId: loading.ownerId, audioStateRevision: started.audioStateRevision, generation: started.generation })
      });
      Object.assign(started, loadingResponse);
      const decrypted = await decryptOfficialAudio(encryptedAudio, started);
      officialObjectUrl = URL.createObjectURL(new Blob([decrypted], { type: 'audio/mpeg' }));
      const officialAudio = document.createElement('audio');
      startingAudio = officialAudio;
      officialAudio.hidden = true;
      const sourceUrl=officialObjectUrl;
      releaseSource=()=>{
        URL.revokeObjectURL(sourceUrl);
        if(officialObjectUrl===sourceUrl)officialObjectUrl='';
      };
      command(officialAudio,'set_source','prepare_online_exam_audio',()=>{officialAudio.src=sourceUrl;});
      officialAudio.volume = Number(elements.bootstrapVolume.value) || 1;
      document.body.append(officialAudio);
      const resumeAt = Math.max(0, started.listeningResumeAtSeconds);
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Chưa đọc được audio. Hãy thử lại để giữ đúng mốc.')), 15000);
        officialAudio.addEventListener('loadedmetadata', () => { clearTimeout(timeout); resolve(); }, { once: true });
        officialAudio.addEventListener('error', () => { clearTimeout(timeout); reject(new Error('Trình duyệt không đọc được audio chính.')); }, { once: true });
        command(officialAudio,'load','load_exam_metadata',()=>officialAudio.load());
      });
      officialAudio.currentTime = Math.min(resumeAt, officialAudio.duration);
      if (!isCurrent() || (Number(started.generation) || 0) !== generation) throw new Error('Lượt Listening đã thay đổi.');
      saveState({
        listeningStartedAt: started.listeningStartedAt,
        listeningDeadlineAt: started.listeningDeadlineAt,
        listeningRecoverySeconds: Number(started.listeningRecoverySeconds) || 0,
        generation: Number(started.generation) || 0,
        serverTimeOffsetMs: (window.IZONE_EXAM_CLOCK?.offset(started.serverNow) ?? (Date.parse(started.serverNow) - Date.now())),
        audioVolume: officialAudio.volume
      });
      legacyListeningResume = false;
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', decrypted));
      const assetHash = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
      if (!isCurrent()) throw new Error('Lượt Listening đã thay đổi.');
      const lifecycle=createListeningPlayer({audio:officialAudio,isCurrent,skill:()=> 'listening',
        emit:emitPlayer,onInterruption:()=>{}});
      startingLifecycle=lifecycle;
      const onlinePlayback = {isCurrent,assetHash,lifecycle,releaseSource};
      await enterExam(started, officialAudio, onlinePlayback);
      if (!isCurrent() || !officialAudio.isConnected || typeof onlinePlayback.attachController !== 'function'
          || !document.getElementById('listeningQuestions')?.getClientRects().length) {
        throw new Error('Màn làm bài chưa sẵn sàng. Hãy tải lại để tiếp tục đúng lượt.');
      }
      if (!loading.manual && resumeAt < officialAudio.duration) {
        observe('play_requested');
        try { await lifecycle.command('play','online_exam_start',()=>officialAudio.play()); observe('play_resolved'); }
        catch (error) {
          observe('play_rejected',{reason:error?.name==='NotAllowedError'?'play_not_allowed':'play_failed'});
          if (error?.name !== 'NotAllowedError') throw error;
          started.audioAutoplayBlocked = true;
        }
      }
      if (!isCurrent()) throw new Error('Lượt Listening đã thay đổi.');
      onlinePlayback.attachController();
      entered = true;
    } catch (error) {
      observe('start_rejected',{reason:'start_failed'});
      if (startingAudio && !entered) {
        if(startingLifecycle){
          window.K56_LISTENING_AUDIO?.dispose('online_start_failed');
          startingLifecycle.retire('online_start_failed',{releaseSource});
        }else{
          if(!startingAudio.paused)command(startingAudio,'pause','online_start_failed',()=>startingAudio.pause());
          command(startingAudio,'clear_source','online_start_failed',()=>startingAudio.removeAttribute('src'));
          command(startingAudio,'load','online_start_failed',()=>startingAudio.load());
          startingAudio.remove();
          releaseSource?.();
        }
      }
      const message = `Chưa thể bắt đầu: ${error.userMessage || error.message}. Đề vẫn đang khóa.`;
      showNotice(message, true);
      const appNotice = document.getElementById('notice');
      if (startingAudio && appNotice && !elements.bootstrapNotice.isConnected) {
        appNotice.textContent = message;
        appNotice.className = 'notice error';
        appNotice.hidden = false;
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'button button-secondary';
        retry.textContent = 'Tải lại để tiếp tục';
        retry.onclick = () => {
          if (miniOffline?.departureSkill) return miniOffline.requestDeparture('reload', () => window.location.reload());
          window.TERM_TEST_ALLOW_NAVIGATION = true;
          window.location.reload();
        };
        appNotice.append(' ', retry);
      }
      elements.bootstrapStart.textContent = state.listeningStartedAt ? 'Tiếp tục bài thi Listening' : 'Bắt đầu thi Listening';
    } finally {
      preparing = false;
      if (!entered) setStartAvailability();
    }
  });
  elements.bootstrapRetry.addEventListener('click', async () => {
    if (preparing) return;
    if (pendingAudioSave) {
      const {record,blob}=pendingAudioSave;
      if (!miniOffline?.owned || miniOffline.record!==record || state.listeningStartedAt) return;
      preparing=true;
      elements.bootstrapStudent.disabled=true;
      setStartAvailability();
      try {
        await finishAudioSave(blob);
        if (!miniOffline?.owned || miniOffline.record!==record) return;
        elements.bootstrapNotice.hidden=true;
        elements.bootstrapRetry.hidden=true;
        const current=miniOffline.sectionResponse();
        state.preparedAttempt={...state.preparedAttempt,...current};
        if (current.nextSection!=='listening') await enterExam(state.preparedAttempt);
        else if (!preparedPlayer) preloadExamAudio(encryptedAudio);
        reportPreview({event:'preview_storage_recovered',reason:'manual'});
      } catch(error) {
        elements.bootstrapRetry.hidden=false;
        showNotice(error.message,true);
      } finally {
        preparing=false;
        elements.bootstrapStudent.disabled=Boolean(state.listeningStartedAt);
        setStartAvailability();
      }
      return;
    }
    if (miniOffline?.active && encryptedAudio && !preparedPlayer && !state.listeningStartedAt) {
      elements.bootstrapRetry.hidden = true;
      elements.bootstrapNotice.hidden = true;
      preloadExamAudio(encryptedAudio);
    } else void (confirmedCurrentTab && roster.length ? prepareSelectedStudent(true) : initialize());
  });
  elements.bootstrapStudent.addEventListener('change', () => {
    if (preparing || ((state.listeningStartedAt || state.attemptToken) && confirmedCurrentTab)) {
      elements.bootstrapStudent.value = state.studentRef || '';
      return;
    }
    resetPreparation();
    sharedIdentity?.invalidate();
    pendingStudent = roster.find(item => item.ref === elements.bootstrapStudent.value) || null;
    if (!pendingStudent) return;
    document.getElementById('confirmStudentName').textContent = pendingStudent.name;
    document.getElementById('confirmClassName').textContent = elements.bootstrapClass.textContent.replace(/^Lớp\s+/, '');
    identityDialog.showModal();
    document.getElementById('confirmIdentity').focus();
  });

  let initializing = false;
  let initializeAgain = false;
  async function loadRosterChoices(retainedStudent = null) {
    const data = await apiRequest(`/api/term-tests/roster?class=${encodeURIComponent(classCode)}&test=${encodeURIComponent(testConfig.slug)}`);
    elements.bootstrapRetry.hidden = true;
    elements.bootstrapNotice.hidden = true;
    const students = data.students || [];
    // Tên canonical đã xác minh vẫn mở được lượt cũ dù roster ngừng nhận người đó.
    roster = retainedStudent && !students.some(student => student.ref === retainedStudent.ref)
      ? [retainedStudent, ...students] : students;
    elements.bootstrapClass.textContent = `Lớp ${data.class.name}`;
    elements.bootstrapStudent.replaceChildren(new Option('Nhấn để chọn', ''),
      ...roster.map(student => new Option(student.name, student.ref)));
    return data;
  }
  // Chỉ khôi phục lượt đã bắt đầu bằng token đang lưu; không dựa vào roster mở lượt mới.
  async function restoreStartedAttempt() {
    if ((!isUuid(state.attemptToken) && !isUuid(state.examSessionToken)) || !isUuid(state.studentRef)
      || (!sharedIdentity && !(state.listeningStartedAt || state.readingStartedAt || state.writingStartedAt))
      || demoStudentRef || demoAttemptToken) return false;
    const token=state.attemptToken, sessionToken=state.examSessionToken, studentRef=state.studentRef;
    const identity=await apiRequest(`/api/term-tests/${testConfig.slug}/attempt/active`, {
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({classCode,studentRef,...(isUuid(token)?{attemptToken:token}:{}),
        ...(isUuid(sessionToken)?{examSessionToken:sessionToken}:{}),attemptMode:'cbt',identityOnly:true})
    });
    // Bỏ phản hồi cũ nếu tab đã đổi người/lượt trong lúc đang chờ.
    if (state.attemptToken!==token || state.examSessionToken!==sessionToken || state.studentRef!==studentRef) return true;
    if (!identity.found || !isUuid(identity.attemptToken) || !isUuid(identity.examSessionToken)
      || (isUuid(token) && identity.attemptToken!==token)
      || (isUuid(sessionToken) && identity.examSessionToken!==sessionToken) || !identity.studentName) {
      throw new Error('Không xác minh được lượt đang làm. Nháp được giữ; hãy báo giảng viên kiểm tra.');
    }
    const student={ref:studentRef,name:identity.studentName};
    roster=[student];
    elements.bootstrapClass.textContent=`Lớp ${classCode}`;
    elements.bootstrapStudent.replaceChildren(new Option('Nhấn để chọn',''),new Option(student.name,student.ref));
    elements.bootstrapStudent.value=student.ref;
    saveState({studentName:student.name,attemptToken:identity.attemptToken,examSessionToken:identity.examSessionToken});
    elements.bootstrapRetry.hidden=true;elements.bootstrapNotice.hidden=true;
    if (sharedIdentity) {
      confirmedCurrentTab = true;
      await prepareSelectedStudent();
      return true;
    }
    // Đường cũ chỉ tiếp tục sau khi người học xác nhận tên trong tab này.
    pendingStudent=student;
    document.getElementById('confirmStudentName').textContent=student.name;
    document.getElementById('confirmClassName').textContent=classCode;
    identityDialog.showModal();document.getElementById('confirmIdentity').focus();
    return true;
  }

  async function initialize() {
    if (initializing) { initializeAgain = true; return; }
    if (!/^[A-Z0-9_-]{2,32}$/.test(classCode)) {
      if (rememberedClasses.length > 1) {
        document.getElementById('bootstrapRememberedClass')?.remove();
        elements.bootstrapClass.textContent = 'Chọn lớp của bài muốn mở';
        const picker = document.createElement('select'); picker.id = 'bootstrapRememberedClass';
        picker.setAttribute('aria-label', 'Lớp của bài muốn mở');
        picker.replaceChildren(new Option('Nhấn để chọn lớp', ''), ...rememberedClasses.map(code => new Option(code, code)));
        picker.addEventListener('change', () => {
          if (!rememberedClasses.includes(picker.value)) return;
          query.set('class', picker.value); location.assign(`${location.pathname}?${query.toString()}${location.hash}`);
        });
        elements.bootstrapClass.after(picker); elements.bootstrapStudent.disabled = true;
        showNotice('Trình duyệt đã nhớ bạn. Hãy chọn lớp của bài muốn mở; không cần chọn lại tên.');
      } else showNotice('Link chưa có mã lớp hợp lệ. Hãy mở link bài của lớp được giao.', true);
      return;
    }
    initializing = true;
    try {
      if (localDemo) {
        roster = [...localDemoRoster];
        elements.bootstrapClass.textContent = 'Lớp CODEXDEMO56';
        const options = [new Option('Nhấn để chọn', '')];
        for (const student of roster) options.push(new Option(student.name, student.ref));
        elements.bootstrapStudent.replaceChildren(...options);
        const savedStudent = roster.find(student => student.ref === state.studentRef);
        if (savedStudent && (state.listeningStartedAt || state.attemptToken)) {
          elements.bootstrapStudent.value = savedStudent.ref;
          await prepareSelectedStudent();
        } else {
          elements.bootstrapStudent.value = '';
          elements.bootstrapDownloadStatus.textContent = 'Hãy chọn học viên để bắt đầu tải audio.';
          elements.bootstrapDownloadStep.dataset.state = 'active';
          elements.bootstrapPreviewStep.dataset.state = 'locked';
          elements.bootstrapStartStep.dataset.state = 'locked';
        }
        return;
      }
      if (await restoreStartedAttempt()) return;
      if (sharedIdentity && !state.studentRef) {
        try {
          const result = entryIdentity || await sharedIdentity.resolveRemembered();
          entryIdentity = null;
          if (result.status === 'unique') {
            roster = [result.student];
            elements.bootstrapStudent.replaceChildren(new Option(result.student.name, result.student.ref));
            selectSharedStudent(result.student, result.resolution);
            await prepareSelectedStudent(); return;
          }
        } catch { showNotice('Chưa kiểm được người đã nhớ. Bạn có thể chọn tên bên dưới; lựa chọn cũ vẫn được giữ.'); }
      }
      if (identityDialog.open) return;
      const data = await loadRosterChoices();
      if (demoStudentRef || demoAttemptToken) {
        const demoStudent = roster.find(student => student.ref === demoStudentRef);
        if (!demoStudent || !isUuid(demoStudentRef) || !isUuid(demoAttemptToken)) {
          showNotice('Liên kết kết quả demo không hợp lệ.', true);
          return;
        }
        saveState({
          studentRef: demoStudent.ref,
          studentName: demoStudent.name,
          attemptToken: demoAttemptToken,
          examSessionToken: '',
          listeningStartedAt: '',
          listeningDeadlineAt: '',
          readingStartedAt: '',
          readingDeadlineAt: '',
          writingStartedAt: '',
          writingDeadlineAt: ''
        });
        elements.bootstrapStudent.value = demoStudent.ref;
        await prepareSelectedStudent();
        return;
      }
      if (state.studentRef && (state.listeningStartedAt || state.attemptToken || legacyListeningResume) && roster.some(student => student.ref === state.studentRef)) {
        elements.bootstrapStudent.value = state.studentRef;
        pendingStudent=roster.find(student=>student.ref===state.studentRef);
        document.getElementById('confirmStudentName').textContent=pendingStudent.name;
        document.getElementById('confirmClassName').textContent=data.class.name;
        identityDialog.showModal();document.getElementById('confirmIdentity').focus();
      } else {
        elements.bootstrapDownloadStatus.textContent = 'Hãy chọn họ và tên để bắt đầu tải audio.';
        elements.bootstrapDownloadStep.dataset.state = 'active';
      }
    } catch (error) {
      if (classCode === 'CODEXDEMO56' && recoverFromServerReset(error)) return;
      elements.bootstrapRetry.hidden = false;
      showNotice(navigator.onLine ? `Không thể mở phòng chờ: ${error.message}`
        : 'Chưa có kết nối. Nháp và mốc nghe trên máy được giữ. Chờ có mạng để lấy lại khóa audio và tiếp tục.', true);
    } finally {
      initializing = false;
      const retry = initializeAgain && navigator.onLine && !roster.length && !encryptedAudio && !preparing;
      initializeAgain = false;
      if (retry) initialize();
    }
  }

  window.addEventListener('pagehide', event => {
    miniOffline?.handleNativeDeparture(event);
    downloadController?.abort();
    discardPreparedPlayer();
    runAudioCommand(previewAudio,'pause','preview_stopped',()=>previewAudio.pause());
    revokePreview();
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted || !miniOffline?.record?.departure) return;
    window.TERM_TEST_ALLOW_NAVIGATION = true;
    location.reload();
  });
  window.addEventListener('online', () => {
    // Admission must not replace the pending seal of an already owned run.
    if (miniOffline?.active || window.TERM_TEST_BOOTSTRAP) return;
    if (encryptedAudio || preparing) return;
    if (initializing) { initializeAgain = true; return; }
    if (roster.length) { if (confirmedCurrentTab) prepareSelectedStudent(); return; }
    initialize();
  });

  // Phòng tải lại audio vẫn giữ cảnh báo khi lượt thi đã bắt đầu.
  window.addEventListener('beforeunload', event => {
    if (!window.TERM_TEST_ALLOW_NAVIGATION && miniOffline?.active && miniOffline.armNativeDeparture(event)) return;
    if (window.TERM_TEST_LEAVE_GUARD_READY || window.TERM_TEST_ALLOW_NAVIGATION || ['complete', 'listening-only', 'writing-prep', 'writing'].includes(query.get('demo'))) return;
    const active = state.studentRef && !state.completed && (
      (state.listeningStartedAt && !state.listeningSubmitted)
      || (state.readingStartedAt && !state.readingSubmitted)
      || (state.writingStarted && !state.writingSubmitted));
    if (!active) return;
    event.preventDefault(); event.returnValue = true;
  });

  if (miniOffline?.active) {
    // An older demo shell did not read the CBT tab binding. Warm the verified
    // replacement in the background after returning online to the same run.
    const shell=navigator.serviceWorker.controller?.scriptURL;
    if(demoOfflineEntry&&navigator.onLine&&shell&&!shell.includes('/offline-worker-preview-recovery-v3.js')){
      void miniOffline.prepareCache().catch(()=>{});
    }
    restoreOffline().catch(error=>{showNotice(error.message,true);miniOffline.mount({snapshot:()=>miniOffline.record.snapshot||{},host:root});});
  }
  else initialize();
}());
