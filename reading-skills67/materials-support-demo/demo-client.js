(() => {
  'use strict';

  const {content, learningSupport} = window.MaterialsDemoLesson;
  const storageKey = 'izone:materials-support-demo:20261210';
  const identity = {
    ownerId: 'materials-support-demo',
    courseId: 'materials-demo',
    name: 'Học viên minh họa',
    className: 'Cần hỗ trợ',
  };
  const progressPrefix = 'reading67:materials-pre:' + JSON.stringify([
    content.code, identity.courseId, identity.ownerId, learningSupport.preHomework.version,
  ]);
  const emptyDraft = () => ({answers: {}, annotations: [], notes: '', flags: []});
  const emptySession = () => ({body: emptyDraft(), savedAt: null, revision: 0, runNo: 1, attempts: [], archives: []});
  const clone = value => structuredClone(value);
  const normalize = value => String(value ?? '').normalize('NFKC').trim().toLowerCase();
  const blankValues = new Set([...content.blankValues, ...content.dropdownPlaceholders].map(normalize));
  const isFilled = value => Boolean(normalize(value)) && !blankValues.has(normalize(value));
  const filledCount = answers => content.targets.filter(target => isFilled(answers[target.id])).length;
  let session = emptySession();
  const state = {status: 'saved', savedAt: null};

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.body?.answers && Array.isArray(saved.attempts) && Array.isArray(saved.archives)) session = saved;
  } catch { /* A tab without storage still supports a complete trial. */ }

  function persist() {
    state.savedAt = session.savedAt;
    try {
      localStorage.setItem(storageKey, JSON.stringify(session));
      state.status = 'saved';
    } catch {
      state.status = 'error';
    }
    window.dispatchEvent(new Event('reading67:server-state'));
  }

  function draft() {
    const {body, savedAt, revision, runNo} = session;
    return clone({body, savedAt, revision, runNo, contentVersion: content.version});
  }

  function schedule({answers, annotations, notes, flags}) {
    const body = clone({answers, annotations, notes, flags});
    if (JSON.stringify(body) === JSON.stringify(session.body)) return true;
    session.body = body;
    session.revision += 1;
    session.savedAt = new Date().toISOString();
    persist();
    return state.status === 'saved';
  }

  function demoFeedback(snapshot, previous) {
    // Only the submitted shape is reviewed here. The live model answers and rubric are never loaded.
    return Object.fromEntries(content.targets.map(target => {
      const value = snapshot.answers[target.id];
      if (!isFilled(value)) {
        return [target.id, {status: 'blank', reason: 'Bạn chưa điền phần này. Hãy thử bổ sung ở lượt sửa.',
          nextStep: 'Quay lại đúng ô trong bài và viết một cụm cô đọng.'}];
      }
      const needsRevision = target.kind !== 'section' && normalize(value).split(/\s+/u).length < 4;
      if (needsRevision && normalize(previous?.snapshot.answers[target.id]) === normalize(value)) {
        return [target.id, {status: 'partial', reason: 'Phần này vẫn giống lượt trước. Hãy thử thêm ý để thấy bước sửa.',
          nextStep: 'Viết lại bằng một cụm rõ nghĩa, giữ ý cần đối chiếu.'}];
      }
      if (needsRevision) {
        return [target.id, {status: 'partial', reason: 'Phản hồi mô phỏng. Bạn có thể thử viết rõ hơn để trải nghiệm vòng sửa.',
          nextStep: 'Giữ ý chính, rồi bổ sung chi tiết cần thiết để xác định ý.'}];
      }
      return [target.id, {status: 'correct', reason: 'Demo đã ghi nhận câu trả lời. Bài thật sẽ chấm theo nội dung.',
        nextStep: 'Đối chiếu lại với dòng đề và câu chứa thông tin nếu cần.'}];
    }));
  }

  async function submit() {
    const snapshot = clone(session.body);
    const filled = filledCount(snapshot.answers);
    if (filled < content.minimumRequired) throw new Error('Chưa đủ phần đã điền để nộp bài.');
    const previous = session.attempts.find(item => item.runNo === session.runNo);
    if (previous?.draftRevision === session.revision) return clone(previous);
    const at = new Date().toISOString();
    const attempt = {
      attemptId: crypto.randomUUID(), status: 'done', createdAt: at, finishedAt: at,
      runNo: session.runNo, draftRevision: session.revision, contentVersion: content.version, snapshot,
      completeness: {filled_cells: filled, required_cells: content.minimumRequired, total_cells: content.targets.length},
      result: {feedback: demoFeedback(snapshot, previous)},
    };
    session.attempts.unshift(attempt);
    if (session.attempts.length > 15) session.attempts.length = 15;
    persist();
    return clone(attempt);
  }

  function clearDemo() {
    if (!window.confirm('Xóa nháp và tiến độ của bản demo trên trình duyệt này để bắt đầu lại?')) return;
    for (const key of [storageKey, progressPrefix, progressPrefix + ':destination']) {
      try { localStorage.removeItem(key); } catch { /* Storage can be disabled. */ }
    }
    window.location.reload();
  }

  document.querySelector('#materials-demo-restart').addEventListener('click', clearDemo);
  state.savedAt = session.savedAt;
  window.ReadingServerClient = {
    demoMode: true, identity, state,
    access: {config: {demo: true}},
    get revision() { return session.revision; },
    get runNo() { return session.runNo; },
    get initialHistory() { return {attempts: clone(session.attempts)}; },
    async initialize() {
      return {content, learningSupport, identity, draft: draft(), history: clone(session.attempts)};
    },
    schedule,
    async flush() { return true; },
    async getDraft() { return draft(); },
    async getHistory() { return clone(session.attempts); },
    async historyDetail() { return clone({attempts: session.attempts, archives: session.archives}); },
    async getAttempt(id) {
      const attempt = session.attempts.find(item => item.attemptId === id);
      if (!attempt) throw new Error('Không tìm thấy lượt demo này.');
      return clone(attempt);
    },
    async reset() {
      if (session.savedAt) session.archives.unshift(draft());
      if (session.archives.length > 5) session.archives.length = 5;
      Object.assign(session, {body: emptyDraft(), revision: 0, runNo: session.runNo + 1, savedAt: null});
      persist();
    },
    changeIdentity: clearDemo,
    contentFor() { return content; },
    stopPoll() {},
    submit,
  };
})();
