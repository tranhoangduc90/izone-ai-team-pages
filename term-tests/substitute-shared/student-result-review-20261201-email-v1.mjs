import { appendWritingFeedback } from './feedback-renderer.js?rev=20261009-results-v2';

const classCodePattern = /^IC[0-9]{3,8}$/;
const reviewIdPattern = /^[A-Za-z0-9_-]{43}$/;
const submittedTime = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});

export function studentResultLink(examUrl, classCode, reviewId) {
  const url = new URL(examUrl);
  if (!classCodePattern.test(classCode) || !reviewIdPattern.test(reviewId) ||
      url.protocol !== 'https:' || url.username || url.password) {
    throw new TypeError('Invalid student result link');
  }
  url.search = new URLSearchParams({ class: classCode, review: reviewId }).toString();
  url.hash = 'ket-qua';
  return url.href;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function action(text, onClick) {
  const button = element('button', text, 'student-result-action');
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

function explanationParagraphs(container, paragraphs) {
  if (!Array.isArray(paragraphs)) return;
  for (const runs of paragraphs) {
    if (!Array.isArray(runs)) continue;
    const paragraph = element('p');
    for (const run of runs) {
      if (typeof run?.text !== 'string') continue;
      const tag = run.bold ? 'strong' : run.italic ? 'em' : 'span';
      paragraph.append(element(tag, run.text));
    }
    if (paragraph.textContent.trim()) container.append(paragraph);
  }
}

function questionExplanation(entry, questionNumber) {
  if (entry?.number !== questionNumber) return null;
  const text = element('div', undefined, 'student-result-explanation');
  const analysis = Array.isArray(entry.blocks) ? entry.blocks.flatMap(block =>
    Array.isArray(block?.analysis) ? block.analysis : []) : [];
  explanationParagraphs(text, analysis);
  if (Array.isArray(entry.evidence) && entry.evidence.length > 0) {
    text.append(element('h4', 'Dẫn chứng'));
    explanationParagraphs(text, entry.evidence);
  }
  if (!text.textContent.trim()) return null;
  const detail = element('details');
  const summary = element('summary', 'Xem giải thích');
  summary.setAttribute('aria-label', 'Xem giải thích câu ' + questionNumber);
  detail.append(summary, text);
  return detail;
}

function answerSection(label, data) {
  const part = element('details', undefined, 'student-result-section');
  part.append(element('summary', label + ' · Bài làm và đáp án'));
  if (data?.availability !== 'available') {
    part.append(element('p', data?.availability === 'interrupted'
      ? 'Phần thi bị gián đoạn.' : 'Lượt này chưa có dữ liệu từng câu.'));
    return part;
  }
  const entries = data.explanations?.definitionVersion === data.definitionVersion
    ? data.explanations?.entries : null;
  const table = element('table');
  const thead = table.createTHead().insertRow();
  const columns = ['Câu', 'Bài làm', 'Đáp án', 'Kết quả'];
  const hasExplanations = entries || data.questions.some(question => question.explanation);
  if (hasExplanations) columns.push('Lời giải');
  for (const label of columns) {
    const th = element('th', label);
    th.scope = 'col';
    thead.append(th);
  }
  const tbody = table.createTBody();
  for (const question of data.questions) {
    const cells = [question.number, question.studentAnswer || '—', question.correctAnswer || '—',
      ({ correct: 'Đúng', incorrect: 'Sai', blank: 'Bỏ trống' })[question.result] || '—'];
    const row = tbody.insertRow();
    for (const cell of cells) row.insertCell().textContent = cell;
    if (hasExplanations) {
      const cell = row.insertCell();
      const explanation = questionExplanation(entries?.[question.number], question.number);
      if (explanation) cell.append(explanation);
      else if (question.explanation) appendWritingFeedback(cell, question.explanation);
      else cell.textContent = '—';
    }
  }
  const wrap = element('div', undefined, 'student-result-table');
  wrap.append(table);
  part.append(wrap);
  return part;
}

function renderPublished(parent, { scores = {}, review = {} }, testSlug) {
  const summary = element('dl', undefined, 'student-result-scores');
  for (const [skill, label] of [['listening', 'Listening'], ['reading', 'Reading']]) {
    const score = scores[skill];
    if (score) summary.append(element('dt', label),
      element('dd', testSlug === 'substitute-test-1-k56' || score.band == null ? score.raw + '/' + score.max : score.band + '/9 (' + score.raw + '/' + score.max + ' câu)'));
  }
  if (scores.writing != null) summary.append(element('dt', 'Writing'), element('dd', scores.writing + '/9'));
  parent.append(summary);
  for (const [skill, label] of [['listening', 'Listening'], ['reading', 'Reading']]) {
    if (review[skill]) parent.append(answerSection(label, review[skill]));
  }
  for (const task of review.writing ?? []) {
    const writing = element('details', undefined, 'student-result-section');
    const taskTitle = 'Writing · Task ' + task.taskNumber + (task.score == null ? '' : ' · ' + task.score + '/9');
    writing.append(element('summary', taskTitle),
      element('h4', 'Bài viết đã nộp'),
      element('p', task.availability === 'available' ? task.essay : 'Lượt này chưa có dữ liệu bài viết.',
        'student-result-essay'));
    for (const item of task.criteria ?? []) {
      const criterion = element('details');
      criterion.append(element('summary', item.key + (item.score == null ? '' : ' · ' + item.score + '/9')));
      appendWritingFeedback(criterion, item.feedback);
      writing.append(criterion);
    }
    if (task.report) {
      const feedback = element('details');
      feedback.append(element('summary', 'Bài chấm chi tiết'));
      appendWritingFeedback(feedback, task.report);
      writing.append(feedback);
    }
    parent.append(writing);
  }
}

// The host owns the sign-in adapter. This pane never uses roster selection, exam
// session credentials, localStorage or cached answer data to identify a learner.
export function mountStudentResultReview(container, { title, testSlug, classCode, endpoint, authenticate, emailOtp = false, autoOpen = false }) {
  if (!classCodePattern.test(classCode)) return null;
  const url = new URL(location.href);
  const locators = url.searchParams.getAll('review');
  const deepLink = url.hash === '#ket-qua' || locators.length > 0;
  const heading = element('h2', 'Kết quả của bạn');
  heading.tabIndex = -1;
  const pane = element('section', undefined, 'student-result-review');
  pane.id = 'ket-qua';
  pane.hidden = true;
  const context = element('p', title + ' · ' + classCode);
  const status = element('p');
  status.setAttribute('role', 'status');
  const body = element('div');
  const authForm = element('div');
  let controller, bearer;
  const signIn = action('Xác minh để xem kết quả', () => void verify());
  const emailSignIn = action('Nhận mã qua email', showEmailForm);
  emailSignIn.classList.add('student-result-email-choice');
  const signInChoices = element('div', undefined, 'student-result-auth-choices');
  signInChoices.append(signIn);
  if (emailOtp) signInChoices.append(emailSignIn);
  const select = element('select');
  const close = action('Đóng kết quả', () => {
    reset();
    pane.hidden = true;
    show.focus();
  });
  const show = action('Xem kết quả', open);
  pane.append(heading, context, status, signInChoices, authForm, body, close);
  container.append(show, pane);

  function reset() {
    controller?.abort();
    controller = null;
    bearer = null;
    authForm.replaceChildren();
    body.replaceChildren();
    status.textContent = '';
    signInChoices.hidden = false;
    signIn.disabled = false;
  }

  function open() {
    pane.hidden = false;
    heading.focus();
    if (locators.length > 1 || (locators.length === 1 && !reviewIdPattern.test(locators[0]))) {
      signInChoices.hidden = true;
      status.textContent = 'Link kết quả không hợp lệ. Hãy mở lại link trong thư IZONE.';
    }
  }

  async function verify() {
    reset();
    const request = controller = new AbortController();
    signIn.disabled = true;
    status.textContent = 'Đang xác minh…';
    try {
      const token = await authenticate({
        signal: request.signal,
        container: authForm,
        onReady() {
          if (request === controller) status.textContent = 'Chọn tài khoản Google đã ghép với lớp.';
        },
      });
      if (request !== controller) return;
      if (!token) {
        status.textContent = 'Chưa xác minh được tài khoản. Hãy thử lại.';
        signIn.disabled = false;
        return;
      }
      bearer = token;
      await load(locators[0] ?? null);
    } catch {
      if (request !== controller) return;
      reset();
      status.textContent = 'Chưa xác minh được tài khoản. Hãy thử lại.';
    }
  }

  function showEmailForm() {
    reset();
    const request = controller = new AbortController();
    const form = element('form', undefined, 'student-result-email-code');
    const label = element('label', 'Email đã được Học vụ xác minh');
    const input = element('input');
    input.type = 'email';
    input.maxLength = 254;
    input.required = true;
    input.autocomplete = 'email';
    input.setAttribute('autocapitalize', 'none');
    const submit = element('button', 'Gửi mã', 'student-result-action');
    submit.type = 'submit';
    label.append(input);
    form.append(label, submit);
    authForm.replaceChildren(form);
    status.textContent = 'Dùng email đã được Học vụ xác minh trong hồ sơ lớp.';
    input.focus();

    async function post(suffix, fields) {
      const response = await fetch(new URL(endpoint.replace(/\/$/, '') + suffix), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ testSlug, classCode, ...fields }),
        credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error',
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
      });
      if (response.status === 401) return null;
      if (!response.ok) throw new Error('Email verification unavailable');
      return response.json();
    }

    let challengeId;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled || request !== controller) return;
      submit.disabled = true;
      try {
        if (!challengeId) {
          const data = await post('/email-code', { email: input.value.trim() });
          if (request !== controller) return;
          if (!/^[A-Za-z0-9_-]{32}$/.test(data?.challengeId ?? '')) throw new Error('Invalid email challenge');
          challengeId = data.challengeId;
          input.value = '';
          input.type = 'text';
          input.maxLength = 8;
          input.pattern = '[0-9]{8}';
          input.inputMode = 'numeric';
          input.autocomplete = 'one-time-code';
          label.firstChild.textContent = 'Mã xác minh 8 chữ số';
          submit.textContent = 'Xác minh mã';
          form.append(action('Gửi lại mã hoặc đổi email', showEmailForm));
          status.textContent = 'Nếu email đủ điều kiện, mã sẽ được gửi và có hiệu lực 10 phút. Kiểm tra cả mục Thư rác.';
          input.focus();
          return;
        }
        const result = await post('/email-session', { challengeId, code: input.value.trim() });
        if (request !== controller) return;
        input.value = '';
        if (!result) {
          status.textContent = 'Mã không đúng hoặc đã hết hiệu lực. Kiểm tra mã hoặc yêu cầu mã mới.';
          input.focus();
          return;
        }
        if (!/^izone-erpotp\.[A-Za-z0-9_-]{43}$/.test(result.bearer ?? '')) throw new Error('Invalid email session');
        authForm.replaceChildren();
        bearer = result.bearer;
        await load(locators[0] ?? null);
      } catch {
        if (request !== controller) return;
        status.textContent = 'Chưa kết nối được để xác minh qua email. Hãy thử lại.';
      } finally {
        if (request === controller) submit.disabled = false;
      }
    });
  }

  async function load(reviewId) {
    if (!bearer) return;
    controller?.abort();
    const request = controller = new AbortController();
    body.replaceChildren();
    status.textContent = 'Đang tải kết quả…';
    signInChoices.hidden = true;
    const target = new URL(endpoint);
    target.search = new URLSearchParams({ test: testSlug, class: classCode }).toString();
    if (reviewId !== null) target.searchParams.set('review', reviewId);
    try {
      const response = await fetch(target, {
        headers: { Authorization: 'Bearer ' + bearer }, signal: request.signal,
        credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
      });
      if (request !== controller) return;
      if (response.status === 401 || response.status === 403 || response.status === 404) {
        reset();
        status.textContent = response.status === 401
          ? 'Phiên xác minh đã hết hạn. Hãy xác minh lại.'
          : 'Tài khoản này chưa xem được kết quả theo link trên. Hãy xác minh lại đúng tài khoản.';
        return;
      }
      if (!response.ok) throw new Error('Result unavailable');
      const data = await response.json();
      if (request !== controller) return;
      if (data.testSlug !== testSlug || data.classCode !== classCode ||
        (reviewId !== null && data.result?.reviewId !== reviewId)) throw new Error('Result scope mismatch');

      status.textContent = ({
        published: 'Kết quả đã công bố', grading: 'Bài đã nộp · Đang chấm',
        unpublished: 'Kết quả chưa được công bố', not_submitted: 'Chưa tìm thấy bài đã nộp cho bài thi này.',
        needs_review: 'Kết quả đang được kiểm tra.',
      })[data.status] || 'Chưa tải được kết quả.';
      if (!data.result) return;
      body.append(element('p', 'Nộp lúc ' + submittedTime.format(new Date(data.result.submittedAt))));
      if (data.attempts.length > 1) {
        select.replaceChildren(...data.attempts.map(item => new Option(
          'Lượt nộp ' + submittedTime.format(new Date(item.submittedAt)), item.reviewId)));
        select.value = data.result.reviewId;
        const label = element('label', 'Lượt thi ');
        label.append(select);
        body.append(label);
      }
      if (data.status === 'published') renderPublished(body, data.result, testSlug);
    } catch {
      if (request !== controller) return;
      body.replaceChildren(action('Thử lại', () => void load(reviewId)));
      status.textContent = 'Chưa tải được kết quả.';
    }
  }

  select.addEventListener('change', () => void load(select.value));
  window.addEventListener('pagehide', reset);
  if (deepLink || autoOpen) open();
  return { open, reset, destroy() {
    reset();
    window.removeEventListener('pagehide', reset);
  } };
}
