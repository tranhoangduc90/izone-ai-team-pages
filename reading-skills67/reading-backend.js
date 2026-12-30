(() => {
  'use strict';

  // Only the integration server installs this configuration before the lesson scripts.
  const settings = window.ReadingBackendConfig;
  if (!settings) return;

  const { lesson, api, mappings } = settings;
  let native;
  if (settings.native === true) {
    try { if (window.parent !== window) native = window.parent.Reading67Access; } catch { /* Different origin. */ }
    if (!native?.person || native.teacher) {
      window.ReadingBackend = { native: true, open: async () => { throw new Error('READING_ENTRY_REQUIRED'); },
        message: () => 'Hãy mở bài từ link Reading Homework trong lớp.' };
      return;
    }
  }
  const ids = Object.keys(mappings);
  const canonical = body => JSON.stringify(body, (_key, value) => value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([first], [second]) => first.localeCompare(second))) : value);
  const message = error => ({
    DRAFT_REVISION_CONFLICT: 'Một tab khác đã lưu bài. Giữ tab này để sao chép phần vừa nhập trước khi tải lại.',
    BELOW_COMPLETION_THRESHOLD: 'Máy chủ báo chưa đủ mục để nộp.',
    WEB_UNAUTHORIZED: 'Phiên học đã hết hạn. Hãy chọn lại lớp và học viên.',
    PRACTICE_NOT_ACCEPTED: 'Cần xác nhận bài luyện ChatGPT trước khi nộp.',
    SHARE_FIXTURE_REQUIRED: 'Hãy dùng link Share giả kết thúc bằng 000000000001 trong bản thử này.',
    LESSON_VERSION_CHANGED: 'Phiên bản đề trên máy chủ đã đổi. Hãy mở lại bài.',
    SUBMIT_ACK_UNKNOWN: 'Máy chủ có thể đã nhận bài. Hãy thử nộp lại bản hiện tại để lấy biên nhận của cùng lượt.',
  })[error.code] || 'Chưa đồng bộ được với máy chủ. Bài chưa lưu vẫn nằm trong tab này.';

  async function fetchJson(path, method = 'GET', body, token) {
    const response = await fetch(api + path, {
      method, credentials: 'same-origin', cache: 'no-store',
      signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const result = await response.json();
    if (!response.ok) throw Object.assign(new Error(result.code || result.errorCode || result.error), result,
      { code: result.code || result.errorCode || result.error, status: response.status });
    return result;
  }

  const passageText = paragraph => (paragraph?.startsWith('q')
    ? window.GreenRoofsLesson?.groups.find(group => 'q' + group.numbers.join('-') === paragraph)
    : window.GreenRoofsLesson?.paragraphs.find(item => item.id === paragraph))?.text;
  function drawAnnotations(items) {
    if (!native || lesson !== 'mcq') return items;
    return items.map(item => {
      const paragraph = /^green-roofs-(?:paragraph-|question-)([A-E]|q10-11|q12-13)$/.exec(item.rootKey || '')?.[1];
      const text = passageText(paragraph);
      if (!text || text.slice(item.start, item.end).replace(/\s+/g, ' ').trim() !== item.quote) return item;
      return { ...item, paragraph };
    });
  }
  function storeAnnotations(items) {
    if (!native || lesson !== 'mcq') return items;
    return items.map(({ paragraph, ...item }) => {
      if (item.rootKey || !passageText(paragraph)) return item;
      const quote = passageText(paragraph).slice(item.start, item.end).replace(/\s+/g, ' ').trim();
      return { ...item, id: 'green-roofs-' + [paragraph, item.start, item.end].join('-'),
        rootKey: (paragraph.startsWith('q') ? 'green-roofs-question-' : 'green-roofs-paragraph-') + paragraph, skill: 'reading', kind: item.note ? 'note' : 'highlight', quote };
    });
  }

  function toWire(draft) {
    const answers = {};
    for (const id of ids) {
      const [paragraph, field] = id.split('.');
      let value = lesson === 'headings' ? draft.draft[id] : draft.notes[paragraph]?.[Number(field) - 1];
      if (id.startsWith('q')) {
        const question = Number(id.slice(1));
        value = draft.picks[question < 12 ? 'C' : 'E'][question % 2];
      }
      if (value) answers[mappings[id]] = value;
    }
    return {
      answers, annotations: storeAnnotations(draft.annotations || []),
      notes: lesson === 'headings' ? draft.note || '' : draft.generalNote || '',
      flags: lesson === 'headings' ? Object.keys(draft.flags || {}).filter(key => draft.flags[key]).map(key => Number(key) - (native ? 2 : 0)) : draft.flags || []
    };
  }

  function fromWire(body = {}) {
    const { answers = {}, annotations = [], notes: note = '', flags = [] } = body;
    const values = Object.fromEntries(ids.map(id => [id, answers[mappings[id]] || '']));
    if (lesson === 'headings') {
      return { values: Object.fromEntries(ids.map(id => [id, id.endsWith('.heading') ? values[id].toLowerCase() : values[id]])),
        annotations, note, flags: Object.fromEntries(flags.map(number => [number + (native ? 2 : 0), true])) };
    }
    return { notes: Object.fromEntries(Array.from('ABCDE', p => [p, [values[p + '.1'], values[p + '.2']]])),
      picks: {
        C: [...new Set([values.q10, values.q11].map(value => value.trim().toUpperCase()).filter(value => /^[A-E]$/.test(value)))],
        E: [...new Set([values.q12, values.q13].map(value => value.trim().toUpperCase()).filter(value => /^[A-E]$/.test(value)))]
      },
      annotations: drawAnnotations(annotations), generalNote: note, flags };
  }

  function toAttempt(row, number) {
    const snapshot = fromWire(row.snapshot);
    const feedback = Object.fromEntries(ids.map(id => {
      const item = row.result?.feedback?.[mappings[id]];
      return [id, item && { ...item, reason: [item.reason, item.nextStep].filter(Boolean).join(' ') }];
    }));
    const stamp = new Date(row.createdAt).getTime();
    return { number, watchPending:!!(row.reviewPending||row.documentPending), reviewNotice:row.reviewPending?'Đã nhận bài. Một phần đang được kiểm tra thêm. Em không cần nộp lại.'+
        (row.nextUpdate>Date.now()?' Cập nhật trước '+new Date(row.nextUpdate).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+' (giờ Việt Nam).':''):
        row.documentPending?'Đã có kết quả. Tài liệu đang được xác minh.':'',partial:row.partial, id: row.attemptId, receipt: row.attemptId, runNo: row.runNo, draftRevision: row.draftRevision,
      lazy: !row.snapshot, errorCode: row.errorCode, recovery: row.recovery, validationProgress: row.validationProgress,
      submittedAt: stamp, sentAt: stamp, readyAt: row.status === 'done' || ['failed', 'needs_review'].includes(row.status) ? stamp : Infinity,
      outcome: row.status === 'done' ? 'result' : row.status,
      answers: lesson === 'headings' ? snapshot.values : snapshot,
      annotations: snapshot.annotations, note: row.snapshot?.notes, flags: row.snapshot?.flags,
      feedback, gradingSource: row.result?.gradingSource };
  }

  function historyTools(root, history, client) {
    const line = (parent, text, tag = 'p') => {
      const node = document.createElement(tag);
      node.textContent = text;
      parent.append(node);
      return node;
    };
    const first = history.firstCompleted;
    root.prepend(line(root, first ? 'Hoàn thành đầu tiên · Lần làm ' + first.runNo + ' · ' +
      new Date(first.finishedAt).toLocaleString('vi-VN') : 'Chưa có lần hoàn thành.'));
    for (const archive of history.archives || []) {
      const box = document.createElement('details');
      line(box, 'Nháp trước khi làm lại · Lần ' + archive.runNo + ' · ' +
        new Date(archive.savedAt).toLocaleString('vi-VN') + ' · Chỉ xem', 'summary');
      const data = archive.body;
      for (const id of ids) {
        const [p, field] = id.split('.');
        const label = field ? 'Đoạn ' + p + (field === 'heading' ? ' · Tiêu đề' : ' · Nén cấp ' + field.slice(-1)) : 'Câu ' + id.slice(1);
        line(box, label + ' · ' + (data.answers?.[mappings[id]] || 'Bỏ trống'));
      }
      if (data.notes) line(box, 'Ghi chú · ' + data.notes);
      if (data.flags?.length) line(box, 'Đã đánh dấu câu ' + data.flags.join(', '));
      for (const item of data.annotations || []) line(box, [item.quote, item.note].filter(Boolean).join(' · '));
      root.append(box);
    }
    const reset = line(root, 'Làm lại từ đầu', 'button');
    reset.className = 'secondary';
    reset.type = 'button';
    reset.onclick = async () => {
      if (!window.confirm('Làm lại từ đầu? Bản nháp hiện tại sẽ được lưu trong lịch sử. Kết quả cũ vẫn được giữ.')) return;
      reset.disabled = true;
      try {
        await client.reset();
        const url = new URL(window.parent.location.href);
        url.searchParams.delete('fresh');
        url.searchParams.delete('attemptId');
        url.searchParams.delete('attempt');
        window.parent.location.replace(url.href);
      } catch (error) {
        line(root, message(error));
        reset.disabled = false;
      }
    };
  }

  async function openNative() {
    const client = window.parent.ReadingServerClient;
    const loaded = window.parent.ReadingNativeUi.loaded;
    if (!loaded || loaded.content.code !== settings.code || loaded.content.version !== settings.version ||
        loaded.identity.ownerId !== native.person.ownerId || loaded.identity.courseId !== native.person.courseId)
      throw Object.assign(new Error(), { code: 'LESSON_VERSION_CHANGED' });
    const readAttempt = async (id, number) => toAttempt(await client.getAttempt(id), number);
    const history = { ...client.initialHistory, ...await native.request('/learner-v2/attempts', { cache: 'no-store' }) };
    const attempts = [...history.attempts].reverse().map((row, i) => toAttempt(row, i + 1));
    const query = new URL(window.parent.location.href).searchParams;
    const requestedId = query.get('attemptId') || query.get('attempt');
    const requested = attempts.find(a => a.id === requestedId &&
      (!query.get('studentRef') || query.get('studentRef') === loaded.identity.ownerId) &&
      (!query.get('classId') || query.get('classId') === loaded.identity.courseId));
    if (requestedId && !requested) window.parent.alert('Không tìm thấy lượt này trong lớp của em. Hãy kiểm tra lại lớp và tên học viên.');
    const last = attempts.at(-1);
    if (last && last.runNo === client.runNo) Object.assign(last, await readAttempt(last.id, last.number));
    // A Homework link can open an older submission before the history dialog exists.
    if (requested?.lazy) Object.assign(requested, await readAttempt(requested.id, requested.number));
    if (last?.runNo === client.runNo) window.parent.ReadingNativeUi.gradeStatus(last, false);
    let callbacks, watched;
    const shareKey = 'reading-share-draft:' + [loaded.identity.ownerId, loaded.identity.courseId,
      settings.code, settings.version, 'student', 'draft'].join(':');
    let cachedLink = '';
    try { cachedLink = localStorage.getItem(shareKey) || ''; } catch {}
    let priorBody = loaded.draft.body;
    let lastBody = canonical(priorBody);
    function serializeDraft(draft) {
      const body = toWire(draft);
      const prior = fromWire(priorBody);
      // Older drafts may contain q11 alone or upper-case Roman codes. Editing a
      // different field must not silently move or normalize those answers.
      for (const id of ids) {
        const key = mappings[id];
        const [letter, level] = id.split('.');
        const group = Number(id.slice(1)) < 12 ? 'C' : 'E';
        const unchanged = lesson === 'headings' ? prior.values[id] === draft.draft[id]
          : id.startsWith('q') ? canonical(prior.picks[group]) === canonical(draft.picks[group])
          : prior.notes[letter][level - 1] === draft.notes[letter][level - 1];
        if (unchanged && Object.hasOwn(priorBody.answers || {}, key)) body.answers[key] = priorBody.answers[key];
        else if (unchanged) delete body.answers[key];
      }
      return body;
    }
    window.parent.addEventListener('reading67:server-state', ({ detail }) => {
      if (detail.status === 'saved') callbacks?.onSaved?.();
      if (detail.error) callbacks?.onError?.({ code: detail.error });
    });
    return {
      session: { identity: native.person }, attempts, history, client, cachedLink, requested,
      showTools: root => historyTools(root, history, client),
      rememberLink(url) {
        try { if (url) localStorage.setItem(shareKey, url); else localStorage.removeItem(shareKey); } catch {}
      },
      watch(attempt, refresh, fail) {
        if (watched === attempt.id) return;
        watched = attempt.id;
        client.poll(attempt.id, row => {
          if (row.status === 'connection_error') {
            window.parent.ReadingNativeUi.gradeStatus(attempt, true);
            return fail({code: row.errorCode});
          }
          if (row.attemptId !== attempt.id) return;
          Object.assign(attempt, toAttempt(row, attempt.number));
          window.parent.ReadingNativeUi.gradeStatus(attempt, false);
          if (!row.reviewPending&&!row.documentPending&&!['queued', 'processing'].includes(row.status)) { client.stopPoll(); watched = null; }
          refresh();
        });
      },
      practice: lesson === 'headings' ? await client.practice() : null,
      draft: fromWire(loaded.draft.body), flush: client.flush, readAttempt,
      save(draft, onError, onSaved) {
        callbacks = { onError, onSaved };
        const body = serializeDraft(draft);
        const key = canonical(body);
        if (key === lastBody) {
          if (client.state.status === 'saved') onSaved?.();
          return;
        }
        priorBody = body;
        lastBody = key;
        client.schedule(body);
      },
      async submit() {
        try {
          const row = await client.submit();
          return { ...await readAttempt(row.attemptId, attempts.find(a => a.id === row.attemptId)?.number ?? attempts.length + 1), unchanged: !!row.unchanged };
        } catch (error) {
          if (error.status || client.state.error) throw error;
          throw Object.assign(new Error(), {code: 'SUBMIT_ACK_UNKNOWN'});
        }
      },
      async verifyShare(url,parts) {
        if (url) {
          await client.savePractice({ ...(parts||{url}), requestId: crypto.randomUUID() });
          this.rememberLink('');
        }
        return await waitPractice(client);
      }
    };
  }

  function waitPractice(client) {
    return new Promise((resolve, reject) => {
      let stop, timer, ended = false;
      function finish(fn, value) {
        ended = true;
        stop?.();
        clearTimeout(timer);
        fn(value);
      }
      function receive(value) {
        if (value && !['queued', 'processing', 'missing'].includes(value.status)) finish(resolve, value);
      }
      async function poll() {
        try { receive(await client.practice()); }
        catch (error) { if (error.status && error.status < 500) return finish(reject, error); }
        if (!ended) timer = setTimeout(poll, 4000);
      }
      stop = client.watchPractice(null, receive, () => {});
      poll();
    });
  }

  async function open(profile) {
    if (native) return openNative();
    const session = await fetchJson('/integration-session', 'POST', { profile });
    const request = (path, method, body) => fetchJson(path, method, body, session.token);
    const [loaded, receipt, history, practice] = await Promise.all([
      request('/lesson'), request('/draft'), request('/attempts'), lesson === 'headings' ? request('/practice') : null
    ]);
    if (loaded.content.code !== settings.code || loaded.content.version !== settings.version)
      throw Object.assign(new Error('LESSON_VERSION_CHANGED'), { code: 'LESSON_VERSION_CHANGED' });
    let revision = receipt.revision;
    let acknowledged = canonical(receipt.body);
    let pending;
    let mutation;
    let saving;
    let timer;
    const submitKey = JSON.stringify(['reading-submit', settings.code, settings.version,
      profile, receipt.runNo]);
    let submitReceipt;
    try { submitReceipt = JSON.parse(sessionStorage.getItem(submitKey)); }
    catch { /* The server can still deduplicate submissions when session storage is unavailable. */ }

    function flush() {
      clearTimeout(timer);
      saving ??= (async () => {
        while (pending || mutation) {
          if (!mutation) {
            const snapshot = pending;
            pending = null;
            if (canonical(snapshot) === acknowledged) continue;
            mutation = { body: snapshot, baseRevision: revision, mutationId: crypto.randomUUID() };
          }
          const receipt = await request('/draft', 'PUT', mutation);
          revision = receipt.revision;
          acknowledged = canonical(mutation.body);
          mutation = null;
        }
      })().finally(() => { saving = null; });
      return saving;
    }

    async function readAttempt(id, number) {
      return toAttempt(await request('/attempts/' + encodeURIComponent(id)), number);
    }

    const attempts = await Promise.all([...history.attempts].reverse().map((row, index) => readAttempt(row.attemptId, index + 1)));
    return {
      session, attempts, practice, draft: fromWire(receipt.body),
      save(draft, onError, onSaved) {
        pending = structuredClone(toWire(draft));
        clearTimeout(timer);
        timer = setTimeout(() => flush().then(onSaved, onError), 350);
      },
      flush, readAttempt,
      async submit() {
        await flush();
        // Retain the request ID across retries if the server stored the attempt before the response was lost.
        submitReceipt = submitReceipt?.revision === revision ? submitReceipt : { revision, requestId: crypto.randomUUID() };
        try { sessionStorage.setItem(submitKey, JSON.stringify(submitReceipt)); }
        catch { /* In-memory retry and server deduplication remain available. */ }
        let row;
        try {
          row = await request('/submit', 'POST', submitReceipt);
          return await readAttempt(row.attemptId, attempts.find(item => item.id === row.attemptId)?.number ?? attempts.length + 1);
        } catch (error) {
          if (!row && error.status >= 400 && error.status < 500) throw error;
          throw Object.assign(new Error('SUBMIT_ACK_UNKNOWN'), { code: 'SUBMIT_ACK_UNKNOWN' });
        }
      },
      async verifyShare(url) {
        await request('/practice', 'POST', { url, requestId: crypto.randomUUID() });
        for (let retry = 0; retry < 20; retry++) {
          const result = await request('/practice');
          if (!['queued', 'processing'].includes(result.status)) return result;
          await new Promise(resolve => setTimeout(resolve, 650));
        }
        throw new Error('PRACTICE_PENDING');
      }
    };
  }

  const normalize = text => String(text || '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
  const content = native && window.parent.ReadingNativeUi.loaded.content;
  const blanks = native && new Set(['', ...content.blankValues, ...content.dropdownPlaceholders].map(normalize));
  function priorReceipt(previous) {
    return previous?.reviewNotice ? {reviewNotice:'Em đang ở lượt mới. Lượt trước · '+previous.reviewNotice} : null;
  }
  function showReceipt(card,attempt,openHistory) {
    const footer=card.closest('footer');
    if(!footer)return;
    let line=footer.previousElementSibling;
    if(!line?.classList.contains('reading-review-receipt')){
      if(!attempt?.reviewNotice)return;
      line=document.createElement('div');
      line.className='reading-review-receipt';
      line.setAttribute('role','status');
      footer.before(line);
    }
    if(!attempt?.reviewNotice){line.remove();return;}
    if(line.firstChild?.textContent!==attempt.reviewNotice){
      line.textContent=attempt.reviewNotice;
      if(openHistory){
        const button=document.createElement('button');
        button.type='button';button.className='quiet';button.textContent='Xem lịch sử';
        button.addEventListener('click',openHistory);
        line.append(' ',button);
      }
    }
    card.hidden=true;
  }
  window.ReadingBackend = { open, message, showReceipt, priorReceipt, isFilled: native ? value => !blanks.has(normalize(value)) : null, realGrading: settings.realGrading === true,
    native: Boolean(native), changeIdentity: () => window.parent.ReadingServerClient.changeIdentity() };
})();
