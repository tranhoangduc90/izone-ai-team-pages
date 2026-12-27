(async function () {
  'use strict';

  const testConfig = window.TERM_TEST_CONFIG;
  const appConfig = window.TERM_TEST_APP_CONFIG;
  const root = document.getElementById('app');
  const clientBuild = '20260829-all-student-confirmation-v2';
  const query = new URLSearchParams(window.location.search);
  let classCode = (query.get('class') || '').trim().toUpperCase();
  const miniAnswerSheet = testConfig?.slug === 'mini-test-lesson-5' && !window.TERM_TEST_CONTENT;
  let miniConfirmed = false;
  let miniGeneration = 0;
  let miniEpoch = 0;
  let miniOffline = null;
  let miniCbt = null;
  let miniJourney=window.TERM_TEST_BOOTSTRAP?.miniJourney;
  const audioAppReady = window.TERM_TEST_BOOTSTRAP?.audioAppReady;
  const listeningViewReady = window.TERM_TEST_BOOTSTRAP?.listeningViewReady;
  let waitingForListeningAudio = Boolean(audioAppReady);
  const termPaper=document.body.dataset.termPaperJourney==='1'&&['term-test-1','term-test-2'].includes(testConfig?.slug)&&classCode!=='CODEXDEMO806';
  const miniPrefix = '/api/term-tests/mini-test-lesson-5/answer-sheet';
  const requestedDemo = query.get('demo') || '';
  const retakeConfig = window.TERM_TEST_RETAKE_CONFIG || {};
  const listeningTimer = window.TERM_TEST_BOOTSTRAP?.listeningTimer;
  const listeningOnly = Boolean(listeningTimer) || retakeConfig.mode === 'listening-only';
  const writingConfig = listeningOnly ? null : (window.TERM_TEST_CONTENT?.writing || null);
  const deferResultsUntilComplete = listeningOnly ? false : Boolean(window.TERM_TEST_CONTENT?.deferResultsUntilComplete);
  const readingMinutes = Math.max(1, Number(window.TERM_TEST_CONTENT?.timing?.readingMinutes) || 60);
  const writingMinutes = Math.max(1, Number(window.TERM_TEST_CONTENT?.timing?.writingMinutes) || 60);
  const writingTasks = Array.from(writingConfig?.tasks || []);
  const writingTaskLabels = writingTasks.map(task => task.label || task.id).join(' và ');
  const writingPrepNotice = 'Bạn đã hoàn thành Listening và Reading. Kết quả sẽ mở sau khi bạn nộp Writing.';
  const demoMode = window.TERM_TEST_CONTENT?.variant === 'semantic-html'
    && ['complete', 'listening-only', 'writing-prep', 'writing'].includes(requestedDemo)
    ? requestedDemo
    : '';

  if (!testConfig || !appConfig || !root) return;
  const { createWritingSubmission } = await import('../shared/writing-submission.mjs?v=20261105-writing-submit-v1');
  if(!window.IZONE_EXAM_CLOCK)await import('../shared/exam-clock.js?v=20261026-v1&resilience=20261027-v1');

  if (!classCode && !window.TERM_TEST_CONTENT && !demoMode) {
    const { redirectRememberedTestClass } = await import('../../shared/test-student-class.js?v=20261018-identity-v1');
    if (await redirectRememberedTestClass({ root, apiBase: appConfig.API_BASE_URL, testSlug: testConfig.slug })) return;
  }
  let allowExamNavigation=false;

  let paperIdentity = null, createPaperIdentity = null;
  if (!window.TERM_TEST_CONTENT && !demoMode && classCode !== 'CODEXDEMO806') {
    try {
      const module = await import('../../shared/test-student-identity.js?v=20261018-identity-v1');
      createPaperIdentity = () => module.createTestStudentIdentity({ product: testConfig.slug, classCode,
        ...(miniAnswerSheet ? { suffix: ':paper:login' } : {}), getStorages: availableStorages,
        requestIdentity: input => apiRequest(`/api/term-tests/${testConfig.slug}/student-identity`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input)
        }) });
      paperIdentity = createPaperIdentity();
      window.TERM_TEST_STORAGE_SCOPE = paperIdentity.current().scope;
      window.TERM_TEST_SHARED_IDENTITY_ENABLED = true;
      window.TERM_TEST_CHANGE_STUDENT = async () => {
        if(miniJourney?.paper){
          await miniJourney.saveDrafts(state.drafts,state.draftRevisions);
          await miniJourney.close();
        }
        if ((await paperIdentity.forget()).status !== 'empty') return false;
        allowExamNavigation = true; location.reload(); return true;
      };
    } catch {
      root.textContent = 'Chưa tải đủ phần mở bài. Hãy tải lại; nháp và lượt thi đã lưu vẫn được giữ.';
      return;
    }
  }
  let storageScope = (listeningOnly && !listeningTimer ? String(retakeConfig.storageScope || ':listening-retake:missing') : '')
    + (window.TERM_TEST_STORAGE_SCOPE || '');
  let paperPointerKey = paperIdentity?.current().keys?.state || '';
  let storageKey = paperIdentity ? paperPointerKey : `izone-test:${testConfig.slug}:${classCode}${storageScope}`;
  const persistedSession = paperIdentity ? paperIdentity.current().state : miniAnswerSheet ? {} : readSession();
  const incoming = window.TERM_TEST_BOOTSTRAP?.sessionState;
  const officialTerm1Result = window.TERM_TEST_BOOTSTRAP?.officialTerm1Result;
  const offlineIdentity = window.TERM_TEST_BOOTSTRAP?.offlineSectionIdentity;
  const offlineReadingIdentity = offlineIdentity?.section === 'reading';
  const offlineListeningIdentity = offlineIdentity?.section === 'listening';
  const incomingIdentity = window.TERM_TEST_BOOTSTRAP?.verifiedIdentity || offlineIdentity || window.TERM_TEST_BOOTSTRAP?.restoredIdentity;
  const canUseIncoming = incoming && incomingIdentity?.testSlug === testConfig.slug && incomingIdentity.classCode === classCode
    && incomingIdentity.studentRef === incoming.studentRef
    && ((incomingIdentity.attemptToken && incomingIdentity.attemptToken === incoming.attemptToken)
      || (incomingIdentity.examSessionToken && incomingIdentity.examSessionToken === incoming.examSessionToken));
  const restoredSession = officialTerm1Result ? {studentRef:officialTerm1Result.studentRef} : canUseIncoming
    ? { ...incoming, ...(persistedSession.studentRef === incoming.studentRef
      && persistedSession.attemptToken === incoming.attemptToken
      && persistedSession.examSessionToken === incoming.examSessionToken ? persistedSession : {}) }
    : persistedSession;
  const state = {
    stage: 'loading',
    roster: [],
    className: classCode,
    studentRef: '',
    studentName: '',
    studentIdentitySource: '',
    clientSubmissionId: '',
    clientSubmissionStudentRef: '',
    examSessionToken: '',
    attemptToken: '',
    listeningStartedAt: '',
    listeningDeadlineAt: '',
    readingDeadlineAt: '',
    writingDeadlineAt: '',
    serverTimeOffsetMs: 0,
    audioVolume: 1,
    examMode: 'lis_first',
    readingSubmitted: false,
    listeningSubmitted: false,
    completed: false,
    writingStarted: false,
    writingSubmitted: false,
    writingDirty: false,
    writingRevision: 0,
    writingAckRevision: 0,
    writingServerRevision: null,
    writingConfirmedDraft: null,
    writingUnconfirmedDraft: null,
    writingConflict: null,
    writingRecovery: [],
    drafts: { listening: {}, reading: {}, writing: { task1: '', task2: '' } },
    draftRevisions: { listening: 0, reading: 0 },
    draftAckRevisions: { listening: 0, reading: 0 },
    writingLayout: { activeTask: 'task1', splits: {} },
    frozenAnswers: { listening: null, reading: null },
    result: null,
    attemptReview: null,
    ...restoredSession,
    drafts: {
      listening: { ...(restoredSession.drafts?.listening || {}) },
      reading: { ...(restoredSession.drafts?.reading || {}) },
      writing: {
        task1: String(restoredSession.drafts?.writing?.task1 || ''),
        task2: String(restoredSession.drafts?.writing?.task2 || '')
      }
    },
    writingLayout: {
      activeTask: String(restoredSession.writingLayout?.activeTask || 'task1'),
      splits: { ...(restoredSession.writingLayout?.splits || {}) }
    },
    frozenAnswers: {
      listening: restoredSession.frozenAnswers?.listening || null,
      reading: restoredSession.frozenAnswers?.reading || null
    },
    draftRevisions: {
      listening: Number(restoredSession.draftRevisions?.listening) || 0,
      reading: Number(restoredSession.draftRevisions?.reading) || 0
    },
    draftAckRevisions: {
      listening: Number(restoredSession.draftAckRevisions?.listening) || 0,
      reading: Number(restoredSession.draftAckRevisions?.reading) || 0
    },
    writingRevision: Number(restoredSession.writingRevision) || 0,
    writingAckRevision: Number(restoredSession.writingAckRevision) || 0,
    writingServerRevision: Number.isSafeInteger(restoredSession.writingServerRevision)
      && restoredSession.writingServerRevision >= 0 ? restoredSession.writingServerRevision : null,
    writingRecovery: Array.isArray(restoredSession.writingRecovery) ? restoredSession.writingRecovery.slice(0, 5) : []
  };
  if(!demoMode)window.IZONE_EXAM_CLOCK?.configure(() => apiRequest(`/api/term-tests/${testConfig.slug}/clock`));

  // Trình duyệt chặn một kho lưu vẫn cho chọn tên và dùng kho còn lại.
  function availableStorages() {
    return ['sessionStorage', 'localStorage'].flatMap(name => {
      try { return window[name] ? [window[name]] : []; } catch { return []; }
    });
  }

  // exam-journal-20261023: mặc định tắt, khởi tạo nền và chỉ đọc state.
  let examJournal = null;
  if (appConfig.EXAM_JOURNAL_ENABLED === true) {
    const endpoint=appConfig.EXAM_JOURNAL_BASE_URL||appConfig.API_BASE_URL+'/api/term-tests/'+testConfig.slug;
    const build=appConfig.EXAM_JOURNAL_BUILD||'unknown';
    function getJournalState(){
      const journey=miniJourney?.view();
      return {...state,classCode,
        examSessionToken:journey?.examSessionToken||state.examSessionToken,
        generation:journey?.generation??(miniAnswerSheet?miniGeneration:Number(state.generation||0)),
        clientRunId:window.TERM_TEST_BOOTSTRAP?.clientRunId||'',examSessionId:window.TERM_TEST_BOOTSTRAP?.examSessionId||'',
        historyEpoch:window.TERM_TEST_BOOTSTRAP?.historyEpoch||''};
    }
    if(miniJourney?.connectJournal&&!miniJourney.paper){
      miniJourney.connectJournal({endpoint,build,getState:getJournalState,onConnected:bridge=>{examJournal=bridge;}});
    }else{
      void import('../shared/exam-journal/bridge-recovery-v1-log-renewal-v1-jr1.mjs?v=20261116-term1-pilot-v1').then(({connectExamJournal})=>{
        examJournal=connectExamJournal({enabled:true,endpoint,testSlug:testConfig.slug,build,getState:getJournalState});
        miniJourney?.setJournal?.(examJournal);
      }).catch(()=>{});
    }
  }

  function readSession() {
    for (const storage of availableStorages()) {
      try {
        const restored = JSON.parse(storage.getItem(storageKey) || '{}');
        if (Object.keys(restored).length) return restored;
      } catch {
        // Bộ nhớ trình duyệt có thể bị chặn; tiếp tục với nguồn còn lại.
      }
    }
    return {};
  }

  function saveSession() {
    try { if (typeof examJournal !== 'undefined') examJournal?.stateChanged('save_requested'); } catch {}
    if (miniAnswerSheet && !miniConfirmed) return true;
    if (!storageKey) return !state.studentRef;
    if (activeMiniOffline()) miniOffline.saveSnapshot(miniOfflineSnapshot());
    if (miniCbt) void miniCbt.saveDrafts(state.drafts, state.draftRevisions).catch(() => {});
    if(miniJourney){
      const writing=miniJourney.view().nextSection==='writing';
      const revision=state.writingRevision;
      void miniJourney.saveDrafts(state.drafts,{...state.draftRevisions,writing:revision}).then(saved=>{
        if(saved&&writing&&revision===state.writingRevision&&!state.writingSubmitted)setWritingSaveStatus('Đã lưu nháp trên máy');
      }).catch(()=>showNotice('Chưa lưu được nháp trên máy. Hãy tải bài làm về máy.','error'));
    }
    const serialized = JSON.stringify({
      generation: miniJourney?.view().generation ?? miniGeneration,
      studentRef: state.studentRef,
      studentName: state.studentName,
      studentIdentitySource: state.studentIdentitySource,
      clientSubmissionId: state.clientSubmissionId,
      clientSubmissionStudentRef: state.clientSubmissionStudentRef,
      examSessionToken: state.examSessionToken,
      attemptToken: state.attemptToken,
      continuationSection: miniJourney?.view().continuationSection,
      continuationResume: state.continuationResume,
      listeningStartedAt: state.listeningStartedAt,
      listeningDeadlineAt: state.listeningDeadlineAt,
      readingDeadlineAt: state.readingDeadlineAt,
      writingDeadlineAt: state.writingDeadlineAt,
      serverTimeOffsetMs: state.serverTimeOffsetMs,
      audioVolume: state.audioVolume,
      examMode: state.examMode,
      nextSection: state.nextSection,
      readingSubmitted: state.readingSubmitted,
      listeningSubmitted: state.listeningSubmitted,
      completed: state.completed,
      writingStarted: state.writingStarted,
      writingSubmitted: state.writingSubmitted,
      writingDirty: state.writingDirty,
      writingRevision: state.writingRevision,
      writingAckRevision: state.writingAckRevision,
      writingServerRevision: state.writingServerRevision,
      writingConfirmedDraft: state.writingConfirmedDraft,
      writingUnconfirmedDraft: state.writingUnconfirmedDraft,
      writingPendingAttempt: state.writingPendingAttempt,
      writingConflict: state.writingConflict,
      writingRecovery: state.writingRecovery,
      drafts: state.drafts,
      pendingSubmissions: state.pendingSubmissions,
      draftRevisions: state.draftRevisions,
      draftAckRevisions: state.draftAckRevisions,
      writingLayout: state.writingLayout,
      writingPlanning: state.writingPlanning,
      frozenAnswers: state.frozenAnswers
    });
    let saved = false;
    for (const storage of availableStorages()) {
      try {
        storage.setItem(storageKey, serialized);
        if (storage.getItem(storageKey) === serialized) {
          saved = true;
          if (miniAnswerSheet && paperPointerKey) storage.setItem(paperPointerKey, serialized);
        }
      } catch {
        // Bản Writing vẫn được lưu qua API; không làm gián đoạn bài thi nếu bộ nhớ máy đầy.
      }
    }
    let warning = document.getElementById('termLocalDraftWarning');
    if (!saved && !warning) {
      warning = document.createElement('aside'); warning.id = 'termLocalDraftWarning';
      warning.className = 'notice error'; warning.setAttribute('role', 'alert');
      warning.textContent = 'Trình duyệt chưa giữ được bản nháp trên thiết bị. Đừng đóng hoặc tải lại trang khi bài chưa lưu lên máy chủ; hãy sao chép nội dung cần giữ trước khi rời.';
      root.prepend(warning);
    }
    if (warning) warning.hidden = saved;
    return saved;
  }

  function clearAllLocalAttemptData() {
    window.K67_ANSWER_EXPLANATIONS?.reset();
    const uiStorageKey = `izone-test-ui:${testConfig.slug}:${classCode}${storageScope}`;
    const interactionPrefix = `izone-test-interactions:${testConfig.slug}:${classCode}${storageScope}:`;
    for (const storage of availableStorages()) {
      try {
        storage.removeItem(storageKey);
        storage.removeItem(uiStorageKey);
        for (let index = storage.length - 1; index >= 0; index -= 1) {
          const key = storage.key(index);
          if (key?.startsWith(interactionPrefix)) storage.removeItem(key);
        }
      } catch {
        // Database đã được reset; tải lại trang vẫn cho phép bắt đầu lượt mới.
      }
    }
  }

  const progressMarkup = listeningOnly
    ? `<div class="progress-step" data-progress="listening">1. Listening</div>
        <div class="progress-step" data-progress="result">2. ${listeningTimer ? 'Đã nộp' : 'Kết quả'}</div>`
    : writingConfig
    ? `<div class="progress-step" data-progress="listening">1. Listening</div>
        <div class="progress-step" data-progress="reading">2. Reading</div>
        <div class="progress-step" data-progress="writing">3. Writing</div>
        <div class="progress-step" data-progress="result">4. Kết quả</div>`
    : `<div class="progress-step" data-progress="listening">1. Listening</div>
        <div class="progress-step" data-progress="reading">2. Reading</div>
        <div class="progress-step" data-progress="result">3. Kết quả</div>`;

  const writingMarkup = writingConfig ? `
      <section class="panel transition-card writing-prep-card" id="writingPrepView" hidden>
        <div class="transition-icon">✓</div>
        <p class="eyebrow">Reading đã được ghi nhận</p>
        <h2>Chuẩn bị phần Writing</h2>
        <p>Kết quả Listening và Reading đang được giữ kín. Khi sẵn sàng, hãy bắt đầu Writing và hoàn thành ${writingTaskLabels || 'bài viết'}.</p>
        <ul class="writing-prep-list">
          <li>Tổng thời gian: ${writingMinutes} phút. Còn 10 phút đồng hồ sẽ chuyển đỏ; hết giờ hệ thống tự thu bài và mở kết quả.</li>
          ${writingTasks.map(task => `<li>${task.label}: nên dành khoảng ${task.recommendedMinutes} phút và viết ít nhất ${task.minimumWords} từ.</li>`).join('')}
          <li>${miniJourney
            ? 'Bài viết tự lưu trên thiết bị này. Mở lại trên cùng thiết bị để tiếp tục.'
            : 'Bài viết được tự lưu trên hệ thống; đóng tab rồi mở lại vẫn có thể tiếp tục.'}</li>
        </ul>
        <button class="button button-primary" id="startWriting" type="button">Bắt đầu Writing</button>
      </section>

      <form class="panel writing-exam-view" id="writingView" hidden>
        <header class="writing-exam-header">
          <div>
            <p class="eyebrow">Phần 3 · Academic Writing</p>
            <h2>${writingTaskLabels || 'Academic Writing'}</h2>
          </div>
          <nav class="writing-task-tabs" id="writingTaskTabs" aria-label="Chọn Writing Task"></nav>
          <button class="button button-primary writing-submit" id="submitWriting" type="submit">Nộp bài Writing</button>
        </header>
        <section class="writing-save-conflict" id="writingConflict" role="status" hidden>
          <h3>Có hai bản bài viết khác nhau</h3>
          <p>Bài đang viết vẫn được giữ trên máy. Hãy đối chiếu bản đã lưu trước khi tiếp tục.</p>
          <div id="writingConflictDrafts"></div>
          <div class="form-actions">
            <button class="button button-secondary" id="writingUseServer" type="button">Dùng bản trên hệ thống</button>
            <button class="button button-primary" id="writingKeepLocal" type="button">Tiếp tục bản đang viết trên máy</button>
          </div>
        </section>
        <div class="writing-workspace" id="writingWorkspace"></div>
        <footer class="writing-task-footer">
          <button class="button button-secondary" id="previousWritingTask" type="button">← Previous Task</button>
          <span id="writingTaskPosition">${writingTasks.length === 1 ? (writingTasks[0]?.label || 'Writing') : `Task 1 · 1/${writingTasks.length}`}</span>
          <button class="button button-primary" id="nextWritingTask" type="button">Next Task →</button>
        </footer>
      </form>
      <details class="panel writing-recovery" id="writingRecovery" hidden>
        <summary>Bản bài viết được giữ để phục hồi</summary>
        <p>Các bản dưới đây được giữ trên thiết bị này. Bạn có thể đọc và sao chép nội dung khi cần.</p>
        <div id="writingRecoveryDrafts"></div>
      </details>
  ` : '';

  const listeningSavedMarkup = listeningOnly ? `
      <section class="panel transition-card" id="listeningSavedView" hidden>
        <div class="transition-icon">✓</div>
        <p class="eyebrow">Đã chấm bài Listening</p>
        <h2>${listeningTimer ? 'Máy chủ đã thu và chấm bài Listening' : 'Điểm và phân tích Listening đã sẵn sàng'}</h2>
        <p>${listeningTimer ? 'Bạn có thể đóng trang này.' : 'Reading và Writing không thuộc lượt thi bù này nên không hiển thị và không bị ghi đè.'}</p>
        <div class="form-actions transition-actions" ${listeningTimer ? 'hidden' : ''}>
          <button class="button button-primary" id="viewListeningResult" type="button">Xem điểm và phân tích Listening</button>
          <button id="startReading" type="button" hidden>Không dùng trong lượt thi bù</button>
        </div>
      </section>
  ` : (writingConfig || deferResultsUntilComplete) ? `
      <section class="panel transition-card" id="listeningSavedView" hidden>
        <div class="transition-icon">✓</div>
        <p class="eyebrow">Listening đã được ghi nhận</p>
        <h2>Chuẩn bị phần Reading</h2>
        <p>Kết quả Listening đang được giữ kín. Điểm và phân tích chỉ mở sau khi bạn hoàn thành ${writingConfig ? 'Reading và nộp Writing' : 'Reading'}.</p>
        <div class="form-actions transition-actions">
          <button class="button button-primary" id="startReading" type="button">Bắt đầu bài Reading</button>
        </div>
      </section>
  ` : `
      <section class="panel transition-card" id="listeningSavedView" hidden>
        <div class="transition-icon">✓</div>
        <p class="eyebrow">Đã chấm bài Listening</p>
        <h2>Điểm Listening đã được ghi độc lập</h2>
        <p>Reading chưa cần nộp ngay. Bạn có thể xem đầy đủ điểm và phân tích Listening, hoặc tiếp tục làm Reading.</p>
        <div class="form-actions transition-actions">
          <button class="button button-secondary" id="viewListeningResult" type="button">Xem kết quả Listening</button>
          <button class="button button-primary" id="startReading" type="button">Bắt đầu bài Reading</button>
        </div>
      </section>
  `;

  root.innerHTML = `
    <header class="topbar">
      <p class="eyebrow">IZONE · IELTS 6–7</p>
      <h1>${testConfig.title}</h1>
      <p>${testConfig.intro || 'Nhập đáp án từ answer sheet giấy. Listening được lưu trước, sau đó hệ thống mở Reading và chấm toàn bộ khi hoàn tất.'}</p>
    </header>
    <main class="page-shell">
      <div class="progress" aria-label="Tiến độ bài test">
        ${progressMarkup}
      </div>
      <div class="notice" id="notice" role="status">Đang tải danh sách lớp...</div>

      <section class="panel loading-card" id="loadingView">
        <div class="spinner" aria-hidden="true"></div>
        <strong>Đang chuẩn bị answer sheet...</strong>
      </section>

      <section class="panel identity-panel" id="identityView" hidden>
        <div class="identity-copy">
          <p class="eyebrow">Thông tin học viên</p>
          <h2 id="identityTitle">Chọn họ và tên</h2>
          <p id="classLabel"></p>
        </div>
        <label>
          Họ và tên
          <select id="studentSelect" required>
            <option value="">Nhấn để chọn</option>
          </select>
        </label>
        ${testConfig.allowTemporaryStudents ? `
          <form class="temporary-student-form" id="temporaryStudentForm" hidden>
            <p>Chỉ dùng mục này khi tên của bạn chưa có trong danh sách. Nhập đúng mã tạm giáo viên đã cấp.</p>
            <label>Họ và tên đầy đủ
              <input id="temporaryStudentName" type="text" minlength="2" maxlength="80" autocomplete="name" required>
            </label>
            <label>Mã tạm
              <input id="temporaryStudentCode" type="text" minlength="2" maxlength="16" pattern="[A-Za-z0-9_\\-]{2,16}" autocomplete="off" autocapitalize="characters" required>
            </label>
            <button class="button button-secondary" id="registerTemporaryStudent" type="submit">Xác nhận và làm bài</button>
          </form>` : ''}
        ${classCode === 'CODEXDEMO806'
          ? '<button class="button cbt-demo-reset" id="resetDemoData" type="button" disabled>Reset dữ liệu học viên</button>'
          : ''}
      </section>

      <form class="panel test-panel" id="listeningView" hidden>
        <div class="section-heading">
          <div>
            <p class="eyebrow">Phần 1</p>
            <h2 id="listeningTitle"></h2>
            <ul class="instructions" id="listeningInstructions"></ul>
          </div>
          <div class="answer-save-meta">
            <span class="answer-count" id="listeningCount">0/${testConfig.listening.controls.length} đã nhập</span>
            <span class="autosave-status" id="listeningSaveStatus" role="status">Đã lưu trên máy</span>
          </div>
        </div>
        <div class="questions-grid" id="listeningQuestions"></div>
        <div class="form-actions">
          <button class="button button-primary" id="submitListening" type="submit">Nộp bài Listening</button>
        </div>
      </form>

      ${listeningSavedMarkup}

      <form class="panel test-panel" id="readingView" hidden>
        <div class="section-heading">
          <div>
            <p class="eyebrow">Phần 2 · <span id="readingStudentName"></span></p>
            <h2 id="readingTitle"></h2>
            <ul class="instructions" id="readingInstructions"></ul>
          </div>
          <div class="answer-save-meta">
            <span class="answer-count" id="readingCount">0/${testConfig.reading.controls.length} đã nhập</span>
            <span class="autosave-status" id="readingSaveStatus" role="status">Đã lưu trên máy</span>
          </div>
        </div>
        <div class="questions-grid" id="readingQuestions"></div>
        <div class="form-actions">
          <button class="button button-primary" id="submitReading" type="submit">Nộp bài Reading</button>
        </div>
      </form>

      ${writingMarkup}

      <section class="panel transition-card" id="resultReadyView" hidden>
        <div class="transition-icon">✓</div>
        <p class="eyebrow">${writingConfig ? 'Đã nộp Writing' : 'Đã chấm xong'}</p>
        <h2>Kết quả của bạn đã sẵn sàng</h2>
        <p>${listeningOnly
          ? 'Listening đã được lưu, chấm và phân tích theo từng dạng bài. Điểm Reading và Writing được giữ nguyên.'
          : writingConfig
            ? `Listening và Reading đã được chấm, phân tích. Writing đang được chấm riêng và sẽ hiện điểm khi hoàn tất chấm ${writingTaskLabels || 'bài Writing'}.`
            : 'Cả Listening và Reading đã được lưu, chấm và phân tích theo từng dạng bài.'}</p>
        <button class="button button-primary" id="viewResult" type="button">Xem kết quả</button>
      </section>

      <section class="panel result-panel" id="resultView" hidden>
        <div class="result-heading">
          <div>
            <p class="eyebrow">Kết quả cá nhân</p>
            <h2 id="resultStudentName"></h2>
            <p id="resultMeta"></p>
          </div>
        </div>
        <div class="summary-grid" id="summaryGrid"></div>
        <p class="result-status" id="resultStatus"></p>
        <div class="form-actions result-actions">
          <button class="button button-primary" id="continueReadingFromResult" type="button" hidden>Tiếp tục làm Reading</button>
          <button class="button button-secondary" id="viewFullAttempt" type="button" hidden>Xem lại toàn bộ bài làm</button>
        </div>
        <div id="writingSubmissionResult" hidden></div>
        <div id="questionDetails"></div>
        <div class="skill-performance-list" id="skillPerformanceSections"></div>
      </section>
    </main>
  `;

  const elements = Object.fromEntries([
    'notice', 'loadingView', 'identityView', 'identityTitle', 'classLabel', 'studentSelect', 'resetDemoData',
    'temporaryStudentForm', 'temporaryStudentName', 'temporaryStudentCode', 'registerTemporaryStudent',
    'listeningView', 'listeningTitle', 'listeningInstructions', 'listeningQuestions', 'listeningCount', 'listeningSaveStatus', 'submitListening',
    'listeningSavedView', 'viewListeningResult', 'startReading', 'readingView', 'readingTitle', 'readingInstructions',
    'readingQuestions', 'readingCount', 'readingSaveStatus', 'readingStudentName', 'submitReading', 'resultReadyView',
    'viewResult', 'resultView', 'resultStudentName', 'resultMeta', 'summaryGrid',
    'skillPerformanceSections', 'questionDetails', 'resultStatus', 'continueReadingFromResult',
    'viewFullAttempt',
    'writingPrepView', 'startWriting', 'writingView', 'writingTaskTabs', 'writingWorkspace', 'submitWriting',
    'previousWritingTask', 'nextWritingTask', 'writingTaskPosition', 'writingSubmissionResult',
    'writingConflict', 'writingConflictDrafts', 'writingUseServer', 'writingKeepLocal',
    'writingRecovery', 'writingRecoveryDrafts'
  ].map(id => [id, document.getElementById(id)]));

  // Bộ nhớ dùng chung chỉ là gợi ý chọn tên cho hai lớp Writing đã mở thử.
  // Nó không chứa tên, lớp, mã lượt làm hay dữ liệu bài thi, và không tự mở lượt làm.
  const studentMemoryForAllClasses = !demoMode && classCode !== 'CODEXDEMO806';
  const studentMemory = {
    api: null,
    storage: null,
    key: '',
    checkbox: null,
    status: null,
    confirm: null,
    change: null,
    candidateRef: '',
    preferred: true
  };
  let identitySelectionBusy = false;
  let identityControlsBefore = [];

  function studentMemoryEnabled() {
    return studentMemoryForAllClasses && Boolean(studentMemory.api && studentMemory.storage && studentMemory.key);
  }

  function hasBoundAttempt() {
    const hasDraft = value => value && typeof value === 'object'
      && Object.values(value).some(item => String(item || '').trim());
    return Boolean(
      state.attemptToken
      || state.examSessionToken
      || state.listeningDeadlineAt
      || state.listeningSubmitted
      || state.readingDeadlineAt
      || state.writingStarted
      || state.writingSubmitted
      || state.completed
      || hasDraft(state.drafts?.listening)
      || hasDraft(state.drafts?.reading)
      || Object.values(state.drafts?.writing || {}).some(item => String(item || '').trim())
    );
  }

  function setIdentityControlsBusy(busy) {
    const controls = [
      elements.studentSelect,
      studentMemory.checkbox,
      studentMemory.confirm,
      studentMemory.change,
      elements.registerTemporaryStudent,
      elements.temporaryStudentName,
      elements.temporaryStudentCode
    ].filter(Boolean);
    if (busy) {
      identityControlsBefore = controls.map(control => [control, control.disabled]);
      for (const [control] of identityControlsBefore) control.disabled = true;
      return;
    }
    for (const [control, disabled] of identityControlsBefore) control.disabled = disabled;
    identityControlsBefore = [];
  }

  function rememberedOfficialStudent(student) {
    return Boolean(studentMemory.api?.officialStudent({ ...student, studentRef: student?.ref }));
  }

  function setStudentMemoryStatus(message = '') {
    if (studentMemory.status) studentMemory.status.textContent = message;
  }

  function refreshRememberedStudent() {
    if (!studentMemoryEnabled()) return;
    if (state.studentIdentitySource === 'temporary' && state.studentRef) {
      forgetForTemporaryStudent();
      return;
    }
    const remembered = studentMemory.api.readMemory(studentMemory.storage, studentMemory.key);
    const matches = state.roster.filter(student => rememberedOfficialStudent(student) && student.ref === remembered.studentRef);
    const candidate = matches.length === 1 ? matches[0] : null;
    const unboundSetup = !hasBoundAttempt();
    if (!unboundSetup) {
      studentMemory.candidateRef = '';
      studentMemory.confirm.hidden = true;
      setStudentMemoryStatus('Lượt làm đang gắn với tên đã xác nhận.');
      return;
    }
    if (unboundSetup) {
      // Selection cached before any attempt is only a convenience, never an identity lock.
      // A newer shared-memory value must be confirmed again before it can target an attempt.
      state.studentRef = '';
      state.studentName = '';
      state.studentIdentitySource = '';
      elements.studentSelect.value = '';
      saveSession();
    }
    studentMemory.candidateRef = candidate?.ref || '';
    studentMemory.confirm.hidden = !candidate || !unboundSetup;
    if (candidate && unboundSetup) {
      // Gán trực tiếp để không phát event change, không resume attempt và không tạo phiên.
      elements.studentSelect.value = candidate.ref;
      setStudentMemoryStatus('Đã chọn sẵn tên của bạn. Hãy xác nhận trước khi tiếp tục.');
    } else if (remembered.studentRef) {
      setStudentMemoryStatus('Không tìm thấy đúng một hồ sơ chính thức trong lớp này. Hãy chọn lại tên.');
    } else if (remembered.status === 'unavailable') {
      setStudentMemoryStatus('Trình duyệt chưa đọc được ghi nhớ. Bạn vẫn có thể chọn tên và làm bài.');
    } else {
      setStudentMemoryStatus('Chỉ ghi nhớ trên thiết bị cá nhân. Bạn vẫn cần xác nhận trước khi làm bài.');
    }
  }

  function rememberConfirmedStudent(student) {
    if (!studentMemoryEnabled() || !rememberedOfficialStudent(student)) return;
    const saved = studentMemory.api.writeMemory(
      studentMemory.storage,
      studentMemory.key,
      studentMemory.preferred ? student.ref : ''
    );
    if (!saved) setStudentMemoryStatus('Đã xác nhận tên, nhưng trình duyệt chưa lưu được lựa chọn.');
  }

  function forgetForTemporaryStudent() {
    if (!studentMemoryEnabled()) return;
    studentMemory.api.writeMemory(studentMemory.storage, studentMemory.key, '');
    studentMemory.candidateRef = '';
    studentMemory.checkbox.checked = false;
    studentMemory.checkbox.disabled = true;
    studentMemory.confirm.hidden = true;
    setStudentMemoryStatus('Hồ sơ tạm không được ghi nhớ; hãy dùng mã tạm giáo viên đã cấp.');
  }

  function clearSetupIdentity() {
    if (hasBoundAttempt() || identitySelectionBusy) {
      showNotice('Bài đang gắn với danh tính hiện tại; không thể đổi người học lúc này.', 'error');
      return;
    }
    if (!studentMemory.api.writeMemory(studentMemory.storage, studentMemory.key, '')) {
      setStudentMemoryStatus('Không thể xóa ghi nhớ trong trình duyệt.');
      return;
    }
    window.K67_ANSWER_EXPLANATIONS?.reset();
    state.studentRef = '';
    state.studentName = '';
    state.studentIdentitySource = '';
    elements.studentSelect.value = '';
    if (elements.temporaryStudentForm) elements.temporaryStudentForm.hidden = true;
    if (elements.temporaryStudentName) elements.temporaryStudentName.value = '';
    if (elements.temporaryStudentCode) elements.temporaryStudentCode.value = '';
    if (elements.resetDemoData) elements.resetDemoData.disabled = true;
    studentMemory.candidateRef = '';
    studentMemory.confirm.hidden = true;
    saveSession();
    setStudentMemoryStatus('Đã quên lựa chọn. Hãy chọn đúng tên trước khi tiếp tục.');
    elements.studentSelect.focus();
  }

  async function initializeStudentMemory() {
    if (window.TERM_TEST_SHARED_IDENTITY_ENABLED) return;
    if (!studentMemoryForAllClasses) return;
    try {
      const api = await import('../../shared/student-memory.js?v=20260905-memory-v3');
      const storage = window.localStorage;
      const selectLabel = elements.studentSelect.closest('label');
      if (!selectLabel) return;
      const label = document.createElement('label');
      label.className = 'checkbox-row';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.id = 'remember-student';
      checkbox.checked = true;
      checkbox.addEventListener('change', () => { studentMemory.preferred = checkbox.checked; });
      label.append(checkbox, document.createTextNode(' Ghi nhớ tôi trên thiết bị này'));
      const status = document.createElement('p');
      status.id = 'remember-student-status';
      status.className = 'muted';
      status.setAttribute('role', 'status');
      const confirm = document.createElement('button');
      confirm.type = 'button';
      confirm.id = 'confirm-remembered-student';
      confirm.className = 'button button-primary';
      confirm.textContent = 'Xác nhận và tiếp tục';
      confirm.hidden = true;
      const change = document.createElement('button');
      change.type = 'button';
      change.id = 'change-remembered-student';
      change.className = 'button button-secondary';
      change.textContent = 'Đổi người học';
      selectLabel.after(label, status, confirm, change);
      studentMemory.api = api;
      studentMemory.storage = storage;
      studentMemory.key = api.memoryKey(appConfig.API_BASE_URL, location.href);
      studentMemory.checkbox = checkbox;
      studentMemory.status = status;
      studentMemory.confirm = confirm;
      studentMemory.change = change;
      confirm.addEventListener('click', () => {
        if (!studentMemory.candidateRef || elements.studentSelect.value !== studentMemory.candidateRef) return;
        void selectStudentIdentity({ requireConfirmation: true });
      });
      change.addEventListener('click', clearSetupIdentity);
      window.addEventListener('storage', event => {
        if (event.storageArea !== studentMemory.storage) return;
        // key null nghĩa là tab khác đã clear toàn bộ localStorage; phải bỏ prefill cũ.
        if (event.key !== null && event.key !== studentMemory.key) return;
        if (hasBoundAttempt()) {
          showNotice('Lựa chọn ghi nhớ đã đổi ở tab khác. Bài hiện tại vẫn giữ đúng danh tính.', 'success');
          return;
        }
        if (!identitySelectionBusy) refreshRememberedStudent();
      });
    } catch {
      // Không có module hoặc trình duyệt chặn localStorage: giữ nguyên luồng chọn tay.
    }
  }

  const progressSteps = [...document.querySelectorAll('[data-progress]')];
  if (typeof window.TERM_TEST_CHANGE_STUDENT === 'function') {
    const change = document.createElement('button'); change.type = 'button';
    change.id = 'termTestChangeStudent'; change.className = 'button button-secondary'; change.textContent = 'Đổi người học';
    change.addEventListener('click', async () => {
      if (!saveSession()) { showNotice('Chưa giữ được nháp. Hãy sao chép bài hoặc thử lưu lại trước khi đổi người.', 'error'); return; }
      const changeStudent = async () => {
        const changed = await window.TERM_TEST_CHANGE_STUDENT();
        if (!changed) showNotice('Chưa đổi được lựa chọn chung. Bài hiện tại vẫn được giữ.', 'error');
        return changed;
      };
      if (miniJourney?.departure) await miniJourney.departure.request('leave', changeStudent);
      else await changeStudent();
    });
    root.querySelector('.topbar').append(change);
  }
  const views = [
    elements.loadingView,
    elements.identityView,
    elements.listeningView,
    elements.listeningSavedView,
    elements.readingView,
    elements.writingPrepView,
    elements.writingView,
    elements.resultReadyView,
    elements.resultView
  ].filter(Boolean);

  function showNotice(message, kind = '') {
    elements.notice.hidden = false;
    elements.notice.textContent = message;
    elements.notice.className = `notice${kind ? ` ${kind}` : ''}`;
  }

  function hideNotice() {
    elements.notice.hidden = true;
    elements.notice.textContent = '';
    elements.notice.className = 'notice';
  }

  function bindPaperStudent(student, resolution = null, pinned = false) {
    if (!paperIdentity || pinned) return;
    const binding = paperIdentity.select(student, { resolution, remember: !student.temporary });
    storageScope = binding.scope; window.TERM_TEST_STORAGE_SCOPE = binding.scope;
    paperPointerKey = binding.keys.state; storageKey = paperPointerKey;
    Object.assign(state, { pendingSubmissions: {} }, binding.state, { studentRef: student.ref, studentName: student.name,
      studentIdentitySource: student.temporary ? 'temporary' : 'roster' });
  }
  function rememberPaperStudent(studentRef) {
    paperIdentity?.prepared(studentRef).then(result => {
      if (['ok', 'empty', 'not_selected'].includes(result.status)) return;
      let notice = document.getElementById('termIdentityMemoryNotice');
      if (!notice) { notice = document.createElement('p'); notice.id = 'termIdentityMemoryNotice';
        notice.className = 'notice'; notice.setAttribute('role', 'status'); root.before(notice); }
      notice.textContent = 'Bài vẫn giữ đúng người. Trình duyệt chưa ghi nhớ được cho bài khác; lần sau bạn có thể cần chọn lại tên.';
    }).catch(() => {});
  }
  paperIdentity?.subscribe(() => {
    let notice = document.getElementById('termIdentityOtherTabNotice');
    if (!notice) { notice = document.createElement('p'); notice.id = 'termIdentityOtherTabNotice';
      notice.className = 'notice'; notice.setAttribute('role', 'status'); root.before(notice); }
    notice.textContent = 'Lựa chọn chung đã đổi ở tab khác. Bài tại đây vẫn giữ nguyên người và nháp; dùng Đổi người học nếu cần đổi tab này.';
  });

  let listeningSavedCopy;
  let reopenedListeningScore = null;
  function updateListeningSavedCopy() {
    const card = elements.listeningSavedView;
    if (card.hidden) return;
    const heading = card.querySelector('h2');
    const copy = card.querySelector('p:not(.eyebrow)');
    const eyebrow = card.querySelector('.eyebrow');
    listeningSavedCopy ||= {heading:heading.textContent,copy:copy.textContent,eyebrow:eyebrow.textContent};
    const readingFirst = state.examMode === 'read_first' && !state.readingSubmitted;
    const waitingForListening = !readingFirst && !miniJourney?.paper && Boolean(miniJourney?.view().localOnly);
    const nextCopy = readingFirst ? {
      heading: 'Sẵn sàng làm Reading',
      copy: 'Đồng hồ chỉ bắt đầu khi bạn nhấn Bắt đầu Reading. Listening sẽ mở sau khi nộp Reading.',
      eyebrow: 'Kỹ năng đầu tiên · Reading',
    } : state.listeningInterrupted ? {
      heading: 'Sẵn sàng làm Reading',
      copy: 'Listening bị gián đoạn và cần bài thay thế. Đồng hồ Reading chỉ bắt đầu khi bạn nhấn Bắt đầu Reading.',
      eyebrow: 'Kỹ năng tiếp theo · Reading',
    } : waitingForListening ? {
      heading: listeningSavedCopy.heading,
      copy: 'Bài Listening đã lưu trên thiết bị và đang chờ đồng bộ. Bạn có thể mở Reading để tiếp tục làm bài.',
      eyebrow: 'Listening đã lưu trên máy',
    } : reopenedListeningScore && reopenedListeningScore.attemptToken === state.attemptToken ? {
      ...listeningSavedCopy,
      heading: reopenedListeningScore.label,
      copy: 'Điểm Listening đã được lưu. Bạn có thể tiếp tục làm Reading.',
    } : listeningSavedCopy;
    for (const [node, value] of [[heading, nextCopy.heading], [copy, nextCopy.copy], [eyebrow, nextCopy.eyebrow]]) {
      if (node.textContent !== value) node.textContent = value;
    }
  }

  function resultsUnlocked() {
    if (listeningOnly) return Boolean(state.attemptToken || state.result?.result?.listening);
    if (writingConfig) return Boolean(state.writingSubmitted);
    return !deferResultsUntilComplete || Boolean(state.completed);
  }

  function stageBeforeResults() {
    if (state.completed) return state.writingStarted ? 'writing' : 'writing-prep';
    if (state.attemptToken) return state.readingDeadlineAt ? 'reading' : 'listening-saved';
    return 'listening';
  }

  function setStage(stage) {
    if (miniAnswerSheet && !miniConfirmed && stage !== 'loading') stage = 'identity';
    if (!resultsUnlocked() && (stage === 'result-ready' || stage === 'result')) {
      stage = stageBeforeResults();
    }
    state.stage = stage;
    if (stage !== 'result') stopWritingGradingPolling();
    for (const view of views) view.hidden = true;
    // Khi học viên đang làm Listening, luôn hiện bộ chọn tên để họ xác nhận
    // đúng danh tính trước khi nộp. Ở giao diện thi đầy đủ, tiếp tục hiện tên
    // đã xác nhận ở các bước sau như hành vi hiện có.
    const showIdentity = miniAnswerSheet ? stage === 'identity' : stage === 'identity' || stage === 'listening'
      || (document.body.classList.contains('cbt-mode')
        && Boolean(state.studentRef)
        && stage !== 'loading');
    if (showIdentity) elements.identityView.hidden = false;
    const activeProgress = stage === 'listening-saved' && state.examMode === 'read_first' && !state.readingSubmitted ? 'reading'
      : stage === 'listening' || stage === 'listening-saved'
      ? 'listening'
      : stage === 'reading' ? 'reading'
        : stage === 'writing-prep' || stage === 'writing' ? 'writing'
          : stage === 'result-ready' || stage === 'result' ? 'result' : '';
    const order = listeningOnly
      ? ['listening', 'result']
      : state.examMode === 'read_first' ? (writingConfig ? ['reading','listening','writing','result'] : ['reading','listening','result'])
        : writingConfig ? ['listening', 'reading', 'writing', 'result'] : ['listening', 'reading', 'result'];
    const activeIndex = order.indexOf(activeProgress);
    for (const step of progressSteps) {
      const index = order.indexOf(step.dataset.progress);
      step.classList.toggle('active', index === activeIndex);
      const completed = step.dataset.progress === 'listening'
        ? Boolean(state.listeningSubmitted || state.result?.result?.listening)
        : step.dataset.progress === 'reading'
          ? Boolean(state.readingSubmitted || state.completed || state.result?.result?.reading)
          : step.dataset.progress === 'writing'
            ? Boolean(state.writingSubmitted)
            : false;
      step.classList.toggle('done', step.dataset.progress !== activeProgress && completed);
    }

    if (stage === 'loading') elements.loadingView.hidden = false;
    if (stage === 'listening') {
      elements.listeningView.hidden = false;
    }
    if (stage === 'listening-saved') {
      elements.listeningSavedView.hidden = false;
      updateListeningSavedCopy();
    }
    if (window.K67_EXAM_ORDER) {
      const progress = progressSteps[0]?.parentElement;
      if (progress) order.forEach((skill,index) => {
        const step=progressSteps.find(item=>item.dataset.progress===skill);
        if(step) {step.textContent=`${index+1}. ${skill==='result'?'Kết quả':skill==='writing'?'Writing':skill==='reading'?'Reading':'Listening'}`;progress.append(step);}
      });
    }
    if (stage === 'reading') elements.readingView.hidden = false;
    if (stage === 'writing-prep' && elements.writingPrepView) elements.writingPrepView.hidden = false;
    if (stage === 'writing' && elements.writingView) {
      elements.writingView.hidden = false;
      window.dispatchEvent(new Event('term-test:writing-stage'));
    }
    if (stage === 'result-ready') {
      elements.resultReadyView.hidden = false;
      updateJourneyResultReady();
    }
    if (stage === 'continuation-saved') updateContinuationSaved();
    if (stage === 'result') elements.resultView.hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  let journeyResultReadyCopy;
  function officialTerm1Identity() {
    if (!officialTerm1Result && miniJourney?.view().continuationSection !== 'writing') return null;
    return {classCode,studentRef:state.studentRef};
  }

  function journeyResultReady() {
    return Boolean(miniJourney?.resultToken() || miniJourney?.continuationReceipt?.()?.nextSection === 'result');
  }

  let continuationSavedCard;
  function updateContinuationSaved() {
    if (!continuationSavedCard) {
      const panel = document.createElement('section');
      panel.className = 'panel';
      const heading = document.createElement('h2');
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button button-primary';
      button.addEventListener('click', async () => {
        const receipt = miniJourney.continuationReceipt();
        if (!miniJourney.officialConflict?.() && receipt?.nextSection !== 'writing') return;
        if (navigator.onLine===false) {
          status.textContent = 'Hãy kết nối mạng để đọc tiến độ chính thức.';
          return;
        }
        button.disabled = true;
        const previous = state.continuationResume;
        state.continuationResume = state.examSessionToken;
        if (!saveSession()) {
          state.continuationResume = previous;
          button.disabled = false;
          status.textContent = 'Chưa lưu được yêu cầu mở lại. Bạn có thể tải bản đã lưu trên thiết bị.';
          return;
        }
        allowExamNavigation = true;
        await miniJourney.close();
        location.reload();
      });
      panel.append(heading, status, button);
      elements.resultReadyView.before(panel);
      views.push(panel);
      continuationSavedCard = {panel,heading,status,button};
    }
    const {panel,heading,status,button} = continuationSavedCard;
    const receipt = miniJourney.continuationReceipt();
    const conflict = miniJourney.officialConflict?.();
    const skill = miniJourney.view().continuationSection === 'listening' ? 'Listening' : 'Reading';
    panel.hidden = false;
    heading.textContent = conflict ? 'Tiến độ bài thi đã thay đổi'
      : miniJourney.view().listeningInterrupted ? 'Listening gián đoạn'
      : receipt ? 'Đã nộp ' + skill : 'Đã lưu ' + skill + ' trên thiết bị';
    status.textContent = miniJourney.message();
    button.textContent = conflict ? 'Mở lại theo tiến độ chính thức' : 'Tiếp tục Writing';
    button.hidden = !conflict && receipt?.nextSection !== 'writing';
  }

  function updateJourneyResultReady() {
    const card = elements.resultReadyView;
    if (!miniJourney || !writingConfig || card.hidden) return;
    const waiting = !journeyResultReady();
    if (card.dataset.awaitingReceipt === String(waiting)) return;
    const fields = [card.querySelector('.eyebrow'), card.querySelector('h2'), card.querySelector('p:not(.eyebrow)')];
    journeyResultReadyCopy ||= fields.map(field => field.textContent);
    const copy = waiting ? [
      'Đã lưu bài làm',
      'Bài làm đang chờ đồng bộ',
      'Bài làm đã lưu trên thiết bị. Kết quả sẽ mở sau khi máy chủ xác nhận nhận bài.'
    ] : journeyResultReadyCopy;
    fields.forEach((field, index) => { field.textContent = copy[index]; });
    card.dataset.awaitingReceipt = String(waiting);
    elements.viewResult.disabled = waiting;
  }

  function appendInstructions(list, instructions) {
    list.replaceChildren(...instructions.map(text => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
  }

  function renderQuestionControls(section, container, skill) {
    container.style.setProperty('--question-rows', String(Math.ceil(section.controls.length / 2)));
    const controls = section.controls.map(control => {
      const wrapper = document.createElement('label');
      wrapper.className = 'question';
      const number = document.createElement('span');
      number.className = 'question-number';
      number.textContent = `Câu ${control.number}`;
      let field;
      if (control.kind === 'select') {
        field = document.createElement('select');
        const blank = document.createElement('option');
        blank.value = '';
        blank.textContent = 'Nhấn để chọn';
        field.append(blank, ...control.options.map(value => {
          const option = document.createElement('option');
          option.value = value;
          option.textContent = value;
          return option;
        }));
      } else {
        field = document.createElement('input');
        field.type = 'text';
        field.autocomplete = 'off';
        field.maxLength = 120;
        field.placeholder = 'Câu trả lời của bạn';
      }
      field.name = `question-${control.number}`;
      field.dataset.number = String(control.number);
      field.value = state.drafts?.[skill]?.[String(control.number)] ?? '';
      field.addEventListener('input', () => {
        state.drafts[skill][String(control.number)] = field.value;
        state.draftRevisions[skill] = Math.max(
          Number(state.draftRevisions[skill]) || 0,
          Number(state.draftAckRevisions[skill]) || 0
        ) + 1;
        saveSession();
        updateAnswerCount(skill);
        const hasServerDraft = skill === 'listening' ? state.examSessionToken : state.attemptToken;
        setSectionSaveStatus(
          skill,
          hasServerDraft ? 'Chưa lưu thay đổi mới' : 'Đã lưu trên máy',
          hasServerDraft ? 'pending' : 'saved'
        );
        scheduleSectionDraft(skill);
      });
      wrapper.append(number, field);
      return wrapper;
    });
    container.replaceChildren(...controls);
    if(skill==='listening'&&window.TERM_TEST_CONTENT)window.K67_PRODUCT_LISTENING_VIEW.mount();
  }

  function collectAnswers(container) {
    return Object.fromEntries([...container.querySelectorAll('[data-number]')].map(field => [
      field.dataset.number,
      field.value.trim()
    ]));
  }

  function updateAnswerCount(skill) {
    const container = skill === 'listening' ? elements.listeningQuestions : elements.readingQuestions;
    const counter = skill === 'listening' ? elements.listeningCount : elements.readingCount;
    const answered = Object.values(collectAnswers(container)).filter(Boolean).length;
    const total = skill === 'listening' ? testConfig.listening.controls.length : testConfig.reading.controls.length;
    counter.textContent = `${answered}/${total} đã nhập`;
    return answered;
  }

  function activeMiniOffline() {
    return Boolean(miniOffline?.active && miniConfirmed && miniOffline.classCode === classCode
      && miniOffline.record.studentRef === state.studentRef
      && miniOffline.scope.examSessionToken === state.examSessionToken);
  }

  function miniOfflineSnapshot() {
    return { studentName: state.studentName, examMode: state.examMode,
      drafts: state.drafts, draftRevisions: state.draftRevisions };
  }

  async function localMiniRequest(path, options) {
    const paperRoute = path.startsWith(miniPrefix + '/') ? path.slice(miniPrefix.length + 1) : null;
    const standardPrefix = '/api/term-tests/' + testConfig.slug + '/';
    const action = path === '/api/term-tests/result' ? 'result'
      : paperRoute || (path.startsWith(standardPrefix) ? path.slice(standardPrefix.length) : '');
    if (action === 'result') {
      await miniOffline.flush();
      if (miniOffline.pending) throw new Error('Bài đã lưu trên máy. Kết quả sẽ mở sau khi máy chủ nhận đủ hai phần.');
      const result = await miniOffline.post('/offline/result', miniOffline.scope);
      return { ...result, attemptToken: result.nativeAttemptToken || result.attemptToken };
    }
    const match = /^(listening|reading)(?:\/(start|draft))?$/.exec(action);
    if (!match) return undefined;
    const [, section, kind] = match;
    const data = JSON.parse(options.body || '{}');
    await miniOffline.start(section);
    if (kind === 'start') return miniOffline.sectionResponse();
    if (kind === 'draft') {
      await miniOffline.draft(section, data, data.revision);
      const revision = miniOffline.record.sections[section].revision;
      return { ...miniOffline.sectionResponse(), accepted: true, revision, draft: data.answers, deadlineAt: null };
    }
    return miniOffline.seal(section, data, data.draftRevision, 'manual');
  }

  async function apiRequest(path, options = {}, submission = null) {
    const official = officialTerm1Identity();
    if (official && options.method === 'POST' && /^\/api\/term-tests\/result(?:\/(?:review|explanations))?$/.test(path)) {
      return rawApiRequest(path, {...options, body:JSON.stringify({officialTerm1:official})});
    }
    if(miniJourney){
      const prefix=`/api/term-tests/${testConfig.slug}/`;
      const match=path.startsWith(prefix)&&/^(reading|listening)(?:\/(start|draft))?$/.exec(path.slice(prefix.length));
      if(match&&options.method==='POST'){
        const [,section,action]=match;
        const input=JSON.parse(options.body||'{}');
        const result=action==='start'?await miniJourney.start(section):action==='draft'?miniJourney.view():
          await miniJourney.seal(section,input.answers,input.draftRevision,Boolean(submission?.automatic));
        window.K67_EXAM_ORDER?.apply(state,result);
        return result;
      }
      if (options.method === 'POST' && [
        '/api/term-tests/result',
        '/api/term-tests/result/review',
        '/api/term-tests/result/explanations'
      ].includes(path)) {
        const token=miniJourney.resultToken();
        if(!token)throw new Error('Bài vẫn lưu trên máy. Kết quả mở khi máy chủ nhận đủ bài.');
        return rawApiRequest(path,{...options,body:JSON.stringify({...JSON.parse(options.body||'{}'),attemptToken:token})});
      }
    }
    if (options.method === 'POST' && activeMiniOffline()) {
      const local = await localMiniRequest(path, options);
      if (local) {
        window.K67_EXAM_ORDER?.apply(state, local);
        return local;
      }
    }
    let operationId;
    try {
      if ((typeof examJournal !== 'undefined' && examJournal) || window.EXAM_JOURNAL_STARTUP) operationId = crypto.randomUUID();
    } catch {}
    const match = path.match(/^\/api\/term-tests\/([^/]+)\/(listening|reading)$/);
    if (options.method !== 'POST' || !match) {
      const data = await rawApiRequest(path, options, operationId ? { operationId, phase: 'single' } : undefined);
      window.K67_EXAM_ORDER?.apply(state, data);
      return data;
    }
    const section = match[2], testSlug = match[1];
    if (miniCbt && testSlug === 'mini-test-lesson-5' && submission && !state.pendingSubmissions?.[section]) {
      const body = JSON.parse(options.body || '{}');
      const local = await miniCbt.submit(section, body, submission.automatic, state[section + 'DeadlineAt']);
      if (local) { window.K67_EXAM_ORDER?.apply(state, local); return local; }
    }
    const getOwner = () => JSON.stringify([storageKey, state.studentRef, state.examSessionToken, state.attemptToken, miniGeneration]);
    const owner = getOwner();
    const trace = (id, phase) => id && getOwner() === owner ? { operationId: id, phase } : undefined;
    const body = { ...JSON.parse(options.body || '{}'), ...(miniAnswerSheet ? { generation: miniGeneration } : {}) };
    const { submitSection } = await import('../shared/section-submission-term2-k67-audio-v2.mjs');
    const data = await submitSection({ state, section, body, testSlug, owner, getOwner, operationId, save: saveSession,
      keepConfirmed: section === 'listening' && !miniAnswerSheet,
      send: (value, id) => rawApiRequest(path, { ...options, body: JSON.stringify(value) }, trace(id, 'send')),
      read: async (value, id) => {
        try { return await rawApiRequest(`/api/term-tests/${testSlug}/submission-status`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...value, section })
        }, trace(id, 'readback')); } catch (error) {
          if (error.status === 404 && error.code === 'SUBMISSION_NOT_FOUND') return { ok: true, persisted: false };
          throw error;
        }
      }
    });
    window.K67_EXAM_ORDER?.apply(state, data);
    return data;
  }

  async function rawApiRequest(path, options = {}, trace) {
    // Tra mã người học không phải yêu cầu ghi bài hoặc giữ quyền phát audio.
    if (!path.endsWith('/student-identity')) {
      options = window.K67_EXAM_ORDER?.request(options) || options;
      options = window.K67_AUDIO_OWNER?.request(options) || options;
    }
    const ownerKey = storageKey;
    const requestEpoch = miniEpoch;
    if (miniAnswerSheet) {
      const sectionPath = `/api/term-tests/${testConfig.slug}/`;
      if (path.startsWith(sectionPath) && /^(listening|reading)(\/draft|\/start)?$/.test(path.slice(sectionPath.length))) {
        if (!miniConfirmed) throw new Error('Hãy xác nhận lớp và tên trước khi nhập bài.');
        path = miniPrefix + '/' + path.slice(sectionPath.length);
      } else if (path === '/api/term-tests/result') path = miniPrefix + '/result';
      if (path.startsWith(miniPrefix) && options.body && !path.endsWith('/open')) {
        options = {...options,body:JSON.stringify({...JSON.parse(options.body),generation:miniGeneration})};
      }
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45_000);
    let observation, status;
    try {
      if (trace) {
        try {
          observation = (typeof examJournal !== 'undefined' && examJournal?.startRequest(path, options, trace))
            || window.EXAM_JOURNAL_STARTUP?.startRequest(path, options, trace);
        } catch {}
      }
      let headers = { ...(options.headers || {}) };
      if (observation?.requestId) {
        try {
          const tracedHeaders = new Headers(options.headers || {});
          tracedHeaders.set('x-exam-journal-request-id', observation.requestId);
          headers = Object.fromEntries(tracedHeaders);
        } catch {}
      }
      const response = await fetch(`${appConfig.API_BASE_URL}${path}`, {
        ...options,
        signal: controller.signal,
        headers
      });
      status = response.status;
      const data = await response.json().catch(() => ({}));
      if (miniAnswerSheet && !path.endsWith('/student-identity') && (ownerKey !== storageKey || requestEpoch !== miniEpoch)) throw new Error('Bạn đã đổi người học. Phản hồi cũ không được áp dụng.');
      if (!response.ok) {
        const requestError = new Error(data.message || `Lỗi HTTP ${response.status}`);
        requestError.code = String(data.error || 'HTTP_ERROR');
        requestError.status = response.status;
        throw requestError;
      }
      try { observation?.done(data, undefined, status); } catch {}
      return data;
    } catch (error) {
      try { observation?.done(undefined, error, status); } catch {}
      if (error.name === 'AbortError') throw new Error('Máy chủ phản hồi quá chậm. Vui lòng thử lại.');
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  function classConfirmationLabel() {
    const readableName = String(state.className || classCode).trim();
    return readableName.toUpperCase().includes(classCode)
      ? readableName
      : `${readableName} (${classCode})`;
  }

  function confirmStudentIdentity(student) {
    // Dữ liệu vào: hồ sơ vừa được chọn và lớp đã tải từ máy chủ.
    // Việc chính: mở popup để học viên kiểm tra lại họ tên và lớp trước khi lưu hoặc gọi API.
    // Kết quả: chỉ trả true khi học viên bấm “Xác nhận, tiếp tục”.
    // Khi lỗi lựa chọn: Back hoặc Escape trả false; màn hình trở về tên trước và không đổi lượt thi.
    return new Promise(resolve => {
      const dialog = document.createElement('dialog');
      dialog.className = 'cbt-identity-confirmation-dialog';
      dialog.setAttribute('aria-labelledby', 'answerSheetIdentityConfirmationTitle');
      dialog.setAttribute('aria-describedby', 'answerSheetIdentityConfirmationIntro');

      const card = document.createElement('section');
      card.className = 'cbt-identity-confirmation-card';

      const eyebrow = document.createElement('span');
      eyebrow.className = 'cbt-identity-confirmation-eyebrow';
      eyebrow.textContent = 'Kiểm tra trước khi vào bài';

      const title = document.createElement('h2');
      title.id = 'answerSheetIdentityConfirmationTitle';
      title.textContent = 'Xác nhận thông tin học viên';

      const intro = document.createElement('p');
      intro.id = 'answerSheetIdentityConfirmationIntro';
      intro.textContent = 'Vui lòng kiểm tra đúng họ tên và lớp của bạn trước khi tiếp tục.';

      const details = document.createElement('dl');
      details.className = 'cbt-identity-confirmation-details';
      for (const [label, value] of [
        ['Họ và tên', student.name],
        ['Lớp', classConfirmationLabel()]
      ]) {
        const row = document.createElement('div');
        const term = document.createElement('dt');
        const description = document.createElement('dd');
        term.textContent = label;
        description.textContent = value;
        row.append(term, description);
        details.append(row);
      }

      const reminder = document.createElement('p');
      reminder.className = 'cbt-identity-confirmation-reminder';
      reminder.textContent = 'Nếu thông tin chưa đúng, hãy quay lại và chọn lại tên.';

      const actions = document.createElement('div');
      actions.className = 'cbt-identity-confirmation-actions';
      const backButton = document.createElement('button');
      backButton.type = 'button';
      backButton.className = 'button button-secondary';
      backButton.textContent = 'Quay lại chọn tên';
      const confirmButton = document.createElement('button');
      confirmButton.type = 'button';
      confirmButton.className = 'button button-primary';
      confirmButton.textContent = 'Xác nhận, tiếp tục';
      actions.append(backButton, confirmButton);

      card.append(eyebrow, title, intro, details, reminder, actions);
      dialog.append(card);
      backButton.addEventListener('click', () => dialog.close('back'));
      confirmButton.addEventListener('click', () => dialog.close('confirmed'));
      dialog.addEventListener('cancel', event => {
        event.preventDefault();
        dialog.close('back');
      });
      dialog.addEventListener('close', () => {
        const confirmed = dialog.returnValue === 'confirmed';
        dialog.remove();
        resolve(confirmed);
      }, { once: true });
      document.body.append(dialog);
      dialog.showModal();
      confirmButton.focus();
    });
  }

  function countAnswered(answers) {
    return Object.values(answers || {}).filter(value => String(value || '').trim()).length;
  }

  function sendClientEvent(event, section, details = {}) {
    // A provisional journey ID is a session, not an attempt in the results table.
    const provisional = section === 'reading' && miniJourney && state.examSessionToken
      && state.examSessionToken === state.attemptToken;
    const token = section === 'listening' || provisional
      ? { examSessionToken: state.examSessionToken }
      : { attemptToken: state.attemptToken };
    if (!Object.values(token)[0]) return;
    const payload = {
      ...token,
      event,
      section,
      build: clientBuild,
      online: navigator.onLine,
      occurredAt: new Date().toISOString(),
      ...details
    };
    fetch(`${appConfig.API_BASE_URL}/api/term-tests/${testConfig.slug}/client-event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(() => {
      // Telemetry không được làm gián đoạn bài thi khi mạng lỗi.
    });
  }

  function setSectionSaveStatus(skill, message, status = '') {
    const element = skill === 'listening' ? elements.listeningSaveStatus : elements.readingSaveStatus;
    if (!element) return;
    element.textContent = message;
    element.dataset.status = status;
  }

  function hasDraftFields(skill) {
    const draft = state.drafts[skill];
    return testConfig[skill].controls.some(({number}) => {
      const value = draft?.[number];
      return typeof value === 'string' || Number.isFinite(value);
    });
  }

  function applySectionDraft(skill, answers, revision = 0, force = false) {
    const normalizedRevision = Number(revision) || 0;
    const localRevision = Number(hasDraftFields(skill)
      ? state.draftRevisions[skill] : state.draftAckRevisions[skill]) || 0;
    if (!force && localRevision > normalizedRevision) return false;
    state.drafts[skill] = { ...(answers || {}) };
    state.draftRevisions[skill] = Math.max(localRevision, normalizedRevision);
    state.draftAckRevisions[skill] = Math.max(Number(state.draftAckRevisions[skill]) || 0, normalizedRevision);
    const container = skill === 'listening' ? elements.listeningQuestions : elements.readingQuestions;
    for (const field of container.querySelectorAll('[data-number]')) {
      field.value = state.drafts[skill][field.dataset.number] ?? '';
      field.dispatchEvent(new Event('term-test:draft-restored', { bubbles: true }));
    }
    updateAnswerCount(skill);
    setSectionSaveStatus(skill, 'Đã khôi phục bản lưu trên hệ thống', 'saved');
    saveSession();
    return true;
  }

  function randomDelay(minimum, maximum) {
    return Math.floor(minimum + (Math.random() * (maximum - minimum + 1)));
  }

  const sectionDraftFlows = {
    listening: { timer: 0, forceTimer: 0, retryTimer: 0, promise: Promise.resolve() },
    reading: { timer: 0, forceTimer: 0, retryTimer: 0, promise: Promise.resolve() }
  };

  async function saveSectionDraftSnapshot(skill, answers, revision) {
    if (demoMode) return null;
    const path = skill === 'listening'
      ? `/api/term-tests/${testConfig.slug}/listening/draft`
      : `/api/term-tests/${testConfig.slug}/reading/draft`;
    const token = skill === 'listening'
      ? { examSessionToken: state.examSessionToken }
      : { attemptToken: state.attemptToken };
    if (!Object.values(token)[0]) return null;
    const response = listeningTimer && skill === 'listening' ? await listeningTimer('draft', { answers, revision }) : await apiRequest(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...token, answers, revision })
    });
    if (response.deadlineAt) {
      if (skill === 'listening') state.listeningDeadlineAt = response.deadlineAt;
      else state.readingDeadlineAt = response.deadlineAt;
    }
    if (response.serverNow) state.serverTimeOffsetMs = (window.IZONE_EXAM_CLOCK?.offset(response.serverNow) ?? (Date.parse(response.serverNow) - Date.now()));
    return response;
  }

  function queueSectionDraft(skill) {
    if(miniJourney)return Promise.resolve(null);
    if (miniCbt?.pending(skill)) return Promise.resolve(null);
    if (skill === 'listening' && window.K67_ACTIVE_LISTENING?.isHeld()) return Promise.resolve(null);
    if (demoMode) return Promise.resolve(null);
    const queuedOwner = storageKey;
    const queuedEpoch = miniEpoch;
    const queuedStudent = state.studentRef;
    const queuedToken = skill === 'listening' ? state.examSessionToken : state.attemptToken;
    const flow = sectionDraftFlows[skill];
    window.clearTimeout(flow.timer);
    window.clearTimeout(flow.forceTimer);
    flow.timer = 0;
    flow.forceTimer = 0;
    const revision = Number(state.draftRevisions[skill]) || 0;
    const answers = { ...(state.drafts[skill] || {}) };
    const operation = flow.promise.catch(() => undefined).then(async () => {
      if (miniCbt?.pending(skill)) return null;
      if (skill === 'listening' && window.K67_ACTIVE_LISTENING?.isHeld()) return null;
      // Nháp xếp hàng phải giữ đúng người; đổi người không được gửi nháp này bằng token mới.
      if (miniAnswerSheet && (!miniConfirmed || queuedOwner !== storageKey || queuedEpoch !== miniEpoch)) return null;
      if (window.K67_EXAM_ORDER && (queuedStudent !== state.studentRef
        || queuedToken !== (skill === 'listening' ? state.examSessionToken : state.attemptToken)
        || state[skill + 'Submitted'])) return null;
      setSectionSaveStatus(skill, activeMiniOffline() ? 'Đang lưu trên thiết bị...' : 'Đang lưu trên hệ thống...', 'saving');
      const response = await saveSectionDraftSnapshot(skill, answers, revision);
      const acknowledgedRevision = Number(response?.revision) || revision;
      if (response?.accepted === false) {
        if ((Number(state.draftRevisions[skill]) || 0) <= acknowledgedRevision) {
          applySectionDraft(skill, response.draft, acknowledgedRevision, true);
          setSectionSaveStatus(skill, 'Đã dùng bản mới hơn trên hệ thống', 'saved');
        } else {
          state.draftAckRevisions[skill] = Math.max(Number(state.draftAckRevisions[skill]) || 0, acknowledgedRevision);
          scheduleSectionDraft(skill, 0);
        }
        return response;
      }
      state.draftAckRevisions[skill] = Math.max(Number(state.draftAckRevisions[skill]) || 0, acknowledgedRevision);
      saveSession();
      if ((Number(state.draftRevisions[skill]) || 0) > state.draftAckRevisions[skill]) {
        scheduleSectionDraft(skill, 0);
      } else {
        setSectionSaveStatus(skill, response.localOnly ? 'Đã lưu trên thiết bị' : 'Đã lưu trên hệ thống', 'saved');
      }
      return response;
    });
    flow.promise = operation.catch(error => {
      if (skill === 'listening' && window.K67_ACTIVE_LISTENING?.isHeld()) return null;
      if (miniAnswerSheet && (!miniConfirmed || queuedOwner !== storageKey || queuedEpoch !== miniEpoch)) return null;
      if (error.code === 'LISTENING_LOCKED' || error.code === 'READING_LOCKED') {
        setSectionSaveStatus(skill, 'Đã khóa khi hết giờ', 'locked');
        return null;
      }
      setSectionSaveStatus(skill, 'Chưa lưu được · sẽ tự thử lại', 'error');
      sendClientEvent('draft_retry_scheduled', skill, {
        revision,
        answeredCount: countAnswered(answers)
      });
      window.clearTimeout(flow.retryTimer);
      flow.retryTimer = window.setTimeout(() => scheduleSectionDraft(skill, 0), randomDelay(4_000, 8_000));
      return null;
    });
    return flow.promise;
  }

  function scheduleSectionDraft(skill, delay = null) {
    if(miniJourney)return;
    if (miniCbt?.pending(skill)) return;
    if (skill === 'listening' && window.K67_ACTIVE_LISTENING?.isHeld()) return;
    if (demoMode || (skill === 'listening' && !state.examSessionToken) || (skill === 'reading' && !state.attemptToken)) return;
    if (window.K67_EXAM_ORDER && state[skill + 'Submitted']) return;
    if (miniAnswerSheet && (!miniConfirmed || state.completed || (skill === 'reading' && state.readingSubmitted) || (skill === 'listening' && state.listeningSubmitted))) return;
    const flow = sectionDraftFlows[skill];
    window.clearTimeout(flow.timer);
    window.clearTimeout(flow.retryTimer);
    const idleDelay = Number.isFinite(delay) ? Math.max(0, delay) : randomDelay(2_000, 5_000);
    flow.timer = window.setTimeout(() => queueSectionDraft(skill), idleDelay);
    if (!flow.forceTimer && idleDelay > 0) {
      flow.forceTimer = window.setTimeout(() => queueSectionDraft(skill), randomDelay(10_000, 15_000));
    }
  }

  function stopSectionDraftFlow(skill) {
    const flow = sectionDraftFlows[skill];
    window.clearTimeout(flow.timer);
    window.clearTimeout(flow.forceTimer);
    window.clearTimeout(flow.retryTimer);
  }

  function setAnswerControlsLocked(skill, locked) {
    const form = skill === 'listening' ? elements.listeningView : elements.readingView;
    if (!form) return;
    const controls = skill === 'listening'
      ? elements.listeningQuestions.querySelectorAll('input, select, textarea')
      : form.querySelectorAll('input, select, textarea');
    for (const control of controls) {
      control.disabled = locked;
    }
    form.classList.toggle('is-answer-locked', locked);
  }

  function waitForListeningAudio(waiting) {
    waitingForListeningAudio = waiting;
    setAnswerControlsLocked('listening', waiting);
    elements.submitListening.disabled = waiting;
  }

  if (audioAppReady) {
    waitForListeningAudio(true);
    elements.listeningView.addEventListener('term-test:listening-audio-ready', () => {
      waitForListeningAudio(false);
      if (window.K67_ACTIVE_LISTENING?.isHeld() || state.pendingSubmissions?.listening) {
        setAnswerControlsLocked('listening', true);
        elements.submitListening.disabled = Boolean(window.K67_ACTIVE_LISTENING?.isHeld());
      }
    }, {once:true});
  }

  function isSectionExpired(skill) {
    if(miniJourney){
      const deadline=Date.parse(miniJourney.view()[skill+'DeadlineAt']||'');
      return Number.isFinite(deadline)&&miniJourney.now()>=deadline&&(skill!=='listening'||miniJourney.reviewComplete());
    }
    if (skill === 'listening' && window.K67_ACTIVE_LISTENING?.isHeld()) return false;
    if (skill === 'listening' && window.K67_ACTIVE_LISTENING?.canAutoSubmit?.() === false) return false;
    if (miniAnswerSheet) return false;
    // The reopened page has no proof of when edits made during the outage were typed.
    // Preserve them, but never give a newly created seal an earlier timestamp.
    if (offlineIdentity?.section === skill) return false;
    const deadlineValue = skill === 'listening' ? state.listeningDeadlineAt : state.readingDeadlineAt;
    const deadline = Date.parse(deadlineValue || '');
    return Number.isFinite(deadline) && (window.IZONE_EXAM_CLOCK?.now(state.serverTimeOffsetMs) ?? (Date.now() + (Number(state.serverTimeOffsetMs) || 0))) >= deadline;
  }

  const sectionDeadlineGuards = {
    listening: { interval: 0, lastSubmitAttempt: 0, reportedDeadline: false },
    reading: { interval: 0, lastSubmitAttempt: 0, reportedDeadline: false }
  };

  // Nhận mốc/nháp lúc báo lỗi; khóa ngay tại máy và giữ nguyên revision qua retry/reload.
  // Chỉ ACK phục hồi có hạn mới hợp lệ mới mở lại đáp án. Consumer cũ không có controller giữ luồng cũ.
  if (window.K67_ACTIVE_LISTENING) {
    window.K67_LISTENING_ADAPTER = {capture() {
      const answers = state.frozenAnswers.listening || collectAnswers(elements.listeningQuestions);
      const draftRevision = (Number(state.draftRevisions.listening) || 0) + 1;
      state.drafts.listening = {...answers}; state.draftRevisions.listening = draftRevision;
      saveSession();
      return {answers: {...answers}, draftRevision};
    }};
    const applyProtection = detail => {
      if (detail.listeningDeadlineAt) state.listeningDeadlineAt = detail.listeningDeadlineAt;
      if (detail.serverNow) state.serverTimeOffsetMs = (window.IZONE_EXAM_CLOCK?.offset(detail.serverNow) ?? (Date.parse(detail.serverNow) - Date.now()));
      if (detail.held) {
        state.frozenAnswers.listening ||= {...collectAnswers(elements.listeningQuestions)};
        stopSectionDraftFlow('listening'); setAnswerControlsLocked('listening', true);
        elements.submitListening.disabled = true;
      } else if (!state.listeningSubmitted) {
        state.frozenAnswers.listening = null;
        delete elements.listeningView.dataset.listeningTimeExpired;
        setAnswerControlsLocked('listening', waitingForListeningAudio || isSectionExpired('listening')
          || Boolean(state.pendingSubmissions?.listening));
        elements.submitListening.disabled = waitingForListeningAudio;
        if (!waitingForListeningAudio && !state.pendingSubmissions?.listening) scheduleSectionDraft('listening', 0);
      }
      saveSession();
    };
    window.addEventListener('term-test:listening-protection-updated', event => applyProtection(event.detail));
    elements.listeningView.addEventListener('submit', event => {
      if (window.K67_ACTIVE_LISTENING.isHeld() && !state.pendingSubmissions?.listening) {
        event.preventDefault();event.stopImmediatePropagation();
      }
    }, true);
    elements.listeningView.addEventListener('term-test:listening-submitted', () => window.K67_ACTIVE_LISTENING.stop());
    queueMicrotask(() => applyProtection(window.K67_ACTIVE_LISTENING.getSnapshot()));
  }

  // Dữ liệu vào: deadline mới do endpoint phục hồi audio trả về sau một lần ngắt thực tế.
  // Việc chính: cập nhật nguồn thời gian dùng chung và lưu lại để cả hai bộ khóa deadline đọc cùng một mốc.
  // Kết quả: audio được nghe bù bao nhiêu giây thì Listening không bị thu sớm bấy nhiêu giây.
  // Khi lỗi: bỏ qua payload sai; deadline hiện có trên máy chủ vẫn là nguồn quyết định cuối cùng.
  window.addEventListener('term-test:listening-timing-updated', event => {
    const deadlineAt = String(event.detail?.listeningDeadlineAt || '');
    const serverNow = String(event.detail?.serverNow || '');
    if (!Number.isFinite(Date.parse(deadlineAt))) return;
    state.listeningDeadlineAt = deadlineAt;
    if (Number.isFinite(Date.parse(serverNow))) {
      state.serverTimeOffsetMs = (window.IZONE_EXAM_CLOCK?.offset(serverNow) ?? (Date.parse(serverNow) - Date.now()));
    }
    saveSession();
  });

  function stopSectionDeadlineGuard(skill) {
    const guard = sectionDeadlineGuards[skill];
    if (guard.interval) window.clearInterval(guard.interval);
    guard.interval = 0;
  }

  function watchSharedListeningClock() {
    const clock = document.createElement('output');
    clock.className = 'cbt-reading-clock';
    clock.setAttribute('role', 'timer');
    clock.setAttribute('aria-label', 'Thời gian Listening còn lại');
    elements.listeningView.querySelector('.section-heading').append(clock);
    const render = () => {
      const now = window.IZONE_EXAM_CLOCK.now(state.serverTimeOffsetMs);
      if (!Number.isFinite(now)) return;
      const seconds = Math.max(0, Math.ceil((Date.parse(state.listeningDeadlineAt) - now) / 1000));
      clock.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    };
    let pending = false;
    const refresh = async () => {
      if (pending || state.listeningSubmitted) return;
      pending = true;
      try {
        const current = await listeningTimer('status', {});
        if (current.examSessionToken !== state.examSessionToken) return;
        if (current.listeningSubmitted && current.attemptToken && !state.listeningSubmitted) {
          state.attemptToken = current.attemptToken;
          state.listeningSubmitted = true;
          saveSession();
          stopSectionDeadlineGuard('listening');
          stopSectionDraftFlow('listening');
          setStage('listening-saved');
          stop();
          return;
        }
        if (Date.parse(current.listeningDeadlineAt) >= Date.parse(state.listeningDeadlineAt)) {
          const previous = state.listeningDeadlineAt;
          state.listeningDeadlineAt = current.listeningDeadlineAt;
          state.serverTimeOffsetMs = window.IZONE_EXAM_CLOCK.offset(current.serverNow);
          if (current.waitingForAudio) showNotice('Đang chờ giảng viên xác nhận audio đã phát xong.');
          if (state.listeningDeadlineAt !== previous && !isSectionExpired('listening')) {
            state.frozenAnswers.listening = null;
            delete elements.listeningView.dataset.listeningTimeExpired;
            setAnswerControlsLocked('listening', false);
            hideNotice();
          }
          render();
        }
      } catch { /* The latest acknowledged deadline stays visible during a network error. */ }
      finally { pending = false; }
    };
    const displayInterval = window.setInterval(render, 250);
    const refreshInterval = window.setInterval(refresh, 3000);
    const stop = () => {
      window.clearInterval(displayInterval);
      window.clearInterval(refreshInterval);
    };
    elements.listeningView.addEventListener('term-test:listening-submitted', stop, { once: true });
    window.addEventListener('pagehide', stop, { once: true });
    render();
  }

  // Dữ liệu vào: deadline do server cấp, token của đúng lượt thi và snapshot đang nằm trên máy.
  // Việc chính: khóa đáp án đúng lúc hết giờ rồi gọi lại request nộp mỗi 15 giây nếu mạng lỗi.
  // Kết quả: answer sheet và computer-based dùng chung một cơ chế tự nộp, không phụ thuộc lớp giao diện.
  // Khi lỗi: snapshot đã khóa vẫn nằm trong localStorage và retry tiếp tục cho tới khi server xác nhận.
  function startSectionDeadlineGuard(skill) {
    if (miniAnswerSheet) return;
    const guard = sectionDeadlineGuards[skill];
    const form = skill === 'listening' ? elements.listeningView : elements.readingView;
    const submitButton = skill === 'listening' ? elements.submitListening : elements.submitReading;
    const deadlineValue = skill === 'listening' ? state.listeningDeadlineAt : state.readingDeadlineAt;
    const token = skill === 'listening' ? state.examSessionToken : state.attemptToken;
    if (!form || !submitButton || !token || !Number.isFinite(Date.parse(deadlineValue || ''))) return;
    if (miniCbt && !offlineIdentity) void miniCbt.grant(skill, state.attemptToken).then(grant => {
      if (!grant) return;
      return miniCbt.prepareSection(skill, { studentRef: state.studentRef, studentName: state.studentName,
        examSessionToken: state.examSessionToken, attemptToken: state.attemptToken, generation: grant.generation,
        examMode: state.examMode, listeningSubmitted: state.listeningSubmitted, readingSubmitted: state.readingSubmitted,
        [skill + 'StartedAt']: grant.startedAt, [skill + 'DeadlineAt']: grant.deadlineAt }, window.TERM_TEST_CONTENT);
    }).catch(() => {});
    if (guard.interval) return;
    sendClientEvent('deadline_guard_started', skill, {
      revision: Number(state.draftRevisions[skill]) || 0,
      answeredCount: countAnswered(state.drafts[skill])
    });
    const tick = () => {
      if (form.hidden || form.dataset[`${skill}Submitting`] === 'true') return;
      if (miniCbt?.pending(skill)) return;
      if (skill === 'listening' && (waitingForListeningAudio || window.K67_ACTIVE_LISTENING?.isHeld())) return;
      if ((skill === 'reading' && (state.readingSubmitted || state.completed)) || (skill === 'listening' && state.listeningSubmitted)) {
        stopSectionDeadlineGuard(skill);
        return;
      }
      if (!isSectionExpired(skill)) return;
      form.dataset[`${skill}TimeExpired`] = 'true';
      if (!state.frozenAnswers[skill]) {
        const container = skill === 'listening' ? elements.listeningQuestions : elements.readingQuestions;
        state.frozenAnswers[skill] = Object.freeze({ ...collectAnswers(container) });
        state.drafts[skill] = { ...state.frozenAnswers[skill] };
        saveSession();
      }
      setAnswerControlsLocked(skill, true);
      stopSectionDraftFlow(skill);
      if (skill === 'listening' && listeningTimer) return;
      if (!guard.reportedDeadline) {
        guard.reportedDeadline = true;
        sendClientEvent('deadline_reached', skill, {
          revision: Number(state.draftRevisions[skill]) || 0,
          answeredCount: countAnswered(state.frozenAnswers[skill])
        });
      }
      const now = Date.now();
      if (now - guard.lastSubmitAttempt < 15_000) return;
      guard.lastSubmitAttempt = now;
      form.requestSubmit(submitButton);
    };
    tick();
    guard.interval = window.setInterval(tick, 1000);
  }

  window.TERM_TEST_DEADLINE_GUARD_ACTIVE = true;

  // Giữ trạng thái nộp Writing riêng với lỗi đọc kết quả; không đổi luồng Listening/Reading.
  let writingSubmissionRenderSignature = '';
  const writingSubmission = createWritingSubmission({
    owner: () => JSON.stringify([testConfig.slug,classCode,state.studentRef,state.attemptToken,state.historyEpoch,
      window.TERM_TEST_BOOTSTRAP?.clientRunId]),
    submitted: () => Boolean(state.writingSubmitted),
    grading: () => state.result?.writing?.grading || state.testGrades?.writing?.grading,
    notify: showNotice, check: () => refreshWritingGrading(),
    hosts: () => [elements.writingView, elements.writingSubmissionResult],
    storage: () => { try { return window.SUBSTITUTE_STATE?.storages?.() || [window.sessionStorage,window.localStorage]; } catch { return []; } }
  });

  let writingSaveTimer = 0;
  let writingForceSaveTimer = 0;
  let writingRetryTimer = 0;
  let writingSavePromise = Promise.resolve();
  let writingGradingPollTimer = 0;
  let writingGradingPollStartedAt = 0;
  let writingGradingPollCount = 0;
  let writingGradingPollInFlight = false;
  let writingGradingRefreshRequested = false;
  let writingGradingStreamController = null;
  let writingGradingStreamReconnectTimer = 0;
  let writingGradingStreamFailureCount = 0;
  let writingGradingStreamUnsupported = false;

  function shouldWaitForWritingGrading() {
    const grading = state.result?.writing?.grading;
    return Boolean(
      !demoMode
      && state.attemptToken && !officialTerm1Identity()
      && state.writingSubmitted
      && !grading?.ready
      && grading?.status !== 'review_required'
    );
  }

  function stopWritingGradingStream() {
    window.clearTimeout(writingGradingStreamReconnectTimer);
    writingGradingStreamReconnectTimer = 0;
    writingGradingStreamController?.abort();
    writingGradingStreamController = null;
    writingGradingStreamFailureCount = 0;
  }

  function stopWritingGradingPolling() {
    window.clearTimeout(writingGradingPollTimer);
    writingGradingPollTimer = 0;
    writingGradingPollStartedAt = 0;
    writingGradingPollCount = 0;
    writingGradingRefreshRequested = false;
    stopWritingGradingStream();
  }

  function scheduleWritingGradingStreamReconnect() {
    if (!shouldWaitForWritingGrading() || writingGradingStreamUnsupported || writingGradingStreamReconnectTimer) return;
    const delays = [1_000, 2_000, 5_000, 10_000, 30_000];
    const delay = delays[Math.min(writingGradingStreamFailureCount, delays.length - 1)];
    writingGradingStreamFailureCount += 1;
    writingGradingStreamReconnectTimer = window.setTimeout(() => {
      writingGradingStreamReconnectTimer = 0;
      startWritingGradingStream();
    }, delay);
  }

  async function startWritingGradingStream() {
    if (
      !shouldWaitForWritingGrading()
      || writingGradingStreamUnsupported
      || writingGradingStreamController
    ) return;

    const controller = new AbortController();
    writingGradingStreamController = controller;
    try {
      const response = await fetch(`${appConfig.API_BASE_URL}/api/term-tests/result/stream`, {
        method: 'POST',
        headers: {
          Accept: 'text/event-stream',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ attemptToken: state.attemptToken }),
        cache: 'no-store',
        signal: controller.signal
      });
      if (!response.ok || !response.body) {
        if ([404, 405].includes(response.status)) writingGradingStreamUnsupported = true;
        throw new Error(`RESULT_STREAM_HTTP_${response.status}`);
      }

      writingGradingStreamFailureCount = 0;
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (shouldWaitForWritingGrading()) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
        if (buffer.length > 64 * 1024) throw new Error('RESULT_STREAM_TOO_LARGE');
        let boundary = buffer.indexOf('\n\n');
        while (boundary >= 0) {
          const block = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const eventName = block.split('\n').find(line => line.startsWith('event:'))?.slice(6).trim();
          if (eventName === 'ready') {
            writingGradingRefreshRequested = true;
            controller.abort();
            await refreshWritingGrading();
            return;
          }
          if (eventName === 'close') return;
          boundary = buffer.indexOf('\n\n');
        }
      }
    } catch (error) {
      if (error?.name === 'AbortError') return;
      // Polling bên dưới vẫn chạy; kênh trực tiếp sẽ tự nối lại khi lỗi mạng chỉ là tạm thời.
    } finally {
      if (writingGradingStreamController === controller) writingGradingStreamController = null;
      if (shouldWaitForWritingGrading()) scheduleWritingGradingStreamReconnect();
    }
  }

  async function refreshWritingGrading() {
    if (demoMode || (!state.attemptToken && !officialTerm1Identity())) return;
    if (writingGradingPollInFlight) {
      writingGradingRefreshRequested = true;
      return;
    }
    writingGradingRefreshRequested = false;
    writingGradingPollInFlight = true;
    const requestedWritingOwner = writingSubmission.owner();
    try {
      const wasReady = Boolean(state.result?.writing?.grading?.ready);
      const payload = await apiRequest('/api/term-tests/result', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptToken: state.attemptToken })
      });
      if (!writingSubmission.current(requestedWritingOwner)) return;
      writingSubmission.readAvailable();
      if (payload.officialTerm1 && state.result?.completedAt === payload.completedAt
          && JSON.stringify(state.result.writing?.grading) === JSON.stringify(payload.writing?.grading)
          && JSON.stringify(state.result.result) === JSON.stringify(payload.result)) return;
      if (!officialTerm1Result) applyWritingFromServer(payload.writing, Boolean(payload.writing?.submitted));
      renderResult(payload);
      if (payload.writing?.grading?.ready) {
        stopWritingGradingPolling();
        if (!wasReady) showNotice('Bài Writing đã được chấm xong. Điểm và phân tích chi tiết đã hiển thị bên dưới.', 'success');
      }
    } catch {
      if (writingSubmission.current(requestedWritingOwner)) writingSubmission.readUnavailable();
      // Việc chấm vẫn nằm trên máy chủ; lần kế tiếp tiếp tục kiểm tra mà không làm mất màn hình kết quả.
    } finally {
      writingGradingPollInFlight = false;
      if (writingGradingRefreshRequested && !state.result?.writing?.grading?.ready) {
        writingGradingRefreshRequested = false;
        window.queueMicrotask(() => refreshWritingGrading());
      } else if (!state.result?.writing?.grading?.ready) {
        scheduleWritingGradingRefresh();
      }
    }
  }

  function scheduleWritingGradingRefresh() {
    const grading = state.result?.writing?.grading;
    if (
      demoMode
      || !state.writingSubmitted
      || grading?.inherited === true || grading?.ready
      || grading?.status === 'review_required'
    ) return;
    if (!writingGradingPollStartedAt) writingGradingPollStartedAt = Date.now();
    if (Date.now() - writingGradingPollStartedAt > 45 * 60 * 1000) return;
    startWritingGradingStream();
    if (writingGradingPollTimer) return;
    const delay = Math.min(30_000, 8_000 + (writingGradingPollCount * 2_000));
    writingGradingPollCount += 1;
    writingGradingPollTimer = window.setTimeout(() => {
      writingGradingPollTimer = 0;
      refreshWritingGrading();
    }, delay);
  }

  function setWritingSaveStatus(message) {
    for (const label of document.querySelectorAll('.writing-editor-meta > span:first-child')) {
      label.textContent = message;
    }
  }

  function syncWritingEditors() {
    for (const editor of document.querySelectorAll('[data-writing-task]')) {
      const value = state.drafts.writing[editor.dataset.writingTask] || '';
      if (editor.value !== value) editor.value = value;
      const counter = editor.closest('.writing-answer-pane')?.querySelector('.writing-editor-meta strong');
      if (counter) counter.textContent = `${countWords(value)} từ`;
    }
  }

  // Nhận snapshot hai Task; so nguyên văn để xác nhận đúng bài, không suy từ số HTTP.
  function writingSnapshot(value = state.drafts.writing) {
    return { task1: String(value?.task1 || ''), task2: String(value?.task2 || '') };
  }

  function sameWriting(left, right) {
    const a = writingSnapshot(left), b = writingSnapshot(right);
    return a.task1 === b.task1 && a.task2 === b.task2;
  }

  function validWritingRevision(value) {
    return Number.isSafeInteger(value) && value >= 0;
  }

  // Chỉ nối lại ACK của snapshot đã gửi từ đúng người/lượt và đúng một bước revision.
  // Nội dung khác hoặc tab khác vẫn cần người học chọn; không nới hạn nộp.
  function recoverWritingSaveAck(writing) {
    const pending = state.writingUnconfirmedDraft;
    if (!pending || writing.submitted || writingTimeExpired()
      || pending.attemptToken !== state.attemptToken || pending.studentRef !== state.studentRef
      || !validWritingRevision(pending.baseRevision)
      || state.writingServerRevision !== pending.baseRevision
      || writing.revision !== pending.baseRevision + 1 || !sameWriting(pending, writing)) return false;
    state.writingServerRevision = writing.revision;
    state.writingAckRevision = writing.revision;
    state.writingConfirmedDraft = writingSnapshot(writing);
    state.writingUnconfirmedDraft = null;
    return true;
  }

  // Giữ bản trước khi đổi sang bản khác; đầu ra có thể đọc/sao chép ở mục phục hồi.
  function preserveWritingRecovery(reason, value = state.drafts.writing) {
    const draft = writingSnapshot(value);
    if (!draft.task1 && !draft.task2) return;
    if (!state.writingRecovery.some(item => sameWriting(item, draft))) {
      state.writingRecovery.unshift({ ...draft, reason, savedAt: new Date().toISOString() });
      state.writingRecovery = state.writingRecovery.slice(0, 5);
    }
    renderWritingRecovery();
  }

  function appendWritingPreview(container, title, draft) {
    const heading = document.createElement('h4'); heading.textContent = title;
    container.append(heading);
    for (const task of writingTasks) {
      const label = document.createElement('label'); label.textContent = task.label || task.id;
      const text = document.createElement('textarea');
      text.readOnly = true; text.value = String(draft?.[task.id] || '');
      text.setAttribute('aria-label', `${title} · ${task.label || task.id}`);
      label.append(text); container.append(label);
    }
  }

  function renderWritingRecovery() {
    if (!elements.writingRecovery) return;
    elements.writingRecovery.hidden = state.writingRecovery.length === 0;
    elements.writingRecoveryDrafts.replaceChildren();
    state.writingRecovery.forEach((draft, index) => appendWritingPreview(
      elements.writingRecoveryDrafts, `Bản giữ lại ${index + 1}`, draft
    ));
  }

  function writingTimeExpired() {
    if(miniJourney)return Boolean(state.writingDeadlineAt&&miniJourney.now()>=Date.parse(state.writingDeadlineAt));
    return Boolean(state.writingConflict?.timedOut
      || elements.writingView?.dataset.writingTimeExpired === 'true'
      || (state.writingDeadlineAt && (window.IZONE_EXAM_CLOCK?.now(state.serverTimeOffsetMs) ?? (Date.now() + state.serverTimeOffsetMs)) > Date.parse(state.writingDeadlineAt)));
  }

  function renderWritingConflict() {
    if (!elements.writingConflict) return;
    elements.writingConflict.hidden = !state.writingConflict;
    elements.writingConflictDrafts.replaceChildren();
    if (!state.writingConflict) return;
    appendWritingPreview(elements.writingConflictDrafts, 'Bản đang viết trên máy', state.drafts.writing);
    appendWritingPreview(elements.writingConflictDrafts, 'Bản đã lưu trên hệ thống', state.writingConflict);
    elements.writingKeepLocal.disabled = state.writingSubmitted || writingTimeExpired();
  }

  function setWritingConflict(writing) {
    window.clearTimeout(writingSaveTimer); window.clearTimeout(writingForceSaveTimer);
    window.clearTimeout(writingRetryTimer); writingForceSaveTimer = 0;
    state.writingConflict = { ...writing, ...writingSnapshot(writing) };
    state.writingUnconfirmedDraft = null;
    state.writingDirty = true;
    renderWritingConflict(); saveSession();
    setWritingSaveStatus('Chưa lưu lên hệ thống · cần chọn bản để tiếp tục');
    showNotice('Bài mới đang chỉ được giữ trên máy. Có hai bản khác nhau; hãy chọn bản cần tiếp tục trong khung đối chiếu.', 'error');
  }

  function resolveWritingConflict(useServer) {
    const server = state.writingConflict;
    if (!server || !validWritingRevision(server.revision)) return;
    if (!useServer && (state.writingSubmitted || writingTimeExpired())) return;
    preserveWritingRecovery('Trước khi chọn bản bài viết');
    preserveWritingRecovery('Bản hệ thống trước khi chọn', server);
    state.writingConflict = null;
    state.writingUnconfirmedDraft = null;
    state.writingServerRevision = server.revision;
    state.writingConfirmedDraft = writingSnapshot(server);
    if (useServer) {
      applyWritingFromServer(server, true);
      setWritingSaveStatus('Đang dùng bản đã lưu trên hệ thống');
    } else {
      // Chỉ người học chọn rõ mới tạo ý định sửa từ phiên bản khác; không tự vượt xung đột.
      state.writingRevision += 1; state.writingDirty = true;
      renderWritingConflict(); saveSession(); scheduleWritingSave(0);
    }
  }

  function applyWritingFromServer(writing, forceDrafts = false) {
    if (!writingConfig || !writing) return;
    const hasRevision = validWritingRevision(writing.revision);
    const knownRevision = state.writingConflict?.revision ?? state.writingServerRevision;
    if (hasRevision && validWritingRevision(knownRevision) && writing.revision < knownRevision) return;
    // Trang cũ có thể chưa ghi dirty/confirmed; giữ bài local khác server để người học chọn rõ.
    if (!state.writingConfirmedDraft && !sameWriting(state.drafts.writing, writing)
      && (state.drafts.writing.task1 || state.drafts.writing.task2)) state.writingDirty = true;
    state.writingStarted = Boolean(writing.started || state.writingStarted);
    state.writingDeadlineAt = writing.deadlineAt || state.writingDeadlineAt;
    if (writing.serverNow) state.serverTimeOffsetMs = (window.IZONE_EXAM_CLOCK?.offset(writing.serverNow) ?? (Date.parse(writing.serverNow) - Date.now()));
    if (writing.submitted && !sameWriting(state.drafts.writing, writing)) {
      preserveWritingRecovery('Bài trên máy khác bản đã nộp');
    }
    if (!forceDrafts && !writing.submitted && state.writingDirty && !sameWriting(state.drafts.writing, writing)) {
      const basedOnKnownDraft = hasRevision && state.writingConfirmedDraft
        && sameWriting(state.writingConfirmedDraft, writing)
        && writing.revision === state.writingServerRevision;
      if (!basedOnKnownDraft && hasRevision && !recoverWritingSaveAck(writing)) setWritingConflict(writing);
      renderWritingRecovery(); saveSession(); return;
    }
    const useServerDraft = forceDrafts || writing.submitted || !state.writingDirty;
    if (useServerDraft) {
      state.drafts.writing = writingSnapshot(writing);
      state.writingDirty = false;
      state.writingConflict = null;
      state.writingUnconfirmedDraft = null;
    }
    state.writingSubmitted = Boolean(writing.submitted || state.writingSubmitted);
    if (hasRevision) {
      state.writingServerRevision = writing.revision;
      state.writingAckRevision = writing.revision;
      state.writingConfirmedDraft = writingSnapshot(writing);
    }
    syncWritingEditors(); renderWritingConflict(); renderWritingRecovery(); saveSession();
  }

  function writingPayload(action) {
    return { attemptToken: state.attemptToken, revision: Number(state.writingRevision) || 0,
      ...(validWritingRevision(state.writingServerRevision) ? { baseRevision: state.writingServerRevision } : {}),
      action, ...writingSnapshot() };
  }

  async function readWritingReceipt(request, owner, current) {
  const {slug, classCode, studentRef, attemptToken, examSessionToken} = owner;
  const status = await request('/api/term-tests/' + slug + '/session/resume-attempt', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({classCode, studentRef, attemptToken})
  });
  const stamp = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)) return false;
    const date = new Date(value);
    return Number.isFinite(date.getTime()) && date.toISOString() === (value.includes('.') ? value : value.slice(0,-1)+'.000Z');
  };
  if (!current() || status?.ok !== true || status.attemptToken !== attemptToken
    || (examSessionToken && status.examSessionToken !== examSessionToken)
    || (status.studentRef !== undefined && status.studentRef !== studentRef)
    || (status.classCode !== undefined && status.classCode !== classCode)
    || (status.testSlug !== undefined && status.testSlug !== slug)
    || !stamp(status.completedAt)
    || (status.writingSubmittedAt !== null && !stamp(status.writingSubmittedAt))) {
    throw new Error('Chưa xác nhận được trạng thái nộp Writing.');
  }
  return status.writingSubmittedAt !== null;
}

  function writingReceiptOwner() {
    const owner = {slug:testConfig.slug,classCode,studentRef:state.studentRef,attemptToken:state.attemptToken,
      examSessionToken:state.examSessionToken,epoch:state.historyEpoch,generation:state.generation};
    const current = () => state.studentRef === owner.studentRef && state.attemptToken === owner.attemptToken
      && state.examSessionToken === owner.examSessionToken && state.historyEpoch === owner.epoch
      && state.generation === owner.generation && classCode === owner.classCode && !miniJourney;
    return {owner,current};
  }

  async function saveWritingToServer(action,automatic=false) {
    if(miniJourney){
      let view;
      if(action==='start')view=await miniJourney.start('writing');
      else if(action==='submit')view=await miniJourney.seal('writing',writingSnapshot(),state.writingRevision,automatic);
      else{
        await miniJourney.saveDrafts(state.drafts,{writing:state.writingRevision});
        view=miniJourney.view();
      }
      state.writingStarted=view.writingStarted;
      state.writingDeadlineAt=view.writingDeadlineAt;
      state.writingSubmitted=view.writingSubmitted;
      setWritingSaveStatus('Đã lưu trên máy · Chờ đồng bộ');
      saveSession();
      return {writing:{submitted:view.writingSubmitted,accepted:true},localOnly:view.localOnly};
    }
    if (demoMode) return { writing: null };
    if (!state.attemptToken) throw new Error('Chưa có mã lượt làm để lưu Writing.');
    window.clearTimeout(writingSaveTimer); window.clearTimeout(writingForceSaveTimer);
    window.clearTimeout(writingRetryTimer); writingForceSaveTimer = 0;
    const editRevision = state.writingRevision;
    const boundStudentRef = state.studentRef, boundAttemptToken = state.attemptToken;
    const payload = writingPayload(action);
    const {owner,current} = writingReceiptOwner();
    // Hàng đợi bao gồm xử lý phản hồi; request kế tiếp chỉ lấy base sau khi bản trước đã được xác nhận.
    const operation = writingSavePromise.catch(() => undefined).then(async () => {
      if (state.studentRef !== boundStudentRef || state.attemptToken !== boundAttemptToken) {
        const error = new Error('Lượt làm đã đổi. Bản cũ vẫn được giữ với đúng người học.');
        error.code = 'WRITING_IDENTITY_CHANGED'; throw error;
      }
      if (state.writingConflict && !(action === 'submit' && writingTimeExpired())) {
        const error = new Error('Có hai bản bài viết khác nhau. Hãy chọn bản cần tiếp tục.');
        error.code = 'WRITING_REVISION_CONFLICT'; throw error;
      }
      if (action !== 'start' && !validWritingRevision(state.writingServerRevision) && !writingTimeExpired()) {
        const error = new Error('Chưa đọc được bản lưu để xác nhận. Bài vẫn được giữ trên máy; hãy tải lại trang khi kết nối ổn định.');
        error.code = 'WRITING_CLIENT_UPDATE_REQUIRED'; throw error;
      }
      if (action === 'submit' && state.writingPendingAttempt === boundAttemptToken) {
        const received = await readWritingReceipt(apiRequest, owner, current);
        if (!current()) throw new Error('Lượt làm đã đổi.');
        // Chỉ xác nhận đã chốt. Nội dung chính thức vẫn do loadResult đối chiếu với bản trên máy.
        if (received) { state.writingPendingAttempt = null; return {writing:{submitted:true},receiptOnly:true}; }
      }
      let response, writing;
      for (let retry = 0; retry < 2; retry += 1) {
        if (validWritingRevision(state.writingServerRevision)) payload.baseRevision = state.writingServerRevision;
        if (action !== 'start' && !state.writingUnconfirmedDraft && validWritingRevision(payload.baseRevision)) {
          state.writingUnconfirmedDraft = { ...writingSnapshot(payload), baseRevision: payload.baseRevision,
            attemptToken: boundAttemptToken, studentRef: boundStudentRef };
          saveSession();
        }
        if (action === 'submit') {
          if (!current()) throw new Error('Lượt làm đã đổi.');
          state.writingPendingAttempt = boundAttemptToken;
          saveSession();
        }
        response = await apiRequest('/api/term-tests/writing', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
        });
        if (state.studentRef !== boundStudentRef || state.attemptToken !== boundAttemptToken) {
          const error = new Error('Phản hồi thuộc lượt làm trước, chưa xác nhận bài của lượt hiện tại.');
          error.code = 'WRITING_IDENTITY_CHANGED'; throw error;
        }
        writing = response.writing;
        if (response.ok !== true || !writing || !validWritingRevision(writing.revision)
          || typeof writing.accepted !== 'boolean') {
          throw new Error('Chưa có xác nhận lưu bài hợp lệ. Bài vẫn được giữ trên máy.');
        }
        const knownRevision = state.writingConflict?.revision ?? state.writingServerRevision;
        if (validWritingRevision(knownRevision) && writing.revision < knownRevision) {
          throw new Error('Phản hồi cũ hơn bản đã xác nhận. Bài trên máy vẫn được giữ nguyên.');
        }
        if (writing.accepted && action !== 'start' && !sameWriting(payload, writing)) {
          throw new Error('Xác nhận không khớp bài vừa gửi. Bài trên máy vẫn được giữ nguyên.');
        }
        if (retry === 0 && writing.accepted === false && writing.reason === 'revision_conflict'
          && recoverWritingSaveAck(writing)) { saveSession(); continue; }
        break;
      }
      if (action === 'submit' && writing.submitted) state.writingPendingAttempt = null;
      if (writing.accepted) state.writingUnconfirmedDraft = null;
      if (writing.submitted) {
        applyWritingFromServer(writing, true);
        setWritingSaveStatus(writing.accepted ? 'Đã nộp và lưu trên hệ thống'
          : 'Hệ thống đã chốt bản đã lưu · bản khác trên máy được giữ để phục hồi');
      } else if (!writing.accepted) {
        if (writing.reason === 'deadline_expired') {
          preserveWritingRecovery('Bản chưa được nhận khi hết giờ');
          applyWritingFromServer(writing, true);
          setWritingSaveStatus('Đã hết giờ · hệ thống giữ bản đã lưu đúng hạn');
        } else {
          setWritingConflict(writing);
        }
      } else if (action === 'start') {
        applyWritingFromServer(writing);
      } else {
        if (!sameWriting(payload, writing)) throw new Error('Xác nhận không khớp bài vừa gửi. Bài trên máy vẫn được giữ nguyên.');
        state.writingServerRevision = writing.revision;
        state.writingAckRevision = writing.revision;
        state.writingConfirmedDraft = writingSnapshot(writing);
        if (editRevision === state.writingRevision && sameWriting(state.drafts.writing, payload)) {
          state.writingDirty = false; applyWritingFromServer(writing, true);
        } else {
          state.writingStarted = Boolean(writing.started || state.writingStarted); saveSession();
        }
        if (state.writingDirty) scheduleWritingSave(0);
        else setWritingSaveStatus('Đã lưu trên hệ thống');
      }
      return response;
    });
    writingSavePromise = operation;
    return operation;
  }

  function handleWritingSaveError(error) {
    if (error.code === 'WRITING_IDENTITY_CHANGED') return;
    if (error.code === 'WRITING_REVISION_CONFLICT') {
      setWritingSaveStatus('Có hai bản khác nhau · hãy chọn bản cần tiếp tục'); return;
    }
    if (error.code === 'WRITING_CLIENT_UPDATE_REQUIRED') {
      setWritingSaveStatus('Chưa xác nhận được · bài vẫn giữ trên máy'); showNotice(error.message, 'error'); return;
    }
    setWritingSaveStatus('Chưa lưu được · hệ thống sẽ tự thử lại');
    writingRetryTimer = window.setTimeout(() => scheduleWritingSave(0), randomDelay(5_000, 9_000));
  }

  function scheduleWritingSave(delay = null) {
    if (miniJourney || demoMode || !state.writingStarted || state.writingSubmitted || state.writingConflict) return;
    window.clearTimeout(writingSaveTimer);
    window.clearTimeout(writingRetryTimer);
    setWritingSaveStatus('Đang chờ lưu trên hệ thống...');
    const idleDelay = Number.isFinite(delay) ? Math.max(0, delay) : randomDelay(3_000, 7_000);
    writingSaveTimer = window.setTimeout(() => {
      setWritingSaveStatus('Đang lưu trên hệ thống...');
      saveWritingToServer('draft').catch(handleWritingSaveError);
    }, idleDelay);
    if (!writingForceSaveTimer && idleDelay > 0) {
      writingForceSaveTimer = window.setTimeout(() => {
        setWritingSaveStatus('Đang lưu trên hệ thống...');
        saveWritingToServer('draft').catch(handleWritingSaveError);
      }, randomDelay(10_000, 15_000));
    }
  }

  async function restoreAttemptFromServer() {
    const attemptToken = state.attemptToken;
    if (!attemptToken) return null;
    const payload = await apiRequest('/api/term-tests/result', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ attemptToken })
    });
    if (attemptToken !== state.attemptToken) return null;
    const score = payload.result?.listening;
    if (testConfig.slug === 'term-test-1' && classCode === 'IC2304' &&
        payload.className === classCode && payload.attemptToken === attemptToken && !payload.completed &&
        Number.isInteger(score?.correct) && score.total === 40) {
      const band = typeof score.band === 'number'
        ? score.band.toLocaleString('vi-VN', { minimumFractionDigits: 1 }) : score.band;
      reopenedListeningScore = { attemptToken, label: 'Listening · ' + score.correct + '/40 · Band ' + band };
    } else reopenedListeningScore = null;
    state.studentName = payload.studentName || state.studentName;
    state.className = payload.className || state.className;
    state.completed = Boolean(payload.completed);
    state.examSessionToken = payload.exam?.examSessionToken || state.examSessionToken;
    state.readingDeadlineAt = payload.exam?.readingDeadlineAt || state.readingDeadlineAt;
    if (payload.exam?.serverNow) state.serverTimeOffsetMs = (window.IZONE_EXAM_CLOCK?.offset(payload.exam.serverNow) ?? (Date.parse(payload.exam.serverNow) - Date.now()));
    applyWritingFromServer(payload.writing);
    saveSession();
    return payload;
  }

  // Dữ liệu vào: snapshot mới nhất đang giữ trên máy khi tab bị đóng hoặc chuyển trang.
  // Việc chính: gửi một request keepalive cho đúng token/revision; không chờ phản hồi để cản thao tác của học viên.
  // Kết quả: thay đổi cuối cùng có thêm cơ hội tới server trước khi trang biến mất; submit cuối vẫn là đường chốt chính thức.
  // Khi lỗi mạng: localStorage vẫn giữ bản mới nhất để lần mở sau gửi lại.
  function flushDraftsOnPageHide() {
    if(miniJourney){saveSession();return;}
    if (miniAnswerSheet) {
      if (!miniConfirmed) return;
      saveSession();
      const section = state.stage === 'reading' ? 'reading' : state.stage === 'listening' ? 'listening' : null;
      if (!section || state.completed || state[section + 'Submitted'] || !hasDraftFields(section)) return;
      void apiRequest(`${miniPrefix}/${section}/draft`, {method:'POST',keepalive:true,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({examSessionToken:state.examSessionToken,
          attemptToken:state.attemptToken,answers:state.drafts[section],revision:state.draftRevisions[section]})}).catch(()=>{});
      return;
    }
    const post = (path, payload) => {
      const options = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
      };
      // Khi đóng tab vẫn gửi đúng phiên bản thứ tự; Writing giữ hợp đồng lưu hiện có.
      return fetch(`${appConfig.API_BASE_URL}${path}`, window.K67_EXAM_ORDER && path !== '/api/term-tests/writing'
        ? window.K67_EXAM_ORDER.request(options) : options).catch(() => null);
    };
    if (state.examSessionToken && hasDraftFields('listening') && !state.listeningSubmitted && !miniCbt?.pending('listening') && state.draftRevisions.listening > state.draftAckRevisions.listening) {
      const draft = {
        examSessionToken: state.examSessionToken,
        revision: Number(state.draftRevisions.listening) || 0,
        answers: state.drafts.listening || {}
      };
      if (listeningTimer) void listeningTimer('draft', draft, true).catch(() => {});
      else post(`/api/term-tests/${testConfig.slug}/listening/draft`, draft);
    }
    if (state.attemptToken && hasDraftFields('reading') && !miniCbt?.pending('reading') && state.draftRevisions.reading > state.draftAckRevisions.reading && !state.completed && !state.readingSubmitted) {
      post(`/api/term-tests/${testConfig.slug}/reading/draft`, {
        attemptToken: state.attemptToken,
        revision: Number(state.draftRevisions.reading) || 0,
        answers: state.drafts.reading || {}
      });
    }
    if (state.attemptToken && state.writingDirty && !state.writingSubmitted && !state.writingConflict
      && validWritingRevision(state.writingServerRevision)) {
      post('/api/term-tests/writing', writingPayload('draft'));
    }
  }

  async function resumeActiveAttemptForSelectedStudent() {
    if (demoMode || !state.studentRef || state.attemptToken) return false;
    const payload = await apiRequest(`/api/term-tests/${testConfig.slug}/attempt/active`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ classCode, studentRef: state.studentRef })
    });
    if (!payload.active) return false;
    state.attemptToken = payload.attemptToken;
    state.examSessionToken = payload.examSessionToken || state.examSessionToken;
    state.listeningSubmitted = true;
    state.studentName = payload.studentName || state.studentName;
    state.readingDeadlineAt = payload.readingDeadlineAt || '';
    if (payload.serverNow) state.serverTimeOffsetMs = (window.IZONE_EXAM_CLOCK?.offset(payload.serverNow) ?? (Date.parse(payload.serverNow) - Date.now()));
    applySectionDraft('reading', payload.readingDraft, payload.readingDraftRevision, true);
    elements.readingStudentName.textContent = state.studentName;
    saveSession();
    sendClientEvent('attempt_resumed', 'reading', {
      revision: Number(payload.readingDraftRevision) || 0,
      answeredCount: countAnswered(payload.readingDraft)
    });
    if (payload.readingStartedAt) {
      setStage('reading');
      startSectionDeadlineGuard('reading');
      showNotice('Đã nối lại đúng lượt Reading đang dở và khôi phục bản lưu trên hệ thống.', 'success');
    } else {
      setStage('listening-saved');
      showNotice('Đã nối lại lượt đã nộp Listening. Bạn có thể tiếp tục Reading.', 'success');
    }
    return true;
  }

  function renderRosterOptions() {
    const options = [document.createElement('option')];
    options[0].value = '';
    options[0].textContent = 'Nhấn để chọn';
    for (const student of state.roster) {
      const option = document.createElement('option');
      option.value = student.ref;
      option.textContent = student.temporary ? `${student.name} (mã tạm)` : student.name;
      options.push(option);
    }
    if (testConfig.allowTemporaryStudents) {
      const temporaryOption = document.createElement('option');
      temporaryOption.value = '__temporary__';
      temporaryOption.textContent = 'Tên chưa có trong danh sách';
      options.push(temporaryOption);
    }
    elements.studentSelect.replaceChildren(...options);
  }

  function populateRoster(data) {
    state.roster = data.students || [];
    if (testConfig.allowTemporaryStudents
      && state.studentIdentitySource === 'temporary'
      && state.studentRef
      && state.studentName
      && !state.roster.some(student => student.ref === state.studentRef)) {
      state.roster.push({ ref: state.studentRef, name: state.studentName, temporary: true });
    }
    state.className = data.class.name;
    elements.classLabel.textContent = `Lớp ${state.className}`;
    renderRosterOptions();
    if (state.studentRef && state.roster.some(student => student.ref === state.studentRef)) {
      elements.studentSelect.value = state.studentRef;
    } else {
      state.studentRef = '';
      state.studentName = '';
      state.studentIdentitySource = '';
      saveSession();
    }
    if (elements.resetDemoData) elements.resetDemoData.disabled = !elements.studentSelect.value;
    // Chỉ điền dropdown. Không gọi handler change nên không resume/start attempt.
    refreshRememberedStudent();
  }

  function confirmIncomplete(answered, skillLabel) {
    const total = skillLabel === 'Listening' ? testConfig.listening.controls.length : testConfig.reading.controls.length;
    const journey = miniJourney?.view();
    const firstSubmission = journey?.term1ParallelEntry && !journey.listeningSubmitted && !journey.readingSubmitted;
    if (answered === total && !firstSubmission) return true;
    const message = [
      answered!==total && `${skillLabel} hiện có ${answered}/${total} câu đã nhập.`,
      firstSubmission && 'Bản nộp hợp lệ đầu tiên được máy chủ lưu sẽ được tính cho tên đã chọn.',
      answered!==total ? 'Bạn vẫn muốn nộp bài?' : 'Bạn muốn nộp bài?'
    ].filter(Boolean).join(' ');
    try { examJournal?.dialog(message,'opened'); } catch {}
    const accepted = window.confirm(message);
    try { examJournal?.dialog(message,accepted?'confirmed':'cancelled'); } catch {}
    return accepted;
  }

  function setBusy(button, busy, busyText, normalText) {
    button.disabled = busy;
    button.textContent = busy ? busyText : normalText;
  }

  function countWords(value) {
    const normalized = String(value || '').trim();
    return normalized ? normalized.split(/\s+/u).length : 0;
  }

  elements.writingUseServer?.addEventListener('click', () => resolveWritingConflict(true));
  elements.writingKeepLocal?.addEventListener('click', () => resolveWritingConflict(false));
  renderWritingConflict(); renderWritingRecovery();

  let writingPlanning = null;
  function setupWritingExam() {
    const tasks = Array.from(writingConfig?.tasks || []);
    if (!tasks.length || !elements.writingWorkspace || !elements.writingTaskTabs) return;

    const panels = [];
    const tabs = [];
    writingPlanning = !miniJourney&&['term-test-1', 'term-test-2'].includes(testConfig.slug)
      ? window.TermTestWritingPlanning?.create({ state, tasks, saveSession, request: apiRequest, demoMode })
      : null;

    function activateTask(index, focusEditor = false) {
      const safeIndex = Math.min(tasks.length - 1, Math.max(0, Number(index) || 0));
      const activeTask = tasks[safeIndex];
      state.writingLayout.activeTask = activeTask.id;
      writingPlanning?.activate(activeTask.id);
      panels.forEach((panel, panelIndex) => { panel.hidden = panelIndex !== safeIndex; });
      tabs.forEach((tab, tabIndex) => {
        const active = tabIndex === safeIndex;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-current', active ? 'true' : 'false');
      });
      elements.previousWritingTask.disabled = safeIndex === 0;
      elements.nextWritingTask.disabled = safeIndex === tasks.length - 1;
      elements.writingTaskPosition.textContent = tasks.length === 1
        ? (activeTask.label || 'Writing')
        : `${activeTask.label || `Task ${safeIndex + 1}`} · ${safeIndex + 1}/${tasks.length}`;
      saveSession();
      if (focusEditor) panels[safeIndex].querySelector('textarea')?.focus();
    }

    tasks.forEach((task, index) => {
      const tab = makeWritingTab(task, index);
      const panel = makeWritingPanel(task);
      tab.addEventListener('click', () => activateTask(index, true));
      tabs.push(tab);
      panels.push(panel);
      elements.writingTaskTabs.append(tab);
      elements.writingWorkspace.append(panel);
    });

    function makeWritingTab(task, index) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'writing-task-tab';
      button.textContent = task.label || `Task ${index + 1}`;
      return button;
    }

    function makeWritingPanel(task) {
      const panel = document.createElement('section');
      panel.className = 'writing-task-panel';
      panel.dataset.writingTaskPanel = task.id;

      const split = document.createElement('div');
      split.className = 'writing-split';
      const initialSplit = Number(state.writingLayout.splits[task.id] || task.initialSplit || 50);

      const promptPane = document.createElement('article');
      promptPane.className = 'writing-prompt-pane';
      const promptHeader = document.createElement('header');
      promptHeader.className = 'writing-pane-header';
      const promptLabel = document.createElement('span');
      promptLabel.textContent = task.label;
      const promptTitle = document.createElement('strong');
      promptTitle.textContent = 'Đề bài';
      promptHeader.append(promptLabel, promptTitle);
      const promptBody = document.createElement('div');
      promptBody.className = 'writing-prompt-body';
      const guidance = document.createElement('p');
      guidance.className = 'writing-guidance';
      guidance.textContent = `You should spend about ${task.recommendedMinutes} minutes on this task.`;
      const instruction = document.createElement('p');
      instruction.className = 'writing-instruction';
      instruction.textContent = task.prompt;
      promptBody.append(guidance, instruction);
      if (task.followUp) {
        const followUp = document.createElement('p');
        followUp.className = 'writing-follow-up';
        followUp.textContent = task.followUp;
        promptBody.append(followUp);
      }
      if (task.id === 'task1' && task.image?.src) {
        const figure = document.createElement('figure');
        figure.className = 'writing-task-figure';
        const image = document.createElement('img');
        image.src = task.image.src;
        image.alt = task.image.alt;
        figure.append(image);
        promptBody.append(figure);
      }
      const minimum = document.createElement('p');
      minimum.className = 'writing-minimum';
      minimum.textContent = `Write at least ${task.minimumWords} words.`;
      promptBody.append(minimum);
      writingPlanning?.attach(task, promptBody);
      promptPane.append(promptHeader, promptBody);

      const separator = document.createElement('button');
      separator.type = 'button';
      separator.className = 'writing-separator';
      separator.setAttribute('role', 'separator');
      separator.setAttribute('aria-orientation', 'vertical');
      separator.setAttribute('aria-label', `Kéo để đổi độ rộng đề và bài làm ${task.label}`);
      separator.setAttribute('aria-valuemin', '28');
      separator.setAttribute('aria-valuemax', '70');
      separator.title = 'Kéo ngang để đổi độ rộng hai khung';
      separator.innerHTML = '<span aria-hidden="true">⋮⋮</span>';

      const answerPane = document.createElement('section');
      answerPane.className = 'writing-answer-pane';
      const answerHeader = document.createElement('header');
      answerHeader.className = 'writing-pane-header';
      const answerLabel = document.createElement('span');
      answerLabel.textContent = task.label;
      const answerTitle = document.createElement('strong');
      answerTitle.textContent = 'Bài làm của bạn';
      answerHeader.append(answerLabel, answerTitle);
      const editor = document.createElement('textarea');
      editor.className = 'writing-editor';
      editor.dataset.writingTask = task.id;
      editor.value = state.drafts.writing[task.id] || '';
      editor.spellcheck = false;
      editor.autocomplete = 'off';
      editor.setAttribute('autocapitalize', 'off');
      editor.setAttribute('autocorrect', 'off');
      editor.setAttribute('aria-label', `Bài làm ${task.label}`);
      const editorMeta = document.createElement('footer');
      editorMeta.className = 'writing-editor-meta';
      const autosave = document.createElement('span');
      autosave.textContent = miniJourney?'Tự lưu trên thiết bị':state.writingDirty ? 'Đang chờ lưu trên hệ thống...' : 'Tự lưu trên hệ thống';
      const wordCount = document.createElement('strong');
      wordCount.textContent = `${countWords(editor.value)} từ`;
      editorMeta.append(autosave, wordCount);
      editor.addEventListener('input', () => {
        state.drafts.writing[task.id] = editor.value;
        state.writingDirty = true;
        state.writingRevision = (Number(state.writingRevision) || 0) + 1;
        if (state.writingConflict) renderWritingConflict();
        wordCount.textContent = `${countWords(editor.value)} từ`;
        saveSession();
        scheduleWritingSave();
      });
      answerPane.append(answerHeader, editor, editorMeta);
      split.append(promptPane, separator, answerPane);
      panel.append(split);

      function applySplit(value) {
        const percentage = Math.min(70, Math.max(28, Math.round(Number(value) * 10) / 10));
        split.style.setProperty('--writing-left', `${percentage}%`);
        separator.setAttribute('aria-valuenow', String(Math.round(percentage)));
        state.writingLayout.splits[task.id] = percentage;
        saveSession();
      }

      separator.addEventListener('pointerdown', event => {
        separator.setPointerCapture(event.pointerId);
        separator.classList.add('is-dragging');
      });
      separator.addEventListener('pointermove', event => {
        if (!separator.hasPointerCapture(event.pointerId)) return;
        const bounds = split.getBoundingClientRect();
        applySplit((event.clientX - bounds.left) * 100 / bounds.width);
      });
      const stopDragging = event => {
        if (separator.hasPointerCapture(event.pointerId)) separator.releasePointerCapture(event.pointerId);
        separator.classList.remove('is-dragging');
      };
      separator.addEventListener('pointerup', stopDragging);
      separator.addEventListener('pointercancel', stopDragging);
      separator.addEventListener('keydown', event => {
        const current = Number(separator.getAttribute('aria-valuenow')) || initialSplit;
        if (event.key === 'ArrowLeft') applySplit(current - 2);
        else if (event.key === 'ArrowRight') applySplit(current + 2);
        else if (event.key === 'Home') applySplit(28);
        else if (event.key === 'End') applySplit(70);
        else return;
        event.preventDefault();
      });
      applySplit(initialSplit);
      return panel;
    }

    const initialIndex = Math.max(0, tasks.findIndex(task => task.id === state.writingLayout.activeTask));
    activateTask(initialIndex, false);
    elements.previousWritingTask.addEventListener('click', () => {
      const index = tasks.findIndex(task => task.id === state.writingLayout.activeTask);
      activateTask(index - 1, true);
    });
    elements.nextWritingTask.addEventListener('click', () => {
      const index = tasks.findIndex(task => task.id === state.writingLayout.activeTask);
      activateTask(index + 1, true);
    });
  }

  function formatBand(value) {
    const band = Number(value);
    return Number.isFinite(band) ? String(band) : '—';
  }

  function criterionTitle(code, taskNumber) {
    return {
      TA: 'Task Achievement',
      TR: 'Task Response',
      CC: 'Coherence & Cohesion',
      LR: 'Lexical Resource',
      GRA: 'Grammatical Range & Accuracy'
    }[code] || `${taskNumber === 1 ? 'Task 1' : 'Task 2'} · ${code}`;
  }

  function cleanWritingFeedback(value) {
    if (['term-test-1','term-test-2'].includes(testConfig.slug)) {
      value = String(value || '').replace(/\[\s*\(?\s*Xem phân tích chi tiết[^\]\n]*\]\(\s*CHI_TIET_LINK_\d+\s*\)/gi, '');
    }
    return String(value || '')
      .replace(/\r/g, '')
      .replace(/^.*\]\(https:\/\/(?:docs|drive)\.google\.com\/[^)]+\).*$/gim, '')
      .replace(/https:\/\/(?:docs|drive)\.google\.com\/\S+/gi, '')
      // Link do bộ chấm sinh có thể mã hóa # thành %23; nút mở chi tiết đã có riêng.
      .replace(/\[\s*\(?\s*Xem phân tích chi tiết[^\]]*\]\(\s*\*?(?:\.\/)?(?:#|%23)[a-z0-9_-]+\*?\s*\)/gi, '')
      .replace(/^\s*\(?\s*Xem phân tích chi tiết[^\n]*\)?\s*$/gim, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function writingReportSummary(value) {
    const cleaned = cleanWritingFeedback(value);
    const markerIndex = cleaned.search(/Nhận xét từng tiêu chí/iu);
    if (markerIndex < 0) return cleaned;
    const separatorIndex = cleaned.lastIndexOf('---', markerIndex);
    const headingIndex = cleaned.lastIndexOf('#', markerIndex);
    const cutIndex = separatorIndex >= 0
      ? separatorIndex
      : headingIndex >= 0
        ? headingIndex
        : markerIndex;
    return cleaned.slice(0, cutIndex).trim();
  }

  function looksLikeWritingHtml(value) {
    return /<\/?[a-z][a-z0-9-]*(?:\s[^>]*)?>/i.test(String(value || ''));
  }

  function appendSanitizedWritingHtml(target, value) {
    const allowedTags = new Set([
      'p', 'div', 'span', 'strong', 'b', 'em', 'i', 'ul', 'ol', 'li', 'br',
      'blockquote', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td'
    ]);
    const blockedTags = new Set([
      'script', 'style', 'template', 'iframe', 'object', 'embed', 'svg', 'math',
      'form', 'input', 'button', 'textarea', 'select', 'option', 'link', 'meta'
    ]);
    // Giao diện không dùng thuộc tính HTML nguồn: bỏ trước khi parse để không kích hoạt style/tài nguyên.
    // Đây chỉ là tiền xử lý; danh sách node an toàn bên dưới vẫn là cổng lọc cuối cùng.
    const inertHtml = String(value || '')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, '')
      .replace(/<([a-z][a-z0-9-]*)(?:\s+(?:[^"'<>]|"[^"]*"|'[^']*')*)?\s*\/?>/gi, '<$1>');
    const parsed = new DOMParser().parseFromString(inertHtml, 'text/html');

    const cloneSafeNode = node => {
      if (node.nodeType === 3) return document.createTextNode(node.textContent || '');
      if (node.nodeType !== 1) return null;
      const sourceTag = String(node.tagName || '').toLowerCase();
      if (blockedTags.has(sourceTag)) return null;
      const outputTag = /^h[1-6]$/.test(sourceTag)
        ? 'h5'
        : sourceTag === 'b'
          ? 'strong'
          : sourceTag === 'i'
            ? 'em'
            : allowedTags.has(sourceTag)
              ? sourceTag
              : null;
      const output = outputTag ? document.createElement(outputTag) : document.createDocumentFragment();
      for (const child of Array.from(node.childNodes || [])) {
        const safeChild = cloneSafeNode(child);
        if (safeChild) output.append(safeChild);
      }
      return output;
    };

    for (const child of Array.from(parsed.body.childNodes || [])) {
      const safeChild = cloneSafeNode(child);
      if (safeChild) target.append(safeChild);
    }
  }

  function appendSafeWritingFeedback(target, value) {
    const appendInline = (parent, source) => {
      const text = String(source || '');
      const tokenPattern = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g;
      let cursor = 0;
      for (const match of text.matchAll(tokenPattern)) {
        if (match.index > cursor) parent.append(document.createTextNode(text.slice(cursor, match.index)));
        if (match[1]) {
          const strong = document.createElement('strong');
          strong.textContent = match[1];
          parent.append(strong);
        } else if (match[2]) {
          const emphasis = document.createElement('em');
          emphasis.textContent = match[2];
          parent.append(emphasis);
        } else {
          const link = document.createElement('a');
          link.href = match[4];
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.referrerPolicy = 'no-referrer';
          link.textContent = match[3];
          parent.append(link);
        }
        cursor = match.index + match[0].length;
      }
      if (cursor < text.length) parent.append(document.createTextNode(text.slice(cursor)));
    };

    const cleaned = cleanWritingFeedback(value || 'Chưa có nhận xét tổng hợp.');
    if (looksLikeWritingHtml(cleaned)) {
      appendSanitizedWritingHtml(target, cleaned);
      return;
    }

    const normalized = cleaned
      .replace(/[ \t]+(?=#{2,4}\s+\*\*)/g, '\n');
    const lines = normalized.split('\n');
    let index = 0;
    while (index < lines.length) {
      const rawLine = lines[index];
      const line = rawLine.trim();
      if (!line) {
        index += 1;
        continue;
      }
      const heading = line.match(/^(#{1,5})\s+(?:\*\*([^*]+)\*\*|([^#]+?))(?:\s+([\s\S]*))?$/);
      if (heading) {
        const title = document.createElement('h5');
        title.textContent = String(heading[2] || heading[3] || '').trim();
        target.append(title);
        if (heading[4]) {
          const paragraph = document.createElement('p');
          appendInline(paragraph, heading[4]);
          target.append(paragraph);
        }
        index += 1;
        continue;
      }

      const listItem = line.match(/^(?:([-*])|(\d+)\.)\s+(.+)$/);
      if (listItem) {
        const ordered = Boolean(listItem[2]);
        const list = document.createElement(ordered ? 'ol' : 'ul');
        while (index < lines.length) {
          const candidate = lines[index].trim().match(/^(?:([-*])|(\d+)\.)\s+(.+)$/);
          if (!candidate || Boolean(candidate[2]) !== ordered) break;
          const item = document.createElement('li');
          appendInline(item, candidate[3]);
          list.append(item);
          index += 1;
        }
        target.append(list);
        continue;
      }

      const paragraphLines = [line];
      index += 1;
      while (index < lines.length) {
        const candidate = lines[index].trim();
        if (!candidate) break;
        if (/^#{1,5}\s+/.test(candidate) || /^(?:[-*]|\d+\.)\s+/.test(candidate)) break;
        paragraphLines.push(candidate);
        index += 1;
      }
      const paragraph = document.createElement('p');
      appendInline(paragraph, paragraphLines.join(' '));
      target.append(paragraph);
    }
  }

  function writingCriterionSections(value) {
    const text = cleanWritingFeedback(value);
    if (!text) return [];
    const sections = [];
    let current = null;
    for (const rawLine of text.split('\n')) {
      const line = rawLine.trim();
      const heading = line.match(/^#{2,5}\s+(?:\*\*)?(.+?)(?:\*\*)?\s*$/);
      const title = String(heading?.[1] || '').replace(/\*\*/g, '').trim();
      if (heading && /^\d+\.\s+/.test(title)) {
        if (current) sections.push({ title: current.title, body: current.body.join('\n').trim() });
        current = { title, body: [] };
        continue;
      }
      if (heading && /KẾT LUẬN/i.test(title)) {
        if (current) sections.push({ title: current.title, body: current.body.join('\n').trim() });
        current = null;
        break;
      }
      if (current) current.body.push(rawLine);
    }
    if (current) sections.push({ title: current.title, body: current.body.join('\n').trim() });
    return sections;
  }

  function writingCriterionFallbackSummary(value) {
    const cleaned = cleanWritingFeedback(value);
    const beforeConclusion = cleaned.split(/^#{2,5}\s+(?:\*\*)?KẾT LUẬN/im)[0];
    return beforeConclusion
      .replace(/^#{1,5}\s+.*$/gm, '')
      .replace(/^\s*\*\*[^\n]*Band[^\n]*\*\*\s*$/gim, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  // Nhận nhận xét gốc; giữ nguyên phần giải thích giới hạn điểm thay vì bỏ khi tách khía cạnh.
  // Không tính lại điểm ở trình duyệt. Nếu không có kết luận riêng thì không thêm nội dung giả.
  function writingCriterionConclusion(value) {
    const cleaned = cleanWritingFeedback(value);
    const marker = /^#{2,5}\s+(?:\*\*)?KẾT LUẬN(?:\*\*)?\s*$/im.exec(cleaned);
    return marker ? cleaned.slice(marker.index + marker[0].length).trim() : '';
  }

  function appendWritingComponent(parent, component, section, index, criterionCode, taskNumber) {
    const aspect = document.createElement('section');
    aspect.className = 'writing-component';
    const title = document.createElement('h5');
    title.textContent = section?.title || `${index + 1}. ${component?.label || component?.code || 'Khía cạnh'}`;
    aspect.append(title);

    const summaryValue = cleanWritingFeedback(component?.summary || section?.body || '');
    if (summaryValue) {
      const summary = document.createElement('div');
      summary.className = 'writing-component-summary writing-feedback-richtext';
      appendSafeWritingFeedback(summary, summaryValue);
      aspect.append(summary);
    }

    const detailValue = cleanWritingFeedback(component?.feedback || '');
    if (detailValue) {
      const detailId = `writingDetail${taskNumber}${criterionCode}${index}`;
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'writing-component-toggle';
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-controls', detailId);
      toggle.textContent = 'Xem phân tích chi tiết và cách cải thiện';
      const detail = document.createElement('div');
      detail.id = detailId;
      detail.className = 'writing-component-detail writing-feedback-richtext';
      detail.hidden = true;
      appendSafeWritingFeedback(detail, detailValue);
      toggle.addEventListener('click', () => {
        const willOpen = detail.hidden;
        detail.hidden = !willOpen;
        toggle.setAttribute('aria-expanded', String(willOpen));
        toggle.textContent = willOpen
          ? 'Thu gọn phân tích chi tiết'
          : 'Xem phân tích chi tiết và cách cải thiện';
      });
      aspect.append(toggle, detail);
    }
    parent.append(aspect);
  }

  // Bind a returned Task to the submitted text, even when a local recovery draft differs.
  let writingReviewDialog = null;
  function writingReviewIdentity() {
    return JSON.stringify([writingSubmission.owner(),state.studentRef,state.attemptToken]);
  }

  async function openConfirmedWriting(taskResult, button) {
    if (taskResult?.policy?.version !== 'term-final-half-v2') return openWritingFeedback(taskResult);
    const identity = writingReviewIdentity();
    const submission = state.result?.writing;
    const grading = submission?.grading;
    const n = taskResult.taskNumber;
    const text = submission?.['task' + n];
    const current = () => button.isConnected && identity === writingReviewIdentity() &&
      state.result?.writing?.grading?.ready === true &&
      state.result.writing['task'+n] === text &&
      JSON.stringify(state.result.writing.grading) === snapshot;
    const snapshot = JSON.stringify(grading);
    let matches = false;
    button.disabled = true;
    try {
      if (submission?.submitted === true && grading?.ready === true &&
          [1,2].includes(n) && typeof text === 'string' &&
          Array.isArray(grading.tasks) && grading.tasks.filter(t => t.taskNumber === n).length === 1 &&
          grading.tasks.some(t => JSON.stringify(t) === JSON.stringify(taskResult)) &&
          (text.trim() || taskResult.gradingMethod === 'blank_rule') &&
          /^[0-9a-f]{64}$/.test(taskResult.reviewTextSha256)) {
        const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        matches = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('') === taskResult.reviewTextSha256;
      }
    } catch {
      matches = false;
    } finally {
      button.disabled = false;
    }
    if (!current()) return;
    if (!matches) {
      let notice = elements.writingSubmissionResult.querySelector('[data-review-hold]');
      if (!notice) {
        notice = document.createElement('p');
        notice.dataset.reviewHold = 'true';
        notice.setAttribute('role','status');
        elements.writingSubmissionResult.prepend(notice);
      }
      notice.textContent = writingReviewLabel(n) + '. Chưa xác minh được bài đã nộp. Hãy gửi thông báo này cho giáo viên ngay. Bạn không cần nộp lại.';
      return;
    }
    elements.writingSubmissionResult.querySelector('[data-review-hold]')?.remove();
    openWritingFeedback(taskResult, text);
  }

  function writingReviewLabel(n) {
    const exam = new Map([
      ['term-test-1', 'Term Test 1 · Khóa 67'], ['term-test-2', 'Term Test 2 · Khóa 67'],
      ['term-test-1-k56', 'Term Test 1 · Khóa 56'], ['term-test-2-k56', 'Term Test 2 · Khóa 56']
    ]).get(testConfig.slug);
    return (exam ? exam + ' · ' : '') + 'Writing Task ' + n;
  }

  function appendWritingReview(pane, result, text) {
    const length = result.lengthReview;
    if (result.gradingMethod === 'blank_rule' || !length) return;
    const box = document.createElement('aside');
    box.className = 'writing-criterion-card';
    const add = (tag, value) => {
      const item = document.createElement(tag);
      item.textContent = value;
      box.append(item);
      return item;
    };
    add('strong', writingReviewLabel(result.taskNumber));
    add('p', 'Độ dài bài viết · ' + length.words + ' từ · Yêu cầu tối thiểu ' + length.required + ' từ.');
    const evidence = result.evidenceReview;
    let flagged = false;
    if (length.possibleCaps?.length) {
      add('p', 'Nếu nhận xét nói điểm bị giới hạn chỉ vì thiếu từ, hãy báo giáo viên. Số từ không tự quyết định điểm.');
      flagged = true;
    }
    for (const check of evidence?.checks || []) {
      const part = evidence.parts?.find(p => p.kind === check.part);
      const [a,b] = part?.range || [];
      if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 0 || b <= a || b > text.length) continue;
      const note = new Map([
        ['year-scope', 'Bạn đã nêu số liệu cho năm dưới đây. Hãy xem nhận xét nói thiếu cả năm hay chỉ thiếu một đối tượng.'],
        ['scope-of-conclusion', 'Bạn có thể đã nêu ý này ở thân bài dù chưa nhắc lại trong kết luận.'],
        ['mention-vs-development', 'Bạn có thể đã nêu quan điểm. Hãy xem bạn đã giải thích lý do chưa.'],
        ['ending-unverified', 'Hãy đọc lại câu cuối trong bài đã nộp. Câu này có trọn ý không?']
      ]).get(check.kind);
      add('p', note || 'Hãy so đoạn này trong bài đã nộp với nhận xét bên dưới.');
      add('blockquote', text.slice(a,b)).lang = 'en';
      flagged = true;
    }
    if (flagged) add('p', 'Nếu nhận xét không khớp, hãy gửi giáo viên tên kỳ thi và số Task ở trên, kèm câu cần kiểm tra. Điểm đã trả vẫn giữ nguyên. Bạn không cần nộp lại.');
    pane.append(box);
  }

  function openWritingFeedback(taskResult, confirmedText) {
    const taskNumber = Number(taskResult?.taskNumber);
    const task = Array.from(writingConfig?.tasks || []).find(item => item.id === `task${taskNumber}`);
    if (!task) return;
    const essayValue = confirmedText ?? (state.drafts.writing[task.id] || '');
    const dialog = document.createElement('dialog');
    dialog.className = 'writing-feedback-dialog';
    dialog.setAttribute('aria-labelledby', `writingFeedbackTitle${taskNumber}`);

    const shell = document.createElement('div');
    shell.className = 'writing-feedback-shell';
    const header = document.createElement('header');
    header.className = 'writing-feedback-header';
    const headerCopy = document.createElement('div');
    const eyebrow = document.createElement('span');
    eyebrow.textContent = `Kết quả ${task.label}`;
    const title = document.createElement('h2');
    title.id = `writingFeedbackTitle${taskNumber}`;
    title.textContent = `${task.label} · Band ${formatBand(taskResult.taskScore)}`;
    const meta = document.createElement('p');
    meta.textContent = `${Number(taskResult.wordCount || countWords(essayValue))} từ · ${taskResult.gradingMethod==='blank_rule'?'Điểm theo quy tắc bài trắng':'Chấm theo 4 tiêu chí IELTS'}`;
    headerCopy.append(eyebrow, title, meta);
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'writing-feedback-close';
    closeButton.setAttribute('aria-label', 'Đóng bài chấm Writing');
    closeButton.textContent = '×';
    closeButton.addEventListener('click', () => dialog.close());
    header.append(headerCopy, closeButton);

    const layout = document.createElement('div');
    layout.className = 'writing-feedback-layout';
    const sourcePane = document.createElement('section');
    sourcePane.className = 'writing-feedback-source';
    if (confirmedText !== undefined) appendWritingReview(sourcePane, taskResult, confirmedText);
    const promptTitle = document.createElement('h3');
    promptTitle.textContent = 'Đề bài';
    const prompt = document.createElement('p');
    prompt.className = 'writing-feedback-prompt';
    prompt.textContent = task.prompt || '';
    sourcePane.append(promptTitle, prompt);
    if (task.followUp) {
      const followUp = document.createElement('p');
      followUp.className = 'writing-feedback-prompt';
      followUp.textContent = task.followUp;
      sourcePane.append(followUp);
    }
    // Chỉ Task 1 có hình đề; Task 2 bỏ hoàn toàn phần ảnh, kể cả dữ liệu cũ có giá trị.
    if (taskNumber === 1 && (typeof task.image === 'object' ? task.image?.src : task.image)) {
      const image = document.createElement('img');
      image.src = typeof task.image === 'object' ? task.image.src : task.image;
      image.alt = typeof task.image === 'object' && task.image.alt
        ? task.image.alt
        : `Hình minh họa ${task.label}`;
      image.className = 'writing-feedback-image';
      sourcePane.append(image);
    }
    const reportSummary = writingReportSummary(taskResult.report);
    if (reportSummary) {
      const reportTitle = document.createElement('h3');
      reportTitle.textContent = 'Nhận xét tổng hợp';
      const report = document.createElement('div');
      report.className = 'writing-feedback-text writing-feedback-richtext';
      appendSafeWritingFeedback(report, ['term-test-1', 'term-test-2'].includes(testConfig.slug)
        ? reportSummary.replace(/>\s+</g, '><')
        : reportSummary);
      sourcePane.append(reportTitle, report);
    }
    const essayTitle = document.createElement('h3');
    essayTitle.textContent = 'Bài viết của học viên';
    const essay = document.createElement('div');
    essay.className = `writing-feedback-essay${essayValue.trim() ? '' : ' is-empty'}`;
    essay.lang = 'en';
    essay.textContent = essayValue.trim() || 'Chưa có nội dung bài viết.';
    sourcePane.append(essayTitle, essay);
    const scorePane = document.createElement('section');
    scorePane.className = 'writing-feedback-scores';
    const scoreTitle = document.createElement('h3');
    scoreTitle.textContent = taskResult.gradingMethod==='blank_rule'?'Quy tắc tính điểm':'Nhận xét theo tiêu chí';
    scorePane.append(scoreTitle);
    if (taskResult.gradingMethod==='blank_rule') {
      const explanation=document.createElement('p');
      explanation.textContent='Không có nội dung bài làm. Task bắt buộc đã nộp nhận Band 0; điểm này vẫn được tính vào Writing tổng. Không sử dụng AI để nhận xét bài trắng.';
      scorePane.append(explanation);
    }
    for (const criterion of Array.from(taskResult.criteria || [])) {
      const card = document.createElement('article');
      card.className = 'writing-criterion-card';
      const criterionHeader = document.createElement('header');
      const criterionName = document.createElement('h4');
      criterionName.textContent = criterion.name || criterionTitle(criterion.code, taskNumber);
      const criterionScore = document.createElement('strong');
      criterionScore.textContent = `Band ${formatBand(criterion.bandScore)}`;
      criterionHeader.append(criterionName, criterionScore);
      card.append(criterionHeader);
      const components = Array.from(criterion.components || []);
      const sections = writingCriterionSections(criterion.feedback);
      const componentCount = Math.max(components.length, sections.length);
      if (componentCount) {
        const componentList = document.createElement('div');
        componentList.className = 'writing-component-list';
        for (let index = 0; index < componentCount; index += 1) {
          const section = sections[index] || (['term-test-1', 'term-test-2'].includes(testConfig.slug) && components.length === 1
            ? { body: writingCriterionFallbackSummary(criterion.feedback) }
            : null);
          appendWritingComponent(componentList, components[index], section, index, criterion.code, taskNumber);
        }
        card.append(componentList);
      } else {
        const feedback = document.createElement('div');
        feedback.className = 'writing-feedback-text writing-feedback-richtext';
        appendSafeWritingFeedback(feedback, writingCriterionFallbackSummary(criterion.feedback));
        card.append(feedback);
      }
      if (['term-test-1', 'term-test-2'].includes(testConfig.slug)) {
        const conclusion = writingCriterionConclusion(criterion.feedback);
        if (conclusion) {
          const conclusionBlock = document.createElement('div');
          conclusionBlock.className = 'writing-feedback-text writing-feedback-richtext';
          const conclusionTitle = document.createElement('h5');
          conclusionTitle.textContent = 'Kết luận và giới hạn điểm';
          conclusionBlock.append(conclusionTitle);
          appendSafeWritingFeedback(conclusionBlock, conclusion);
          card.append(conclusionBlock);
        }
      }
      scorePane.append(card);
    }
    layout.append(sourcePane, scorePane);
    shell.append(header, layout);
    dialog.append(shell);
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    if (confirmedText !== undefined) {
      writingReviewDialog?.close();
      writingReviewDialog = dialog;
      dialog.addEventListener('close', () => {
        if (writingReviewDialog === dialog) writingReviewDialog = null;
      }, { once: true });
    }
    document.body.append(dialog);
    dialog.showModal();
  }

  function renderWritingSubmission() {
    if (state.result?.writing?.grading?.inherited === true) {
      writingReviewDialog?.close();
      writingSubmissionRenderSignature = null;
      if (elements.writingSubmissionResult) {
        elements.writingSubmissionResult.hidden = true;
        elements.writingSubmissionResult.replaceChildren();
      }
      return;
    }
    if (!writingConfig || !elements.writingSubmissionResult) return;
    writingSubmission.sync();
    const submissionSignature = JSON.stringify([writingSubmission.owner(),state.writingSubmitted,state.result?.writing?.grading,
      state.result?.writing?.grading?.tasks?.some(t => t.policy?.version === 'term-final-half-v2')
        ? [writingReviewIdentity(),state.result.writing.task1,state.result.writing.task2,state.result.writing.submitted] : null]);
    if (writingSubmissionRenderSignature === submissionSignature) return;
    writingReviewDialog?.close();
    writingSubmissionRenderSignature = submissionSignature;
    elements.writingSubmissionResult.hidden = !state.writingSubmitted;
    if (!state.writingSubmitted) {
      elements.writingSubmissionResult.replaceChildren();
      return;
    }

    const section = document.createElement('section');
    section.className = 'writing-result-section';
    const grading = state.result?.writing?.grading || null;
    const heading = document.createElement('header');
    heading.className = 'writing-result-heading';
    const headingCopy = document.createElement('div');
    const eyebrow = document.createElement('span');
    eyebrow.textContent = grading?.ready ? 'Kết quả Writing' : 'Bài Writing đã nộp';
    const title = document.createElement('h3');
    title.textContent = grading?.ready
      ? 'Điểm và bài chấm Writing'
      : grading?.status === 'review_required'
        ? 'Bài Writing đang được kiểm tra'
        : 'Bài Writing của bạn đang được chấm';
    headingCopy.append(eyebrow, title);
    const note = document.createElement('p');
    note.textContent = grading?.ready
      ? `Nhấn vào điểm ${writingTaskLabels || 'Writing'} để xem bài chấm chi tiết.`
      : grading?.status === 'review_required'
        ? 'Bài làm đã được giữ an toàn; một phần chấm cần giáo viên kiểm tra trước khi công bố.'
        : 'Kết quả sẽ hiển thị sớm. Bạn có thể tắt trang web và quay lại sau bằng đúng đường dẫn này.';
    heading.append(headingCopy, note);

    const gradingArea = document.createElement('div');
    if (grading?.ready) {
      gradingArea.className = 'writing-score-grid';
      const tasksByNumber = new Map(Array.from(grading.tasks || []).map(task => [Number(task.taskNumber), task]));
      const configuredTaskNumbers = writingTasks
        .map(task => Number(String(task.id || '').replace(/\D/g, '')))
        .filter(Number.isFinite);
      for (const taskNumber of configuredTaskNumbers) {
        const taskResult = tasksByNumber.get(taskNumber);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'writing-score-card is-action';
        const label = document.createElement('span');
        label.textContent = `Writing Task ${taskNumber}`;
        const score = document.createElement('strong');
        score.textContent = `Band ${formatBand(taskResult?.taskScore)}`;
        const action = document.createElement('small');
        action.textContent = 'Xem bài chấm chi tiết →';
        button.append(label, ' ', score, ' ', action);
        button.addEventListener('click', () => openConfirmedWriting(taskResult, button));
        gradingArea.append(button);
      }
      const overall = document.createElement('article');
      overall.className = 'writing-score-card is-overall';
      const overallLabel = document.createElement('span');
      overallLabel.textContent = 'Writing tổng';
      const overallScore = document.createElement('strong');
      overallScore.textContent = `Band ${formatBand(grading.writingScore)}`;
      const formula = document.createElement('small');
      formula.textContent = configuredTaskNumbers.length === 1 ? 'Điểm của bài Writing' : 'Task 1 × 1 · Task 2 × 2';
      const inputs = configuredTaskNumbers.map(n => tasksByNumber.get(n));
      if (inputs.length && inputs.every(t => t?.policy?.version === 'term-final-half-v2'
          && Number.isFinite(t.rawMean) && t.rawMean >= 0 && t.rawMean <= 9)) {
        const means = inputs.map(t => `Task ${t.taskNumber} = ${String(t.rawMean).replace('.', ',')}`).join(' · ');
        const weight = inputs.length === 2 ? 'Task 2 tính gấp đôi. ' : '';
        formula.textContent = `Trung bình gốc từng Task: ${means}. ${weight}Chỉ làm tròn điểm Writing cuối cùng.`;
      } else if (inputs.some(t => t?.policy?.version === 'term-final-half-v2')) {
        formula.textContent = 'Chưa đủ dữ liệu để hiển thị trung bình gốc từng Task.';
      }
      overall.append(overallLabel, ' ', overallScore, ' ', formula);
      gradingArea.append(overall);
    } else {
      gradingArea.className = `writing-grading-status${grading?.status === 'review_required' ? ' needs-review' : ''}`;
      const statusCopy = document.createElement('div');
      const statusTitle = document.createElement('strong');
      statusTitle.textContent = grading?.status === 'review_required'
        ? 'Bài chấm đang được kiểm tra'
        : `Đang chấm ${writingTaskLabels || 'bài Writing'}`;
      const statusText = document.createElement('p');
      statusText.textContent = grading?.status === 'review_required'
        ? 'Bạn có thể đóng trang; kết quả vẫn được lưu và sẽ hiện khi hoàn chỉnh.'
        : 'Bài làm và tiến độ chấm đã được lưu trên hệ thống. Nếu vẫn mở trang, kết quả sẽ tự cập nhật khi chấm xong.';
      statusCopy.append(statusTitle, statusText);
      const refresh = document.createElement('button');
      refresh.type = 'button';
      refresh.className = 'button button-secondary';
      refresh.textContent = 'Kiểm tra kết quả ngay';
      refresh.addEventListener('click', async () => {
        refresh.disabled = true;
        refresh.textContent = 'Đang kiểm tra...';
        await refreshWritingGrading();
        if (refresh.isConnected) {
          refresh.disabled = false;
          refresh.textContent = 'Kiểm tra kết quả ngay';
        }
      });
      gradingArea.append(statusCopy, refresh);
    }

    section.append(heading, gradingArea);
    elements.writingSubmissionResult.replaceChildren(section);
      writingSubmission.sync();
  }

  function addSummaryCard(label, value) {
    const card = document.createElement('article');
    card.className = 'summary-card';
    const labelNode = document.createElement('span');
    labelNode.textContent = label;
    const valueNode = document.createElement('strong');
    valueNode.textContent = value;
    card.append(labelNode, valueNode);
    return card;
  }

  function renderAnalysisList(container, items, emptyText) {
    const rows = items?.length ? items : [{ type: emptyText, correct: 0, total: 0, percentage: 0 }];
    container.replaceChildren(...rows.map(item => {
      const node = document.createElement('li');
      node.textContent = item.total
        ? `${item.type}: ${item.correct}/${item.total} (${Math.round(item.percentage * 100)}%)`
        : item.type;
      return node;
    }));
  }

  function splitSkillPerformance(stats) {
    const sorted = [...(stats || [])].sort((left, right) =>
      right.percentage - left.percentage || left.type.localeCompare(right.type, 'vi')
    );
    if (!sorted.length) return { best: [], needsImprovement: [] };
    const highest = sorted[0].percentage;
    const lowest = sorted.at(-1).percentage;
    return {
      best: sorted.filter(item => item.percentage === highest),
      needsImprovement: lowest === highest ? [] : sorted.filter(item => item.percentage === lowest)
    };
  }

  function renderSkillPerformance(label, section) {
    const wrapper = document.createElement('section');
    wrapper.className = 'skill-performance-section';
    wrapper.dataset.skillPerformance = label.toLowerCase();

    const heading = document.createElement('header');
    heading.className = 'skill-performance-heading';
    const headingCopy = document.createElement('div');
    const eyebrow = document.createElement('span');
    eyebrow.textContent = 'Phân tích riêng';
    const title = document.createElement('h3');
    title.textContent = label;
    headingCopy.append(eyebrow, title);
    const score = document.createElement('strong');
    score.textContent = sectionScoreText(section);
    heading.append(headingCopy, score);

    const analysis = splitSkillPerformance(section.typeStats);
    const cards = document.createElement('div');
    cards.className = 'analysis-grid';
    const bestCard = document.createElement('article');
    bestCard.className = 'analysis-card best';
    const bestTitle = document.createElement('h4');
    bestTitle.textContent = 'Dạng làm tốt nhất';
    const bestList = document.createElement('ul');
    bestList.className = 'analysis-list';
    bestCard.append(bestTitle, bestList);
    renderAnalysisList(bestList, analysis.best, 'Chưa có dữ liệu dạng bài.');

    const improveCard = document.createElement('article');
    improveCard.className = 'analysis-card improve';
    const improveTitle = document.createElement('h4');
    improveTitle.textContent = 'Dạng cần cải thiện';
    const improveList = document.createElement('ul');
    improveList.className = 'analysis-list';
    improveCard.append(improveTitle, improveList);
    renderAnalysisList(improveList, analysis.needsImprovement, 'Các dạng đang có kết quả ngang nhau.');
    cards.append(bestCard, improveCard);

    const tableWrap = document.createElement('div');
    tableWrap.className = 'detail-table-wrap';
    const table = document.createElement('table');
    table.className = 'performance-table';
    const head = document.createElement('thead');
    const headerRow = document.createElement('tr');
    for (const value of ['Dạng bài', 'Đúng', 'Tổng', 'Tỷ lệ']) {
      const cell = document.createElement('th');
      cell.textContent = value;
      headerRow.append(cell);
    }
    head.append(headerRow);
    const body = document.createElement('tbody');
    for (const item of section.typeStats || []) {
      const row = document.createElement('tr');
      for (const value of [item.type, item.correct, item.total, `${Math.round(item.percentage * 100)}%`]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      body.append(row);
    }
    table.append(head, body);
    tableWrap.append(table);
    wrapper.append(heading, cards, tableWrap);
    return wrapper;
  }

  function sectionScoreText(section) {
    const base = `${section.correct}/${section.total}`;
    const band = Number(section.band);
    return Number.isFinite(band) ? `${base} · Band ${formatBand(band)}` : base;
  }

  function renderDetailBlock(title, details) {
    const block = document.createElement('details');
    block.className = 'detail-block';
    const summary = document.createElement('summary');
    const detailRows = details || [];
    summary.textContent = detailRows.length
      ? `${title} · xem chi tiết ${detailRows.length} câu`
      : `${title} · chưa có dữ liệu từng câu`;
    const wrap = document.createElement('div');
    wrap.className = 'detail-table-wrap';
    const table = document.createElement('table');
    table.className = 'detail-table';
    const head = document.createElement('thead');
    const headerRow = document.createElement('tr');
    for (const label of ['Câu', 'Bài làm', 'Đáp án đúng', 'Kết quả']) {
      const cell = document.createElement('th');
      cell.textContent = label;
      headerRow.append(cell);
    }
    head.append(headerRow);
    const body = document.createElement('tbody');
    for (const detail of detailRows) {
      const row = document.createElement('tr');
      const resultMeta = {
        correct: { icon: '✓', label: 'Đúng' },
        incorrect: { icon: '✕', label: 'Sai' },
        blank: { icon: '–', label: 'Bỏ trống' }
      }[detail.result] || { icon: '?', label: detail.result || 'Chưa xác định' };
      row.className = `detail-row detail-row-${detail.result || 'unknown'}`;
      const labels = [
        `${String(detail.number).padStart(2, '0')}.`,
        detail.studentAnswer || '—',
        detail.correctAnswer || '—'
      ];
      labels.forEach(value => {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      });
      const resultCell = document.createElement('td');
      resultCell.className = `detail-result-cell result-${detail.result}`;
      const resultIcon = document.createElement('span');
      resultIcon.className = 'detail-result-icon';
      resultIcon.setAttribute('aria-hidden', 'true');
      resultIcon.textContent = resultMeta.icon;
      const resultLabel = document.createElement('span');
      resultLabel.textContent = resultMeta.label;
      resultCell.append(resultIcon, resultLabel);
      row.append(resultCell);
      body.append(row);
    }
    table.append(head, body);
    wrap.append(table);
    block.append(summary, wrap);
    return block;
  }

  function inheritedWritingSummary(grading) {
    if (grading?.inherited !== true) return null;
    const score = grading.writingScore;
    const verified = grading.ready === true && grading.status === 'ready' &&
      typeof score === 'number' && Number.isInteger(score * 2) && score >= 0 && score <= 9;
    return {
      value: verified ? score.toFixed(1) : 'Chờ xác minh',
      note: !verified
        ? 'Chưa xác minh được điểm Writing gốc. Hãy báo giáo viên ngay và xem lại tại đây sau khi được xác nhận. Bạn không cần nộp lại.'
        : grading.verificationRequired
        ? 'Đang giữ điểm Writing gốc. Có nhiều lượt thi, hãy báo giáo viên đối chiếu trước khi dùng điểm. Bạn không cần nộp lại.'
        : 'Điểm Writing được giữ từ bài thi gốc. Bạn không cần nộp lại.'
    };
  }

  function renderResult(payload) {
    if (!resultsUnlocked()) return false;
    const result = payload.result;
    const hasListening = Boolean(result.listening);
    const listeningInterrupted = result.listeningStatus === 'interrupted';
    const hasReading = !listeningOnly && Boolean(result.reading);
    state.result = payload;
    elements.resultStudentName.textContent = payload.studentName;
    elements.resultMeta.textContent = `${payload.className} · ${result.testTitle || testConfig.title}`;
    const listeningScore = hasListening ? sectionScoreText(result.listening)
      : listeningInterrupted ? 'Gián đoạn · Cần bài thay thế' : 'Chưa nộp';
    const summaryCards = [addSummaryCard('Listening', listeningScore)];
    if (!listeningOnly) summaryCards.push(addSummaryCard('Reading', hasReading ? sectionScoreText(result.reading) : 'Chưa nộp'));
    const inherited = inheritedWritingSummary(payload.writing?.grading);
    if (inherited) summaryCards.push(addSummaryCard('Writing', inherited.value));
    elements.summaryGrid.replaceChildren(...summaryCards);
    elements.resultStatus.textContent = listeningInterrupted
      ? 'Listening bị gián đoạn. Bạn hãy liên hệ giảng viên để nhận bài thay thế.'
      : listeningOnly
      ? 'Lượt thi bù này chỉ chấm và phân tích Listening. Điểm Reading và Writing được giữ nguyên.'
      : hasReading
      ? !writingConfig
        ? 'Listening và Reading được chấm và phân tích riêng.'
        : payload.writing?.grading?.ready
          ? `Listening và Reading được phân tích riêng; điểm Writing đã hoàn tất và có bài chấm chi tiết cho ${writingTaskLabels || 'bài Writing'}.`
          : 'Listening và Reading được phân tích riêng. Writing đang được chấm và chưa hiện điểm thành phần.'
      : 'Listening đã được chấm và lưu riêng. Phân tích dưới đây chỉ dùng bài Listening; Reading chưa bị tính là 0 điểm.';
    if (inherited) {
      elements.resultStatus.textContent = (result.listeningStatus === 'interrupted'
        ? elements.resultStatus.textContent + ' ' : '') + inherited.note;
    }
    elements.continueReadingFromResult.hidden = listeningOnly || hasReading || Boolean(demoMode);
    elements.viewFullAttempt.hidden = !(
      !listeningOnly
      && (!miniAnswerSheet || Boolean(window.TERM_TEST_ATTEMPT_REVIEW?.open))
      && (state.attemptToken || officialTerm1Identity())
      && payload.completed
      && (!writingConfig || payload.writing?.submitted)
      && !demoMode
    );
    renderWritingSubmission();
    // Cập nhật Writing giữ bảng L/R và focus; lượt thi mới có trạng thái mở riêng.
    const identity = JSON.stringify([
      testConfig.slug, payload.className, payload.studentRef || state.studentRef || payload.studentName,
      payload.attemptToken || state.attemptToken
    ]);
    const previousBlocks = state.resultDetailsIdentity === identity
      ? Array.from(elements.questionDetails.children) : [];
    const skills = [
      ...(hasListening ? [['Listening', result.listening]] : []),
      ...(hasReading ? [['Reading', result.reading]] : [])
    ];
    const detailBlocks = skills.map(([title, skill]) => {
      const fingerprint = JSON.stringify(skill.details || []);
      const previous = previousBlocks.find(block => block.dataset.skill === title);
      if (previous?.dataset.details === fingerprint) return previous;
      const block = renderDetailBlock(title, skill.details);
      block.dataset.skill = title;
      block.dataset.details = fingerprint;
      block.open = previous?.open || false;
      return block;
    });
    if (detailBlocks.length !== elements.questionDetails.children.length
      || detailBlocks.some((block, index) => block !== elements.questionDetails.children[index])) {
      elements.questionDetails.replaceChildren(...detailBlocks);
    }
    state.resultDetailsIdentity = identity;
    if (!writingConfig || payload.writing?.submitted) {
      const official = officialTerm1Identity();
      window.K67_ANSWER_EXPLANATIONS?.attach({
        container: elements.questionDetails, payload, attemptToken: state.attemptToken,
        testSlug: testConfig.slug, title: result.testTitle || testConfig.title, request: apiRequest,
        ...(official ? {
          reviewKey:JSON.stringify([official.classCode,official.studentRef,payload.completedAt]),
          loadReview:()=>apiRequest('/api/term-tests/result/explanations', {
            method:'POST', headers:{'Content-Type':'application/json'}
          })
        } : {})
      });
    }
    const performanceSections = skills.map(([title, skill]) => renderSkillPerformance(title, skill));
    elements.skillPerformanceSections.replaceChildren(...performanceSections);
    if (inherited || payload.writing?.grading?.ready) stopWritingGradingPolling();
    return true;
  }

  function portalNotice(status, completed) {
    if (status === 'not_applicable') {
      return completed
        ? 'Bài đã được chấm và phân tích đầy đủ.'
        : 'Listening đã được chấm và phân tích đầy đủ.';
    }
    if (status === 'pending' || status === 'queued') {
      return completed
        ? 'Bài đã được chấm. Điểm đang được chuyển lên Portal và hệ thống sẽ tự thử lại nếu Portal đang bận.'
        : 'Listening đã được chấm. Điểm đang được chuyển lên Portal và hệ thống sẽ tự thử lại nếu Portal đang bận.';
    }
    return completed
      ? 'Cả Listening và Reading đã được chấm và ghi vào Portal.'
      : 'Listening đã được chấm, phân tích và ghi vào Portal.';
  }

  let portalSyncPolling = false;

  async function waitForListeningPortalSync() {
    if (!listeningOnly || !state.attemptToken || portalSyncPolling) return;
    portalSyncPolling = true;
    try {
      for (let check = 0; check < 12; check += 1) {
        await new Promise(resolve => window.setTimeout(resolve, check === 0 ? 400 : 1000));
        const payload = await apiRequest('/api/term-tests/result', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ attemptToken: state.attemptToken })
        });
        if (payload.portalSyncStatus === 'synced' || payload.portalSyncStatus === 'not_applicable') {
          showNotice(portalNotice(payload.portalSyncStatus, false), 'success');
          return;
        }
        showNotice(portalNotice(payload.portalSyncStatus, false));
      }
      showNotice('Listening đã được chấm. Điểm vẫn đang chờ Portal xác nhận; hệ thống sẽ tiếp tục tự thử lại.');
    } catch (error) {
      showNotice(`Listening đã được chấm nhưng chưa đọc được trạng thái Portal: ${error.message}. Hệ thống vẫn tự thử đồng bộ.`, 'error');
    } finally {
      portalSyncPolling = false;
    }
  }

  function writingGradingNotice(grading) {
    if (grading?.status === 'review_required') {
      return 'Bài Writing đã được lưu an toàn và đang chờ giáo viên kiểm tra. Bạn có thể tắt trang web và quay lại sau bằng đúng đường dẫn này.';
    }
    return 'Bài Writing của bạn đang được chấm. Kết quả sẽ hiển thị sớm. Bạn có thể tắt trang web và quay lại sau bằng đúng đường dẫn này.';
  }

  async function loadResult(button) {
    if (miniJourney && writingConfig && !journeyResultReady()) {
      updateJourneyResultReady();
      return;
    }
    if (!resultsUnlocked()) {
      setStage(stageBeforeResults());
      showNotice('Kết quả Listening và Reading được giữ kín cho tới khi bạn nộp Writing.', 'success');
      return;
    }
    setBusy(button, true, 'Đang tải kết quả...', button.dataset.normalText || button.textContent);
    try {
      const payload = await apiRequest('/api/term-tests/result', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptToken: state.attemptToken })
      });
      applyWritingFromServer(payload.writing, Boolean(payload.writing?.submitted));
      renderResult(payload);
      const grading = payload.writing?.grading;
      if (payload.writing?.submitted && !grading?.inherited && !grading?.ready) {
        showNotice(writingGradingNotice(grading), 'success');
      } else {
        showNotice(
          payload.result.listeningStatus === 'interrupted'
            ? 'Listening bị gián đoạn. Liên hệ giảng viên để nhận bài thay thế.'
            : payload.officialTerm1 ? 'Bài đã được chấm.' : portalNotice(payload.portalSyncStatus, payload.completed),
          ['pending', 'queued'].includes(payload.portalSyncStatus) ? '' : 'success'
        );
      }
      setStage('result');
      if (listeningOnly) void waitForListeningPortalSync();
      scheduleWritingGradingRefresh();
    } catch (error) {
      showNotice(`Không thể tải kết quả: ${error.message}`, 'error');
    } finally {
      setBusy(button, false, 'Đang tải kết quả...', button.dataset.normalText || 'Xem kết quả');
    }
  }

  async function selectStudentIdentity({ requireConfirmation = false, automatic = false, resolution = null, pinned = false } = {}) {
    if (miniAnswerSheet) {
      selectMiniCandidate();
      return;
    }
    if (identitySelectionBusy) return;
    identitySelectionBusy = true;
    setIdentityControlsBusy(true);
    try {
      const previousStudentRef = state.studentRef;
      const selectedValue = elements.studentSelect.value;
      if (hasBoundAttempt() && selectedValue !== previousStudentRef) {
        elements.studentSelect.value = previousStudentRef;
        showNotice('Bài đang gắn với danh tính hiện tại; không thể đổi người học lúc này.', 'error');
        return;
      }
      const selectingTemporary = selectedValue === '__temporary__';
      const student = selectingTemporary ? null : state.roster.find(item => item.ref === selectedValue);
      // Term Test vốn có popup xác nhận. Với tên được điền sẵn, nút Xác nhận cũng
      // đi qua chính popup này; chỉ sau đó mới có thể ghi nhớ hoặc kiểm lượt dở.
      if (student && !automatic && (testConfig.slug.startsWith('term-test-') || requireConfirmation)) {
        const confirmed = await confirmStudentIdentity(student);
        if (!confirmed) {
          elements.studentSelect.value = state.roster.some(item => item.ref === previousStudentRef)
            ? previousStudentRef
            : '';
          if (elements.temporaryStudentForm) elements.temporaryStudentForm.hidden = true;
          if (elements.resetDemoData) elements.resetDemoData.disabled = !elements.studentSelect.value;
          return;
        }
      }
      if (student && paperIdentity) bindPaperStudent(student, resolution, pinned);
      state.studentRef = student?.ref || '';
      state.studentName = student?.name || '';
      state.studentIdentitySource = selectingTemporary ? 'temporary' : (student?.temporary ? 'temporary' : (student ? 'roster' : ''));
      if (elements.temporaryStudentForm) {
        elements.temporaryStudentForm.hidden = !selectingTemporary;
        if (!elements.temporaryStudentForm.hidden) elements.temporaryStudentName.focus();
        else { elements.temporaryStudentName.value = ''; elements.temporaryStudentCode.value = ''; }
      }
      if (selectingTemporary) forgetForTemporaryStudent();
      else if (studentMemory.checkbox) {
        studentMemory.checkbox.disabled = false;
        studentMemory.checkbox.checked = studentMemory.preferred;
      }
      if (previousStudentRef && previousStudentRef !== state.studentRef) {
      window.K67_ANSWER_EXPLANATIONS?.reset();
      // Đổi học viên phải tạo một lượt độc lập; không mang mã gửi bài hoặc bài nháp của người trước sang.
      state.pendingSubmissions = {};
      state.clientSubmissionId = '';
      state.clientSubmissionStudentRef = '';
      state.examSessionToken = '';
      state.attemptToken = '';
      state.listeningDeadlineAt = '';
      state.readingDeadlineAt = '';
      state.writingDeadlineAt = '';
      state.serverTimeOffsetMs = 0;
      state.listeningSubmitted = false;
      state.completed = false;
      state.readingSubmitted = false;
      state.examMode = 'lis_first';
      state.writingStarted = false;
      state.writingSubmitted = false;
      state.writingDirty = false;
      state.writingServerRevision = null; state.writingConfirmedDraft = null; state.writingUnconfirmedDraft = null;
      state.writingConflict = null; state.writingRecovery = [];
      state.writingRevision = 0; state.writingAckRevision = 0;
      renderWritingConflict(); renderWritingRecovery();
      state.drafts = { listening: {}, reading: {}, writing: { task1: '', task2: '' } };
      state.draftRevisions = { listening: 0, reading: 0 };
      state.draftAckRevisions = { listening: 0, reading: 0 };
      state.frozenAnswers = { listening: null, reading: null };
      state.result = null;
      state.attemptReview = null;
      }
      if (student && window.K67_EXAM_ORDER && !document.body.classList.contains('cbt-mode')) {
        if(termPaper&&!state.attemptToken&&!Object.keys(state.pendingSubmissions||{}).length
            &&!['listening','reading'].some(skill=>Object.values(state.drafts[skill]||{}).some(Boolean))
            &&await enterTermPaper(student.ref,true)) {
          rememberPaperStudent(student.ref);
          rememberConfirmedStudent(student);
          return;
        }
        const opened=await apiRequest(`/api/term-tests/${testConfig.slug}/order/open`, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({classCode,studentRef:student.ref,identityConfirmed:true})});
        rememberPaperStudent(student.ref);
        if(opened.examMode==='read_first') {
          state.attemptToken=opened.attemptToken;state.examSessionToken=opened.examSessionToken;
          Object.assign(state, window.K67_EXAM_ORDER.restoreDrafts(state, opened));
          for (const skill of ['reading','listening']) {
            applySectionDraft(skill,state.drafts[skill],state.draftRevisions[skill],true);
            // Chỉ bản máy chủ xác nhận mới được đánh dấu đã lưu.
            state.draftAckRevisions[skill]=Number(opened[skill+'DraftRevision'])||0;
          }
          elements.readingStudentName.textContent=state.studentName;
          setStage(opened.completed?'result-ready':opened.nextSection==='reading'?(opened.readingStartedAt?'reading':'listening-saved'):'listening');
          if(opened.readingStartedAt&&!opened.readingSubmitted)startSectionDeadlineGuard('reading');
        }
      }
      document.getElementById('orderOpenRetry')?.remove();
      if (student) rememberConfirmedStudent(student);
      studentMemory.candidateRef = '';
      if (studentMemory.confirm) studentMemory.confirm.hidden = true;
      if (elements.resetDemoData) elements.resetDemoData.disabled = !state.studentRef;
      saveSession();
      if (state.studentRef && !state.attemptToken) {
        try {
          const resumed = await resumeActiveAttemptForSelectedStudent();
          if (!resumed && paperIdentity) { setStage('listening'); hideNotice(); }
        } catch (error) {
          showNotice(`Chưa kiểm tra được lượt đang dở: ${error.message}. Bạn vẫn có thể tiếp tục trên máy này.`, 'error');
        }
      }
    } catch (error) {
      if (window.K67_EXAM_ORDER && !document.body.classList.contains('cbt-mode')) {
        setStage('identity');
        if (!document.getElementById('orderOpenRetry')) {
          const retry = document.createElement('button'); retry.id='orderOpenRetry';
          retry.type='button'; retry.className='button button-secondary'; retry.textContent='Xác nhận và thử mở lại';
          retry.addEventListener('click',()=>void selectStudentIdentity()); elements.identityView.append(retry);
        }
      }
      showNotice(`Chưa mở được lượt bài: ${error.message}. Hãy xác nhận lại tên để thử lại.`, 'error');
    } finally {
      setIdentityControlsBusy(false);
      if (state.studentIdentitySource === 'temporary') forgetForTemporaryStudent();
      else if (studentMemory.checkbox) studentMemory.checkbox.disabled = false;
      identitySelectionBusy = false;
    }
  }

  elements.studentSelect.addEventListener('change', () => {
    paperIdentity?.invalidate();
    void selectStudentIdentity();
  });

  elements.temporaryStudentForm?.addEventListener('submit', async event => {
    event.preventDefault();
    if (identitySelectionBusy || !elements.temporaryStudentForm.reportValidity()) return;
    identitySelectionBusy = true;
    setIdentityControlsBusy(true);
    const studentName = elements.temporaryStudentName.value.trim().replace(/\s+/gu, ' ');
    const temporaryCode = elements.temporaryStudentCode.value.trim().toUpperCase();
    try {
      const response = await apiRequest(`/api/term-tests/${testConfig.slug}/temporary-students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classCode, studentName, temporaryCode })
      });
      const student = response.student;
      if (!student?.ref || !student?.name || student.temporary !== true) {
        throw new Error('Hệ thống không trả về hồ sơ học viên tạm hợp lệ.');
      }
      state.roster = state.roster.filter(item => item.ref !== student.ref);
      state.roster.push(student);
      state.studentRef = student.ref;
      state.studentName = student.name;
      state.studentIdentitySource = 'temporary';
      renderRosterOptions();
      elements.studentSelect.value = student.ref;
      elements.temporaryStudentName.value = '';
      elements.temporaryStudentCode.value = '';
      elements.temporaryStudentForm.hidden = true;
      elements.readingStudentName.textContent = student.name;
      saveSession();
      forgetForTemporaryStudent();
      refreshRememberedStudent();
      if (miniAnswerSheet) {
        showNotice('Tên tạm đã được tạo. Nhấn “Tiếp tục” để xác nhận trước khi mở bài.', 'success');
        return;
      }
      showNotice(`Đã xác nhận ${student.name}. Bạn có thể bắt đầu làm bài.`, 'success');
    } catch (error) {
      showNotice(`Chưa xác nhận được học viên: ${error.message}`, 'error');
    } finally {
      setIdentityControlsBusy(false);
      if (state.studentIdentitySource === 'temporary') forgetForTemporaryStudent();
      identitySelectionBusy = false;
    }
  });

  elements.resetDemoData?.addEventListener('click', async () => {
    const student = state.roster.find(item => item.ref === state.studentRef);
    if (classCode !== 'CODEXDEMO806' || !student) return;
    if (!((message) => { try { if (typeof examJournal !== 'undefined') examJournal?.dialog(message, 'opened'); } catch {} const accepted = window.confirm(message); try { if (typeof examJournal !== 'undefined') examJournal?.dialog(message, accepted ? 'confirmed' : 'cancelled'); } catch {} return accepted; })(`Xóa toàn bộ dữ liệu làm bài của ${student.name} để thử lại từ đầu?`)) return;

    setBusy(elements.resetDemoData, true, 'Đang reset...', 'Reset dữ liệu học viên');
    try {
      await apiRequest('/api/term-tests/demo/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classCode,
          testSlug: testConfig.slug,
          studentRef: state.studentRef,
          confirmation: 'RESET_DEMO_STUDENT'
        })
      });
      clearAllLocalAttemptData();
      allowExamNavigation=true;
      window.location.reload();
    } catch (error) {
      showNotice(`Không thể reset dữ liệu: ${error.message}`, 'error');
      setBusy(elements.resetDemoData, false, 'Đang reset...', 'Reset dữ liệu học viên');
    }
  });

  elements.listeningView.addEventListener('submit', async event => {
    event.preventDefault();
    if (offlineListeningIdentity || waitingForListeningAudio) return;
    if (state.listeningSubmitted || state.listeningInterrupted || elements.listeningView.dataset.listeningSubmitting === 'true') return;
    if (!state.studentRef) {
      elements.studentSelect.reportValidity();
      showNotice('Hãy chọn đúng họ và tên trước khi nộp Listening.', 'error');
      return;
    }
    const automatic = event.submitter?.dataset.autoSubmit === 'true'
      || elements.listeningView.dataset.listeningTimeExpired === 'true';
    if (automatic && window.K67_ACTIVE_LISTENING?.canAutoSubmit?.() === false) return;
    const pendingCbt = miniCbt?.pending('listening');
    let answers = pendingCbt?.answers || state.pendingSubmissions?.listening?.answers || state.frozenAnswers.listening || collectAnswers(elements.listeningQuestions);
    if (automatic && !state.frozenAnswers.listening) {
      state.frozenAnswers.listening = Object.freeze({ ...answers });
      answers = state.frozenAnswers.listening;
    }
    const answered = Object.values(answers).filter(Boolean).length;
    if (!automatic && !pendingCbt && !state.pendingSubmissions?.listening && !confirmIncomplete(answered, 'Listening')) return;
    if (!state.clientSubmissionId || state.clientSubmissionStudentRef !== state.studentRef) {
      state.clientSubmissionId = crypto.randomUUID();
      state.clientSubmissionStudentRef = state.studentRef;
    }
    state.drafts.listening = answers;
    saveSession();
    stopSectionDraftFlow('listening');
    elements.listeningView.dataset.listeningSubmitting = 'true';
    if (!miniJourney) {
      if(window.K67_ACTIVE_LISTENING){
        const nextSkill=state.examMode==='lis_first'?'reading':'writing';
        window.K67_ACTIVE_LISTENING.stop('listening_submission_confirmed',nextSkill);
      }else window.TERM_TEST_BOOTSTRAP?.officialAudioElement?.pause();
    }
    setAnswerControlsLocked('listening', true);
    setBusy(elements.submitListening, true, 'Đang lưu Listening...', 'Nộp bài Listening');
    if (automatic) showNotice('Đã hết giờ. Hệ thống đang tự thu và chấm bài Listening...');
    let submitted = false;
    sendClientEvent('submit_started', 'listening', {
      revision: Number(state.draftRevisions.listening) || 0,
      answeredCount: countAnswered(answers)
    });
    try {
      const response = listeningTimer
        ? await listeningTimer('submit', { answers, revision: Number(state.draftRevisions.listening) || 0 })
        : await apiRequest(`/api/term-tests/${testConfig.slug}/listening`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classCode,
          studentRef: state.studentRef,
          clientSubmissionId: state.clientSubmissionId,
          examSessionToken: state.examSessionToken || undefined,
          draftRevision: Number(state.draftRevisions.listening) || 0,
          ...(['term-test-1','term-test-2'].includes(testConfig.slug) && window.K67_ACTIVE_LISTENING?.getSnapshot().listeningEofVersion === 1
            ? {submissionIntent:automatic?'automatic':'manual'} : {}),
          answers
        })
      }, { automatic });
      if (listeningTimer && (response.examSessionToken !== state.examSessionToken || response.listeningSubmitted !== true
        || !/^[a-f0-9-]{36}$/i.test(response.attemptToken || ''))) throw new Error('Chưa nhận được biên nhận của lượt Listening.');
      state.attemptToken = response.attemptToken;
      if (miniAnswerSheet) {
        storageKey = `izone-mini-answer:v2:${testConfig.slug}:${classCode}:${state.studentRef}:${state.attemptToken}`;
        miniGeneration = Number(response.generation) || 0;
      }
      state.studentName = response.studentName;
      state.listeningSubmitted = true;
      state.completed = Boolean(response.completed);
      state.readingDeadlineAt = response.readingDeadlineAt || state.readingDeadlineAt;
      applySectionDraft('reading', response.readingDraft, response.readingDraftRevision, Boolean(response.resumedActiveAttempt));
      state.frozenAnswers.listening = null;
      state.draftAckRevisions.listening = Math.max(
        Number(state.draftAckRevisions.listening) || 0,
        Number(state.draftRevisions.listening) || 0
      );
      setSectionSaveStatus('listening', response.localOnly ? 'Đã lưu trên máy · Chờ đồng bộ' : 'Đã nộp bài', 'saved');
      stopSectionDeadlineGuard('listening');
      saveSession();
      submitted = true;
      if (response.cbtOfflineReceipt) await miniCbt.applied('listening');
      elements.listeningView.dispatchEvent(new CustomEvent('term-test:listening-submitted'));
      if (response.continuationSection) {
        hideNotice();
        setStage('continuation-saved');
        return;
      }
      if (miniJourney && !miniJourney.paper && writingConfig) {
        hideNotice();
      } else if (response.localOnly) {
        showNotice('Listening đã lưu trên máy. Hệ thống sẽ đồng bộ khi có mạng.', 'success');
      } else if (writingConfig || deferResultsUntilComplete) {
        showNotice(`Bài Listening đã được ghi nhận. Kết quả sẽ mở sau khi bạn hoàn thành ${writingConfig ? 'Reading và nộp Writing' : 'Reading'}.`, 'success');
      } else {
        showNotice(
          portalNotice(response.portalSyncStatus, state.completed),
          ['pending', 'queued'].includes(response.portalSyncStatus) ? '' : 'success'
        );
      }
      if (listeningTimer) {
        showNotice('Bài Listening đã được ghi nhận.', 'success');
        setStage('listening-saved');
      } else if (listeningOnly) {
        renderResult({
          ...response,
          className: state.className,
          studentName: state.studentName,
          result: response.result
        });
        setStage('result');
        void waitForListeningPortalSync();
      } else if (state.completed && writingConfig && !state.writingSubmitted) {
        setStage(state.writingStarted ? 'writing' : 'writing-prep');
        if (miniJourney && !state.writingStarted) showNotice(writingPrepNotice, 'success');
      } else {
        setStage(state.completed ? 'result-ready' : 'listening-saved');
      }
    } catch (error) {
      sendClientEvent('submit_failed', 'listening', {
        revision: Number(state.draftRevisions.listening) || 0,
        answeredCount: countAnswered(answers),
        status: Number(error.status) || 0
      });
      showNotice(error.code === 'CBT_OFFLINE_PENDING' ? error.message : automatic
        ? `Hết giờ nhưng chưa thể nộp Listening: ${error.message}. Bài đã khóa và hệ thống sẽ tự thử lại.`
        : `Không thể lưu Listening: ${error.message}`, 'error');
    } finally {
      delete elements.listeningView.dataset.listeningSubmitting;
      if (!submitted && window.K67_ACTIVE_LISTENING?.isHeld()) {
        state.frozenAnswers.listening ||= {...answers};
        setAnswerControlsLocked('listening', true);
        stopSectionDraftFlow('listening');
        saveSession();
      } else if (!submitted && isSectionExpired('listening')) {
        elements.listeningView.dataset.listeningTimeExpired = 'true';
        state.frozenAnswers.listening ||= { ...answers };
        saveSession();
      } else if (!automatic && !submitted && !miniCbt?.pending('listening') && !state.pendingSubmissions?.listening) {
        setAnswerControlsLocked('listening', false);
        scheduleSectionDraft('listening', 0);
      }
      if (!submitted && isSectionExpired('listening')) startSectionDeadlineGuard('listening');
      setBusy(elements.submitListening, false, 'Đang lưu Listening...', 'Nộp bài Listening');
      if (state.pendingSubmissions?.listening || miniCbt?.pending('listening')) setAnswerControlsLocked('listening', true);
      if (!submitted && window.K67_ACTIVE_LISTENING?.isHeld() && !state.pendingSubmissions?.listening) elements.submitListening.disabled = true;
    }
  });

  async function startOrResumeReading(button) {
    setBusy(button, true, 'Đang mở Reading...', button.dataset.normalText || button.textContent);
    try {
      const response = await apiRequest(`/api/term-tests/${testConfig.slug}/reading/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptToken: state.attemptToken })
      });
      state.readingDeadlineAt = response.readingDeadlineAt;
      state.serverTimeOffsetMs = (window.IZONE_EXAM_CLOCK?.offset(response.serverNow) ?? (Date.parse(response.serverNow) - Date.now()));
      applySectionDraft('reading', response.readingDraft, response.readingDraftRevision);
      saveSession();
      elements.readingStudentName.textContent = state.studentName;
      hideNotice();
      setStage('reading');
      if (miniAnswerSheet && state.draftRevisions.reading > state.draftAckRevisions.reading) scheduleSectionDraft('reading', 0);
      startSectionDeadlineGuard('reading');
    } catch (error) {
      showNotice(`Chưa thể mở Reading: ${error.message}`, 'error');
    } finally {
      setBusy(button, false, 'Đang mở Reading...', button.dataset.normalText || 'Bắt đầu bài Reading');
    }
  }

  elements.startReading.dataset.normalText = 'Bắt đầu bài Reading';
  elements.continueReadingFromResult.dataset.normalText = 'Tiếp tục làm Reading';
  elements.startReading.addEventListener('click', () => startOrResumeReading(elements.startReading));
  elements.continueReadingFromResult.addEventListener('click', () => startOrResumeReading(elements.continueReadingFromResult));

  elements.readingView.addEventListener('submit', async event => {
    event.preventDefault();
    if (state.readingSubmitted || elements.readingView.dataset.readingSubmitting === 'true') return;
    const automatic = event.submitter?.dataset.autoSubmit === 'true'
      || elements.readingView.dataset.readingTimeExpired === 'true';
    const pendingCbt = miniCbt?.pending('reading');
    let answers = pendingCbt?.answers || state.pendingSubmissions?.reading?.answers || state.frozenAnswers.reading || collectAnswers(elements.readingQuestions);
    if (automatic && !state.frozenAnswers.reading) {
      state.frozenAnswers.reading = Object.freeze({ ...answers });
      answers = state.frozenAnswers.reading;
    }
    const answered = Object.values(answers).filter(Boolean).length;
    if (!automatic && !pendingCbt && !confirmIncomplete(answered, 'Reading')) return;
    elements.readingView.dataset.readingSubmitting = 'true';
    state.drafts.reading = answers;
    saveSession();
    stopSectionDraftFlow('reading');
    setAnswerControlsLocked('reading', true);
    setBusy(elements.submitReading, true, 'Đang lưu và chấm...', 'Nộp bài Reading');
    if (automatic) {
      showNotice(`Đã hết ${readingMinutes} phút. Hệ thống đang tự thu và chấm bài Reading...`);
    }
    let submitted = false;
    sendClientEvent('submit_started', 'reading', {
      revision: Number(state.draftRevisions.reading) || 0,
      answeredCount: countAnswered(answers)
    });
    try {
      const response = await apiRequest(`/api/term-tests/${testConfig.slug}/reading`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attemptToken: state.attemptToken,
          draftRevision: Number(state.draftRevisions.reading) || 0,
          answers
        })
      }, { automatic });
      state.completed = response.examMode ? Boolean(response.completed) : true;
      state.readingSubmitted = true;
      state.frozenAnswers.reading = null;
      state.draftAckRevisions.reading = Math.max(
        Number(state.draftAckRevisions.reading) || 0,
        Number(state.draftRevisions.reading) || 0
      );
      setSectionSaveStatus('reading', response.localOnly ? 'Đã lưu trên máy · Chờ đồng bộ' : 'Đã nộp bài', 'saved');
      stopSectionDeadlineGuard('reading');
      saveSession();
      submitted = true;
      if (response.cbtOfflineReceipt) await miniCbt.applied('reading');
      elements.readingView.dispatchEvent(new CustomEvent('term-test:reading-submitted'));
      if (response.continuationSection) {
        hideNotice();
        setStage('continuation-saved');
        return;
      }
      if (response.examMode === 'read_first' && !response.completed) {
        showNotice(response.localOnly ? 'Reading đã lưu trên máy. Tiếp tục Listening khi bạn sẵn sàng.'
          : 'Reading đã được lưu. Tiếp tục Listening khi bạn sẵn sàng.', 'success');
        if(miniJourney){await showJourneyListening();return;}
        if (document.body.classList.contains('cbt-mode')) { allowExamNavigation=true;window.location.reload();return; }
        setStage('listening');
      } else if (writingConfig) {
        setStage('writing-prep');
        if (miniJourney) {
          showNotice(writingPrepNotice, 'success');
        } else {
          const portalMessage = portalNotice(response.portalSyncStatus, true);
          showNotice(`${portalMessage} Kết quả sẽ mở sau khi bạn nộp Writing.`, ['pending', 'queued'].includes(response.portalSyncStatus) ? '' : 'success');
        }
      } else {
        showNotice(response.localOnly ? 'Bài đã lưu trên máy. Hệ thống sẽ đồng bộ khi có mạng.'
          : portalNotice(response.portalSyncStatus, true), response.localOnly || !['pending', 'queued'].includes(response.portalSyncStatus) ? 'success' : '');
        setStage('result-ready');
        if (automatic) await loadResult(elements.viewResult);
      }
    } catch (error) {
      sendClientEvent('submit_failed', 'reading', {
        revision: Number(state.draftRevisions.reading) || 0,
        answeredCount: countAnswered(answers),
        status: Number(error.status) || 0
      });
      showNotice(error.code === 'CBT_OFFLINE_PENDING' ? error.message : automatic
        ? `Hết giờ nhưng chưa thể nộp Reading: ${error.message}. Hệ thống sẽ tự thử lại; không làm mới trang.`
        : `Không thể lưu Reading: ${error.message}`, 'error');
    } finally {
      delete elements.readingView.dataset.readingSubmitting;
      if (!submitted && isSectionExpired('reading')) {
        elements.readingView.dataset.readingTimeExpired = 'true';
        state.frozenAnswers.reading ||= { ...answers };
        saveSession();
      } else if (!automatic && !submitted && !miniCbt?.pending('reading')) {
        setAnswerControlsLocked('reading', false);
        scheduleSectionDraft('reading', 0);
      }
      if (!submitted && isSectionExpired('reading')) startSectionDeadlineGuard('reading');
      setBusy(elements.submitReading, false, 'Đang lưu và chấm...', 'Nộp bài Reading');
      if (state.pendingSubmissions?.reading || miniCbt?.pending('reading')) setAnswerControlsLocked('reading', true);
    }
  });

  if (elements.viewListeningResult) elements.viewListeningResult.dataset.normalText = 'Xem kết quả Listening';
  elements.viewResult.dataset.normalText = 'Xem kết quả';
  elements.viewFullAttempt.dataset.normalText = 'Xem lại toàn bộ bài làm';
  elements.viewListeningResult?.addEventListener('click', () => loadResult(elements.viewListeningResult));
  elements.viewResult.addEventListener('click', () => loadResult(elements.viewResult));
  elements.viewFullAttempt.addEventListener('click', async () => {
    setBusy(elements.viewFullAttempt, true, 'Đang tải bài chi tiết...', 'Xem lại toàn bộ bài làm');
    try {
      if (!state.attemptReview) {
        const payload = await apiRequest('/api/term-tests/result/review', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ attemptToken: state.attemptToken })
        });
        state.attemptReview = payload.review;
      }
      if (!window.TERM_TEST_ATTEMPT_REVIEW?.open) throw new Error('Chưa tải được giao diện xem lại bài làm.');
      window.TERM_TEST_ATTEMPT_REVIEW.open(state.attemptReview);
    } catch (error) {
      showNotice(`Không thể tải bài chi tiết: ${error.message}`, 'error');
    } finally {
      setBusy(elements.viewFullAttempt, false, 'Đang tải bài chi tiết...', 'Xem lại toàn bộ bài làm');
    }
  });

  if (writingConfig) {
    elements.startWriting.addEventListener('click', async () => {
      const wasStarted = state.writingStarted;
      state.writingStarted = true;
      saveSession();
      setBusy(elements.startWriting, true, 'Đang mở Writing...', 'Bắt đầu Writing');
      try {
        await saveWritingToServer('start');
        hideNotice();
        setStage('writing');
      } catch (error) {
        state.writingStarted = wasStarted;
        saveSession();
        showNotice(`Chưa thể bắt đầu Writing: ${error.message}`, 'error');
      } finally {
        setBusy(elements.startWriting, false, 'Đang mở Writing...', 'Bắt đầu Writing');
      }
    });

    elements.writingView.addEventListener('submit', async event => {
      event.preventDefault();
      if (writingSubmission.busy || state.writingSubmitted) { await writingSubmission.inspect(); return; }
      const automatic = event.submitter?.dataset.autoSubmit === 'true'
        || elements.writingView.dataset.writingTimeExpired === 'true';
      const belowMinimum = Array.from(writingConfig.tasks || []).map(task => ({
        label: task.label,
        words: countWords(state.drafts.writing[task.id]),
        minimum: task.minimumWords
      })).filter(task => task.words < task.minimum);
      if (!automatic && belowMinimum.length) {
        const summary = belowMinimum.map(task => `${task.label}: ${task.words}/${task.minimum} từ`).join('\n');
        if (!((message) => { try { if (typeof examJournal !== 'undefined') examJournal?.dialog(message, 'opened'); } catch {} const accepted = window.confirm(message); try { if (typeof examJournal !== 'undefined') examJournal?.dialog(message, accepted ? 'confirmed' : 'cancelled'); } catch {} return accepted; })(`${summary}\n\nBạn vẫn muốn nộp bài Writing?`)) return;
      }

      const writingOwner = writingSubmission.begin();
      if (writingOwner === null) return;
      try {
        if (demoMode) {
          state.writingSubmitted = true;
          saveSession();
          renderResult(buildDemoPayload('complete'));
          showNotice('Bản demo: Writing đã nộp; kết quả Listening và Reading đã được mở.', 'success');
          setStage('result');
          return;
        }

        window.clearTimeout(writingSaveTimer);
        window.clearTimeout(writingForceSaveTimer);
        window.clearTimeout(writingRetryTimer);
        elements.writingView.dataset.writingSubmitting = 'true';
        setBusy(elements.submitWriting, true, 'Đang lưu và nộp...', 'Nộp bài Writing');
        for (const editor of elements.writingView.querySelectorAll('textarea[data-writing-task], textarea[data-writing-outline]')) editor.readOnly = true;
        if (automatic) showNotice(`Đã hết ${writingMinutes} phút. Hệ thống đang tự lưu và thu bài Writing...`);
        try {
          // Dàn ý lưu riêng trước khi nộp; lỗi dàn ý không được làm mất quyền nộp bài luận khi hết giờ.
          if(!miniJourney)await Promise.race([
            writingPlanning?.flush(),
            new Promise((_, reject) => window.setTimeout(() => reject(new Error('Dàn ý đang chờ đồng bộ.')), 2000))
          ]).catch(() => {
            showNotice('Dàn ý chưa đồng bộ hết và vẫn được giữ trên thiết bị. Hệ thống tiếp tục nộp bài viết.');
          });
          const saved = await saveWritingToServer('submit',automatic);
          if (!writingSubmission.current(writingOwner)) return;
          if (!saved.writing?.submitted) throw new Error('Máy chủ chưa xác nhận bài Writing đã được nộp.');
          state.writingSubmitted = true;
          if (!saved.receiptOnly) state.writingDirty = false;
          saveSession();
          elements.writingView.dispatchEvent(new CustomEvent('term-test:writing-submitted'));
          setStage('result-ready');
          if (saved.localOnly && miniJourney) {
            hideNotice();
          } else {
            showNotice(saved.localOnly?'Writing đã lưu trên máy. Hệ thống sẽ đồng bộ khi có mạng.':saved.writing.accepted === false
              ? 'Hệ thống đã chốt bản lưu đúng hạn. Bản khác trên máy được giữ trong mục phục hồi để bạn đọc và sao chép.'
              : automatic
                ? `Đã hết ${writingMinutes} phút và hệ thống đã thu bài Writing. Bài đang được chấm; bạn có thể tắt trang web và quay lại sau.`
                : 'Đã nộp Writing thành công. Bài đang được chấm; bạn có thể tắt trang web và quay lại sau.', 'success');
          }
          if(!saved.localOnly||journeyResultReady())await loadResult(elements.viewResult);
      } catch (error) {
        if (!writingSubmission.current(writingOwner)) return;
        if (state.writingSubmitted) { writingSubmission.readUnavailable(); await writingSubmission.inspect(); return; }
        showNotice(automatic
          ? `Hết giờ nhưng chưa thể nộp Writing: ${error.message}. Bài đã được khóa và hệ thống sẽ tự thử lại; không làm mới trang.`
          : `Không thể nộp Writing: ${error.message}. Bài vẫn được giữ trên máy để bạn thử lại.`, 'error');
        setWritingSaveStatus(automatic
          ? 'Hết giờ · bài đã khóa · hệ thống đang chờ thử nộp lại'
          : 'Chưa nộp được · bài vẫn được giữ trên máy');
      } finally {
        delete elements.writingView.dataset.writingSubmitting;
        const timeExpired = elements.writingView.dataset.writingTimeExpired === 'true';
        for (const editor of elements.writingView.querySelectorAll('textarea[data-writing-task], textarea[data-writing-outline]')) editor.readOnly = timeExpired;
        setBusy(elements.submitWriting, false, 'Đang lưu và nộp...', 'Nộp bài Writing');
      }
      } catch (error) {
        if (!writingSubmission.current(writingOwner)) return;
        if (state.writingSubmitted) {
          writingSubmission.readUnavailable();
          showNotice('Bài Writing đã được nhận. Hiện chưa mở được kết quả mới; bạn không cần nộp lại.', '');
        } else {
          showNotice(`Chưa xác nhận được trạng thái nộp Writing: ${error.message}. Bản đã gửi vẫn được giữ.`, 'error');
        }
      } finally {
        writingSubmission.end(writingOwner);
        if (writingSubmission.current(writingOwner) && writingSubmission.pending() && !state.writingSubmitted) {
          for (const editor of elements.writingView.querySelectorAll('textarea[data-writing-task], textarea[data-writing-outline]')) editor.readOnly = true;
        }
      }
    });
  }

  function makeDemoSection(skill, correct, band) {
    const types = skill === 'Listening'
      ? ['Form completion', 'Multiple choice', 'Map labelling']
      : ['True / False / Not Given', 'Matching headings', 'Multiple choice'];
    return {
      correct,
      total: 40,
      answered: 40,
      band,
      details: Array.from({ length: 40 }, (_, index) => ({
        number: index + 1,
        studentAnswer: index < correct ? 'Đáp án mẫu' : 'Phương án khác',
        correctAnswer: 'Đáp án minh họa',
        result: index < correct ? 'correct' : 'incorrect'
      })),
      typeStats: types.map((type, index) => {
        const total = index === 2 ? 14 : 13;
        const typeCorrect = Math.max(0, Math.min(total, Math.round(correct * total / 40) + (index === 0 ? 1 : index === 2 ? -1 : 0)));
        return { type, correct: typeCorrect, total, percentage: typeCorrect / total };
      })
    };
  }

  function buildDemoPayload(mode) {
    const listening = makeDemoSection('Listening', 31, 7);
    const reading = mode === 'complete' ? makeDemoSection('Reading', 28, 6.5) : null;
    const mergedStats = new Map();
    for (const stat of [...listening.typeStats, ...(reading?.typeStats || [])]) {
      const current = mergedStats.get(stat.type) || { type: stat.type, correct: 0, total: 0 };
      current.correct += stat.correct;
      current.total += stat.total;
      mergedStats.set(stat.type, current);
    }
    const typeStats = [...mergedStats.values()].map(stat => ({
      ...stat,
      percentage: stat.total ? stat.correct / stat.total : 0
    }));
    const sorted = [...typeStats].sort((left, right) => right.percentage - left.percentage);
    const demoWriting = mode === 'complete' ? {
      task1: state.drafts.writing.task1,
      task2: state.drafts.writing.task2,
      started: true,
      submitted: true,
      grading: {
        status: 'ready',
        ready: true,
        task1Score: 6.5,
        task2Score: 7,
        writingScore: 7,
        taskStates: { task1: 'complete', task2: 'complete' },
        tasks: [
          {
            taskNumber: 1,
            taskScore: 6.5,
            wordCount: countWords(state.drafts.writing.task1),
            criteria: ['TA', 'CC', 'LR', 'GRA'].map((code, index) => ({
              code,
              name: criterionTitle(code, 1),
              bandScore: index === 1 || index === 3 ? 7 : 6.5,
              feedback: `Nhận xét minh họa cho tiêu chí ${criterionTitle(code, 1)}.`,
              components: [{
                code: `${code.toLowerCase()}_demo`,
                label: 'Nhận xét theo khía cạnh',
                summary: 'Điểm chính trong bài làm.',
                feedback: 'Gợi ý cụ thể để cải thiện ở lần viết tiếp theo.'
              }]
            }))
          },
          {
            taskNumber: 2,
            taskScore: 7,
            wordCount: countWords(state.drafts.writing.task2),
            criteria: ['TR', 'CC', 'LR', 'GRA'].map(code => ({
              code,
              name: criterionTitle(code, 2),
              bandScore: 7,
              feedback: `Nhận xét minh họa cho tiêu chí ${criterionTitle(code, 2)}.`,
              components: [{
                code: `${code.toLowerCase()}_demo`,
                label: 'Nhận xét theo khía cạnh',
                summary: 'Điểm chính trong bài làm.',
                feedback: 'Gợi ý cụ thể để cải thiện ở lần viết tiếp theo.'
              }]
            }))
          }
        ]
      }
    } : undefined;
    return {
      studentName: 'Học viên demo',
      className: 'IC-DEMO',
      completed: Boolean(reading),
      portalSyncStatus: 'synced',
      writing: demoWriting,
      result: {
        testTitle: 'Term Test 2 · Bản minh họa',
        listening,
        reading,
        summary: {
          totalCorrect: listening.correct + (reading?.correct || 0),
          totalQuestions: listening.total + (reading?.total || 0),
          averageBand: reading ? 6.75 : null
        },
        typeStats: sorted,
        performance: {
          best: sorted.slice(0, 1),
          needsImprovement: sorted.slice(-1),
          other: sorted.slice(1, -1)
        }
      }
    };
  }

  function selectMiniCandidate() {
    const student=state.roster.find(item=>item.ref===elements.studentSelect.value);
    state.studentRef=student?.ref||'';state.studentName=student?.name||'';
    state.studentIdentitySource=student?.temporary?'temporary':'';
    if(elements.temporaryStudentForm)elements.temporaryStudentForm.hidden=elements.studentSelect.value!=='__temporary__';
  }

  // Đầu vào là lớp/tên vừa chọn, chính sách máy chủ và bản nháp đúng chủ.
  // Chỉ mở vùng nhập sau xác nhận; lỗi mạng giữ màn chọn tên và mọi bản nháp cũ.
  async function initializeMiniIdentity() {
    const classLabel = document.createElement('label'); classLabel.textContent = 'Lớp';
    const classSelect = document.createElement('select'); classSelect.id = 'miniClass';
    classLabel.append(classSelect); elements.studentSelect.closest('label').before(classLabel);
    const enter = document.createElement('button'); enter.type='button'; enter.id='miniEnter';
    enter.className='button button-primary'; enter.textContent='Tiếp tục'; elements.identityView.append(enter);
    const current = document.createElement('section'); current.className='panel mini-active-user'; current.hidden=true;
    const name = document.createElement('strong');
    const change = document.createElement('button'); change.type='button'; change.className='button button-secondary';
    change.textContent='Đổi người học'; change.hidden = Boolean(paperIdentity);
    current.append(name,document.createTextNode(' '),change);
    elements.identityView.before(current);
    elements.startReading.textContent='Nhập đáp án Reading'; elements.startReading.dataset.normalText='Nhập đáp án Reading';
    let remembered={};
    if (!paperIdentity) try {remembered=JSON.parse(localStorage.getItem('izone-mini-identity:v2')||'{}');} catch {}
    const pinnedMini = paperIdentity?.current().studentRef ? { ...state } : null;
    const requestedClass=classCode||remembered.classCode||'';
    async function offlineRuntime() {
      if (miniOffline?.classCode === classCode) return miniOffline;
      if (miniOffline?.record) await miniOffline.detachLatest();
      const { openPaperRuntime } = await import('../mini-test-lesson-5/offline.mjs?v=mini-k67-paper-v1');
      miniOffline = await openPaperRuntime({ apiBase: appConfig.API_BASE_URL, classCode, testConfig });
      return miniOffline;
    }

    function renderOfflinePaper(runtime) {
      const response = runtime.sectionResponse();
      const { record } = runtime;
      miniGeneration = response.generation;
      miniConfirmed = true;
      state.studentRef = record.studentRef;
      state.studentName = response.studentName;
      state.className = response.className;
      state.examSessionToken = response.examSessionToken;
      state.attemptToken = response.attemptToken;
      state.attemptReview = null;
      state.pendingSubmissions = {};
      window.K67_EXAM_ORDER?.apply(state, response);
      for (const section of ['listening', 'reading']) {
        const savedSection = record.sections[section];
        const snapshotRevision = Number(record.snapshot?.draftRevisions?.[section]) || 0;
        let draft = record.snapshot?.drafts?.[section] || response[section + 'Draft'] || {};
        if (savedSection?.content && (savedSection.sealed || savedSection.revision >= snapshotRevision)) {
          draft = JSON.parse(savedSection.content).answers;
        }
        state.drafts[section] = { ...draft };
        state.draftRevisions[section] = Math.max(snapshotRevision, savedSection?.revision || 0);
        renderQuestionControls(testConfig[section], elements[section + 'Questions'], section);
        setAnswerControlsLocked(section, Boolean(savedSection?.sealed));
        updateAnswerCount(section);
      }
      elements.readingStudentName.textContent = state.studentName;
      name.textContent = state.className + ' · ' + state.studentName;
      current.hidden = false;
      storageKey = `izone-mini-answer:v2:${testConfig.slug}:${classCode}:${state.studentRef}:${state.attemptToken}`;
      try {
        const url = new URL(location.href);
        url.searchParams.set('class', classCode);
        history.replaceState(history.state, '', url.href);
      } catch {}
      runtime.mount({ snapshot: miniOfflineSnapshot, host: current });
      if (typeof examJournal !== 'undefined' && examJournal) runtime.setJournal(examJournal);
      saveSession();
      setStage(response.completed ? 'result-ready' : response.nextSection === 'reading'
        ? (response.readingStartedAt ? 'reading' : 'listening-saved') : 'listening');
      showNotice('Bài được lưu trên thiết bị. Giảng viên tổ chức thời gian; bạn chủ động nhấn nộp.', 'success');
      void runtime.flush();
    }
    change.addEventListener('click',()=>{
      saveSession(); ++miniEpoch; miniConfirmed=false; current.hidden=true;
      for(const section of ['listening','reading']) {stopSectionDraftFlow(section);stopSectionDeadlineGuard(section);}
      state.attemptToken=''; state.examSessionToken=''; state.clientSubmissionId='';
      state.listeningSubmitted=false; state.readingSubmitted=false; state.examMode='lis_first'; state.completed=false; state.result=null;
      state.attemptReview=null;state.pendingSubmissions={};
      state.drafts={listening:{},reading:{},writing:{task1:'',task2:''}};
      state.frozenAnswers={listening:null,reading:null};state.readingDeadlineAt='';state.listeningDeadlineAt='';
      state.draftRevisions={listening:0,reading:0};state.draftAckRevisions={listening:0,reading:0};
      storageKey='izone-mini-answer:v2:login';setStage('identity');
      showNotice('Chọn đúng lớp và tên rồi xác nhận để tiếp tục.');
    });
    async function loadClass() {
      ++miniEpoch;classCode=classSelect.value;state.className=classCode;state.studentRef='';state.studentName='';
      state.studentIdentitySource='';
      if (createPaperIdentity) {
        paperIdentity = createPaperIdentity();
        paperPointerKey = paperIdentity.current().keys?.state || '';
      }
      const loadingEpoch=miniEpoch;state.roster=[];elements.studentSelect.replaceChildren(new Option('Đang tải tên...',''));
      enter.disabled=true;elements.studentSelect.disabled=true;
      try {
        if(!classCode){elements.studentSelect.replaceChildren(new Option('Chọn lớp trước',''));return;}
        const roster=await apiRequest(`/api/term-tests/roster?class=${encodeURIComponent(classCode)}&test=${testConfig.slug}`);
        if(remembered.classCode===classCode && remembered.temporary && remembered.studentRef && remembered.studentName) {
          state.studentRef=remembered.studentRef;state.studentName=remembered.studentName;state.studentIdentitySource='temporary';
        }
        populateRoster(roster);
        if (paperIdentity) {
          const pinned = pinnedMini && pinnedMini.studentRef === paperIdentity.current().studentRef
            ? state.roster.find(s => s.ref === pinnedMini.studentRef) : null;
          const selected = pinned ? null : await paperIdentity.resolveRemembered();
          if (loadingEpoch !== miniEpoch) return;
          if (pinned || selected.status === 'unique') {
            const student = pinned || selected.student;
            if (!state.roster.some(s => s.ref === student.ref)) throw new Error('Người đã nhớ không có quyền nhập bài này.');
            elements.studentSelect.value = student.ref;
            await openMiniStudent(student, { automatic: true, resolution: selected?.resolution, pinned: Boolean(pinned) });
            return;
          }
        }
        if(remembered.classCode===classCode&&state.roster.some(s=>s.ref===remembered.studentRef)) {
          elements.studentSelect.value=remembered.studentRef;state.studentRef=remembered.studentRef;
          state.studentName=state.roster.find(s=>s.ref===remembered.studentRef).name;
        }
        showNotice('Chọn lớp và tên. Bài chỉ mở sau khi bạn xác nhận.');
      }catch(error){if(loadingEpoch===miniEpoch)showNotice(`Chưa tải được danh sách: ${error.message}. Hãy chọn lại lớp để thử lại.`,'error');}
      finally {if(loadingEpoch===miniEpoch){enter.disabled=!state.roster.length;elements.studentSelect.disabled=false;}}
    }
    classSelect.addEventListener('change',()=>void loadClass());
    async function openMiniStudent(student, { automatic = false, resolution = null, pinned = false } = {}) {
      if(!automatic && !await confirmStudentIdentity(student))return;
      const epoch=miniEpoch;setBusy(enter,true,'Đang mở bài...','Tiếp tục');
      classSelect.disabled=true;elements.studentSelect.disabled=true;
      bindPaperStudent(student, resolution, pinned);
      try {
        const response=await apiRequest(`${miniPrefix}/open`,{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({classCode,studentRef:student.ref,identityConfirmed:true})});
        if(epoch!==miniEpoch||response.studentRef!==student.ref||response.policy?.timed!==false) throw new Error('Chưa xác nhận được đúng người và cách nhập bài.');
        rememberPaperStudent(student.ref);
        if (response.offlinePaper && response.examSessionToken) {
          const runtime = await offlineRuntime();
          if (runtime) {
            const prepared = { ...response, attemptToken: response.examSessionToken };
            if (await runtime.restorePrepared(prepared, student.ref)) {
              renderOfflinePaper(runtime);
              return;
            }
            if (!response.completed) try {
              // Verify the local web shell before asking the server to reserve this paper run.
              await runtime.prepareCache();
              await runtime.prepare(prepared, { classCode, studentRef: student.ref, mode: response.examMode || 'lis_first' });
              await runtime.finishPreparation();
              renderOfflinePaper(runtime);
              return;
            } catch (error) {
              if (!['OFFLINE_LEGACY', 'OFFLINE_NEW_DISABLED'].includes(error.code)) throw error;
            }
          }
        }
        state.studentRef=student.ref;state.studentName=response.studentName;state.className=response.className;
        state.attemptToken=response.attemptToken||'';state.examSessionToken=response.examSessionToken||'';
        state.attemptReview=null;
        miniGeneration=response.generation;storageKey=`izone-mini-answer:v2:${testConfig.slug}:${classCode}:${student.ref}:${state.attemptToken||state.examSessionToken}`;
        const cached=readSession();miniConfirmed=true;
        state.listeningSubmitted=Boolean(response.listeningSubmitted);state.completed=Boolean(response.completed);
        state.listeningDeadlineAt='';state.readingDeadlineAt='';state.frozenAnswers={listening:null,reading:null};
        state.drafts.listening={...(response.listeningDraft||{})};state.drafts.reading={...(response.readingDraft||{})};
        state.draftRevisions={listening:Number(response.listeningDraftRevision)||0,reading:Number(response.readingDraftRevision)||0};
        state.draftAckRevisions={...state.draftRevisions};
        // Chỉ nối nháp cùng người/lượt/thế hệ. Bản cũ khác chủ vẫn nằm nguyên trong kho cũ.
        let recovery=cached.studentRef===student.ref&&cached.generation===miniGeneration?cached:null;
        if (!recovery && cached.studentRef===student.ref && cached.generation!==miniGeneration && !state.completed
          && Object.values(cached.drafts||{}).some(v=>v&&Object.values(v).some(Boolean))
          && ((message) => { try { if (typeof examJournal !== 'undefined') examJournal?.dialog(message, 'opened'); } catch {} const accepted = window.confirm(message); try { if (typeof examJournal !== 'undefined') examJournal?.dialog(message, accepted ? 'confirmed' : 'cancelled'); } catch {} return accepted; })('Lượt bài đã được mở lại. Nháp trước đó vẫn còn trên máy. Bạn muốn phục hồi nháp này vào lượt hiện tại?')) recovery=cached;
        if(!recovery) {
          for(const storage of availableStorages()) {
            try {
              const old=JSON.parse(storage.getItem(`izone-test:${testConfig.slug}:${classCode}`)||'{}');
              const hasAnswers=Object.values(old.drafts||{}).some(v=>v&&Object.values(v).some(a=>String(a||'').trim()));
              const sameOwner=old.studentRef===student.ref&&(!old.attemptToken||old.attemptToken===state.attemptToken)&&!old.examSessionToken;
              if(hasAnswers&&!state.completed&&(sameOwner||(!old.studentRef&&!old.attemptToken&&!old.examSessionToken))
                &&((message) => { try { if (typeof examJournal !== 'undefined') examJournal?.dialog(message, 'opened'); } catch {} const accepted = window.confirm(message); try { if (typeof examJournal !== 'undefined') examJournal?.dialog(message, accepted ? 'confirmed' : 'cancelled'); } catch {} return accepted; })('Có đáp án cũ trên thiết bị này. Bạn xác nhận đây là bài của mình và muốn phục hồi?')) recovery=old;
            }catch {}
            if(recovery)break;
          }
        }
        if(recovery&&!state.completed) for(const section of ['listening','reading']) {
          if(section==='listening'&&state.listeningSubmitted)continue;
          if(Number(recovery.draftRevisions?.[section])>state.draftRevisions[section]||!Object.keys(state.drafts[section]).length) {
            state.drafts[section]={...(recovery.drafts?.[section]||state.drafts[section])};
            state.draftRevisions[section]=Math.max(state.draftRevisions[section]+1,Number(recovery.draftRevisions?.[section])||0);
          }
        }
        renderQuestionControls(testConfig.listening,elements.listeningQuestions,'listening');
        renderQuestionControls(testConfig.reading,elements.readingQuestions,'reading');
        for(const section of ['listening','reading']) {setAnswerControlsLocked(section,false);delete elements[`${section}View`].dataset[`${section}TimeExpired`];updateAnswerCount(section);}
        elements.readingStudentName.textContent=state.studentName;name.textContent=`${state.className} · ${state.studentName}`;current.hidden=false;
        if (!paperIdentity) try {localStorage.setItem('izone-mini-identity:v2',JSON.stringify({classCode,studentRef:student.ref,
          studentName:student.name,temporary:student.temporary===true}));}catch {}
        saveSession();
        if(state.completed){renderResult(response);setStage('result');}
        else if(response.examMode==='read_first')setStage(response.nextSection==='reading'?(response.readingStartedAt?'reading':'listening-saved'):'listening');
        else if(state.listeningSubmitted)setStage(response.readingStartedAt?'reading':'listening-saved');
        else setStage('listening');
        const activeSection=response.nextSection==='reading'?'reading':state.readingSubmitted?'listening':state.listeningSubmitted?'reading':'listening';
        if (!state.completed && (!state.listeningSubmitted || response.readingStartedAt)
          && state.draftRevisions[activeSection]>state.draftAckRevisions[activeSection]) scheduleSectionDraft(activeSection,0);
        showNotice('Đây là trang nhập đáp án từ bài giấy. Giảng viên tổ chức thời gian; bạn chủ động nhấn nộp.','success');
      }catch(error){miniConfirmed=false;setStage('identity');showNotice(`Chưa mở được bài: ${error.message}`,'error');}
      finally{classSelect.disabled=false;elements.studentSelect.disabled=false;setBusy(enter,false,'Đang mở bài...','Tiếp tục');}
    }
    enter.addEventListener('click',async()=>{
      const student=state.roster.find(item=>item.ref===elements.studentSelect.value);
      if(!student){showNotice('Hãy chọn đúng họ và tên.','error');return;}
      await openMiniStudent(student);
    });
    setStage('identity');elements.identityTitle.textContent='Chọn lớp và họ tên';
    if (classCode && pinnedMini?.studentRef) try {
      const runtime = await offlineRuntime();
      if (runtime?.active && runtime.record.studentRef === pinnedMini.studentRef) {
        renderOfflinePaper(runtime);
        return;
      }
    } catch (error) {
      if (navigator.onLine === false) {
        showNotice('Chưa mở được bản trên thiết bị: ' + error.message, 'error');
        return;
      }
    }
    try{
      const response=await apiRequest(`${miniPrefix}/classes`);
      // Danh sách lớp thật không công khai lớp demo. Chỉ thêm đúng mã từ link demo;
      // danh sách tên và quyền mở bài vẫn được máy chủ kiểm tra qua roster/open.
      if ((query.get('class') || '').trim().toUpperCase() === 'CODEXDEMO806'
        && !response.classes.some(c=>c.name==='CODEXDEMO806')) {
        response.classes.push({name:'CODEXDEMO806'});
      }
      classSelect.replaceChildren(new Option('Nhấn để chọn lớp',''),...response.classes.map(c=>new Option(c.name,c.name)));
      if(response.classes.some(c=>c.name===requestedClass))classSelect.value=requestedClass;
      await loadClass();
    }catch(error){showNotice(`Chưa tải được lớp: ${error.message}. Tải lại trang để thử lại.`,'error');}
  }

  async function initializeCbtResilience(verified) {
    if (testConfig.slug !== 'mini-test-lesson-5' || miniAnswerSheet || !verified?.examSessionToken
        || verified.studentRef !== state.studentRef || verified.examSessionToken !== state.examSessionToken) return;
    const scope = { classCode, studentRef: state.studentRef, examSessionToken: state.examSessionToken,
      generation: Number(incoming?.generation) || 0 };
    const current = () => scope.classCode === classCode && scope.studentRef === state.studentRef && scope.examSessionToken === state.examSessionToken;
    const host = document.querySelector('.topbar') || root;
    const note = document.createElement('span');
    note.setAttribute('role', 'status');
    const { openCbtResilience } = await import('../mini-test-lesson-5-computer-based/resilience.mjs?v=20261107-cbt-sync-v1');
    miniCbt = await openCbtResilience({ scope, current, request: rawApiRequest,
      clock: () => (window.IZONE_EXAM_CLOCK?.now(state.serverTimeOffsetMs) ?? (Date.now() + (Number(state.serverTimeOffsetMs) || 0))),
      onQueued: section => { if (section === 'listening') window.K67_ACTIVE_LISTENING?.stop(); },
      notify: text => { if (current() && note.textContent !== text) note.textContent = text; } });
    if (!miniCbt) return;
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'button button-secondary'; button.textContent = 'Tải bài làm về máy';
    button.addEventListener('click', () => { if (current()) miniCbt.download(state.studentName, state.drafts); });
    host.append(note, button);
    if (offlineListeningIdentity) {
      const reconnect = document.createElement('button');
      reconnect.type = 'button'; reconnect.className = 'button button-secondary';
      reconnect.textContent = 'Kết nối lại Listening'; reconnect.disabled = navigator.onLine === false;
      window.addEventListener('online', () => { reconnect.disabled = false; });
      window.addEventListener('offline', () => { reconnect.disabled = true; });
      reconnect.addEventListener('click', () => { if (current() && navigator.onLine !== false) { allowExamNavigation = true; location.reload(); } });
      host.append(reconnect);
    }
    const saved = miniCbt.restored();
    for (const section of ['listening', 'reading']) {
      if (miniCbt.pending(section)) {
        note.textContent = 'Đã lưu trên máy · Chờ đồng bộ';
        if (!state[section + 'Submitted']) {
          const pending = miniCbt.pending(section);
          applySectionDraft(section, pending.answers, pending.revision, true);
          setAnswerControlsLocked(section, true);
        }
      } else if ((Number(saved.revisions[section]) || 0) > (Number(state.draftRevisions[section]) || 0)) {
        applySectionDraft(section, saved.drafts[section], saved.revisions[section]);
      }
    }
    function retry() {
      if (!current() || navigator.onLine === false) return;
      for (const section of ['listening', 'reading']) {
        if (section === 'listening' && offlineListeningIdentity) continue;
        if (!miniCbt.shouldRetry(section)) continue;
        const form = elements[section + 'View'];
        if (!form.hidden && form.dataset[section + 'Submitting'] !== 'true' && !state[section + 'Submitted']) {
          form.requestSubmit(elements[section === 'listening' ? 'submitListening' : 'submitReading']);
        }
      }
    }
    for (const section of ['listening','reading']) if (state[section + 'Submitted'] && miniCbt.pending(section)) {
      void miniCbt.reconcile(section).then(confirmed => { if (confirmed && current()) return miniCbt.applied(section); }).catch(() => {});
    }
    const timer = setInterval(retry, 10_000);
    window.addEventListener('online', retry);
    window.addEventListener('pagehide', event => {
      if (event.persisted) return;
      clearInterval(timer); window.removeEventListener('online', retry); miniCbt.close();
    }, { once: true });
  }

  async function showJourneyInterruption(){
    setStage('listening');
    setAnswerControlsLocked('listening',true);
    elements.submitListening.disabled=true;
    const {showContinuityInterruption}=await import('../k67-shared/offline-journey-ui-term2-audio-v2.mjs?v=20261110-continuity-v2');
    showContinuityInterruption(()=>miniJourney.acknowledgeInterruption(),view=>{
      Object.assign(state,view);
      saveSession();
      setStage(view.continuationSection==='listening'?'continuation-saved'
        :view.nextSection==='writing'?'writing-prep':'listening-saved');
    });
  }

  async function showJourneyListening(playNewListening = false){
    if(miniJourney.paper){
      if(!miniJourney.view().listeningStartedAt)await miniJourney.start('listening');
      setStage('listening');
      return;
    }
    setStage('listening');
    if(document.getElementById('miniJourneyPlayer'))return;
    window.K67_PRODUCT_LISTENING_VIEW.requireVisible();
    miniJourney.observeReport?.('question_view_opened',{parts:4,questions:40,fields:40,displayReady:true});
    const continuity=miniJourney.continuity?.()===true;
    if (continuity && !miniJourney.listeningReviewStarted()) waitForListeningAudio(true);
    if(continuity&&!miniJourney.listeningRecoveryEnabled?.()&&miniJourney.view().listeningStartedAt&&!playNewListening&&miniJourney.listeningPlaybackConfirmed()&&!miniJourney.listeningReviewStarted()){
      setAnswerControlsLocked('listening',true);
      elements.submitListening.disabled=true;
      try{await miniJourney.interrupt('reload');await showJourneyInterruption();}
      catch(error){showNotice(error.message,'error');}
      return;
    }
    const host = document.createElement('section');
    host.id = 'miniJourneyPlayer';
    host.className = 'cbt-audio-card k67-inline-audio';
    host.setAttribute('aria-label', 'Trạng thái audio Listening');
    const toolbar=elements.listeningQuestions.querySelector('.cbt-toolbar');
    if(toolbar)toolbar.append(host);
    else elements.listeningView.querySelector('.section-heading').after(host);
    const play=autoplay=>miniJourney.mountPlayer({host,autoplay,volume:Number(state.audioVolume ?? 1),onVolume:volume=>{
      state.audioVolume = volume;
      saveSession();
    },onPlaying:()=>waitForListeningAudio(false),onHold:held=>{
      if(elements.listeningView.dataset.listeningSubmitting!=='true')elements.submitListening.disabled=held;
    },onReopen:async()=>{
      await miniJourney.saveDrafts(state.drafts, state.draftRevisions);
      allowExamNavigation = true;
      location.reload();
    },canReport:()=>elements.listeningView.dataset.listeningSubmitting!=='true'&&!state.listeningInterrupted,
    onReport:async(reportDraft)=>{
      setAnswerControlsLocked('listening',true);
      elements.submitListening.disabled=true;
      stopSectionDraftFlow('listening');
      Object.assign(state,await miniJourney.interrupt('learner_report',reportDraft));
      saveSession();
      await showJourneyInterruption();
    },onReview:deadline=>{
      state.listeningDeadlineAt=new Date(deadline).toISOString();
    },onAuto:()=>{
      if(state.listeningSubmitted||elements.listeningView.dataset.listeningSubmitting==='true')return;
      const submit=document.createElement('button');submit.type='submit';submit.hidden=true;submit.dataset.autoSubmit='true';
      elements.listeningView.append(submit);elements.listeningView.requestSubmit(submit);submit.remove();
    }});
    if(miniJourney.view().listeningStartedAt){await play(playNewListening);return;}
    const start=document.createElement('button');start.type='button';start.className='button button-primary';start.textContent='Bắt đầu Listening';
    elements.submitListening.disabled=true;
    setAnswerControlsLocked('listening',true);
    if(!continuity){
      start.addEventListener('click',async()=>{
        start.disabled=true;
        try{await miniJourney.start('listening');start.remove();setAnswerControlsLocked('listening',false);elements.submitListening.disabled=false;await play(true);}
        catch(error){start.disabled=false;showNotice(error.message,'error');}
      });
      host.append(start);
      return;
    }
    const {mountContinuityStart}=await import('../k67-shared/transition-preview-recovery-v3.mjs');
    await mountContinuityStart({host,start,journey:miniJourney,volume:Number(state.audioVolume??1),
      onStart:async()=>{
        await play(true);
      },onError:error=>showNotice(error.message,'error')});
  }

  async function initializeMiniJourney(){
    const view=miniJourney.view();
    Object.assign(state,view);
    if(miniJourney.paper)window.K67_EXAM_ORDER.apply(state,view);
    else if (state.studentRef && view.studentName) {
      elements.studentSelect.replaceChildren(new Option(view.studentName, state.studentRef, true, true));
      elements.studentSelect.disabled = true;
      elements.studentSelect.setAttribute('aria-label', 'Họ và tên đã xác nhận');
      elements.classLabel.textContent = `Lớp ${state.className || classCode}`;
    }
    hideNotice();
    Object.assign(state.drafts,miniJourney.drafts());
    Object.assign(state.draftRevisions,miniJourney.revisions());
    if(writingConfig){
      state.writingRevision=miniJourney.revisions().writing||0;
      setupWritingExam();
      syncWritingEditors();
    }
    for(const skill of ['listening','reading'])renderQuestionControls(testConfig[skill],elements[skill+'Questions'],skill);
    listeningViewReady?.resolve();
    elements.readingStudentName.textContent=state.studentName;
    const {mountOfflineJourneyHeader}=await import('../k67-shared/offline-journey-ui-term2-audio-v2.mjs?v=20261110-continuity-v2');
    mountOfflineJourneyHeader({
      host:document.querySelector('.topbar')||root,
      studentSelect:miniJourney.paper?null:elements.studentSelect,
      changed:miniJourney.changed,readStatus:()=>miniJourney.message(),
      onDownload:()=>{
        const section=miniJourney.view().nextSection;
        miniJourney.download(miniJourney.paper&&['listening','reading'].includes(section)
          ? collectAnswers(elements[section+'Questions']) : null);
      }
    });
    if (!miniJourney.paper) miniJourney.changed.addEventListener('change', updateListeningSavedCopy);
    if (writingConfig) miniJourney.changed.addEventListener('change', updateJourneyResultReady);
    if (view.continuationSection || typeof miniJourney.officialConflict==='function') {
      miniJourney.changed.addEventListener('change', () => {
        if (state.stage === 'continuation-saved') updateContinuationSaved();
        else if (miniJourney.officialConflict?.()) setStage('continuation-saved');
      });
      if (miniJourney.officialConflict?.()
          || (['listening','reading'].includes(view.continuationSection) && view.nextSection==='result' && !view.needsListeningAcknowledgment)) {
        setStage('continuation-saved');
        return;
      }
    }
    if(view.needsListeningAcknowledgment)await showJourneyInterruption();
    else if(view.nextSection==='listening') {
      await window.TERM_TEST_BOOTSTRAP?.listeningScriptsReady;
      await showJourneyListening(window.TERM_TEST_BOOTSTRAP?.playNewListening === true);
    }
    else if(view.nextSection==='reading'){
      setStage(view.readingStartedAt?'reading':'listening-saved');
      if(view.readingStartedAt)startSectionDeadlineGuard('reading');
    }else if(view.nextSection==='writing')setStage(view.writingStarted?'writing':'writing-prep');
    else setStage('result-ready');
  }

  async function enterTermPaper(studentRef,prepare=false){
    const {openTermPaperJourney}=await import('../mini-test-lesson-5-computer-based/journey.mjs?v=20261107-term-paper-v1');
    const journey=await openTermPaperJourney({slug:testConfig.slug,classCode,studentRef,mode:window.K67_EXAM_ORDER.requested(),
      request:rawApiRequest,prepare});
    if(!journey)return false;
    miniJourney=journey;
    state.studentRef=studentRef;
    await initializeMiniJourney();
    saveSession();
    return true;
  }

  async function offerTermPaperRecovery(){
    if(!paperIdentity)return false;
    const {termPaperRecovery}=await import('../mini-test-lesson-5-computer-based/journey.mjs?v=20261107-term-paper-v1');
    const restore=await termPaperRecovery(classCode,testConfig.slug);
    if(!restore)return false;
    const form=document.createElement('form');
    form.className='panel';form.id='termPaperRecovery';
    const label=document.createElement('label');label.textContent='Nhập đúng họ và tên đã xác nhận để mở bài lưu trên máy.';
    const name=document.createElement('input');name.type='text';name.autocomplete='off';name.required=true;label.append(name);
    const button=document.createElement('button');button.type='submit';button.className='button button-primary';button.textContent='Mở bài trên máy';
    form.append(label,button);root.prepend(form);setStage('loading');elements.loadingView.hidden=true;
    form.addEventListener('submit',async event=>{
      event.preventDefault();button.disabled=true;
      try{
        const saved=restore(name.value);
        if(!saved)throw new Error('Không khớp bài lưu của bạn. Kiểm tra họ tên hoặc thử lại khi có mạng.');
        bindPaperStudent({ref:saved.studentRef,name:saved.studentName},{});
        if(!await enterTermPaper(saved.studentRef))throw new Error('Chưa mở được bản lưu trên máy.');
        form.remove();hideNotice();
      }catch(error){showNotice(error.message,'error');}
      finally{button.disabled=false;}
    });
    return true;
  }

  async function initialize() {
    if(miniJourney){await initializeMiniJourney();return;}
    if (officialTerm1Result) {
      state.studentName = officialTerm1Result.studentName;
      state.className = officialTerm1Result.className;
      window.K67_EXAM_ORDER?.apply(state,officialTerm1Result);
      state.listeningSubmitted = true;
      state.readingSubmitted = true;
      state.completed = true;
      state.writingSubmitted = true;
      elements.studentSelect.replaceChildren(new Option(state.studentName, state.studentRef, true, true));
      elements.studentSelect.disabled = true;
      elements.classLabel.textContent = 'Lớp ' + state.className;
      // Resolve the shared readiness promise before mounting the completed-result controls.
      listeningViewReady?.resolve();
      renderResult(officialTerm1Result);
      setStage('result');
      if (!officialTerm1Result.writing?.grading?.inherited && !officialTerm1Result.writing?.grading?.ready) {
        showNotice(writingGradingNotice(officialTerm1Result.writing?.grading),'success');
        scheduleWritingGradingRefresh();
      }
      return;
    }
    elements.listeningTitle.textContent = testConfig.listening.title;
    elements.readingTitle.textContent = testConfig.reading.title;
    appendInstructions(elements.listeningInstructions, testConfig.listening.description);
    appendInstructions(elements.readingInstructions, testConfig.reading.description);
    renderQuestionControls(testConfig.listening, elements.listeningQuestions, 'listening');
    renderQuestionControls(testConfig.reading, elements.readingQuestions, 'reading');
    listeningViewReady?.resolve();
    updateAnswerCount('listening');
    updateAnswerCount('reading');
    setupWritingExam();
    // Khôi phục cả cảnh báo và bản sao khi đọc server lỗi hoặc trả bản cũ.
    renderWritingConflict(); renderWritingRecovery();
    if (miniAnswerSheet) {
      await initializeMiniIdentity();
      return;
    }
    await initializeStudentMemory();

    if (demoMode) {
      if ((demoMode === 'writing-prep' || demoMode === 'writing') && writingConfig) {
        state.studentName = 'Học viên demo';
        state.completed = true;
        state.writingStarted = demoMode === 'writing';
        state.writingSubmitted = false;
        showNotice(demoMode === 'writing'
          ? 'Bản demo: học viên đang làm Writing; kết quả vẫn được giữ kín.'
          : 'Bản demo: Reading đã được chấm và ghi Portal; học viên chuẩn bị vào Writing.', 'success');
        setStage(demoMode === 'writing' ? 'writing' : 'writing-prep');
        return;
      }
      if (demoMode === 'complete' && writingConfig) {
        state.writingSubmitted = true;
        state.drafts.writing.task1 = 'This is a sample Task 1 response for demonstrating the final copy-ready Writing area.';
        state.drafts.writing.task2 = 'This is a sample Task 2 response. The live page preserves the student essay exactly as typed and provides a separate copy button for each task.';
      }
      if (demoMode === 'listening-only' && writingConfig) {
        state.writingSubmitted = false;
        showNotice('Bản demo: Listening đã được ghi nhận; kết quả vẫn được giữ kín cho tới khi nộp Writing.', 'success');
        setStage('listening-saved');
        return;
      }
      renderResult(buildDemoPayload(demoMode));
      showNotice(demoMode === 'complete'
        ? 'Bản demo: học viên đã hoàn thành Listening, Reading và Writing.'
        : 'Bản demo: học viên mới nộp Listening; Reading chưa bị tính điểm.', 'success');
      setStage('result');
      return;
    }

    if (!/^[A-Z0-9._-]{2,32}$/.test(classCode)) {
      elements.loadingView.hidden = true;
      showNotice('Link chưa có mã lớp hợp lệ. Hãy dùng dạng ?class=IC2139.', 'error');
      return;
    }

    try {
      if(termPaper&&paperIdentity?.current().studentRef&&await enterTermPaper(paperIdentity.current().studentRef))return;
      if(termPaper&&navigator.onLine===false&&await offerTermPaperRecovery())return;
      if (paperIdentity && !state.studentRef) {
        try {
          const selected = await paperIdentity.resolveRemembered();
          if (selected.status === 'unique') {
            populateRoster({ class: { name: classCode }, students: [selected.student] });
            elements.studentSelect.value = selected.student.ref;
            await selectStudentIdentity({ automatic: true, resolution: selected.resolution });
            return;
          }
        } catch { showNotice('Chưa kiểm được người đã nhớ. Bạn vẫn có thể chọn tên; danh tính cũ được giữ.'); }
      }
      // Danh tính này chỉ do bootstrap vừa xác minh với máy chủ trong lần mở trang này.
      // Không đọc từ localStorage như bằng chứng quyền; tên đã nhớ riêng vẫn tải roster.
      const restored=window.TERM_TEST_BOOTSTRAP?.restoredIdentity;
      const canReuseIdentity=!listeningOnly&&classCode!=='CODEXDEMO806'
        &&restored?.testSlug===testConfig.slug&&restored.classCode===classCode
        &&restored.studentRef===state.studentRef&&restored.attemptToken===state.attemptToken
        &&Boolean(state.attemptToken);
      const verified = window.TERM_TEST_BOOTSTRAP?.verifiedIdentity || offlineIdentity;
      const canReuseVerified = verified?.testSlug === testConfig.slug && verified.classCode === classCode
        && verified.studentRef === state.studentRef && verified.examSessionToken === state.examSessionToken
        && Boolean(state.examSessionToken) && Boolean(verified.studentName);
      if (window.TERM_TEST_BOOTSTRAP?.reconcileListening && state.pendingSubmissions?.listening) {
        state.roster = [{ref:state.studentRef,name:state.studentName}];
        populateRoster({class:{name:classCode},students:state.roster});
        elements.studentSelect.value=state.studentRef;
        elements.studentSelect.disabled=true;
        setStage('listening');
        setAnswerControlsLocked('listening', true);
        elements.submitListening.disabled=false;
        showNotice('Bản Listening đã chốt. Nhấn Nộp bài Listening để kiểm tra biên nhận và tiếp tục.');
        return;
      }
      const roster = canReuseVerified
        ? { class: { name: classCode }, students: [{ ref: verified.studentRef, name: verified.studentName }] }
        : canReuseIdentity
        ?{class:{name:restored.className||classCode},students:[{ref:restored.studentRef,name:restored.studentName}]}
        :await apiRequest(`/api/term-tests/roster?class=${encodeURIComponent(classCode)}&test=${encodeURIComponent(testConfig.slug)}`);
      populateRoster(roster);
      if (paperIdentity && state.studentRef && !state.attemptToken) {
        elements.studentSelect.value = state.studentRef;
        await selectStudentIdentity({ automatic: true, pinned: true });
        return;
      }
      if (!state.roster.length && !testConfig.allowTemporaryStudents) {
        throw new Error('Lớp chưa có học viên trong hệ thống matching.');
      }
      if (state.attemptToken && !offlineIdentity) {
        try {
          if (!miniJourney && writingConfig && state.completed && state.writingPendingAttempt === state.attemptToken) {
            const {owner,current} = writingReceiptOwner();
            const received = await readWritingReceipt(apiRequest,owner,current);
            if (!current()) return;
            if (received) { state.writingSubmitted = true; state.writingPendingAttempt = null; saveSession(); }
          } else {
            const resumed = await restoreAttemptFromServer();
            if (writingConfig && state.completed && state.writingSubmitted && !resumed?.writing?.submitted) {
              await saveWritingToServer('submit');
            }
          }
        } catch (error) {
          showNotice(`Chưa đọc được bản lưu trên hệ thống: ${error.message}. Hệ thống đang dùng bản giữ trên máy.`, 'error');
        }
      }
      if (canReuseVerified && !listeningTimer) await initializeCbtResilience(verified).catch(() => {});
      elements.readingStudentName.textContent = state.studentName;
      if (state.completed && state.attemptToken) {
        if (writingConfig && !state.writingSubmitted) {
          setStage(state.writingStarted ? 'writing' : 'writing-prep');
          if (state.writingStarted) hideNotice();
          else showNotice('Bài Reading đã được ghi. Bắt đầu Writing khi bạn sẵn sàng.', 'success');
          if (state.writingStarted && state.writingDirty) scheduleWritingSave(0);
        } else {
          setStage('result-ready');
          showNotice('Lượt làm đã hoàn tất. Nhấn “Xem kết quả” để mở lại.', 'success');
          if (writingConfig && state.writingSubmitted) await loadResult(elements.viewResult);
        }
      } else if (state.examMode === 'read_first' && state.attemptToken) {
        if (!state.readingSubmitted) {
          setStage(state.readingStartedAt ? 'reading' : 'listening-saved');
          if (state.readingStartedAt) startSectionDeadlineGuard('reading');
        } else { setStage('listening'); startSectionDeadlineGuard('listening'); }
      } else if (state.attemptToken) {
        if (state.readingDeadlineAt) {
          setStage('reading');
          startSectionDeadlineGuard('reading');
          if (offlineReadingIdentity) showNotice('Đã mở bản trên thiết bị. Nháp vẫn được lưu. Giờ thi sẽ được đối chiếu khi có mạng.');
          else hideNotice();
        } else {
          setStage('listening-saved');
          showNotice(listeningOnly
            ? 'Bài Listening đã được lưu. Bạn có thể xem lại điểm và phân tích.'
            : 'Bài Listening đã được lưu. Bạn có thể tiếp tục Reading.', 'success');
        }
      } else {
        setStage('listening');
        startSectionDeadlineGuard('listening');
        hideNotice();
        if (listeningTimer) watchSharedListeningClock();
      }
      if (audioAppReady) {
        if (!elements.listeningView.hidden && waitingForListeningAudio) waitForListeningAudio(true);
        audioAppReady.resolve();
      }
      if (offlineListeningIdentity) {
        elements.submitListening.disabled = true;
        showNotice('Đã mở bản nháp Listening trên máy. Bấm “Kết nối lại Listening” khi có mạng để xác nhận mốc nghe hoặc đồng bộ bài đã khóa.');
      }
    } catch (error) {
      audioAppReady?.reject(error);
      elements.loadingView.hidden = true;
      if(termPaper&&await offerTermPaperRecovery().catch(()=>false))return;
      showNotice(`Không thể mở bài test: ${error.message}`, 'error');
    }
  }

  // Cảnh báo do trình duyệt hiển thị khi rời/tải lại bài đang làm; chọn ở lại không đổi trạng thái.
  // Chuyển kỹ năng tự động sau nộp thành công được miễn để không cản hành trình thi.
  window.addEventListener('beforeunload',event=>{
    if(allowExamNavigation||demoMode)return;
    if(miniJourney?.departure)return miniJourney.departure.arm(event);
    const listeningActive=Boolean(state.examSessionToken&&state.listeningDeadlineAt&&!state.listeningSubmitted);
    const readingActive=Boolean(state.attemptToken&&state.readingDeadlineAt&&!state.readingSubmitted&&!state.completed);
    const writingActive=Boolean(state.writingStarted&&!state.writingSubmitted);
    const answerSheetActive=Boolean(!window.TERM_TEST_CONTENT&&state.studentRef&&!state.completed&&['listening','reading'].includes(state.stage));
    if(!(listeningActive||readingActive||writingActive||answerSheetActive))return;
    event.preventDefault();event.returnValue=true;
  });
  window.addEventListener('pagehide', flushDraftsOnPageHide);
  initialize().catch(error => { listeningViewReady?.reject(error); audioAppReady?.reject(error); throw error; });
})();
