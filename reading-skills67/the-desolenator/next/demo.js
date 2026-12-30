(() => {
  'use strict';
  function partialLabel(p){
    const count='Đã chấm '+p.checked+'/'+p.total+' mục';
    return p.review ? count+' · '+p.review+' mục cần đối chiếu, chưa tính là sai' : count;
  }
  function historyLabel(a,label){
    if(a.partial)return partialLabel(a.partial);
    const rows=Object.values(a.feedback||{});
    if(![14,15].includes(rows.length)||rows.some(x=>!['correct','partial','incorrect','blank'].includes(x?.status)))return label;
    const ok=rows.filter(x=>x.status==='correct').length;
    return 'Đã chấm xong · Đúng '+ok+'/'+rows.length+' mục · '+(ok===rows.length?'Đã làm đúng toàn bộ':'Còn '+(rows.length-ok)+' mục cần sửa');
  }


  const roster = ['01', '02', '03', '04'];
  const backend = window.ReadingBackend;
  let connection;
  let connecting = false;
  let submitting = false;
  const sampleCase = new URLSearchParams(location.search).get('case');
  const fixtureOutcome = ['failed', 'needs_review'].includes(sampleCase) ? sampleCase : '';
  const useSamples = !backend && (sampleCase === 'sample' || Boolean(fixtureOutcome));
  const demoKey = 'izone-demo:reading67:desolenator:v1:class-demo';
  const storageKey = !useSamples ? demoKey + ':fresh' : demoKey + (fixtureOutcome ? ':' + fixtureOutcome : '');
  const sessionKey = storageKey + ':session';
  const practiceUrl = 'https://ducizone.short.gy/reading_skimming_lv1';
  const testLinks = {
    valid: 'https://chatgpt.com/share/00000000-0000-4000-8000-000000000001',
    rejected: 'https://chatgpt.com/share/00000000-0000-4000-8000-000000000002'
  };
  const { answerKey = data.examples.headings, explanations = {}, compressionChecks = {} } = window.HeadingsDemoFeedback || {};
  const reviewModel = window.ReadingReview;
  // Tóm lược lời giải trong tab Homework Lesson 3 của giáo án Matching Headings.
  const required = 12;
  const minCharacters = 20;
  const segmenter = new Intl.Segmenter('vi', { granularity: 'grapheme' });
  const gradedFields = all('[data-target]').filter(field => /^[C-G]\./.test(field.dataset.target));
  const shareInput = q('#practice-share');
  const shareCheck = q('#practice-check');
  const shareStatus = q('#practice-status');
  const practice = q('.share-practice');
  const overlay = q('.reading-practice-overlay');
  const study = q('.reading-practice-content');
  const gradeButton = q('[data-action="grade"]');
  const reviewButton = q('[data-action="review"]');
  const historyButton = q('[data-action="history"]');
  const noteField = q('#general-note');
  const headerNotes = document.querySelector('.header-notes');
  const stateCard = document.createElement('section');
  stateCard.className = 'demo-state-card';
  stateCard.hidden = true;
  q('#save-state').after(stateCard);
  const attemptStatusLabel = document.createElement('div');
  attemptStatusLabel.className = 'demo-attempt-message';
  attemptStatusLabel.setAttribute('role', 'status');
  const repairButton = makeButton('Xem phần cần sửa', () => {
    const attempt = latest();
    if (attempt.lazy) showDialog('Đang mở kết quả', []);
    showAttempt(attempt, false, Boolean(attempt.partial && attemptStatus(attempt) !== 'result'));
  }, true);
  repairButton.classList.add('demo-repair-button');
  repairButton.hidden = true;
  const attemptSummary = textBlock('');
  const receiptLabel = textBlock('');
  stateCard.append(attemptStatusLabel, attemptSummary, receiptLabel);
  q('.footer-tools').prepend(repairButton);

  let owner = '';
  let record;
  let view = 'draft';
  let shareRun = 0;
  let checking = false;
  let gradeTimer;
  let saveError = '';

  const entry = document.createElement('section');
  entry.id = 'demo-entry';
  entry.className = 'access-card demo-entry';
  entry.innerHTML = `
    <p class="kicker">READING 67 · VÀO BÀI</p>
    <h1>The Desolenator: producing clean water</h1>
    <p>Chọn lớp và tên của bạn. Bài và nhận xét được lưu riêng trong lớp DEMO.</p>
    <form>
      <label for="entry-class">Lớp học</label>
      <select id="entry-class"><option value="">Chọn lớp…</option><option value="demo">Lớp DEMO · Reading 67</option></select>
      <label for="entry-student">Học viên</label>
      <select id="entry-student" disabled><option value="">Chọn lớp trước</option></select>
      <p id="entry-error" role="alert" hidden></p>
      <button type="submit" class="primary" id="entry-open" disabled>Vào bài</button>
    </form>
    <a class="demo-entry-help" href="guide.html" target="_blank" rel="noopener">Hướng dẫn thử lớp DEMO ↗</a>
  `;
  app.prepend(entry);
  const classField = q('#entry-class');
  const personField = q('#entry-student');
  const enterButton = q('#entry-open');
  const entryError = q('#entry-error');
  classField.onchange = () => {
    personField.replaceChildren(new Option(classField.value ? 'Chọn học viên…' : 'Chọn lớp trước', ''));
    if (classField.value) roster.forEach(id => personField.add(new Option(nameOf(id), id)));
    personField.disabled = !classField.value;
    enterButton.disabled = true;
  };
  personField.onchange = () => { enterButton.disabled = !roster.includes(personField.value); };
  q('#demo-entry form').onsubmit = event => {
    event.preventDefault();
    if (classField.value === 'demo' && roster.includes(personField.value)) enter(personField.value);
  };

  const learner = q('.learner');
  learner.classList.add('demo-identity');
  const learnerName = document.createElement('span');
  const swapButton = makeButton('Đổi học viên', showEntry);
  learner.replaceChildren(learnerName, swapButton);
  const practiceOpen = document.createElement('a');
  practiceOpen.href = backend?.native ? window.parent.ReadingNativeUi.loaded.content.practice.url : practiceUrl;
  practiceOpen.target = '_blank';
  practiceOpen.rel = 'noopener';
  practiceOpen.className = 'primary practice-open';
  practiceOpen.textContent = 'Mở bài luyện ↗';
  q('.practice-open').replaceWith(practiceOpen);
  // This native frame builds its own chat rows. Keep one link, including its
  // lesson URL and the controller's click handler, beside the editable row.
  const openHome = backend?.native ? document.createComment('practice-open') : null;
  function restorePracticeOpen() {
    if (openHome && openHome.nextSibling !== practiceOpen) openHome.after(practiceOpen);
  }
  if (openHome) {
    practiceOpen.before(openHome);
    const alignPracticeOpen = () => {
      const field = practice.querySelector('.chat-steps > section:not([hidden]) .rows:not([hidden]) input[type="url"]');
      if (!field) {
        restorePracticeOpen();
        return;
      }
      if (field.previousElementSibling !== practiceOpen) field.before(practiceOpen);
      const label = 'Mở lại bài luyện ↗';
      if (practiceOpen.textContent !== label) practiceOpen.textContent = label;
    };
    // The chain redraws rows after restoring a draft or switching chats.
    new MutationObserver(alignPracticeOpen).observe(practice, {
      childList: true, subtree: true, attributeFilter: ['hidden']
    });
  }
  const practiceHelp = document.createElement('a');
  practiceHelp.href = 'guide.html#link-luyen';
  practiceHelp.target = '_blank';
  practiceHelp.rel = 'noopener';
  practiceHelp.textContent = 'Cách kiểm link trong lớp DEMO ↗';
  const mockNotice = textBlock(backend?.native ? 'Dán link chia sẻ bài luyện ChatGPT để xác nhận trước khi làm bài.' : backend?.realGrading
    ? 'Hồ sơ thử dùng link Share giả kết thúc bằng 000000000001. Bài nộp được gửi tới bộ chấm thật. Chỉ nhập nội dung dùng để thử.'
    : 'DEMO mô phỏng xác nhận Share và phản hồi. Bài luyện mở trên ChatGPT thật.', 'small');
  shareStatus.after(mockNotice, document.createElement('br'), practiceHelp);
  if (backend?.native) practiceHelp.hidden = true;

  q('.lesson-meta').remove();
  q('#pane-questions .pane-heading small').textContent = 'A–B hướng dẫn · C–G tự làm';
  all('.passage-block .paragraph-heading h3').forEach(heading => { heading.hidden = true; });
  summary.remove();
  all('.demo-option strong').forEach(numeral => { numeral.textContent = numeral.textContent.toUpperCase(); });
  const compressionLabels = ['Nén cấp 1 · Ghi ý từng cụm', 'Nén cấp 2 · Nói ý chính cả đoạn'];
  const examples = {
    A: [data.examples.l1, data.examples.l2],
    B: ['Thiết bị lọc được nước từ nhiều nguồn, kể cả nơi nước ngầm ô nhiễm hoặc chỉ có nước biển.',
      'Máy di động có thể làm sạch nước lấy từ nhiều nguồn khác nhau.']
  };
  for (const [index, letter] of ['A', 'B'].entries()) {
    const block = blocks[index];
    block.querySelector('h3').textContent = 'Hướng dẫn đoạn ' + letter;
    block.querySelector('.demo-hint').textContent = 'Đọc đoạn ' + letter + ' ở cột bài đọc, rồi đối chiếu cách nén dưới đây.';
    const sample = document.createElement('div');
    sample.className = 'demo-sample';
    sample.append(textBlock(compressionLabels[0], 'h4'), textBlock(examples[letter][0]),
      textBlock(compressionLabels[1], 'h4'), textBlock(examples[letter][1]),
      textBlock('Heading mẫu', 'h4'), textBlock(headingText(answerKey[letter])));
    block.querySelector('.demo-hint').after(sample);
    for (const field of block.querySelectorAll('[data-target]')) field.removeAttribute('data-target');
    for (const part of block.querySelectorAll('.answer-field,.demo-actions,.flag-button')) part.hidden = true;
    const actions = document.createElement('div');
    actions.className = 'demo-button-row';
    actions.append(makeButton('Đọc đoạn ' + letter, () => jump(letter)));
    if (letter === 'A') actions.append(makeButton('Tự làm đoạn C', () => openQuestion('C')));
    actions.append(nextQuestionButton(letter === 'A' ? 'B' : 'C'));
    sample.append(actions);
  }

  const counters = [];
  for (const [index, block] of blocks.entries()) {
    if (index < 2) continue;
    const fields = [...block.querySelectorAll('textarea')];
    const controls = block.querySelector('.demo-toggle');
    fields[1].classList.add('demo-level-two');
    fields[1].removeEventListener('input', update);
    fields[1].addEventListener('input', () => update());
    block.querySelector('.demo-actions [data-paragraph]')?.remove();
    const notices = fields.map((field, level) => {
      const hint = field.previousElementSibling;
      if (hint?.classList.contains('demo-hint')) hint.remove();
      field.labels[0].firstChild.textContent = compressionLabels[level];
      const notice = textBlock('');
      notice.className = 'demo-counter';
      notice.id = field.id + '-count';
      field.after(notice);
      field.setAttribute('aria-describedby', notice.id);
      return notice;
    });
    if (data.questions[index + 1]) {
      block.querySelector('.demo-actions button:last-child').replaceWith(nextQuestionButton(data.questions[index + 1].paragraph));
    }
    controls.setAttribute('aria-describedby', notices.map(notice => notice.id).join(' '));
    controls.onclick = () => {
      if (!fields.every(field => countCharacters(field.value) >= minCharacters)) return;
      open = open === block ? null : block;
      update();
      if (open) go(bankHeading);
    };
    counters.push({ block, fields, controls, notices });
  }

  function countCharacters(value) {
    return [...segmenter.segment(value.replace(/[\p{White_Space}\p{Cf}]/gu, ''))].length;
  }

  function paintCounters() {
    for (const { block, fields, controls, notices } of counters) {
      let allowed = true;
      for (const [index, field] of fields.entries()) {
        const count = countCharacters(field.value);
        const remaining = Math.max(0, minCharacters - count);
        const notice = notices[index];
        notice.hidden = view !== 'draft';
        notice.dataset.ready = String(remaining === 0);
        notice.textContent = 'Nén cấp ' + (index + 1) + ' · ' + count + '/' + minCharacters + ' ký tự · ' +
          (remaining ? 'Còn thiếu ' + remaining + ' ký tự để chọn tiêu đề.' : 'Đã đủ.');
        allowed = allowed && remaining === 0;
      }
      controls.disabled = !allowed;
      if (open === block && controls.disabled) {
        open = null;
        update();
      }
    }
  }

  function openQuestion(letter) {
    jump(letter, 'questions');
    saveDraft();
  }

  function nextQuestionButton(letter) {
    const button = makeButton('Câu tiếp theo', () => openQuestion(letter), true);
    button.classList.add('demo-next-question');
    button.setAttribute('aria-label', 'Câu tiếp theo · Đoạn ' + letter);
    const arrow = textBlock('→', 'span');
    arrow.className = 'demo-next-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    button.append(arrow);
    return button;
  }

  const modal = document.querySelector('#modal');
  modal.classList.add('demo-review');
  const dialog = document.createElement('div');
  dialog.className = 'demo-review-inner';
  const modalHeader = document.createElement('header');
  modalHeader.className = 'demo-review-header';
  const modalTitle = document.createElement('h2');
  modalTitle.id = 'modal-title';
  modalTitle.tabIndex = -1;
  const modalBody = document.createElement('div');
  const modalActions = document.createElement('div');
  let modalReceipt = '';
  let modalFromHistory = false;
  let confirmationOwner = '';
  modalActions.className = 'demo-review-actions';
  modalHeader.append(modalTitle, makeButton('Đóng', () => modal.close()));
  modal.append(dialog);
  dialog.append(modalHeader, modalBody, modalActions);

  function nameOf(id) { return 'Học viên DEMO ' + id; }

  function makeButton(label, handler, primary = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = primary ? 'primary' : 'secondary';
    button.textContent = label;
    button.onclick = handler;
    return button;
  }

  function textBlock(text, tag = 'p') {
    const element = document.createElement(tag);
    element.textContent = text;
    return element;
  }

  function seededAnswers() {
    const answers = {};
    for (const letter of 'CDE') {
      answers[letter + '.l1'] = 'Các ý chính của đoạn ' + letter + ' · Bản luyện mẫu.';
      answers[letter + '.l2'] = 'Ý bao quát đoạn ' + letter + ' · Bản luyện mẫu.';
      answers[letter + '.heading'] = answerKey[letter];
    }
    answers['F.l1'] = 'Giá bán và mục đích xã hội của dự án.';
    answers['F.l2'] = 'Dự án hướng đến lợi ích cộng đồng.';
    return answers;
  }

  function newAttempt(id, number, answers, submittedAt, readyAt) {
    return { number, receipt: 'DEMO-' + id + '-' + String(number).padStart(2, '0'),
      submittedAt, readyAt, answers: { ...answers } };
  }

  function seed(id) {
    const accepted = useSamples && id !== '01';
    const draft = accepted ? seededAnswers() : {};
    const attempts = [];
    const yesterday = Date.now() - 86400000;
    if (accepted && (id === '03' || id === '04')) draft['F.heading'] = answerKey.F;
    if (accepted && id === '03') {
      const attempt = newAttempt(id, 1, draft, Date.now(), fixtureOutcome ? Date.now() : null);
      if (fixtureOutcome) attempt.outcome = fixtureOutcome;
      attempts.push(attempt);
    }
    if (accepted && id === '04') {
      attempts.push(newAttempt(id, 1, { ...draft, 'C.heading': 'ii' }, yesterday, yesterday));
      attempts.push(newAttempt(id, 2, draft, yesterday + 60000, yesterday + 60000));
    }
    return { owner: id, status: accepted ? 'accepted' : 'missing',
      link: accepted ? testLinks.valid : '', draft, attempts,
      editing: attempts.length === 0, note: '', flags: {}, paragraph: 'A', pane: 'questions' };
  }

  function read(id) {
    const value = localStorage.getItem(storageKey + ':' + id);
    const saved = value ? JSON.parse(value) : seed(id);
    if (saved.owner !== id) throw new Error('Sai hồ sơ DEMO.');
    return saved;
  }

  function persist() {
    if (connection) {
      q('#save-state').textContent = 'Đang lưu…';
      connection.save(record, error => {
        saveError = backend.message(error);
        q('#save-state').textContent = saveError;
      }, () => {
        saveError = '';
        q('#save-state').textContent = 'Đã lưu';
        const repair = q('.demo-review-save');
        if (repair?.textContent === 'Đang lưu bản sửa…') repair.textContent = 'Đã lưu bản sửa vào nháp.';
      });
      return true;
    }
    try {
      const key = storageKey + ':' + owner;
      const saved = JSON.parse(localStorage.getItem(key));
      const revision = record.revision || 0;
      if ((saved?.revision || 0) !== revision) {
        saveError = 'Dữ liệu DEMO đã thay đổi ở tab khác. Tải lại để cập nhật.';
        q('#save-state').textContent = saveError;
        return false;
      }
      localStorage.setItem(key, JSON.stringify({ ...record, revision: revision + 1 }));
      record.revision = revision + 1;
      saveError = '';
      return true;
    } catch {
      saveError = 'Chưa lưu được trên thiết bị';
      q('#save-state').textContent = saveError;
      return false;
    }
  }

  function latest() {
    const last = record.attempts.at(-1);
    return connection?.client && last?.runNo !== connection.client.runNo ? undefined : last;
  }
  function waiting(attempt) { return !attempt.readyAt || Date.now() < attempt.readyAt; }
  function attemptStatus(attempt) {
    return waiting(attempt) ? 'waiting' : attempt.outcome || 'result';
  }
  const hasAnswer = backend?.isFilled || (value => Boolean(value?.trim()));
  function filled() { return gradedFields.filter(field => hasAnswer(record.draft[field.dataset.target])).length; }

  async function enter(id) {
    if (connecting) return;
    connecting = true;
    try {
      if (backend) {
        connection = await backend.open(id);
        const { draft, attempts, practice } = connection;
        record = { ...seed(id), draft: draft.values, note: draft.note, flags: draft.flags,
          annotations: draft.annotations, attempts, editing: !attempts.length || Boolean(connection.client && attempts.at(-1).runNo !== connection.client.runNo),
          status: practice?.status === 'accepted' ? 'accepted' : 'missing', link: connection.cachedLink || practice?.url || '' };
      } else record = read(id);
      sessionStorage.setItem(sessionKey, id);
    } catch (error) {
      entryError.hidden = false;
      entryError.textContent = backend ? backend.message(error) : 'Chưa mở được dữ liệu DEMO. Hãy cho phép trình duyệt lưu dữ liệu trên thiết bị rồi thử lại.';
      return;
    } finally {
      connecting = false;
    }
    owner = id;
    entryError.hidden = true;
    saveError = '';
    const identity = connection?.session.identity;
    learnerName.textContent = backend?.native ? [identity?.className, identity?.name].filter(Boolean).join(' · ')
      : 'Lớp DEMO · ' + nameOf(id);
    document.body.dataset.demoView = 'lesson';
    entry.hidden = true;
    restorePracticeOpen();
    shareInput.chain?.stop();
    delete shareInput.chain;
    shareInput.value = record.link;
    if(backend?.native&&connection?.client&&!connection.requested&&record.status!=='accepted'){
      const current=connection;
      window.mountPracticeChain?.({input:shareInput,open:practiceOpen,check:shareCheck,
        request:body=>current.client.savePractice(body),active:()=>current===connection});
    }
    if (connection?.client && ['queued','processing'].includes(connection.practice?.status)) verifyLink(null);
    open = null;
    q('#notes-panel').hidden = true;
    for (const field of gradedFields) field.value = record.draft[field.dataset.target] || '';
    noteField.value = record.note;
    for (const flag of all('[data-flag]')) {
      flag.setAttribute('aria-pressed', String(Boolean(record.flags[flag.dataset.flag])));
    }
    active = /^[A-G]$/.test(record.paragraph) ? record.paragraph : 'A';
    pane(record.pane === 'passage' ? 'passage' : 'questions');
    update();
    if (!compact.matches) resizeColumns();
    const attempt = latest();
    if (attempt && !attempt.readyAt) {
      attempt.readyAt = Date.now() + 15000;
      persist();
    }
    view = record.editing ? 'draft' : attemptStatus(attempt);
    paint();
    if (connection?.requested) showAttempt(connection.requested, true);
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (record.status !== 'accepted') practiceOpen.focus({ preventScroll: true });
    else {
      scrollReadingParagraph(active);
      focusStudy();
    }
  }

  async function showEntry() {
    if (connection) {
      if (submitting) return;
      try { await connection.flush(); }
      catch (error) { q('#save-state').textContent = backend.message(error); return; }
      if (backend?.native) {
        try { await backend.changeIdentity(); }
        catch (error) { q('#save-state').textContent = backend.message(error); }
        return;
      }
      connection = null;
    }
    clearTimeout(gradeTimer);
    shareRun++;
    checking = false;
    sessionStorage.removeItem(sessionKey);
    owner = '';
    open = null;
    update();
    document.body.dataset.demoView = 'entry';
    entry.hidden = false;
    window.ReadingAnnotations?.install();
    classField.value = '';
    classField.onchange();
    classField.focus();
  }

  function paintProgress() {
    if (!owner) return;
    const total = filled();
    q('#progress-label').textContent = 'Đã điền ' + total + '/15 mục';
    q('#progress-label').dataset.short = total + '/15';
    q('#progress-bar').style.width = (total / 15 * 100) + '%';
    q('#save-state').textContent = saveError || 'Lưu tự động';
  }

  function paint() {
    clearTimeout(gradeTimer);
    const accepted = record.status === 'accepted';
    practice.hidden = accepted;
    gate.dataset.locked = String(!accepted);
    study.inert = !accepted;
    study.setAttribute('aria-disabled', String(!accepted));
    overlay.hidden = accepted;
    practice.dataset.state = checking ? 'loading' : record.status;
    shareInput.disabled = false;
    shareCheck.disabled = checking;
    shareInput.readOnly = accepted || checking;
    shareCheck.hidden = accepted;
    shareStatus.textContent = checking ? 'Đang kiểm tra link…' : {
      missing: 'Dán link chia sẻ bài luyện để mở bài đọc.',
      invalid: 'Link chưa đúng dạng. Hãy dùng link chatgpt.com/share/…',
      rejected: 'Chưa xác nhận được bài luyện hoàn thành. Hãy kiểm tra lại link chia sẻ.',
      accepted: 'Đã xác nhận hoàn thành bài luyện. Bạn có thể làm bài đọc.'
    }[record.status];
    if (backend?.native && location.hostname === '127.0.0.1') mockNotice.textContent = 'Môi trường thử · Chỉ dùng link giả https://chatgpt.com/share/00000000-0000-4000-8000-000000000001';
    const canEdit = accepted && view === 'draft';
    for (const field of gradedFields) {
      if (field.tagName === 'SELECT') field.disabled = !canEdit;
      else field.readOnly = !canEdit;
    }
    for (const radio of all('.demo-option input')) radio.disabled = !canEdit;
    for (const flag of all('[data-flag]')) flag.disabled = !canEdit;
    noteField.readOnly = !canEdit;
    reviewButton.disabled = !accepted;
    historyButton.disabled = !accepted;
    headerNotes.disabled = !accepted;
    gradeButton.disabled = !accepted;
    gradeButton.textContent = view === 'waiting' || view === 'result' ? 'Sửa bài'
      : view !== 'draft' ? 'Quay lại nháp'
      : latest() ? 'Chấm lại bản sửa' : 'Nộp bài để chấm';
    const attempt = latest();
    stateCard.hidden = !attempt;
    const outcome = attempt && attemptStatus(attempt);
    repairButton.hidden = outcome !== 'result' && !attempt?.partial;
    if (!repairButton.hidden) {
      repairButton.textContent = outcome === 'result' ? 'Xem lại kết quả' : 'Xem phần cần sửa';
    }
    if(attempt?.partial && view==='draft')gradeButton.disabled=true;
    grading.update(attempt, outcome);
    stateCard.dataset.kind = outcome || '';
    attemptStatusLabel.replaceChildren();
    attemptSummary.hidden = outcome !== 'result';
    receiptLabel.hidden = !!attempt?.partial || outcome === 'result';
    if (attempt) {
      const status = {
        waiting: 'Đã nhận bài · Đang chờ chấm',
        failed: 'Chưa có phản hồi hoàn tất · Chấm lỗi',
        needs_review: 'Chưa có phản hồi hoàn tất · Cần đối chiếu',
        result: 'Lượt ' + attempt.number + ' đã chấm'
      }[outcome];
      attemptStatusLabel.append(textBlock(attempt.reviewNotice || (attempt.partial ? partialLabel(attempt.partial) : status), 'strong'));
      receiptLabel.textContent = 'Biên nhận ' + attempt.receipt;
      if (outcome === 'waiting') {
        const spinner = document.createElement('span');
        spinner.className = 'grading-spinner';
        spinner.setAttribute('aria-hidden', 'true');
        attemptStatusLabel.prepend(spinner);
      }
      if (outcome === 'result') {
        const summary = feedbackRows(attempt);
        const correct = summary.filter(row => row.kind === 'correct').length;
        attemptSummary.textContent = correct + ' đúng · ' + (summary.length - correct) + ' cần sửa';
      }
    }
    window.ReadingBackend?.showReceipt?.(stateCard,attempt||backend.priorReceipt(record.attempts.at(-1)),history);
    if (attempt && (attempt.watchPending || waiting(attempt))) {
      const expectedOwner = owner;
      const expectedReceipt = attempt.receipt;
      if (connection?.watch) connection.watch(attempt, () => {
        if (view === 'waiting') view = attemptStatus(attempt);
        saveError = '';
        paint();
        if (modal.open && modalReceipt === expectedReceipt && !attempt.partial) {
          const focus=document.activeElement, key=focus.dataset.repairId;
          const pos=focus.selectionStart,end=focus.selectionEnd;
          const card=modal.querySelector('.demo-result-card[aria-hidden="false"]')?.dataset.resultFor;
          showAttempt(attempt, modalFromHistory, modal.dataset.partialMode==='edit');
          requestAnimationFrame(()=>{
            const row=Array.from(modal.querySelectorAll('.demo-result-card')).find(x=>x.dataset.resultFor===card);
            if(row)row.parentNode.scrollLeft=row.offsetLeft;
            const field=key && Array.from(modal.querySelectorAll('[data-repair-id]')).find(x=>x.dataset.repairId===key);
            if(field){field.focus();if(pos!=null)field.setSelectionRange(pos,end);}
          });
        }
      }, error => { grading.offline(); saveError = backend.message(error); paintProgress(); });
      else gradeTimer = setTimeout(async () => {
        if (connection && owner === expectedOwner && latest()?.receipt === expectedReceipt) {
          try { Object.assign(attempt, await connection.readAttempt(attempt.id, attempt.number)); }
          catch (error) { saveError = backend.message(error); }
        }
        if (owner === expectedOwner && latest()?.receipt === expectedReceipt) {
          if (view === 'waiting') view = attemptStatus(attempt);
          paint();
          if (modal.open && modalReceipt === expectedReceipt) showAttempt(attempt, modalFromHistory);
        }
      }, connection ? 1800 : Math.max(0, attempt.readyAt - Date.now()) + 20);
    }
    paintCounters();
    window.ReadingAnnotations?.install();
    paintProgress();
  }

  function saveDraft() {
    if (!owner || view !== 'draft') return;
    for (const field of gradedFields) record.draft[field.dataset.target] = field.value;
    record.note = noteField.value;
    if (/^[A-G]$/.test(active)) {
      record.paragraph = active;
      record.pane = q('#pane-questions').classList.contains('active') ? 'questions' : 'passage';
    }
    persist();
    paintCounters();
    paintProgress();
  }
  app.addEventListener('input', event => {
    if (event.target.matches('[data-target],#general-note')) saveDraft();
  });
  app.addEventListener('change', event => {
    if (event.target.matches('[data-target]')) saveDraft();
  });
  app.removeEventListener('input', progress);
  app.removeEventListener('change', progress);
  app.addEventListener('click', event => {
    const flag = event.target.closest('[data-flag]');
    if (flag && owner && view === 'draft') {
      record.flags[flag.dataset.flag] = flag.getAttribute('aria-pressed') === 'true';
      saveDraft();
    }
    if (event.target.closest('[data-question],[data-pane],.demo-actions .quiet,[data-action="return-question"]')) saveDraft();
  });

  q('#practice-gate-jump').onclick = () => go(shareInput.hidden?practiceOpen:shareInput);
  shareInput.addEventListener('input', () => connection?.rememberLink?.(shareInput.value));
  shareCheck.onclick = () => {
    if (!owner || checking || record.status === 'accepted') return;
    const submittedLink = shareInput.value.trim();
    const parts=shareInput.chain?.submission();
    if(parts?.links.length>1){record.link=submittedLink;verifyLink(submittedLink,parts);return;}
    let link = '';
    try {
      const url = new URL(submittedLink);
      if (url.protocol === 'https:' && !url.username && !url.password && !url.port &&
          ['chatgpt.com', 'www.chatgpt.com', 'chat.openai.com'].includes(url.hostname) &&
          /^\/share\/[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}\/?$/i.test(url.pathname)) {
        link = 'https://chatgpt.com' + url.pathname.replace(/\/$/, '');
      }
    } catch { /* The invalid-link message below covers incomplete URLs. */ }
    record.link = link || submittedLink;
    if (!link) {
      record.status = 'invalid';
      persist();
      paint();
      return;
    }
    verifyLink(link);
  };
  function verifyLink(link,parts) {
    const expectedOwner = owner;
    const run = ++shareRun;
    checking = true;
    paint();
    if (connection) {
      const current = connection;
      void current.verifyShare(link,parts).then(result => {
        if (current !== connection || run !== shareRun) return;
        checking = false;
        record.status = result.status === 'accepted' ? 'accepted' : 'rejected';
        paint();
        if (record.status !== 'accepted' && result.message) shareStatus.textContent = result.message;
        if (record.status === 'accepted') {
          openQuestion('A');
          confirmationOwner = owner;
          showDialog('Đã xác nhận bài luyện', [textBlock(shareStatus.textContent)]);
        }
      }).catch(error => {
        if (current !== connection || run !== shareRun) return;
        checking = false;
        record.status = 'rejected';
        paint();
        shareStatus.textContent = backend.message(error);
      });
      return;
    }
    setTimeout(() => {
      if (owner !== expectedOwner || run !== shareRun) return;
      checking = false;
      // A live Share is never fetched by this local demo. The rejected fixture exercises the failure screen.
      record.status = link === testLinks.rejected ? 'rejected' : 'accepted';
      if (!persist() && record.status === 'accepted') record.status = 'missing';
      paint();
      if (record.status === 'accepted') {
        openQuestion('A');
        confirmationOwner = owner;
        showDialog('Đã xác nhận bài luyện', [textBlock(shareStatus.textContent)]);
      }
    }, 650);
  };

  function focusStudy() {
    const pane = q('.study-pane.active');
    const target = pane.querySelector('.question-block:not([hidden])') ?? pane.querySelector('.pane-heading h2');
    if (!compact.matches) gate.scrollIntoView({ block: 'start', behavior: 'instant' });
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }

  modal.addEventListener('close', () => {
    if (!modal.open && modal.hasAttribute('data-feedback') && !repairButton.hidden) repairButton.focus({preventScroll:true});
    else if (confirmationOwner && owner === confirmationOwner && !modal.open) focusStudy();
    confirmationOwner = '';
  });

  // A history read belongs to one choice in one dialog, including its error path.
  let historyRead = 0;
  function showDialog(title, content, actions = []) {
    historyRead++;
    modalReceipt = '';
    delete modal.dataset.feedback;
    modalTitle.textContent = title;
    modalBody.replaceChildren(...content);
    modalActions.replaceChildren(...actions);
    modalActions.hidden = actions.length === 0;
    if (!modal.open) modal.showModal();
    modalTitle.focus({ preventScroll: true });
    modal.scrollTop = 0;
  }

  function review() {
    const count = filled();
    const canSubmit = view === 'draft' && record.status === 'accepted' && count >= required;
    const summary = [textBlock('Đã điền ' + count + '/15 mục ở C–G. A và B là đoạn hướng dẫn.'),
      textBlock(canSubmit ? 'Bạn có thể nộp bài để chấm.' :
        view === 'draft' ? 'Cần điền thêm ' + Math.max(0, required - count) + ' mục để nộp bài.' : 'Bài đã được gửi.')];
    for (const letter of 'CDEFG') {
      const missing = [ ['l1', 'Nén cấp 1'], ['l2', 'Nén cấp 2'], ['heading', 'Heading'] ]
        .filter(([key]) => !hasAnswer(record.draft[letter + '.' + key])).map(([, label]) => label);
      const choice = record.draft[letter + '.heading'];
      if (choice && ['l1','l2'].some(k => countCharacters(record.draft[letter + '.' + k] || '') < minCharacters))
        summary.push(textBlock('Đoạn ' + letter + ' · Đã lưu ' + choice.toUpperCase() + ' (đang thu lại)'));
      if (!missing.length) continue;
      const row = document.createElement('section');
      row.append(textBlock('Đoạn ' + letter, 'h3'), textBlock('Còn thiếu ' + missing.join(', ')));
      row.append(makeButton('Tới đoạn ' + letter, () => {
        modal.close();
        jump(letter, 'questions');
        saveDraft();
      }));
      summary.push(row);
    }
    showDialog('Rà soát bài làm', summary, canSubmit ? [makeButton('Nộp bài', confirmSubmission, true)] : []);
  }

  function confirmSubmission() {
    const expectedOwner = owner;
    if (view !== 'draft' || record.status !== 'accepted' || filled() < required) return review();
    showDialog('Xác nhận nộp bài', [
      textBlock('Bài hiện tại sẽ được giữ thành một lượt nộp riêng.'),
      textBlock('Đã điền ' + filled() + '/15 mục ở C–G.')
    ], [makeButton('Xác nhận nộp', () => submit(expectedOwner), true)]);
  }

  const grading = window.readingGradeDialog(modal, title => {
    const message = textBlock('');
    message.className = 'reading-grade-wait';
    showDialog(title, [message]);
  }, latest, attempt => showAttempt(attempt));

  async function submit(expectedOwner) {
    if (latest()?.partial || owner !== expectedOwner || view !== 'draft' || record.status !== 'accepted' || filled() < required) return;
    if (connection) {
      if (submitting) return;
      submitting = true;
      const session = connection;
      const token = grading.start();
      try {
        saveDraft();
        const attempt = await session.submit();
        if (session !== connection || expectedOwner !== owner) return;
        if (!record.attempts.some(row => row.id === attempt.id)) record.attempts.push(attempt);
        record.editing = false;
        if (!attempt.unchanged) grading.received(token, latest());
        view = attemptStatus(attempt);
        open = null;
        update();
        paint();
        if (attempt.unchanged && grading.visible(token)) {
          const message = 'Bản nháp đã được lưu. Em có thể xem lại biên nhận lượt ' + attempt.number + '.';
          showDialog('Đáp án chưa thay đổi', [textBlock(message)]);
        }
      } catch (error) {
        if (session !== connection || expectedOwner !== owner) return;
        if (!grading.visible(token)) { saveError = backend.message(error); paintProgress(); return; }
        const title = error.code === 'SUBMIT_ACK_UNKNOWN' ? 'Chưa nhận được biên nhận' : 'Chưa nộp được bài';
        showDialog(title, [textBlock(backend.message(error))]);
      } finally { submitting = false; }
      return;
    }
    const saved = read(owner);
    if (!saved.editing) {
      modal.close();
      enter(owner);
      return;
    }
    const submittedAt = Date.now();
    const snapshot = Object.fromEntries(gradedFields.map(field => [field.dataset.target, record.draft[field.dataset.target] || '']));
    const attempt = newAttempt(owner, saved.attempts.length + 1, snapshot, submittedAt, submittedAt + 12000);
    attempt.annotations = structuredClone(record.annotations || []);
    record.attempts = [...saved.attempts, attempt];
    record.editing = false;
    if (!persist()) {
      record.attempts = saved.attempts;
      record.editing = true;
      showDialog('Chưa lưu được bài', [textBlock('Bài của bạn vẫn ở bản nháp. Hãy thử lại.')]);
      return;
    }
    modal.close();
    view = 'waiting';
    open = null;
    update();
    paint();
    stateCard.scrollIntoView({ block: 'nearest' });
  }

  function headingText(id) {
    const code = typeof id === 'string' ? id.trim().match(/^(iv|v?i{1,3}|v|ix|x)\b/i)?.[0].toLowerCase() : undefined;
    const item = data.headings.find(heading => heading.id === code);
    return item ? item.id.toUpperCase() + ' · ' + item.text : 'Chưa chọn';
  }

  function showAttempt(attempt, fromHistory = false, repairsOnly = false) {
    if (attempt.lazy) {
      const current = connection;
      const read = ++historyRead;
      const active = () => historyRead === read && connection === current && modal.open;
      modalTitle.textContent = 'Đang mở lượt ' + attempt.number + '…';
      current.readAttempt(attempt.id, attempt.number).then(item => {
        if (!active()) return;
        Object.assign(attempt, item);
        showAttempt(attempt, fromHistory, repairsOnly);
      }).catch(error => {
        if (active()) showDialog('Chưa tải được lượt này', [textBlock(backend.message(error))], [makeButton('Về lịch sử', history)]);
      });
      return;
    }
    const attemptView = attemptStatus(attempt);
    if (!attempt.partial && attemptView === 'waiting') {
      showDialog('Đang chờ chấm', [textBlock('Đã nhận bài. Biên nhận ' + attempt.receipt)],
        fromHistory ? [makeButton('Về lịch sử', history)] : []);
      modalReceipt = attempt.receipt;
      modalFromHistory = fromHistory;
      return;
    }
    if (!attempt.partial && attemptView !== 'result') {
      showDialog(attemptView === 'failed' ? 'Chấm lỗi' : 'Cần đối chiếu', [
        textBlock(attempt.reviewNotice || ('Bản gửi vẫn được giữ. Biên nhận ' + attempt.receipt))
      ], fromHistory ? [makeButton('Về lịch sử', history)] : []);
      return;
    }
    const results = document.createElement('div');
    results.className = 'demo-results';
    results.tabIndex = 0;
    results.setAttribute('role', 'region');
    results.setAttribute('aria-label', 'Thẻ phản hồi. Dùng phím mũi tên trái hoặc phải để chuyển đoạn.');
    const rows = feedbackRows(attempt);
    const completed = record.attempts.filter(item => attemptStatus(item) === 'result');
    const editors = [];
    const editable = repairsOnly && attempt === latest();
    const saveMessage = textBlock('');
    saveMessage.className = 'demo-review-save';
    saveMessage.setAttribute('role', 'status');
    const regrade = makeButton('Nộp bản sửa', confirmSubmission, true);

    function refreshEditors() {
      regrade.disabled = !!attempt.partial || view !== 'draft' || filled() < required;
      for (const field of editors) {
        if (field.tagName !== 'SELECT') continue;
        const letter = field.dataset.repairId[0];
        field.disabled = ['l1', 'l2'].some(level => countCharacters(record.draft[`${letter}.${level}`] || '') < minCharacters);
        field.nextElementSibling.hidden = !field.disabled;
      }
    }

    function repairField(item) {
      const wrapper = document.createElement('div');
      wrapper.className = 'demo-repair-field';
      const field = document.createElement(item.id.endsWith('.heading') ? 'select' : 'textarea');
      const fieldLabel = document.createElement('label');
      field.id = 'repair-' + item.id;
      field.dataset.repairId = item.id;
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', `${field.id}-hint`);
      fieldLabel.htmlFor = field.id;
      fieldLabel.textContent = field.tagName === 'SELECT' ? 'Sửa tiêu đề' : `Sửa nén cấp ${item.id.at(-1)}`;
      if (field.tagName === 'SELECT') {
        field.append(new Option('Chọn tiêu đề', ''), ...data.headings.map(heading => new Option(headingText(heading.id), heading.id)));
      } else {
        field.rows = 2;
      }
      field.value = record.draft[item.id] ?? '';
      const gate = textBlock('Đủ 20 ký tự ở mỗi ô nén để chọn tiêu đề.');
      gate.hidden = true;
      const hint = textBlock(item.reason);
      hint.id = `${field.id}-hint`;
      if (item.coaching && window.readingCompressionCoach) {
        wrapper.append(window.readingCompressionCoach(item, hint.id), fieldLabel, field, gate);
      } else wrapper.append(fieldLabel, field, gate, hint);
      editors.push(field);
      field.addEventListener(field.tagName === 'SELECT' ? 'change' : 'input', () => {
        saveReviewEdit(item.id, field.value, saveMessage);
        refreshEditors();
      });
      return wrapper;
    }

    for (const letter of 'CDEFG') {
      const items = rows.filter(item => item.letter === letter);
      const row = document.createElement('section');
      row.className = 'demo-result-card';
      row.dataset.resultFor = letter;
      const choice = attempt.answers[letter + '.heading'];
      const headingItem = items.find(item => item.id.endsWith('.heading'));
      const correct = headingItem.kind === 'correct';
      const compressionCorrect = items.filter(item => !item.id.endsWith('.heading')).every(item => item.kind === 'correct');
      row.dataset.result = !choice ? 'blank' : !correct ? 'incorrect' : compressionCorrect ? 'correct' : 'partial';
      const head = document.createElement('div');
      head.className = 'demo-result-head';
      const status = textBlock(!choice ? 'Chưa trả lời' : !correct ? 'Sai' : compressionCorrect ? 'Đúng' : 'Cần sửa phần nén', 'strong');
      status.className = 'demo-result-status';
      head.append(textBlock('Đoạn ' + letter, 'h3'), status);
      const detail = explanations[letter] || {};
      row.append(head);
      if (connection ? headingItem.modelAnswer : reviewModel.mayReveal(attempt, completed, item => assessItem(item, headingItem.id).kind)) {
        row.append(compare('Tiêu đề đã chọn', headingText(choice), 'Tiêu đề đúng',
          connection ? headingText(headingItem.modelAnswer.toLowerCase()) : headingText(answerKey[letter])),
          textBlock('Đáp án chi tiết', 'h4'), textBlock(connection ? headingItem.reason : detail.why));
      } else {
        row.append(textBlock(`Tiêu đề đã chọn · ${headingText(choice)}`));
        if (!editable || correct) row.append(textBlock(headingItem.reason));
      }
      if (editable && headingItem.kind !== 'correct') row.append(repairField(headingItem));
      for (const [index, sample] of [detail.level1, detail.level2].entries()) {
        const item = items.find(result => result.id === letter + '.l' + (index + 1));
        if(['needs_review','processing'].includes(item.kind)){
          row.append(textBlock('Nén cấp '+(index+1)+' · '+(item.kind==='processing'?'◌ Đang kiểm tra':'Cần đối chiếu'),'h4'),textBlock(attempt.answers[item.id]),textBlock(item.reason));
          if(correct){row.dataset.result='blank';status.textContent='Tiêu đề đúng · Chờ phần nén';}
          continue;
        }
        const heading = textBlock(`Nén cấp ${index + 1} · ${feedbackStatus[item.kind]}`, 'h4');
        row.append(heading);
        const submitted = attempt.answers[item.id] || 'Bỏ trống';
        if (connection ? item.modelAnswer : reviewModel.mayReveal(attempt, completed, entry => assessItem(entry, item.id).kind)) {
          row.append(compare('Bài em đã nộp', submitted, 'Nén mẫu', connection ? item.modelAnswer : sample));
        } else if (!editable || item.kind === 'correct' || item.coaching) {
          row.append(textBlock(submitted));
        }
        row.append(editable && item.kind !== 'correct' ? repairField(item) :
          item.coaching && window.readingCompressionCoach ? window.readingCompressionCoach(item) : textBlock(item.reason));
      }
      results.append(row);
    }
    const sourceLabel = attempt.gradingSource === 'real-grader-live' ? ' · Đã chấm bằng bộ chấm thật'
      : attempt.gradingSource === 'archived-verdict' ? ' · Kết quả cũ đã ẩn danh'
      : attempt.gradingSource === 'real-grader-replay' ? ' · Đã chấm thật trên bài ẩn danh' : attempt.gradingSource === 'simulation' || !connection ? ' · Nhận xét nén mô phỏng' : '';
    const meta = textBlock('Lượt ' + attempt.number + ' · ' + attempt.receipt + sourceLabel);
    if (!results.childElementCount) {
      showDialog('Xem phần cần sửa', [meta, textBlock('Lượt này không có phần cần sửa.')], [makeButton('Lịch sử', history)]);
      return;
    }
    const annotations = makeSubmittedAnnotations(attempt.annotations);
    const complete = [...results.children].every(card=>card.dataset.result === 'correct');
    const title = attempt.partial ? partialLabel(attempt.partial) : complete ? 'Đã hoàn thành · Tất cả các mục đều đúng' : repairsOnly ? 'Xem phần cần sửa' : 'Phản hồi bài làm';
    const actions = [resultNavigation(results, repairsOnly), makeButton(fromHistory ? 'Về lịch sử' : 'Lịch sử', history)];
    if (!editable && !complete && attempt === latest()) actions.push(makeButton('Xem phần cần sửa', () => showAttempt(attempt, fromHistory, true)));
    if (editable && !complete) actions.push(regrade);
    actions.push(saveMessage);
    refreshEditors();
    showDialog(title, [meta, results, annotations], actions);
    if (attempt.note) modalBody.append(textBlock('Ghi chú · ' + attempt.note));
    modal.dataset.feedback = '';
    modal.dataset.partialMode=repairsOnly?'edit':'read';
    if(attempt.partial){modalReceipt=attempt.receipt;modalFromHistory=fromHistory;}
  }

  function compare(firstLabel, firstValue, secondLabel, secondValue) {
    const comparison = document.createElement('dl');
    comparison.className = 'demo-feedback-comparison';
    for (const [label, value] of [[firstLabel, firstValue], [secondLabel, secondValue]]) {
      const column = document.createElement('div');
      column.append(textBlock(label, 'dt'), textBlock(value, 'dd'));
      comparison.append(column);
    }
    return comparison;
  }

  function makeSubmittedAnnotations(annotations) {
    const details = document.createElement('details');
    details.className = 'demo-submitted-annotations';
    const marks = Array.isArray(annotations) ? annotations : [];
    details.append(textBlock(`Highlight/Ghi chú khi nộp (${marks.length})`, 'summary'));
    if (!marks.length) {
      details.append(textBlock(Array.isArray(annotations) ? 'Lượt này chưa có đánh dấu.' : 'Lượt cũ chưa có bản lưu đánh dấu.'));
      return details;
    }
    const list = document.createElement('ul');
    for (const item of marks) {
      const entry = document.createElement('li');
      entry.append(textBlock(item.quote, 'mark'));
      if (item.note) entry.append(textBlock(item.note));
      list.append(entry);
    }
    details.append(list);
    return details;
  }

  function resultNavigation(track, repairsOnly) {
    const cards = [...track.children];
    let index = 0;
    const navigation = document.createElement('div');
    navigation.className = 'demo-result-navigation';
    const counter = textBlock('');
    counter.setAttribute('role', 'status');
    const previous = makeButton('← Trước', () => move(-1));
    const next = makeButton('Tiếp →', () => move(1));
    previous.setAttribute('aria-label', 'Thẻ trước');
    next.setAttribute('aria-label', 'Thẻ tiếp theo');
    navigation.append(previous, counter, next);

    function paint(position) {
      index = position;
      counter.textContent = 'Đoạn ' + cards[index].dataset.resultFor + ' · ' + (index + 1) + '/' + cards.length;
      previous.disabled = index === 0;
      next.disabled = index === cards.length - 1;
      cards.forEach((card, position) => {
        card.inert = position !== index;
        card.setAttribute('aria-hidden', String(position !== index));
      });
    }

    function move(step) {
      const destination = index + step;
      if (destination < 0 || destination >= cards.length) return;
      paint(destination);
      track.scrollTo({ left: cards[destination].offsetLeft, behavior: 'instant' });
    }

    track.addEventListener('scroll', () => {
      if (cards.length < 2) return;
      const distance = cards[1].offsetLeft - cards[0].offsetLeft;
      if (!distance) return;
      const nextIndex = Math.max(0, Math.min(cards.length - 1, Math.round(track.scrollLeft / distance)));
      if (nextIndex !== index) paint(nextIndex);
    }, { passive: true });
    paint(0);
    if (repairsOnly) requestAnimationFrame(() => {
      let first = cards.findIndex(card => card.querySelector('[data-repair-id]'));
      if (first < 0) first = cards.findIndex(card => card.dataset.result !== 'correct');
      if (first > 0 && track.isConnected) move(first - index);
    });
    return navigation;
  }

  modal.addEventListener('keydown', event => {
    if (!modal.hasAttribute('data-feedback') || event.target.closest('textarea, select, input') || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    modal.querySelector(`.demo-result-navigation button[aria-label="${event.key === 'ArrowLeft' ? 'Thẻ trước' : 'Thẻ tiếp theo'}"]`)?.click();
  });

  function history() {
    const rows = record.attempts.toReversed().map(attempt => {
      const row = document.createElement('section');
      row.className = 'demo-history-item';
      const status = { waiting: 'Đang chờ chấm', result: 'Đã có phản hồi',
        failed: 'Chấm lỗi', needs_review: 'Cần đối chiếu' }[attemptStatus(attempt)];
      row.append(textBlock('Lượt ' + attempt.number + ' · ' + new Date(attempt.submittedAt).toLocaleString('vi-VN') + ' · ' + historyLabel(attempt,status)),
        makeButton('Xem lượt ' + attempt.number, () => showAttempt(attempt, true)));
      return row;
    });
    showDialog(connection ? 'Lịch sử nộp bài' : 'Lịch sử trên thiết bị', rows.length ? rows : [textBlock('Bạn chưa nộp bài lần nào.')]);
    connection?.showTools?.(modalBody);
  }

  const feedbackStatus = reviewModel.labels;
  function feedbackRows(attempt) {
    return gradedFields.map(field => {
      const id = field.dataset.target;
      return { id, letter: id[0], ...assessItem(attempt, id) };
    });
  }

  function assessItem(attempt, id) {
    if (connection) {
      const item = attempt.feedback?.[id];
      return { kind: item?.status ?? 'blank', reason: item?.reason ?? 'Chưa có nhận xét cho mục này.', modelAnswer: item?.modelAnswer, coaching: item?.coaching };
    }
    const [letter, type] = id.split('.');
    const answer = attempt.answers[id]?.trim();
    if (type === 'heading') {
      if (answer === answerKey[letter]) return { kind: 'correct', reason: 'Tiêu đề đã chọn đúng với ý chính của đoạn.' };
      return { kind: answer ? 'incorrect' : 'blank',
        reason: 'Đọc lại bản nén cấp 2 và tìm tiêu đề bao quát ý chính của cả đoạn.' };
    }
    const { concepts, level2, hints } = compressionChecks[letter];
    const first = type === 'l1';
    return reviewModel.assessCompression(answer, first ? concepts : level2.map(index => concepts[index]),
      hints[first ? 0 : 1], [seededAnswers()[id], explanations[letter][first ? 'level1' : 'level2']]);
  }

  function saveReviewEdit(id, value, message) {
    const previous = record.draft[id];
    const editing = record.editing;
    record.draft[id] = value;
    record.editing = true;
    if (!persist()) {
      record.draft[id] = previous;
      record.editing = editing;
      message.textContent = saveError;
      return;
    }
    view = 'draft';
    gradedFields.find(field => field.dataset.target === id).value = value;
    update();
    paint();
    message.textContent = connection ? 'Đang lưu bản sửa…' : 'Đã lưu bản sửa vào nháp.';
  }

  function editDraft() {
    record.editing = true;
    if (!persist()) {
      record.editing = false;
      showDialog('Chưa mở được bản sửa', [textBlock('Hãy thử lại khi trình duyệt có thể lưu dữ liệu.')]);
      return;
    }
    view = 'draft';
    paint();
  }

  reviewButton.onclick = review;
  historyButton.onclick = history;
  gradeButton.onclick = () => {
    if (view === 'draft') review();
    else editDraft();
  };

  const grid = q('.study-grid');
  const choicesPane = document.createElement('section');
  choicesPane.id = 'pane-heading-choices';
  choicesPane.className = 'study-pane demo-choices-pane';
  bankHeading.id = 'heading-bank-title';
  choicesPane.setAttribute('aria-labelledby', bankHeading.id);
  choicesPane.innerHTML = '<div class="pane-scroll" id="scroll-heading-choices"></div>';
  choicesPane.hidden = true;
  grid.append(choicesPane);
  const separator = document.createElement('div');
  separator.className = 'demo-splitter';
  separator.tabIndex = 0;
  separator.setAttribute('role', 'separator');
  separator.setAttribute('aria-orientation', 'vertical');
  separator.setAttribute('aria-label', 'Điều chỉnh độ rộng cột bài đọc');
  separator.setAttribute('aria-controls', 'pane-passage');
  q('#pane-passage').after(separator);
  const splitKey = 'izone-demo:reading67:desolenator:reading-width';
  let readingWidth = 54;
  let choiceWidth = 100 / 3;
  try { readingWidth = Number(localStorage.getItem(splitKey)) || readingWidth; } catch { /* Use the default. */ }

  function resizeColumns(value = open ? choiceWidth : readingWidth) {
    const available = Math.max(1, grid.clientWidth - (open ? 34 : 22));
    const limit = Math.min(33, Math.ceil((open ? 225 : 270) / available * 100));
    const maximum = 100 - (open ? 2 * limit : limit);
    const width = Math.max(limit, Math.min(maximum, value));
    grid.style.setProperty('--demo-read', width + 'fr');
    grid.style.setProperty('--demo-write', ((100 - width) / (open ? 2 : 1)) + 'fr');
    separator.setAttribute('aria-valuemin', String(limit));
    separator.setAttribute('aria-valuemax', String(maximum));
    separator.setAttribute('aria-valuenow', String(Math.round(width)));
    separator.setAttribute('aria-valuetext', Math.round(width) + '% dành cho bài đọc');
    return width;
  }

  function saveWidth() {
    if (open) return;
    try { localStorage.setItem(splitKey, String(readingWidth)); } catch { /* Keep the current width. */ }
  }

  function adjustWidth(value) {
    const width = resizeColumns(Math.round(value));
    if (open) choiceWidth = width;
    else readingWidth = width;
  }

  separator.onpointerdown = event => {
    event.preventDefault();
    separator.focus({ preventScroll: true });
    separator.setPointerCapture(event.pointerId);
  };
  separator.onpointermove = event => {
    if (separator.hasPointerCapture(event.pointerId)) {
      const bounds = grid.getBoundingClientRect();
      adjustWidth((event.clientX - bounds.left - 11) / (bounds.width - (open ? 34 : 22)) * 100);
    }
  };
  separator.onlostpointercapture = saveWidth;
  separator.onkeydown = event => {
    const step = { ArrowLeft: -3, ArrowRight: 3, Home: -100, End: 100 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    adjustWidth(Number(separator.getAttribute('aria-valuenow')) + step);
    saveWidth();
  };
  new ResizeObserver(() => {
    if (!compact.matches && grid.clientWidth) resizeColumns();
  }).observe(grid);

  function scrollReadingParagraph(letter) {
    const passage = q('#scroll-passage');
    const paragraph = q('#paragraph-' + letter);
    if (!paragraph) return;
    const top = passage.scrollTop + paragraph.getBoundingClientRect().top - passage.getBoundingClientRect().top - 8;
    passage.scrollTo({ top, behavior: 'instant' });
  }

  const previewJump = jump;
  jump = (letter, destination) => {
    previewJump(letter, destination);
    if (destination === 'questions' && !compact.matches) scrollReadingParagraph(letter);
  };

  const previewUpdate = update;
  let lastOpen = null;
  update = () => {
    const threeColumns = Boolean(open) && !compact.matches;
    choicesPane.hidden = !threeColumns;
    grid.dataset.choicesOpen = String(threeColumns);
    previewUpdate();
    for (const { block, controls } of counters) {
      controls.textContent = open === block ? 'Thu danh sách tiêu đề' : 'Chọn tiêu đề';
    }
    if (open !== lastOpen) {
      choiceWidth = 100 / 3;
      lastOpen = open;
    }
    if (!compact.matches && grid.clientWidth) resizeColumns();
  };
  compact.removeEventListener('change', previewUpdate);
  compact.addEventListener('change', update);
  update();

  const annotationFeedback = document.querySelector('#toast');
  function annotationWritable() {
    return Boolean(owner && record.status === 'accepted' && view === 'draft');
  }

  window.ReadingInteractionBridge = {
    current: () => owner ? view === 'draft' ? record : latest() : null,
    scope: () => owner ? owner + ':' + (view === 'draft' ? 'draft' : latest()?.receipt) : '',
    writable: annotationWritable,
    save: () => annotationWritable() && persist(),
    showPane: pane,
    closeGeneralNotes: () => { q('#notes-panel').hidden = true; },
    questionIds: () => data.questions.map(question => question.number),
    annotationLimit: () => 300,
    annotationFeedback: message => {
      annotationFeedback.textContent = message;
      annotationFeedback.hidden = false;
    }
  };

  let remembered = '';
  try { remembered = sessionStorage.getItem(sessionKey); } catch { /* Entry shows storage errors on submit. */ }
  if (backend?.native) {
    entry.innerHTML = '';
    entry.append(textBlock('Đang mở bài Reading…'), entryError);
    enter('native');
  } else if (roster.includes(remembered)) enter(remembered);
  else document.body.dataset.demoView = 'entry';
})();
