(async function () {
  'use strict';
  const {protectAudioStore} = await import('../shared/preview-recovery-v3.mjs');

  const {createListeningPlayer,recordListeningPreparationCommand}=await import('../shared/listening-player-lifecycle-v2.mjs');

  const testConfig = window.TERM_TEST_CONFIG;
  const appConfig = window.TERM_TEST_APP_CONFIG;
  const audioLoader = window.TERM_TEST_AUDIO_LOADER;
  const root = document.getElementById('app');
  const query = new URLSearchParams(window.location.search);
  let verifiedListening;
  let officialAudioHash;
  let reportModules;
  async function prepareListeningView(content = window.K56_TERM_TEST_CONTENT) {
    const {verifyListeningPreparation}=await import('./listening-preparation-v2.mjs');
    const verified=await verifyListeningPreparation(content,testConfig);
    if(!reportModules) {
      const [{attachListeningReportChoices},{term1K56ListeningReportMap},outbox]=await Promise.all([
        import('../k67-shared/listening-report-choices-v3.mjs'),import('./listening-report-map-v1.mjs'),
        import('./listening-report-outbox-v1.mjs'),
      ]);
      reportModules={attachListeningReportChoices,map:term1K56ListeningReportMap,outbox};
    }
    return verified;
  }
  async function hashAudio(bytes){
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  }
  let classCode = (query.get('class') || '').trim().toUpperCase();
  const localPreview = ['127.0.0.1', 'localhost'].includes(location.hostname);
  if (!localPreview && (query.has('demo') || query.has('grading'))) {
    query.delete('demo');
    query.delete('grading');
    const cleanQuery = query.toString();
    try{history.replaceState(null, '', `${location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${location.hash}`);}catch{/* URL không được chặn xử lý bài hoặc màn đang xem. */}
  }
  const demoMode = localPreview ? (query.get('demo') || '') : '';
  const localDemo = localPreview && demoMode === 'exam' && classCode === 'CODEXDEMO56';
  const studentMemoryEnabled = false;
  let studentMemory = null;
  const storageSuffix = localDemo && query.get('grading') === 'server' ? ':server-grade' : '';
  const demoStudentRef = classCode === 'CODEXDEMO56' ? (query.get('demoStudent') || '').trim() : '';
  const demoAttemptToken = classCode === 'CODEXDEMO56' ? (query.get('demoAttempt') || '').trim() : '';
  if (!testConfig || !appConfig || !audioLoader || !root) return;
  const demoOfflineEntry = !localDemo && classCode === 'CODEXDEMO56' && !demoStudentRef && !demoAttemptToken;
  const freshDemoEntry = demoOfflineEntry && navigator.onLine !== false
    && performance.getEntriesByType('navigation')[0]?.type !== 'reload';
  function keepShellPreparing(runtime) {
    const shell = {prepareCache: runtime.prepareCache.bind(runtime)};
    runtime.prepareCache = () => prepareExamShell(shell);
    warmExamShell(shell);
  }
  const {prepareExamShell,warmExamShell} = await import('../shared/early-exam-shell-v1.mjs');
  let term1Offline = null;
  if (!localDemo && classCode && (classCode !== 'CODEXDEMO56' || demoOfflineEntry)) {
    const {Term1Offline, ExamStore} = await import('./runtime-preview-recovery-v3-jr1-review300.mjs');
    const store=demoOfflineEntry
      ? (await import('../k56-offline-shared/demo-store-audio-status-v1.mjs?v=20261110-v1')).createDemoStore(ExamStore,testConfig.slug,classCode,query)
      : new ExamStore();
    term1Offline = new Term1Offline({apiBase:appConfig.API_BASE_URL,classCode,store:protectAudioStore(store)});
    term1Offline.workerPath='./offline-worker-preview-recovery-v3-jr1-review300-writing-e1.js';
    try { await term1Offline.open(); window.K56_TERM1_OFFLINE = term1Offline; }
    catch (error) { root.textContent=error.message; return; }
    keepShellPreparing(term1Offline);
  }
  if(!window.IZONE_EXAM_DEVICE_CHECKED)await loadScript('../shared/desktop-exam-guard.js?v=20261027-v1&resilience=20261027-v1');
  if(window.IZONE_EXAM_DEVICE_BLOCKED)return;
  const {downloadWhole} = await import('./audio-whole-audio-status-v1.mjs?v=20261111-audio-status-v1');
  const {beginAudioDownloadStatus} = await import('../shared/cbt-audio-download-status.mjs?v=20261111-audio-status-v1');
  if(!window.IZONE_EXAM_CLOCK)await loadScript('../shared/exam-clock.js?v=20261026-v1&resilience=20261027-v1');
  document.body.classList.add('cbt-mode');
  if ('serviceWorker' in navigator && !localDemo && !term1Offline) {
    navigator.serviceWorker.register('../k56-listening-offline-worker.js?rev=20261023-master170-v3', { scope: './' })
      .catch(() => { /* Nháp vẫn được lưu; trình duyệt có thể không hỗ trợ mở vỏ trang offline. */ });
  }

  // Demo phải hoạt động không cần mã lớp hoặc backend. Đây cũng là đường QA
  // an toàn cho đồng nghiệp trước khi kết nối môi trường Portal thật.
  if (['complete', 'listening-only', 'writing-prep', 'writing'].includes(demoMode)) {
    if (!window.K56_TERM_TEST_CONTENT) {
      root.innerHTML = '<main class="page-shell"><section class="panel"><h1>Không tải được nội dung demo K56.</h1></section></main>';
      return;
    }
    window.TERM_TEST_CONTENT = Object.freeze(window.K56_TERM_TEST_CONTENT);
    Promise.resolve()
      .then(() => loadScript('listening-first-frame-term1-parallel-v1-protected-v1-online-media-v1-review300.js'))
      .then(() => loadScript('../k56-shared/app-term1-listening-first-frame-v1-log-renewal-v1-listening-recovery-v1-jr1-review300-writing-e1.js?audioGoal=20261113-v1&v=20261023-submit-v1&ui=20261023-master170-v3&journal=20261024-startup-v2&ej=20261024-production-r1&resilience=20261027-v1&diagnostics=20261105-v2&writingSubmit=20261105-v1&outline=20261106-v1&offline=term1-20261107-v1&termK56Audio=20261108-v2&offlineNotice=20261108-v1&writingRecovery=20261112-v1&journalPilot=20261116-v1'))
      .then(() => loadScript('../k56-audio-recovery.js?rev=20261014-audio-terminal-v1&resilience=20261027-v1&termK56Audio=20261108-v2'))
      .then(() => { window.K56_TERM1_CBT_VIEW.mount(); window.K56_TERM1_CBT_VIEW.attach(); })
      .then(() => loadScript('annotations.js?v=20261018-identity-v1'))
      .catch(error => {
        root.innerHTML = `<main class="page-shell"><section class="panel"><h1>Không mở được demo.</h1><p>${escapeText(error.message)}</p></section></main>`;
      });
    return;
  }

  let storageKey = `izone-test:${testConfig.slug}:${classCode}${storageSuffix}`;
  let uiStorageKey = `izone-test-ui:${testConfig.slug}:${classCode}${storageSuffix}`;
  let annotationStorageKey = `izone-test-annotations:${testConfig.slug}:${classCode}${storageSuffix}`;
  let sharedMemory = null, sharedClient = null, selectAlias = null, productState = null;
  let selectionContext = null, selectionGeneration = 0, activeIdentityId = '';
  let entryResolution = null, rememberedClasses = [];
  const sharedIdentityEnabled = !localDemo && classCode !== 'CODEXDEMO56';
  if (sharedIdentityEnabled) {
    try {
      const [core, client, drafts] = await Promise.all([
        import('../../shared/student-identity.js?v=20261018-identity-v1'),
        import('../../shared/student-identity-client.js?v=20261018-identity-v1'),
        import('../../shared/student-product-state.js?v=20261018-identity-v1')
      ]);
      sharedMemory = core.createStudentIdentityMemory();
      sharedClient = client.createStudentIdentityClient({ memory: sharedMemory,
        requestIdentity: input => apiRequest(`/api/term-tests/${testConfig.slug}/student-identity`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input)
        }) });
      selectAlias = client.selectStudentIdentityAlias;
      await sharedClient.migrateLegacy();
      if (!classCode && sharedMemory.read().status === 'ok') {
        root.innerHTML = '<main class="page-shell"><section class="panel" role="status">Đang tìm lớp của bạn trong bài test...</section></main>';
        entryResolution = await sharedClient.resolveRemembered();
        const selected = selectAlias(entryResolution);
        if (selected.status === 'unique' && sharedClient.isCurrent(entryResolution)) {
          classCode = selected.alias.classCode;
          query.set('class', classCode);
          try{history.replaceState(history.state, '', `${location.pathname}?${query.toString()}${location.hash}`);}catch{/* URL không được chặn xử lý bài hoặc màn đang xem. */}
        } else if (entryResolution.status === 'unique' && sharedClient.isCurrent(entryResolution)) {
          rememberedClasses = [...new Set(entryResolution.aliases.map(alias => alias.classCode))];
        }
      }
      productState = drafts.createStudentProductState({ product: testConfig.slug, classCode,
        suffix: storageSuffix, getStorages: availableStorages });
      applyStorageBinding(productState.current());
    } catch {
      // Không tự dùng lại nháp theo lớp khi chưa tách được chủ. Giữ nguyên dữ liệu cũ.
      root.innerHTML = '<main class="page-shell"><section class="panel"><h1>Chưa tải đủ phần mở bài.</h1><p>Hãy tải lại trang. Nháp và lượt thi đã lưu vẫn được giữ.</p></section></main>';
      return;
    }
  }
  // Entry không có mã lớp có thể vừa được identity resolver gắn đúng lớp.
  if(!term1Offline&&!localDemo&&classCode&&classCode!=='CODEXDEMO56'){
    const {Term1Offline,ExamStore}=await import('./runtime-preview-recovery-v3-jr1-review300.mjs');
    term1Offline=new Term1Offline({apiBase:appConfig.API_BASE_URL,classCode,store:protectAudioStore(new ExamStore())});
    term1Offline.workerPath='./offline-worker-preview-recovery-v3-jr1-review300-writing-e1.js';
    try{await term1Offline.open();window.K56_TERM1_OFFLINE=term1Offline;}catch(error){root.textContent=error.message;return;}
    keepShellPreparing(term1Offline);
  }
  function applyStorageBinding(binding) {
    window.TERM_TEST_STORAGE_SCOPE = binding.scope;
    storageKey = binding.keys?.state || '';
    uiStorageKey = binding.keys?.ui || '';
    annotationStorageKey = binding.keys?.annotations || '';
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
  let state = freshDemoEntry ? {} : productState ? productState.current().state : readState();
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
      <h1>Term Test 1 · Khóa 56</h1>
    </header>
    <main class="page-shell cbt-bootstrap-shell">
      <section class="panel cbt-bootstrap-card" aria-labelledby="securePrepTitle">
        <header class="cbt-lobby-header">
          <span class="cbt-lobby-badge">Phòng chờ Listening</span>
          <h2 id="securePrepTitle">Kiểm tra âm thanh trước khi bắt đầu</h2>
          <p>Đề thi đang được khóa. Audio được tải đủ và kiểm tra trước khi bạn bấm Bắt đầu.</p>
        </header>
        <div class="cbt-bootstrap-identity">
          <strong id="bootstrapClass">Lớp ${escapeText(classCode)}</strong>
          <label>Họ và tên
            <select id="bootstrapStudent" required>
              <option value="">Nhấn để chọn</option>
            </select>
          </label>
          <label class="cbt-remember-student" hidden><input id="bootstrapRememberStudent" type="checkbox"> Ghi nhớ tôi trên thiết bị này</label>
          <p id="bootstrapMemoryStatus" class="cbt-memory-status" role="status" hidden></p>
          <div class="cbt-identity-memory-actions" hidden>
            <button class="button button-secondary" id="bootstrapConfirmPrefilled" type="button" hidden>Xác nhận học viên đã gợi ý</button>
            <button class="button button-secondary" id="bootstrapChangeStudent" type="button">Đổi người học</button>
          </div>
        </div>
        <div class="cbt-lobby-steps">
          <section class="cbt-lobby-step" id="bootstrapDownloadStep" data-state="locked">
            <span class="cbt-lobby-step-number">1</span>
            <div class="cbt-lobby-step-body">
              <h3>Tải đủ và kiểm tra audio</h3>
              <p>Chọn họ tên rồi chờ thanh tải đạt 100%.</p>
              <strong class="cbt-audio-status cbt-lobby-download-status" id="bootstrapDownloadStatus" role="status">Đang tải danh sách lớp...</strong>
              <progress class="cbt-audio-progress" id="bootstrapDownloadProgress" max="1" value="0"></progress>
              <button class="button button-secondary" id="bootstrapRetry" type="button" hidden>Thử tải lại</button>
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
    'bootstrapStart', 'bootstrapNotice', 'bootstrapRememberStudent', 'bootstrapConfirmPrefilled', 'bootstrapChangeStudent'
  ].map(id => [id, document.getElementById(id)]));
  let previewAudio = document.createElement('audio');
  previewAudio.preload = 'auto';
  const {createLobbyPreview, diagnoseAudioWrite, storageMessage, startOfficialAudio} = await import('../shared/preview-recovery-v3.mjs');
  let pendingAudioSave = null;
  function reportPreview(data) {
    if (term1Offline?.record && term1Offline.owned) {
      term1Offline.observe('audio_diagnostic',{section:'listening',...data});
    } else if (state.examSessionToken) {
      onlineStartObservation(0,'online')('preview_lobby',data);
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
    const runtime = term1Offline;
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
  function setMemoryAvailability(available) {
    elements.bootstrapRememberStudent.disabled = !available;
    elements.bootstrapRememberStudent.checked = available;
    elements.bootstrapRememberStudent.closest('label').hidden = !available;
    elements.bootstrapChangeStudent.hidden = !available;
  }
  setMemoryAvailability(false);
  if (sharedMemory) {
    setMemoryAvailability(true);
    elements.bootstrapChangeStudent.closest('.cbt-identity-memory-actions').hidden = false;
    sharedMemory.subscribe(record => {
      if (record.status === 'ok' && record.identity.id === activeIdentityId) return;
      if (state.studentRef || preparing || identityDialog.open) {
        showNotice('Lựa chọn chung trên trình duyệt đã thay đổi. Lượt thi trong tab này vẫn giữ đúng người đã chọn.');
      } else if (!initializing) initialize();
    });
  }

  function bindStudent(student) {
    if (!productState) return;
    const binding = productState.bind(student.ref);
    applyStorageBinding(binding);
    state = binding.state;
    legacyUiState = readLegacyUiState();
    legacyListeningResume = Boolean(state.studentRef && !state.attemptToken && legacyUiState.audioStarted);
  }

  function startSelection(student, resolution = null) {
    const snapshot = resolution?.snapshot || sharedClient?.captureSelection();
    const generation = ++selectionGeneration;
    const lookup = resolution ? Promise.resolve(resolution)
      : sharedClient?.resolveSelection({ studentRef: student.ref, classHint: classCode });
    // Bắt lỗi ngay, kể cả yêu cầu chuẩn bị phiên thất bại trước khi chờ tra mã.
    const resolved = lookup ? lookup.then(value => ({ value }), error => ({ error })) : null;
    if (resolution?.identity) activeIdentityId = resolution.identity.id;
    bindStudent(student);
    selectionContext = { snapshot, resolved, generation, studentRef: student.ref, automatic: Boolean(resolution),
      remember: elements.bootstrapRememberStudent.checked };
    saveState({ studentRef: student.ref, studentName: student.name, identityConfirmed: true,
      annotationRunId: state.annotationRunId || crypto.randomUUID() });
    elements.bootstrapStudent.value = student.ref;
  }

  async function rememberPreparedSelection(studentRef, context) {
    if (!sharedClient || !context?.resolved || context.automatic) return;
    const result = context.remember ? await context.resolved : {};
    if (context.generation !== selectionGeneration || state.studentRef !== studentRef) return;
    if (result.value?.status === 'unique') activeIdentityId = result.value.identity.id;
    const saved = result.error ? { status: 'unavailable' } : context.remember
      ? await sharedClient.rememberResolvedSelection(result.value, context.snapshot)
      : await sharedMemory.forgetAtomic(context.snapshot?.revision);
    if (saved.status !== 'ok' && saved.status !== 'empty') {
      const status = document.getElementById('bootstrapMemoryStatus');
      const message = 'Lượt thi vẫn giữ đúng người. Trình duyệt chưa ghi nhớ được cho bài khác; bạn có thể cần chọn lại tên.';
      if (status) { status.hidden = false; status.textContent = message; }
      let notice = document.getElementById('termIdentityMemoryNotice');
      if (!notice) { notice = document.createElement('p'); notice.id = 'termIdentityMemoryNotice';
        notice.className = 'notice'; notice.setAttribute('role', 'status'); root.before(notice); }
      notice.textContent = message;
    }
  }

  async function initializeStudentMemory() {
    if (!studentMemoryEnabled || localDemo || classCode === 'CODEXDEMO56') return;
    try {
      const core = await import('../../shared/student-memory.js?v=20260905-memory-v3');
      const memoryKey = core.memoryKey(appConfig.API_BASE_URL, window.location.href);
      const group = () => [{ classRef: classCode, className: classCode, students: roster }];
      const config = { enabled: true, allClasses: true };
      const available = core.readMemory(localStorage, memoryKey).status !== 'unavailable';
      if (!available) return;
      studentMemory = Object.freeze({
        memoryKey,
        candidate: () => core.resolveRememberedStudent(group(), core.readMemory(localStorage, memoryKey).studentRef, classCode, config)?.student || null,
        save: studentRef => {
          const matches = roster.filter(item => item?.ref === studentRef);
          return matches.length === 1 && core.officialStudent(matches[0])
            && core.writeMemory(localStorage, memoryKey, studentRef);
        },
        clear: () => core.writeMemory(localStorage, memoryKey, '')
      });
      setMemoryAvailability(true);
    } catch {
      // Trình duyệt chặn storage hoặc module thì học viên vẫn chọn tay bình thường.
    }
  }

  function hasActiveExam() {
    return Boolean(preparing || identityDialog.open || state.listeningStartedAt || state.attemptToken
      || state.examSessionToken || state.listeningDeadlineAt || state.readingDeadlineAt || state.writingDeadlineAt
      || legacyListeningResume);
  }

  function showIdentityConfirmation(student) {
    if (!student || hasActiveExam()) return;
    pendingStudent = student;
    document.getElementById('confirmStudentName').textContent = student.name;
    document.getElementById('confirmClassName').textContent = elements.bootstrapClass.textContent.replace(/^Lớp\s+/, '');
    identityDialog.showModal();
    document.getElementById('confirmIdentity').focus();
  }

  function runAudioCommand(audio,command,reason,run) {
    const role=audio===previewAudio?"listening_preview":"listening_official";
    if(term1Offline?.record && term1Offline.owned)
      return term1Offline.listeningPreparationCommand(audio,command,reason,run,{role});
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

  function availableStorages() {
    const stores = [];
    for (const getStorage of [() => sessionStorage, () => localStorage]) {
      try {
        const storage = getStorage();
        storage.getItem('__k56_storage_probe__');
        stores.push(storage);
      } catch {
        // Chọn tay và phiên máy chủ vẫn hoạt động khi browser chặn storage.
      }
    }
    return stores;
  }

  function cancelIdentity() {
    pendingStudent = null;
    identityDialog.close();
    elements.bootstrapStudent.value = '';
    elements.bootstrapStudent.focus();
  }
  document.getElementById('cancelIdentity').addEventListener('click', cancelIdentity);
  identityDialog.addEventListener('cancel', event => { event.preventDefault(); cancelIdentity(); });
  document.getElementById('confirmIdentity').addEventListener('click', () => {
    if (!pendingStudent || preparing || state.listeningStartedAt) return;
    const student = pendingStudent;
    pendingStudent = null;
    identityDialog.close();
    if (sharedClient) {
      startSelection(student);
      prepareSelectedStudent();
      return;
    }
    for (const storage of availableStorages()) {
      try { storage.removeItem(annotationStorageKey); storage.removeItem(uiStorageKey); } catch { /* Lượt mới vẫn có mã riêng nếu storage bị chặn. */ }
    }
    state = { audioVolume: state.audioVolume };
    saveState({ studentRef: student.ref, studentName: student.name, identityConfirmed: true, annotationRunId: crypto.randomUUID() });
    try {
      const saved = elements.bootstrapRememberStudent.checked
        ? studentMemory?.save(student.ref)
        : studentMemory?.clear();
      if (saved === false) throw new Error('Trình duyệt chưa xác nhận thay đổi bộ nhớ.');
    } catch (error) {
      elements.bootstrapRememberStudent.checked = false;
      const status = document.getElementById('bootstrapMemoryStatus');
      status.hidden = false;
      status.textContent = 'Trình duyệt chưa lưu được lựa chọn. Lần sau bạn có thể cần chọn lại tên.';
      showNotice(`Không thể ghi nhớ học viên: ${error.message}`, true);
    }
    elements.bootstrapStudent.value = student.ref;
    legacyListeningResume = false;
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
    if (term1Offline?.active && term1Offline.record.snapshot) return structuredClone(term1Offline.record.snapshot);
    if (!storageKey) return {};
    for (const storage of availableStorages()) {
      try {
        const parsed = JSON.parse(storage.getItem(storageKey) || '{}');
        if (Object.keys(parsed).length) return parsed;
      } catch {
        // Tiếp tục với nguồn bộ nhớ còn lại.
      }
    }
    if (localDemo && history.state?.k56DemoState) return { ...history.state.k56DemoState };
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
      history.replaceState({ ...(history.state || {}), k56DemoState: state }, '', window.location.href);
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
    const needsPreparedPlayer = Boolean(term1Offline?.record?.prepared?.offline && !resumed);
    const audioReady = Boolean(encryptedAudio
      && (!needsPreparedPlayer || (term1Offline.active && preparedPlayer?.ready)));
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
      : !audioReady ? (term1Offline?.active ? 'main_not_ready' : 'offline_not_ready')
      : preparing ? 'preparing' : 'available', audioReady,
      !hasPreview ? 'sample_locked' : 'sample_not_ready');
    elements.bootstrapRetry.disabled = preparing;
    elements.bootstrapStart.textContent = resumed ? 'Tiếp tục bài thi Listening' : 'Bắt đầu thi Listening';
    window.IZONE_CBT_AUDIO_START_LABEL?.(elements.bootstrapStart, previewHeard && !resumed);
    elements.bootstrapStartStatus.textContent = previewHeard && !resumed && elements.bootstrapStart.disabled
      ? (!elements.bootstrapRetry.hidden
        ? 'Đã nghe đủ 10 giây. Hãy bấm Thử tải lại để hoàn tất chuẩn bị bài thi.'
        : needsPreparedPlayer && !term1Offline.active
          ? 'Đã nghe đủ 10 giây. Đang hoàn tất gói làm bài offline. Nút sẽ tự bật khi xong.'
          : 'Đã nghe đủ 10 giây. Đang chuẩn bị trình phát chính. Nút sẽ tự bật khi xong.')
      : term1Offline?.active
      ? (resumed ? 'Tiếp tục đúng mốc nghe đã lưu trên thiết bị.' : 'Sau khi bấm, đề được mở và audio đã lưu bắt đầu phát.')
      : resumed
      ? 'Đồng hồ máy chủ vẫn đang chạy. Tiếp tục ngay sau khi audio tải đủ.'
      : 'Sau khi bấm, đồng hồ máy chủ bắt đầu và đề mới được mở.';
  }

  function discardPreparedPlayer() {
    preparedPlayer?.discard();
    preparedPlayer = null;
  }

  function preloadExamAudio(blob) {
    discardPreparedPlayer();
    preparedPlayer = term1Offline.preloadListening(blob, setStartAvailability, () => {
      discardPreparedPlayer();
      term1Offline.observe('audio_diagnostic', { event: 'preview_main_player_prepare_failed' });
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

  function beginLobbyAudioStatus(signal, retry) {
    return beginAudioDownloadStatus(elements.bootstrapDownloadStatus, elements.bootstrapDownloadProgress,
      {signal, formatBytes, retry, preparing: true});
  }

  async function downloadLocalDemoAudio(retry) {
    downloadController?.abort();
    downloadController = new AbortController();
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
    const signal = downloadController.signal;
    const audioStatus = beginLobbyAudioStatus(signal, retry);
    try {
      const source = window.K56_TERM_TEST_CONTENT?.audio?.src;
      if (!source) throw new Error('Không tìm thấy đường dẫn audio khóa 56.');
      const audioBlob = await audioLoader.downloadAudio(source, {
        signal,
        onProgress: audioStatus.progress,
        onPhase: audioStatus.phase
      });
      signal.throwIfAborted();
      audioStatus.phase('Đang chuẩn bị trình phát…');
      encryptedAudio = audioBlob;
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

  async function downloadForSession(session, retry) {
    downloadController?.abort();
    downloadController = new AbortController();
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
    const signal = downloadController.signal;
    const audioStatus = beginLobbyAudioStatus(signal, retry);
    try {
      const audioUrl = appConfig.API_BASE_URL + session.encryptedAudioUrl;
      const previewUrl = appConfig.API_BASE_URL + session.previewAudioUrl;
      publicAudioManifest = session.audioManifest?.envelopeVersion === 'MP3' ? session.audioManifest : null;
      const publicStore = term1Offline?.record?.prepared?.offline ? true : publicAudioManifest
        ? await import('../k56-shared/public-audio-audio-status-v1.mjs?v=20261024-cf512-1&journal=20261024-startup-v2&audio=20261111-audio-status-v1') : null;
      const [encrypted, previewResponse] = await Promise.all([
        (term1Offline?.record?.prepared?.offline ? downloadWhole : publicStore ? publicStore.downloadSessionAudio.bind(null,publicAudioManifest) : audioLoader.downloadAudio.bind(null,audioUrl))({
          audioDownload: session.audioDownload,
          signal,
          onProgress: audioStatus.progress,
          onPhase: audioStatus.phase
        }),
        publicStore ? Promise.resolve(null) : fetch(previewUrl, { cache: 'no-store', signal })
      ]);
      signal.throwIfAborted();
      if (!publicStore && !previewResponse.ok) throw new Error('Không tải được bản nghe thử.');
      audioStatus.phase('Đang chuẩn bị trình phát…');
      encryptedAudio = encrypted;
      if (term1Offline?.record?.prepared?.offline && !resuming) {
        term1Offline.observe('audio_downloaded', { bytes: encrypted.size });
        preloadExamAudio(encrypted);
      }
      const previewBlob = publicStore ? encrypted : await previewResponse.blob();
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
      if (term1Offline?.record?.prepared?.offline) throw error;
    }
  }

  async function prepareSelectedStudent(retry = false) {
    const studentRef = elements.bootstrapStudent.value;
    const student = roster.find(item => item.ref === studentRef);
    if (!student || preparing || (!state.identityConfirmed && !state.listeningStartedAt && !state.attemptToken && !legacyListeningResume)) return;
    preparing = true;
    if ((retry || !elements.bootstrapRetry.hidden) && elements.bootstrapNotice.classList.contains('error')) {
      elements.bootstrapNotice.hidden = true;
      elements.bootstrapNotice.textContent = '';
      elements.bootstrapNotice.classList.remove('error');
    }
    const preparationStatus = beginLobbyAudioStatus(undefined, retry);
    const context = selectionContext;
    saveState({ studentRef, studentName: student.name, annotationRunId: state.annotationRunId || crypto.randomUUID() });
    elements.bootstrapStudent.disabled = true;
    try {
      verifiedListening=null;
      verifiedListening=await prepareListeningView();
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
      if (term1Offline && !term1Offline.active && !state.attemptToken && await term1Offline.reopenDepartedAttempt(studentRef)) {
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
          attemptToken: state.attemptToken || undefined,
          examSessionToken: state.examSessionToken || undefined,
          term1ContinuationVersion: 1,
          publicAudioVersion: 1,
          legacyElapsedSeconds: legacyListeningResume ? legacyUiState.audioTime : 0
        })
      });
      if (!isUuid(prepared.attemptToken) || !isUuid(prepared.examSessionToken)
          || (prepared.studentRef && prepared.studentRef !== studentRef)
          || (state.attemptToken && state.attemptToken !== prepared.attemptToken)
          || (state.examSessionToken && state.examSessionToken !== prepared.examSessionToken)) {
        throw new Error('Thông tin phiên chưa khớp người học. Bài cũ được giữ nguyên.');
      }
      if(term1Offline&&!term1Offline.active&&await term1Offline.restorePrepared(prepared,studentRef)){
        await restoreOffline(preparationStatus);return;
      }
      if (term1Offline && (prepared.resumeTerm1Offline ||
          (!prepared.listeningStartedAt && !prepared.readingStartedAt && !prepared.writingStartedAt))) {
        try{Object.assign(prepared, await term1Offline.prepare(prepared,{classCode,studentRef,mode:prepared.examMode||'lis_first'}));}
        catch(error){if(error.code!=='OFFLINE_NEW_DISABLED'&&!(demoOfflineEntry&&error.code==='OFFLINE_LEGACY'))throw error;if(term1Offline.record)await term1Offline.detachLatest();term1Offline=null;window.K56_TERM1_OFFLINE=null;}
      }
      const sameAttempt = !state.attemptToken || state.attemptToken === prepared.attemptToken;
      if (!term1Offline?.active && prepared.submissionRecoveryVersion !== 1) {
        const qualified = await apiRequest(`/api/term-tests/${testConfig.slug}/attempt/prepare`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ classCode, studentRef, mode: prepared.examMode || 'lis_first',
            attemptToken: prepared.attemptToken, examSessionToken: prepared.examSessionToken, submissionRecovery: 1 })
        }).catch(() => null);
        if (qualified?.submissionRecoveryVersion === 1 && qualified.attemptToken === prepared.attemptToken
            && qualified.examSessionToken === prepared.examSessionToken && qualified.generation === prepared.generation) {
          prepared.submissionRecoveryVersion = 1;
        }
      }
      const keepLocal = skill => sameAttempt && Number(state.draftRevisions?.[skill] || 0) > Number(prepared[skill + 'DraftRevision'] || 0);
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
        draftAckRevisions: { listening: prepared.listeningDraftRevision || 0, reading: prepared.readingDraftRevision || 0 }
      });
      // Tra danh tính không chặn tải audio; chỉ ghi bộ nhớ sau phiên đã được xác minh.
      rememberPreparedSelection(studentRef, context).catch(() => {});
      if (modeChanged) showNotice('Lượt đang làm giữ thứ tự đã chọn trước đó; link đã được cập nhật.');
      saveState({
        examSessionToken: prepared.examSessionToken,
        generation: Number(prepared.generation) || 0,
        listeningStartedAt: prepared.listeningStartedAt,
        listeningDeadlineAt: prepared.listeningDeadlineAt,
        attemptToken: prepared.attemptToken || state.attemptToken || '',
        drafts: { ...(state.drafts || {}), ...draftPatch },
        draftRevisions: revisionPatch,
        draftAckRevisions: { listening: prepared.listeningDraftRevision || 0, reading: prepared.readingDraftRevision || 0 }
      });
      if (term1Offline?.record?.prepared?.offline && !term1Offline.record.ready) {
        await downloadForSession(prepared, retry);
        if (!encryptedAudio) throw new Error('Chưa tải đủ audio.');
        const bytes=await decryptOfficialAudio(encryptedAudio,prepared);
        const expectedDuration=Number(prepared.timing?.listeningDurationSeconds);
        if(!Number.isFinite(expectedDuration)||!Number.isFinite(previewAudio.duration)||Math.abs(previewAudio.duration-expectedDuration)>2)
          throw new Error('Thời lượng audio chưa khớp đề; bài vẫn khóa và chưa chạy giờ. Hãy thử tải lại.');
        await finishAudioSave(new Blob([bytes],{type:'audio/mpeg'}));
      }
      if(term1Offline?.active&&prepared.term1ParallelEntry)Object.assign(prepared,term1Offline.sectionResponse());
      if (prepared.nextSection !== 'listening') {
        await enterExam(prepared);
        return;
      }
      const pendingListening=state.pendingSubmissions?.listening;
      const owner=JSON.stringify([storageKey,studentRef,prepared.examSessionToken,prepared.attemptToken,Number(prepared.generation)||0]);
      if(!term1Offline?.active&&pendingListening?.owner===owner){
        await loadScript('../k56-audio-recovery-term1-online-protected-v1.js');
        const reconcileListening=()=>window.K56AudioRecovery.acquireForSubmission({apiBase:appConfig.API_BASE_URL,classCode,
          slug:testConfig.slug,studentRef,token:prepared.examSessionToken,generation:prepared.generation});
        await reconcileListening();
        await enterExam(prepared,null,null,reconcileListening);
        return;
      }
      if (!term1Offline?.active) await downloadForSession(prepared, retry);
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
    if (term1Offline?.record?.prepared?.offline) return blob.arrayBuffer(); // Whole MP3 đã kiểm đủ hash/byte.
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
      (!src.includes('term1-online-protected-v1')||window.K56AudioRecovery.onlineProtectionVersion===1)) return Promise.resolve();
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
    if(!verifiedListening)verifiedListening=await prepareListeningView(started.content);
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
      // Bàn giao trong RAM khi trình duyệt chặn storage; không cần đọc lại nháp để nhận chủ.
      sessionState: sharedClient ? structuredClone(state) : null,
      generation: Number(started.generation ?? state.generation) || 0,
      audioRecoveryInitial: started,
      onlinePlayback,
      reconcileListening,
      listeningDeadlineAt: started.listeningDeadlineAt,
      serverNow: started.serverNow,
      audioVolume: Number(state.audioVolume) || 1,
      officialAudioElement: audioElement,
      officialAudioHash,
      reportModules,
      verifiedListening,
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
    if (previewAudio.hasAttribute('src')) {
      if (!previewAudio.paused) runAudioCommand(previewAudio,'pause','preview_finished',()=>previewAudio.pause());
      runAudioCommand(previewAudio,'clear_source','preview_finished',()=>previewAudio.removeAttribute('src'));
      runAudioCommand(previewAudio,'load','preview_finished',()=>previewAudio.load());
    }
    previewAudio.remove();
    revokePreview();
    await loadScript('listening-first-frame-term1-parallel-v1-protected-v1-online-media-v1-review300.js');
    await loadScript('../k56-shared/app-term1-listening-first-frame-v1-log-renewal-v1-listening-recovery-v1-jr1-review300-writing-e1.js?audioGoal=20261113-v1&v=20261023-submit-v1&ui=20261023-master170-v3&journal=20261024-startup-v2&ej=20261024-production-r1&resilience=20261027-v1&diagnostics=20261105-v2&writingSubmit=20261105-v1&outline=20261106-v1&offline=term1-20261107-v1&termK56Audio=20261108-v2&offlineNotice=20261108-v1&writingRecovery=20261112-v1&journalPilot=20261116-v1');
    if (term1Offline?.active) {
      const began=performance.now();
      while (!window.K56_TERM1_APP_READY) { if(performance.now()-began>20000)throw new Error('Màn làm bài chưa sẵn sàng; audio chưa phát.');await new Promise(ok=>setTimeout(ok,30)); }
    }
    await loadScript('../k56-audio-recovery.js?rev=20261014-audio-terminal-v1&resilience=20261027-v1&termK56Audio=20261108-v2');
    if(onlinePlayback){
      const began=performance.now();
      while(document.getElementById('listeningView')?.hidden!==false){
        if(!onlinePlayback.isCurrent()||performance.now()-began>20000)throw Error('Màn làm bài chưa sẵn sàng. Hãy tải lại để tiếp tục đúng lượt.');
        await new Promise(resolve=>setTimeout(resolve,30));
      }
    }
    const view=window.K56_TERM1_CBT_VIEW;
    const began=performance.now();
    while(!view?.isMounted()){
      if(performance.now()-began>8000)throw Error('Chưa dựng xong đề Listening.');
      await new Promise(resolve=>setTimeout(resolve,25));
    }
    view.attach();
    await loadScript('annotations.js?v=20261018-identity-v1');
  }

  async function enterOfflineListening() {
    const runtime=term1Offline, prepared=runtime.record.prepared;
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
    if(!verifiedListening)verifiedListening=await prepareListeningView(prepared.content);
    officialAudioHash=runtime.record.audioHash;
    const progress=runtime.record.player.position||0;
    if (progress>0 && !runtime.listeningRecoveryEnabled) audio.currentTime=Math.min(progress,audio.duration);
    const started=await runtime.start('listening');
    state.preparedAttempt={...prepared,...started};
    saveState({...started,studentRef:runtime.record.studentRef,identityConfirmed:true});
    await enterExam({...prepared,...started},audio);
    if (!runtime.playerReady) throw new Error('Bộ điều khiển audio chưa sẵn sàng. Bài được giữ.');
    if (!runtime.record.sections.listening.sealed && !runtime.record.player.ended && !runtime.record.player.held
      && !(runtime.listeningRecoveryEnabled && runtime.record.listeningCheckpoint)) {
      const player=window.K56_LISTENING_AUDIO, attempt=runtime.record;
      const current=()=>player===window.K56_LISTENING_AUDIO && runtime.record===attempt && runtime.owned;
      try {
        if (progress>0) await player.play('exam_start');
        else await startOfficialAudio(audio,()=>player.play('exam_start'),current,reportPreview);
      } catch {
        if (current()) player?.playBlocked();
      }
    } else if(!runtime.reviewEnabled && runtime.record.player.ended&&!runtime.record.sections.listening.sealed) {
      const form=document.getElementById('listeningView'),submit=document.createElement('button');submit.type='submit';submit.hidden=true;submit.dataset.autoSubmit='true';form.append(submit);form.requestSubmit(submit);
    }
  }

  async function restoreOffline(preparationStatus) {
    const runtime=term1Offline;
    // Keep the restored exam usable while the new immutable shell is verified.
    // If updating fails, the existing verified shell and current draft remain.
    if(navigator.onLine!==false)void runtime.prepareCache().catch(()=>{
      runtime.observe('offline_shell_update_failed',{errorCode:'OFFLINE_SHELL_UPDATE_FAILED'});
    });
    await runtime.refreshCompletedElsewhere();
    const listening = runtime.record.sections.listening;
    if (listening?.startedAt && !listening.sealed && !listening.interrupted && !runtime.record.player.ended) {
      if (!(runtime.listeningRecoveryEnabled && runtime.record.listeningCheckpoint)) await runtime.interruptListening('page_interrupted');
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
    if(runtime.record.departure || (runtime.submissionRecovery && runtime.pending)){
      runtime.mount({snapshot:()=>runtime.record.snapshot||{},host:root.querySelector('.page-shell')||root});
    }
    const audioStatus = preparationStatus || beginLobbyAudioStatus();
    try {
      verifiedListening=await prepareListeningView(p.content);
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
  let onlineStartEpoch=0;
  window.addEventListener('pagehide',()=>{onlineStartEpoch++;});

  function onlineStartObservation(commandSequence) {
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
          queued.push({type: 'audio_observed', data: {action: 'term_k56_media_continuity', checkpointState: {
            telemetryVersion: 1, assetId: testConfig.slug, mode: 'online', phase, commandSequence, commandStep: ++commandStep,
            elapsedPageMs: Math.round(performance.now()), ...details
          }}});
          schedule();
        } catch { /* Diagnostics are best effort. */ }
      };
    } catch { return () => {}; }
  }

  elements.bootstrapStart.addEventListener('click', async () => {
    if (elements.bootstrapStart.disabled || !encryptedAudio || !verifiedListening || preparing) return;
    preparing = true;
    elements.bootstrapStart.disabled = true;
    elements.bootstrapStart.textContent = 'Đang mở đề và audio...';
    let startingAudio = null, entered = false, startingLifecycle, releaseSource;
    const epoch=++onlineStartEpoch;
    const {attemptToken,examSessionToken}=state;
    const generation=Number(state.generation)||0;
    const isCurrent=()=>epoch===onlineStartEpoch&&state.attemptToken===attemptToken
      &&state.examSessionToken===examSessionToken&&(Number(state.generation)||0)===generation;
    const observe = term1Offline?.active ? () => {} : onlineStartObservation(epoch);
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
      if (term1Offline?.active) {
        term1Offline.listeningStartIntent = performance.now();
        await enterOfflineListening();entered=true;return;
      }
      if (localDemo) {
        officialAudioHash=await hashAudio(await encryptedAudio.arrayBuffer());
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
      await loadScript('../k56-audio-recovery-term1-online-protected-v1.js');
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
      observe('native_start_received', {requestRevision: recovery.revision,
        serverRevision: started.audioStateRevision, requestGeneration: generation, serverGeneration: started.generation});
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
      officialAudioHash=await hashAudio(decrypted);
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
      if(!isCurrent()||(Number(started.generation)||0)!==generation) {
        observe('reply_discarded', {reason: 'scope_changed_before_play', requestRevision: recovery.revision,
          serverRevision: started.audioStateRevision, requestGeneration: generation, serverGeneration: started.generation});
        throw Error('Lượt Listening đã thay đổi.');
      }
      saveState({
        listeningStartedAt: started.listeningStartedAt,
        listeningDeadlineAt: started.listeningDeadlineAt,
        listeningRecoverySeconds: Number(started.listeningRecoverySeconds) || 0,
        generation: Number(started.generation) || 0,
        serverTimeOffsetMs: (window.IZONE_EXAM_CLOCK?.offset(started.serverNow) ?? (Date.parse(started.serverNow) - Date.now())),
        audioVolume: officialAudio.volume
      });
      legacyListeningResume = false;
      let unlockRecorded = false;
      const lifecycle=createListeningPlayer({audio:officialAudio,isCurrent,skill:()=> 'listening',
        emit:emitPlayer,onInterruption:()=>{}});
      startingLifecycle=lifecycle;
      const onlinePlayback={isCurrent,lifecycle,releaseSource,onAnswersUnlocked(){
        if (!unlockRecorded) { unlockRecorded = true; observe('answers_unlocked'); }
      }};
      await enterExam(started, officialAudio, onlinePlayback);
      if(!isCurrent()||!officialAudio.isConnected||typeof onlinePlayback.attachController!=='function'
          ||!document.getElementById('listeningQuestions')?.getClientRects().length)throw Error('Màn làm bài chưa sẵn sàng. Hãy tải lại để tiếp tục đúng lượt.');
      if(!loading.manual&&resumeAt<officialAudio.duration){
        observe('play_requested');
        try { await lifecycle.command('play','online_exam_start',()=>officialAudio.play()); observe('play_resolved'); }
        catch(error){
          observe('play_rejected', {reason: error?.name==='NotAllowedError' ? 'play_not_allowed' : 'play_failed'});
          if(error?.name!=='NotAllowedError')throw error;
        }
      }
      if(!isCurrent()) {
        observe('reply_discarded', {reason: 'scope_changed_after_play', requestGeneration: generation, serverGeneration: started.generation});
        throw Error('Lượt Listening đã thay đổi.');
      }
      onlinePlayback.attachController();
      entered = true;
    } catch (error) {
      if (error?.code==='AUDIO_OWNER_CONFLICT') observe('start_rejected', {reason: 'owner_conflict'});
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
      const message=`Chưa thể bắt đầu: ${error.userMessage || error.message}. Đề vẫn đang khóa.`;
      showNotice(message,true);
      const notice=document.getElementById('notice');
      if(startingAudio&&notice&&!elements.bootstrapNotice.isConnected){
        notice.textContent=message;
        notice.className='notice error';
        notice.hidden=false;
        const retry=document.createElement('button');
        retry.type='button';
        retry.textContent='Tải lại để tiếp tục';
        retry.onclick=()=>term1Offline?.departureSkill
          ? term1Offline.requestDeparture('reload', () => window.location.reload())
          : (window.TERM_TEST_ALLOW_NAVIGATION=true, window.location.reload());
        notice.append(retry);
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
      if (!term1Offline?.owned || term1Offline.record!==record || state.listeningStartedAt) return;
      preparing=true;
      elements.bootstrapStudent.disabled=true;
      setStartAvailability();
      try {
        await finishAudioSave(blob);
        if (!term1Offline?.owned || term1Offline.record!==record) return;
        elements.bootstrapNotice.hidden=true;
        elements.bootstrapRetry.hidden=true;
        const current=term1Offline.sectionResponse();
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
    if (term1Offline?.active && encryptedAudio && !preparedPlayer && !state.listeningStartedAt) {
      elements.bootstrapRetry.hidden = true;
      elements.bootstrapNotice.hidden = true;
      preloadExamAudio(encryptedAudio);
    } else void prepareSelectedStudent(true);
  });
  elements.bootstrapConfirmPrefilled.addEventListener('click', () => {
    showIdentityConfirmation(roster.find(item => item.ref === elements.bootstrapStudent.value));
  });
  elements.bootstrapChangeStudent.addEventListener('click', async () => {
    if (sharedMemory) {
      if (preparing) { showNotice('Đang kiểm phiên. Hãy chờ xong trước khi đổi người học.'); return; }
      if(term1Offline?.record)await term1Offline.persist();
      const snapshot = sharedMemory.read();
      const cleared = await sharedMemory.forgetAtomic(snapshot.revision);
      if (cleared.status !== 'empty') { showNotice('Chưa xóa được lựa chọn chung. Bài và nháp vẫn được giữ.', true); return; }
      if(term1Offline?.record)await term1Offline.detachLatest();
      ++selectionGeneration;
      selectionContext = null;
      // Bài cũ giữ theo chủ, đồng hồ máy chủ không dừng hoặc cấp lại thời gian.
      if (state.listeningStartedAt || state.readingStartedAt || state.writingStartedAt) {
        productState.unbind();
        window.TERM_TEST_ALLOW_NAVIGATION = true;
        location.reload();
        return;
      }
      productState.unbind();
      applyStorageBinding(productState.current());
      state = {};
      legacyListeningResume = false;
      elements.bootstrapStudent.disabled = false;
      elements.bootstrapStudent.value = '';
      resetPreparation();
      roster = [];
      initialize();
      return;
    }
    if (hasActiveExam()) {
      showNotice('Lượt thi đang giữ danh tính đã xác nhận; chưa thể đổi người học.', true);
      return;
    }
    try {
      if (studentMemory?.clear() === false) throw new Error('Trình duyệt chưa xác nhận việc xóa học viên đã nhớ.');
      pendingStudent = null;
      elements.bootstrapStudent.value = '';
      elements.bootstrapConfirmPrefilled.hidden = true;
      resetPreparation();
      elements.bootstrapStudent.focus();
      showNotice('Đã xóa học viên đã nhớ trên thiết bị này. Hãy chọn lại trước khi vào bài.');
    } catch (error) {
      showNotice(`Chưa thể đổi học viên: ${error.message}`, true);
    }
  });
  // Engine gọi sau khi đã giữ nháp thành công; không đổi chủ bài đang có.
  const changeStudentNow = async () => {
    if(term1Offline?.record)await term1Offline.persist();
    const snapshot = sharedMemory.read();
    if ((await sharedMemory.forgetAtomic(snapshot.revision)).status !== 'empty') return false;
    if(term1Offline?.record)await term1Offline.detachLatest();
    ++selectionGeneration;
    productState.unbind();
    window.TERM_TEST_ALLOW_NAVIGATION = true;
    location.reload();
    return true;
  };
  if (sharedMemory) window.TERM_TEST_CHANGE_STUDENT = () => term1Offline?.departureSkill
    ? term1Offline.requestDeparture('leave', changeStudentNow) : changeStudentNow();
  elements.bootstrapStudent.addEventListener('change', () => {
    if (hasActiveExam()) {
      elements.bootstrapStudent.value = state.studentRef || '';
      return;
    }
    resetPreparation();
    ++selectionGeneration;
    elements.bootstrapConfirmPrefilled.hidden = true;
    showIdentityConfirmation(roster.find(item => item.ref === elements.bootstrapStudent.value));
  });

  window.addEventListener('storage', event => {
    if (!studentMemory || hasActiveExam()) return;
    let isLocalStorage = false;
    try { isLocalStorage = event.storageArea === localStorage; } catch { return; }
    if (!isLocalStorage || (event.key !== null && event.key !== studentMemory.memoryKey)) return;
    const remembered = studentMemory.candidate(roster);
    if (!remembered) {
      pendingStudent = null;
      elements.bootstrapStudent.value = '';
      elements.bootstrapConfirmPrefilled.hidden = true;
      resetPreparation();
      return;
    }
    elements.bootstrapStudent.value = remembered.ref;
    elements.bootstrapConfirmPrefilled.hidden = false;
  });

  let initializing = false;
  let initializeAgain = false;
  // Chỉ khôi phục lượt đã bắt đầu bằng token đang lưu; không dựa vào roster mở lượt mới.
  async function restoreStartedAttempt() {
    if ((!isUuid(state.attemptToken) && !isUuid(state.examSessionToken)) || !isUuid(state.studentRef)
      || !(state.listeningStartedAt || state.readingStartedAt || state.writingStartedAt)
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
    await prepareSelectedStudent();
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
          query.set('class', picker.value);
          location.assign(`${location.pathname}?${query.toString()}${location.hash}`);
        });
        elements.bootstrapClass.after(picker);
        elements.bootstrapStudent.disabled = true;
        showNotice('Trình duyệt đã nhớ bạn. Hãy chọn lớp của bài muốn mở; không cần chọn lại tên.');
      } else showNotice('Link chưa có mã lớp hợp lệ. Hãy mở link bài của lớp được giao.', true);
      return;
    }
    initializing = true;
    try {
      await initializeStudentMemory();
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
      if (sharedClient && !state.studentRef) {
        const generation = selectionGeneration;
        try {
          const resolved = entryResolution && sharedClient.isCurrent(entryResolution)
            ? entryResolution : await sharedClient.resolveRemembered({ classHint: classCode });
          entryResolution = null;
          const selected = selectAlias(resolved, { classHint: classCode });
          if (selected.status === 'unique' && generation === selectionGeneration && sharedClient.isCurrent(resolved)) {
            const student = { ref: selected.alias.studentRef, name: selected.alias.studentName };
            roster = [student];
            elements.bootstrapClass.textContent = `Lớp ${selected.alias.classCode}`;
            elements.bootstrapStudent.replaceChildren(new Option(student.name, student.ref));
            startSelection(student, resolved);
            await prepareSelectedStudent();
            return;
          }
          if (resolved.snapshot?.status === 'ok' && ['missing', 'ambiguous'].includes(selected.status)) {
            showNotice(selected.status === 'missing'
              ? 'Người đã nhớ chưa có quyền làm bài test của lớp này. Hãy kiểm tra link hoặc dùng Đổi người học; danh tính cũ vẫn được giữ.'
              : 'Chưa tìm được duy nhất một hồ sơ của bạn trong bài này. Nhờ giảng viên kiểm tra; danh tính đã nhớ vẫn được giữ.', true);
          }
        } catch {
          showNotice('Chưa kiểm được người đã nhớ. Bạn có thể chọn tên bên dưới; lựa chọn cũ vẫn được giữ.');
        }
      }
      if (identityDialog.open) return;
      const data = await apiRequest(`/api/term-tests/roster?class=${encodeURIComponent(classCode)}&test=${encodeURIComponent(testConfig.slug)}`);
      roster = data.students || [];
      elements.bootstrapClass.textContent = `Lớp ${data.class.name}`;
      const options = [new Option('Nhấn để chọn', '')];
      for (const student of roster) options.push(new Option(student.name, student.ref));
      elements.bootstrapStudent.replaceChildren(...options);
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
        await prepareSelectedStudent();
      } else {
        const remembered = studentMemory?.candidate(roster);
        if (remembered) {
          elements.bootstrapStudent.value = remembered.ref;
          elements.bootstrapConfirmPrefilled.hidden = false;
          elements.bootstrapDownloadStatus.textContent = 'Đã gợi ý học viên từng dùng trên thiết bị này. Hãy xác nhận trước khi chuẩn bị bài.';
        } else {
          elements.bootstrapDownloadStatus.textContent = 'Hãy chọn họ và tên để bắt đầu tải audio.';
        }
        elements.bootstrapDownloadStep.dataset.state = 'active';
      }
    } catch (error) {
      if (classCode === 'CODEXDEMO56' && recoverFromServerReset(error)) return;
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
    term1Offline?.handleNativeDeparture(event);
    downloadController?.abort();
    discardPreparedPlayer();
    runAudioCommand(previewAudio,'pause','preview_stopped',()=>previewAudio.pause());
    revokePreview();
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted || !term1Offline?.record?.departure) return;
    window.TERM_TEST_ALLOW_NAVIGATION = true;
    location.reload();
  });
  window.addEventListener('online', () => {
    // The owned run already flushes its outbox on reconnect. Admission can replace its local sections.
    if (term1Offline?.active || window.TERM_TEST_BOOTSTRAP) return;
    if (encryptedAudio || preparing) return;
    if (initializing) { initializeAgain = true; return; }
    if (roster.length) prepareSelectedStudent();
    else initialize();
  });

  // Phòng tải lại audio vẫn giữ cảnh báo khi lượt thi đã bắt đầu.
  window.addEventListener('beforeunload', event => {
    if (!window.TERM_TEST_ALLOW_NAVIGATION && term1Offline?.active && term1Offline.armNativeDeparture(event)) return;
    if (window.TERM_TEST_LEAVE_GUARD_READY || window.TERM_TEST_ALLOW_NAVIGATION || ['complete', 'listening-only', 'writing-prep', 'writing'].includes(query.get('demo'))) return;
    const active = state.studentRef && !state.completed && (
      (state.listeningStartedAt && !state.listeningSubmitted)
      || (state.readingStartedAt && !state.readingSubmitted)
      || (state.writingStarted && !state.writingSubmitted));
    if (!active) return;
    event.preventDefault(); event.returnValue = true;
  });

  if (term1Offline?.active) restoreOffline().catch(error=>{showNotice(error.message,true);term1Offline.mount({snapshot:()=>term1Offline.record.snapshot||{},host:root});});
  else initialize();
}());
