import {playSample,cancelSample,retrySample} from '../shared/sample-play-preview-recovery-v3.mjs';
import {startOfficialAudio} from '../shared/preview-recovery-v3.mjs';
import { node, renderPart } from './questions.mjs';
import { renderResult, renderWritingResult } from './result.mjs';
import { apiBase } from './config.mjs';

const $ = id => document.getElementById(id);
const storageKey = apiBase ? 'izone-mock-k56:' + apiBase : 'izone-mock-k56-v1';
const sessionKey = storageKey + ':session';
let learnerSession = apiBase && localStorage.getItem(sessionKey);
let openingSession;
let gradingTimer;
const tabId = sessionStorage.getItem(storageKey) ?? crypto.randomUUID();
sessionStorage.setItem(storageKey, tabId);
const tabStorageKey = storageKey + ':' + tabId;
let saved;
try { saved = JSON.parse(localStorage.getItem(tabStorageKey) ?? localStorage.getItem(storageKey) ?? '{}'); }
catch { saved = {}; }
let attempt = saved.attempt;
let ticket;
let parts = saved.parts;
let partIndex = 0;
let current = 1;
let expiresAt;
let skill;
let count;
let mediaPack;
let previewUrl;
let examAudioUrl;
let questionMapUrl;
let population = 0;
let preparation = 0;
let preparationDownload;
let answers = {};
let revision = 0;
let countdown;
let saveTimer;
let leaseTimer;
let submitting = false;
let flags = new Set();
let pending = saved.pending;
let browserDeadline;
let rollover;
let renewing = false;
let previewed = false;
let waitingForFirstPlayback = false;
let controlsLocked = false;
let audioDurationMs;
let openingListening = false;
let openingRetry;
let localListeningStarted;
let textScale = Number(saved.textScale) || 100;
let writingFigureUrl;

function save(patch) {
  saved = { ...saved, ...patch };
  try {
    localStorage.setItem(tabStorageKey, JSON.stringify(saved));
    if (patch.selection) localStorage.setItem(storageKey, JSON.stringify({ selection: patch.selection }));
  }
  catch { notice('Bộ nhớ trình duyệt không đủ. Giữ tab này mở để tiếp tục.'); }
}
function notice(message = '') {
  $('notice').textContent = message;
  $('notice').hidden = !message;
}
function show(name) {
  for (const screen of ['device', 'lobby', 'transition', 'writing-transition', 'exam', 'result']) $(screen).hidden = screen !== name;
  $('header-actions').hidden = name !== 'exam';
}
function stopTimers() {
  clearInterval(countdown);
  clearInterval(leaseTimer);
  clearTimeout(saveTimer);
  clearTimeout(openingRetry);
  clearTimeout(gradingTimer);
}
function readOnly(readonly) {
  controlsLocked = readonly;
  $('submit').disabled = readonly;
  for (const flag of $('questions').querySelectorAll('.inline-flag')) flag.disabled = readonly;
  for (const control of $('questions').querySelectorAll('input, select')) control.disabled = readonly;
  for (const editor of $('columns').querySelectorAll('textarea')) editor.readOnly = readonly;
}
function address(route) {
  const id = attempt?.studentId ?? $('student').value;
  return route + '?studentId=' + encodeURIComponent(id);
}
function saveLearnerSession(token) {
  learnerSession = token;
  localStorage.setItem(sessionKey, token);
}
async function api(route, payload) {
  if (apiBase && !learnerSession && !route.startsWith('/api/session')) {
    openingSession ??= api('/api/session', {}).then(response => response.json())
      .then(({ token }) => saveLearnerSession(token)).finally(() => { openingSession = undefined; });
    await openingSession;
  }
  const headers = new Headers();
  if (learnerSession) headers.set('Authorization', 'Bearer ' + learnerSession);
  if (payload !== undefined) headers.set('Content-Type', 'application/json');
  const options = { headers, cache: 'no-store', signal: AbortSignal.timeout(25000) };
  if (payload !== undefined) {
    const bindAttempt = apiBase && attempt && /^\/api\/(?:audio-access|listening\/|reading\/|writing\/|draft$|submit$)/.test(route);
    Object.assign(options, { method: 'POST', body: JSON.stringify(bindAttempt ? { attemptId: attempt.id, ...payload } : payload) });
  }
  const response = await fetch(apiBase + route, options);
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    const error = new Error(result?.error ?? 'Không kết nối được máy chủ.');
    error.status = response.status;
    throw error;
  }
  return response;
}
async function json(route, payload) { return (await api(route, payload)).json(); }
function lockPreview() {
  preparationDownload?.abort();
  cancelSample($('preview'));
  $('preview').pause();
  $('preview').removeAttribute('src');
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = undefined;
  $('preview-button').disabled = true;
  $('volume').disabled = true;
  $('start').disabled = true;
  $('progress').value = 0;
  previewed = false;
  $('preview-state').textContent = 'Chờ tải audio xong.';
}
function setVolume(value) {
  $('preview').volume = Number(value);
  $('audio').volume = Number(value);
  $('volume').value = value;
  $('exam-volume').value = value;
  save({ volume: Number(value) });
}
async function classes() {
  const { classes: items, open } = await json('/api/bootstrap');
  $('class').replaceChildren(new Option('Nhấn để chọn', ''));
  for (const item of items) $('class').add(new Option(item.name, item.id));
  $('download').textContent = open ? 'Chọn lớp và họ tên.' : 'Mock Test đang tạm dừng nhận lượt mới.';
  const id = saved.selection?.classId;
  if (id && items.some(item => item.id === id)) {
    $('class').value = id;
    await loadStudents(saved.selection?.studentId);
  }
}
async function loadStudents(selected) {
  const currentPopulation = ++population;
  ++preparation;
  lockPreview();
  $('retry').hidden = true;
  $('student').replaceChildren(new Option('Nhấn để chọn', ''));
  $('student').disabled = true;
  const classId = $('class').value;
  if (!classId) return;
  $('download').textContent = 'Đang tải danh sách lớp…';
  try {
    const list = await json('/api/roster?classId=' + encodeURIComponent(classId));
    if (currentPopulation !== population) return;
    for (const person of list) $('student').add(new Option(person.name, person.id));
    $('student').disabled = !list.length;
    $('download').textContent = list.length ? 'Chọn họ tên để tải audio.' : 'Lớp chưa có danh sách.';
    if (selected && list.some(person => person.id === selected)) {
      $('student').value = selected;
      if (confirmedSelection()) await prepare();
      else confirmIdentity();
    }
  } catch (error) {
    if (currentPopulation === population) $('download').textContent = error.message;
  }
}

async function bufferProgress(response, size, callback) {
  const reader = response.body.getReader();
  const result = new Uint8Array(size);
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > size) throw new Error('Gói âm thanh vượt dung lượng dự kiến.');
      result.set(value, offset);
      offset += value.length;
      callback(offset / size);
    }
  } finally {
    reader.releaseLock();
  }
  if (offset !== size) throw new Error('Gói âm thanh tải chưa đủ.');
  return result;
}
async function audioHash(bytes) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('');
}
async function downloadAudio(asset, progress = () => {}, signal = AbortSignal.timeout(120000)) {
  const url = new URL(asset.url);
  if (url.protocol !== 'https:' || !/^[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/.test(url.hostname) ||
      url.port || url.username || url.password) throw new Error('Địa chỉ tải audio không hợp lệ.');
  const response = await fetch(url, { signal, redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error('Không tải được audio. Hãy thử lại.');
  const bytes = await bufferProgress(response, asset.byteLength, progress);
  if (await audioHash(bytes) !== asset.sha256) throw new Error('Gói âm thanh chưa qua kiểm tra. Hãy tải lại.');
  return bytes;
}
async function prepare() {
  if (!confirmedSelection()) return;
  const sequence = ++preparation;
  lockPreview();
  notice();
  $('retry').hidden = true;
  const classId = $('class').value;
  const studentId = $('student').value;
  if (!classId || !studentId) return;
  $('download').textContent = 'Đang chuẩn bị audio…';
  try {
    const response = await json('/api/prepare', { classId, studentId });
    if (sequence !== preparation) return;
    if (response.attempt) return await enter(response.attempt);
    ticket = response.ticket;
    const progress = value => {
      if (sequence !== preparation) return;
      $('progress').value = value;
      $('download').textContent = 'Đang tải audio · ' + Math.floor(value * 100) + '%';
    };
    const downloads = response.downloads;
    preparationDownload = new AbortController();
    const signal = AbortSignal.any([preparationDownload.signal, AbortSignal.timeout(120000)]);
    const [pack, preview] = await Promise.all(downloads ? [
      downloadAudio(downloads.package, progress, signal),
      downloadAudio(downloads.preview, undefined, signal).then(bytes => new Blob([bytes], { type: downloads.preview.type })),
    ] : [
      api('/api/audio-package', { ticket }).then(r => bufferProgress(r, response.bytes, progress)),
      api('/api/preview', { ticket }).then(r => r.blob()),
    ]);
    if (sequence !== preparation) return;
    const downloadedHash = downloads ? downloads.package.sha256 : await audioHash(pack);
    if (sequence !== preparation) return;
    if (downloadedHash !== response.mediaId) throw new Error('Gói âm thanh chưa qua kiểm tra. Hãy tải lại.');
    mediaPack = { id: response.mediaId, bytes: pack };
    previewUrl = URL.createObjectURL(preview);
    $('preview').src = previewUrl;
    $('preview-button').disabled = false;
    $('preview-button').textContent = 'Nghe thử 30 giây đầu';
    $('volume').disabled = false;
    $('download').textContent = 'Đã tải đủ và kiểm tra audio · 100%';
    $('preview-state').textContent = 'Bấm nút để nghe thử và chỉnh âm lượng.';
  } catch (error) {
    if (sequence !== preparation) return;
    preparationDownload?.abort();
    $('download').textContent = error instanceof TypeError || error.name === 'TimeoutError'
      ? 'Chưa tải xong audio. Kiểm tra kết nối và thử lại.' : error.message;
    $('retry').hidden = false;
  }
}
function readingTime(ms) {
  const seconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return (minutes ? minutes + ' phút' : '') + (seconds % 60 ? ' ' + (seconds % 60) + ' giây' : '');
}
function setClock() {
  if (!Number.isFinite(browserDeadline)) {
    $('clock').textContent = 'Đang chuẩn bị…';
    return;
  }
  const seconds = Math.max(0, Math.ceil((browserDeadline - Date.now()) / 1000));
  $('clock').textContent = clockText(seconds);
  if (!seconds && skill && !waitingForFirstPlayback) void submit();
}
function clockText(seconds) {
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}
const sectionNames = { listening: 'Listening', reading: 'Reading', writing: 'Writing' };
function sectionDisplay(value) { return sectionNames[value]; }
function mergeAttempt(next) {
  attempt = next;
  save({ attempt });
}
function watchGrading() {
  const status = attempt?.sections.writing?.result.status;
  if (!['queued', 'grading'].includes(status)) return;
  gradingTimer = setTimeout(async () => {
    try {
      const next = await json(address('/api/attempt'));
      if (next.id !== attempt.id) return;
      const updated = next.sections.writing.result.status !== attempt.sections.writing.result.status;
      mergeAttempt(next);
      if (updated) renderWritingResult(next.sections.writing);
    } catch { /* Giữ biên nhận và thử đọc điểm lại. */ }
    watchGrading();
  }, 15_000);
}
async function enter(next, { offline = false, firstListening = false } = {}) {
  stopTimers();
  lockPreview();
  notice();
  $('save').textContent = '';
  mergeAttempt(next);
  if (pending && ((pending.attemptId && pending.attemptId !== next.id) || next.sections[pending.section]?.receipt)) {
    pending = undefined;
    save({ pending: null });
  }
  if (next.phase === 'reading_ready') {
    skill = undefined;
    $('audio').pause();
    $('listening-receipt').textContent = 'Mã biên nhận Listening: ' + next.sections.listening.receipt.id;
    $('reading-time').textContent = readingTime(next.readingMs ?? 3600000);
    show('transition');
    return;
  }
  if (next.phase === 'writing_ready') {
    skill = undefined;
    $('reading-receipt').textContent = 'Reading đã được ghi nhận. Mã biên nhận: ' + next.sections.reading.receipt.id;
    const { durationMs, planningMs } = next.writingTiming ?? {};
    $('writing-time').textContent = next.writingTiming
      ? `Tổng thời gian ${readingTime(durationMs)}, gồm ${readingTime(planningMs)} lập dàn ý và ${readingTime(durationMs - planningMs)} viết bài.`
      : 'Phiên bản Writing của lượt này chưa sẵn sàng. Vui lòng thử lại sau.';
    $('begin-writing').disabled = !next.writingTiming;
    show('writing-transition');
    return;
  }
  if (next.phase === 'complete') {
    skill = undefined;
    $('audio').pause();
    renderResult(next);
    show('result');
    watchGrading();
    return;
  }
  const settingUp = next.phase === 'listening_setup';
  skill = settingUp ? 'listening' : next.phase;
  const state = next.sections[skill];
  expiresAt = state.deadline;
  browserDeadline = settingUp ? undefined : offline ? saved.browserDeadline : Date.now() + expiresAt - next.now;
  const local = saved.drafts?.[skill];
  const validLocal = local?.attemptId === attempt.id && local.revision >= state.revision;
  answers = validLocal ? { ...local.answers } : { ...state.answers };
  revision = Math.max(state.revision, validLocal ? local.revision : 0);
  if (offline) {
    if (!saved.parts || saved.parts.attemptId !== attempt.id || saved.parts.section !== skill) {
      throw new Error('Chưa có bản đề trên thiết bị. Kết nối lại để tiếp tục.');
    }
    parts = saved.parts;
  } else {
    const result = await json(address('/api/content'));
    parts = { ...result, attemptId: attempt.id };
  }
  if (skill === 'listening') await loadMap(settingUp);
  let sectionLocked = false;
  if (skill !== 'listening' && browserDeadline > Date.now()) {
    const ownerKey = skill + 'Owner';
    if (offline) sectionLocked = saved[ownerKey] !== attempt.id;
    else {
      try {
        await json('/api/' + skill + '/lease', { studentId: attempt.studentId, tabId });
        save({ [ownerKey]: attempt.id });
        leaseTimer = setInterval(renewLease, 8500);
      } catch (error) { sectionLocked = true; notice(error.message); }
    }
  }
  count = parts.count;
  const previousView = saved.view?.attemptId === attempt.id && saved.view?.skill === skill ? saved.view : null;
  partIndex = previousView?.partIndex ?? next.view ?? 0;
  current = previousView?.current ?? parts.parts?.[partIndex]?.groups[0]?.numbers[0] ?? 1;
  flags = new Set(previousView?.flags ?? []);
  save({ parts, browserDeadline });
  const writing = skill === 'writing';
  $('skill-name').textContent = writing ? 'Writing Task 1' :
    sectionDisplay(skill) + ' · ' + (skill === 'reading' ? parts.parts.length + ' passages · ' : '') + count + ' câu';
  $('submit').textContent = 'Nộp bài ' + sectionDisplay(skill);
  $('exam-steps').children[0].className = skill === 'listening' ? 'active' : 'done';
  $('exam-steps').children[1].className = skill === 'reading' ? 'active' : writing ? 'done' : '';
  $('exam-steps').classList.toggle('has-writing', !!next.writingVersion);
  $('writing-step').hidden = !next.writingVersion;
  $('writing-step').className = writing ? 'active' : '';
  $('result-step').textContent = (next.writingVersion ? '4' : '3') + '. Kết quả';
  applyScale(textScale);
  $('columns').classList.toggle('reading', skill === 'reading');
  $('columns').classList.toggle('writing', writing);
  $('passage').hidden = skill === 'listening';
  $('passage').setAttribute('aria-label', writing ? 'Đề Writing' : 'Đoạn đọc');
  $('questions').setAttribute('aria-label', writing ? 'Bài làm Writing' : 'Câu hỏi');
  $('writing-divider').hidden = !writing;
  $('open-notes').hidden = writing;
  $('answered-count').hidden = writing;
  $('navigation').hidden = writing;
  $('exam-volume-label').hidden = skill !== 'listening';
  $('resume-audio').hidden = true;
  show('exam');
  if (writing) renderWriting(previousView, offline);
  else render(previousView);
  readOnly(!!pending || settingUp || sectionLocked || (!settingUp && browserDeadline <= Date.now()));
  countdown = setInterval(setClock, 250);
  if (skill === 'listening' && (settingUp || browserDeadline > Date.now()) && !pending) {
    waitingForFirstPlayback = settingUp || firstListening;
    try {
      if (settingUp && offline) throw new Error('Kết nối lại để bắt đầu Listening.');
      await playListening(offline, settingUp || firstListening);
    } catch (error) {
      notice(error.message);
      $('resume-audio').hidden = false;
      waitingForFirstPlayback = settingUp && !localListeningStarted;
      if (error.status === 409) readOnly(true);
    }
  }
  setClock();
  if (pending && !offline) await retryPending();
  else if (!offline && revision > state.revision) void flushDraft();
}

function localView() {
  return { attemptId: attempt.id, skill, current, partIndex, flags: [...flags],
    scrollQuestions: $('questions').scrollTop, scrollPassage: $('passage').scrollTop };
}
function saveView() { if (skill) save({ view: localView() }); }
function writingWords() { return answers.essay?.trim().split(/\s+/).filter(Boolean).length ?? 0; }
function renderWriting(previous, offline) {
  const tab = node('button', 'Task 1', 'button');
  tab.type = 'button';
  tab.setAttribute('aria-pressed', 'true');
  tab.addEventListener('click', () => $('writing-essay').focus());
  $('part-navigation').replaceChildren(tab);
  const paneTitle = title => {
    const header = node('header', '', 'writing-pane-title');
    header.append(node('h2', title));
    return header;
  };
  const editor = (name, label, limit) => {
    const input = node('textarea');
    input.id = 'writing-' + name;
    input.lang = 'en';
    input.setAttribute('aria-label', label);
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('autocorrect', 'off');
    input.spellcheck = false;
    input.maxLength = limit;
    input.value = answers[name] ?? '';
    input.addEventListener('input', () => edit(name, input.value));
    return input;
  };
  const { paragraphs, figure } = parts.writing;
  const body = node('div', '', 'writing-prompt-body');
  const image = node('img');
  image.alt = figure.alt;
  const frame = node('figure');
  frame.append(image);
  const retry = node('button', 'Tải lại biểu đồ', 'button');
  retry.type = 'button';
  retry.hidden = true;
  const showFigure = async () => {
    try {
      image.src = await getWritingFigure(offline);
      retry.hidden = true;
    } catch { retry.hidden = false; }
  };
  retry.addEventListener('click', async () => {
    offline = false;
    await showFigure();
  });
  const outline = node('section', '', 'writing-outline');
  const outlineLabel = node('label', 'Dàn ý');
  outlineLabel.htmlFor = 'writing-outline';
  outline.append(outlineLabel, editor('outline', 'Dàn ý Writing Task 1', 3000));
  body.append(node('p', paragraphs[0]), node('p', paragraphs[1], 'writing-follow-up'),
    frame, retry, node('p', paragraphs[2], 'writing-minimum'), outline);
  $('passage').replaceChildren(paneTitle('Đề bài'), body);
  $('questions').replaceChildren(paneTitle('Bài làm của bạn'), editor('essay', 'Bài làm Writing Task 1', 12000),
    node('footer', writingWords() + ' từ', 'writing-word-count'));
  $('questions').scrollTop = previous?.scrollQuestions ?? 0;
  $('passage').scrollTop = previous?.scrollPassage ?? 0;
  setWritingSplit(saved.writingSplit ?? 50);
  void showFigure();
}
function render(previous = null) {
  const part = parts.parts[partIndex];
  if (!part) return;
  $('part-title').textContent = '';
  $('part-navigation').replaceChildren(...parts.parts.map((value, index) => {
    const first = value.groups[0].numbers[0];
    const last = value.groups.at(-1).numbers.at(-1);
    const label = (skill === 'reading' ? 'Passage ' : 'Part ') + (index + 1) + ' · Q' + first + '–' + last;
    const button = node('button', label, 'button');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(index === partIndex));
    button.addEventListener('click', () => go(first));
    return button;
  }));
  CSS.highlights?.delete('mock-highlight');
  renderPart({ part, questions: $('questions'), passage: $('passage'), state: { answers, studentId: attempt.studentId, mapUrl: questionMapUrl },
    onChange: edit, onFlag: toggleFlag, onFocus: number => { current = number; navigation(); } });
  $('questions').scrollTop = previous?.scrollQuestions ?? 0;
  $('passage').scrollTop = previous?.scrollPassage ?? 0;
  navigation();
  readOnly(controlsLocked || !!pending);
}
function navigation() {
  const buttons = [];
  for (let number = 1; number <= count; number++) {
    const button = node('button', String(number));
    button.type = 'button';
    button.classList.toggle('answered', Boolean(answers[number]?.trim()));
    button.classList.toggle('current', current === number);
    button.classList.toggle('flagged', flags.has(number));
    button.setAttribute('aria-label', 'Đến câu ' + number);
    button.addEventListener('click', () => go(number, button));
    buttons.push(button);
  }
  $('navigation').replaceChildren(...buttons);
  $('answered-count').textContent = Object.values(answers).filter(value => value.trim()).length + '/' + count + ' đã nhập';
  for (const flag of $('questions').querySelectorAll('[data-flag]')) {
    flag.setAttribute('aria-pressed', String(flags.has(Number(flag.dataset.flag))));
  }
}
function go(number) {
  const index = parts.parts.findIndex(part => part.groups.some(group => group.numbers.includes(number)));
  if (index < 0) return;
  current = number;
  if (partIndex !== index) { partIndex = index; render(); }
  else navigation();
  const marker = $('questions').querySelector('[data-question="' + number + '"]');
  marker?.scrollIntoView({ block: 'center' });
  const focus = marker?.closest('label, .question')?.querySelector('input, select');
  focus?.focus({ preventScroll: true });
  saveView();
}
function edit(number, value) {
  if (pending || controlsLocked) return;
  answers[number] = value;
  revision++;
  $('save').textContent = 'Đang lưu…';
  save({ drafts: { ...saved.drafts, [skill]: { attemptId: attempt.id, revision, answers } }, view: localView() });
  if (skill === 'writing') $('questions').querySelector('.writing-word-count').textContent = writingWords() + ' từ';
  else navigation();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushDraft, 550);
}
async function flushDraft() {
  if (!skill || pending || !revision || controlsLocked || attempt.phase === 'listening_setup') return;
  const expected = { studentId: attempt.studentId, section: skill, revision, answers: { ...answers }, view: partIndex, tabId };
  try {
    const state = await json('/api/draft', expected);
    if (skill !== expected.section || revision !== expected.revision) return;
    const savedSection = state.sections[skill];
    const same = key => String(savedSection.answers[key] ?? '') === String(expected.answers[key] ?? '');
    const keys = new Set([...Object.keys(savedSection.answers), ...Object.keys(expected.answers)]);
    $('save').textContent = savedSection.revision === revision && [...keys].every(same) ? 'Đã lưu' : 'Đã lưu trên thiết bị';
  } catch (error) {
    $('save').textContent = 'Đã lưu trên thiết bị';
    if (error.status === 409) { readOnly(true); notice(error.message); }
  }
}
function openMedia() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(storageKey, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('media');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function mediaStorage(id, value) {
  const database = await openMedia();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction('media', value ? 'readwrite' : 'readonly');
      const table = transaction.objectStore('media');
      const job = value ? table.put(value, id) : table.get(id);
      transaction.oncomplete = () => resolve(job.result);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally { database.close(); }
}
async function loadMap(required = false) {
  if (questionMapUrl) return;
  if (!parts.parts.some(part => part.groups.some(group => group.blocks.some(block => block.type === 'image')))) return;
  const key = 'map:' + attempt.id;
  let blob = await mediaStorage(key).catch(() => null);
  if (!blob) {
    try {
      blob = await (await api(address('/api/map'))).blob();
      await mediaStorage(key, blob);
    } catch {
      if (required) throw new Error('Chưa tải và lưu được bản đồ. Hãy thử tải lại trước khi bắt đầu Listening.');
      return;
    }
  }
  questionMapUrl = URL.createObjectURL(blob);
}
async function getWritingFigure(offline = false) {
  if (writingFigureUrl) return writingFigureUrl;
  const key = 'writing-figure:' + attempt.id + ':' + attempt.writingVersion;
  let blob = await mediaStorage(key).catch(() => null);
  if (!blob && !offline) {
    blob = await (await api(address('/api/writing-figure'))).blob();
    await mediaStorage(key, blob).catch(() => {});
  }
  if (!blob) throw new Error('Chưa tải được biểu đồ Writing. Vui lòng kết nối và thử lại.');
  writingFigureUrl ??= URL.createObjectURL(blob);
  return writingFigureUrl;
}

async function beginListeningClock() {
  if (attempt.phase !== 'listening_setup' || openingListening) return;
  if (!localListeningStarted) {
    localListeningStarted = Date.now();
    browserDeadline = localListeningStarted + audioDurationMs;
    save({ browserDeadline });
    waitingForFirstPlayback = false;
    readOnly(false);
    setClock();
  }
  openingListening = true;
  clearTimeout(openingRetry);
  try {
    let state;
    try { state = await json('/api/listening/start', { studentId: attempt.studentId, tabId }); }
    catch (error) {
      if (error.status === 409) throw error;
      state = await json(address('/api/attempt'));
    }
    if (state.phase !== 'listening') throw new Error('Máy chủ chưa xác nhận mốc bắt đầu.');
    mergeAttempt(state);
    browserDeadline = Math.min(browserDeadline, Date.now() + state.sections.listening.deadline - state.now);
    save({ browserDeadline });
    if (!controlsLocked) notice();
    setClock();
    void flushDraft();
  } catch (error) {
    if (error.status === 409) {
      $('audio').pause();
      readOnly(true);
      $('resume-audio').hidden = false;
      localListeningStarted = undefined;
      notice(error.message);
    } else {
      notice('Đang chờ xác nhận giờ bắt đầu. Đáp án vẫn lưu trên thiết bị.');
      if (navigator.onLine) openingRetry = setTimeout(beginListeningClock, 1500);
    }
  } finally { openingListening = false; }
}

// Keep a short local diagnostic trace without student details or answers.
function reportPreview(data){
  try{
    const key='mock-listening-playback-v1';
    const log=JSON.parse(sessionStorage.getItem(key)||'[]');
    sessionStorage.setItem(key,JSON.stringify([...log.slice(-15),{at:Date.now(),...data}]));
  }catch{}
}
async function playVerifiedStart(audio){
  const owner=attempt.id, url=examAudioUrl;
  const current=()=>attempt?.id===owner&&url===examAudioUrl&&skill==='listening'&&!pending;
  if(attempt.phase==='listening_setup'&&!localListeningStarted){
    await startOfficialAudio(audio,()=>audio.play(),current,reportPreview);
    if(!current()||audio.paused||audio.currentTime<=0)return false;
  }else await audio.play();
  if(!current())return false;
  await beginListeningClock();
  return true;
}
async function playListening(offline, fresh) {
  let media;
  if (offline) {
    media = await mediaStorage(attempt.id);
    if (!media) throw new Error('Audio chưa có trên thiết bị. Kết nối lại để tiếp tục.');
  } else {
    const access = await json('/api/audio-access', { studentId: attempt.studentId, tabId });
    audioDurationMs = access.durationMs;
    if (mediaPack?.id !== access.mediaId) {
      const cached = await mediaStorage(attempt.id).catch(() => null);
      mediaPack = cached?.id === access.mediaId
        ? { id: cached.id, bytes: cached.bytes }
        : { id: access.mediaId, bytes: access.download
          ? await downloadAudio(access.download)
          : new Uint8Array(await (await api(address('/api/audio-buffer'))).arrayBuffer()) };
    }
    const key = await crypto.subtle.importKey('raw', Uint8Array.from(atob(access.key), x => x.charCodeAt(0)), 'AES-GCM', false, ['decrypt']);
    media = { ...mediaPack, key, hash: access.hash, type: access.type };
    void mediaStorage(attempt.id, media).catch(() => {});
    clearInterval(leaseTimer);
    leaseTimer = setInterval(renewLease, 8500);
  }
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: media.bytes.slice(0, 12) }, media.key, media.bytes.slice(12));
  const hash = await audioHash(plain);
  if (hash !== media.hash) throw new Error('Audio chưa vượt qua kiểm tra. Hãy tải lại.');
  const audio = $('audio');
  if (examAudioUrl) URL.revokeObjectURL(examAudioUrl);
  examAudioUrl = URL.createObjectURL(new Blob([plain], { type: media.type }));
  audio.src = examAudioUrl;
  audio.volume = saved.volume ?? 1;
  const seek = () => {
    if (!fresh && attempt.phase === 'listening') audio.currentTime = Math.min(Math.max(0, audio.duration - 0.1),
      Math.max(0, (attempt.sections.listening.deadline - attempt.sections.listening.started - (browserDeadline - Date.now())) / 1000));
  };
  if (Number.isFinite(audio.duration)) seek();
  else audio.addEventListener('loadedmetadata', seek, { once: true });
  try {
    if(!await playVerifiedStart(audio))return false;
  } catch {
    $('resume-audio').hidden=false;
    notice('Âm thanh chưa chạy. Bấm Phát audio để tiếp tục.');
    return false;
  }
  waitingForFirstPlayback = false;
  return true;
}
async function renewLease() {
  if (!navigator.onLine || renewing || !skill || pending || browserDeadline <= Date.now()) return;
  const route = skill === 'listening' ? '/api/audio-access' : '/api/' + skill + '/lease';
  renewing = true;
  try { await json(route, { studentId: attempt.studentId, tabId, metadataOnly: true }); }
  catch (error) {
    if (error.status === 409) {
      $('audio').pause();
      readOnly(true);
      $('resume-audio').hidden = skill !== 'listening';
      notice(error.message);
    }
  } finally { renewing = false; }
}

async function submit() {
  if (submitting || !skill || attempt?.phase === 'listening_setup') return;
  if ($('confirm').open) $('confirm').close('cancel');
  if ($('notes').open) $('notes').close();
  if (!pending) {
    pending = { attemptId: attempt.id, studentId: attempt.studentId, section: skill, operation: crypto.randomUUID(), answers: { ...answers }, tabId };
    save({ pending });
  }
  await retryPending();
}
async function retryPending() {
  if (!pending || submitting || !skill) return;
  submitting = true;
  readOnly(true);
  $('save').textContent = 'Đang xác nhận bài nộp…';
  $('audio').pause();
  try {
    let next;
    try { next = await json('/api/submit', pending); }
    catch (error) {
      if (error.status && error.status < 500 && error.status !== 409) throw error;
      next = await json(address('/api/attempt'));
    }
    if (!next.sections[pending.section]?.receipt) {
      $('save').textContent = 'Chờ xác nhận';
      notice('Đang chờ máy chủ xác nhận. Gói nộp vẫn được giữ trên thiết bị.');
      clearTimeout(rollover);
      rollover = setTimeout(retryPending, 2100);
      return;
    }
    pending = undefined;
    save({ pending: null });
    await enter(next);
  } catch (error) {
    $('save').textContent = 'Chờ xác nhận';
    notice(navigator.onLine ? error.message : 'Mất kết nối. Gói nộp vẫn được giữ và sẽ gửi lại.');
    clearTimeout(rollover);
    rollover = setTimeout(retryPending, 2500);
  } finally { submitting = false; }
}

function confirmedSelection() {
  const { classId, studentId, confirmed } = saved.selection ?? {};
  return confirmed && classId === $('class').value && studentId === $('student').value;
}
function confirmIdentity() {
  ++preparation;
  lockPreview();
  notice();
  $('retry').hidden = true;
  const classOption = $('class').selectedOptions[0];
  const student = $('student').selectedOptions[0];
  save({ selection: { classId: classOption?.value ?? '' } });
  $('download').textContent = 'Chọn họ tên để tải audio.';
  if (!classOption?.value || !student?.value) return;
  $('identity-class').textContent = classOption.text;
  $('identity-student').textContent = student.text;
  const dialog = $('identity-confirm');
  dialog.returnValue = '';
  dialog.showModal();
}
$('class').addEventListener('change', () => { save({ selection: { classId: $('class').value } }); void loadStudents(); });
$('student').addEventListener('change', confirmIdentity);
$('identity-confirm').addEventListener('close', event => {
  if (event.target.returnValue === 'confirm') {
    save({ selection: { classId: $('class').value, studentId: $('student').value, confirmed: true } });
    void prepare();
  } else {
    $('student').value = '';
    $('student').focus();
  }
});
$('retry').addEventListener('click', prepare);
$('volume').addEventListener('input', event => setVolume(event.target.value));
$('exam-volume').addEventListener('input', event => setVolume(event.target.value));
$('preview-button').addEventListener('click', async () => {
  const audio = $('preview');
  if (!audio.paused) {
    audio.pause();
    $('preview-button').textContent = 'Nghe lại 30 giây đầu';
    return;
  }
  audio.currentTime = 0;
  try {
    const owner=previewUrl;
    if(!await playSample(audio,{
      current:()=>owner===previewUrl,requireMovement:true,
      report:data=>reportPreview({...data,startDisabled:$('start').disabled}),
      recover:reason=>retrySample(audio,$('preview-button'),$('preview-state'),reason)
    }))return;
    previewed = true;
    $('start').disabled = false;
    $('preview-button').textContent = 'Dừng nghe thử';
    $('preview-state').textContent = 'Đang nghe thử · tối đa 30 giây.';
  } catch {
    $('preview-state').textContent = 'Trình duyệt chưa cho phát. Hãy nhấn lại nút nghe thử.';
  }
});
$('preview').addEventListener('ended', () => {
  $('preview-button').textContent = 'Nghe lại 30 giây đầu';
  $('preview-state').textContent = 'Đã phát hết đoạn nghe thử.';
});
$('start').addEventListener('click', async () => {
  if (!previewed) return;
  cancelSample($('preview'));
  $('preview').pause();
  $('start').disabled = true;
  $('class').disabled = true;
  $('student').disabled = true;
  try {
    const state = await json('/api/start', { ticket, tabId });
    await enter(state, { firstListening: true });
  } catch (error) {
    notice(error.message);
    $('class').disabled = false;
    $('student').disabled = false;
    $('retry').hidden = false;
  }
});
$('begin-reading').addEventListener('click', async () => {
  $('begin-reading').disabled = true;
  try { await enter(await json('/api/reading/start', { studentId: attempt.studentId, tabId })); }
  catch (error) { notice(error.message); $('begin-reading').disabled = false; }
});
$('begin-writing').addEventListener('click', async () => {
  $('begin-writing').disabled = true;
  try {
    await getWritingFigure();
    await enter(await json('/api/writing/start', { studentId: attempt.studentId, tabId }));
  } catch (error) { notice(error.message); $('begin-writing').disabled = false; }
});
function setWritingSplit(value) {
  const split = Math.round(Math.max(28, Math.min(70, value)));
  $('columns').style.setProperty('--writing-split', split + '%');
  $('writing-divider').setAttribute('aria-valuenow', split);
}
$('writing-divider').addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  event.currentTarget.setPointerCapture(event.pointerId);
});
$('writing-divider').addEventListener('pointermove', event => {
  if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
  const { left, width } = $('columns').getBoundingClientRect();
  setWritingSplit(100 * (event.clientX - left) / width);
});
$('writing-divider').addEventListener('lostpointercapture', event => {
  save({ writingSplit: Number(event.currentTarget.getAttribute('aria-valuenow')) });
});
$('writing-divider').addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  setWritingSplit(Number(event.currentTarget.getAttribute('aria-valuenow')) + (event.key === 'ArrowLeft' ? -2 : 2));
  save({ writingSplit: Number(event.currentTarget.getAttribute('aria-valuenow')) });
});
$('resume-audio').addEventListener('click', async () => {
  try {
    if($('resume-audio').disabled)return;
    $('resume-audio').disabled=true;
    try{
      if (!$('audio').src || controlsLocked) {
        if(!await playListening(!navigator.onLine,attempt.phase==='listening_setup'))return;
      }else if(!await playVerifiedStart($('audio')))return;
    }finally{$('resume-audio').disabled=false;}
    waitingForFirstPlayback = false;
    $('resume-audio').hidden = $('audio').paused === false;
    if (!$('audio').paused && !pending) { readOnly(false); notice(); }
  } catch (error) { notice(error.message); }
});
$('audio').addEventListener('ended', () => { if (skill === 'listening') void submit(); });
$('submit').addEventListener('click', () => {
  const answered = Object.values(answers).filter(value => value.trim()).length;
  $('submit-description').textContent = skill === 'writing' ? 'Bạn đã viết ' + writingWords() + '/150 từ. Bạn có muốn nộp bài?' :
    'Bạn đã trả lời ' + answered + '/' + count + ' câu ' + sectionDisplay(skill) + '.';
  $('confirm').returnValue = '';
  $('confirm').showModal();
});
$('confirm').addEventListener('close', () => { if ($('confirm').returnValue === 'submit') void submit(); });
function toggleFlag(number) {
  if (controlsLocked) return;
  if (flags.has(number)) flags.delete(number); else flags.add(number);
  navigation();
  saveView();
}
function applyScale(value) {
  textScale = Math.max(85, Math.min(135, value));
  $('columns').style.setProperty('--exam-font-size', (textScale * 16 / 100) + 'px');
  $('text-scale').textContent = textScale + '%';
  save({ textScale });
}
$('smaller').addEventListener('click', () => applyScale(textScale - 5));
$('larger').addEventListener('click', () => applyScale(textScale + 5));
$('open-notes').addEventListener('click', () => {
  $('notes-field').value = saved.notes?.[attempt.id]?.[skill] ?? '';
  $('notes').showModal();
});
$('notes-field').addEventListener('input', () => {
  if (!skill) return;
  const notes = { ...saved.notes, [attempt.id]: { ...saved.notes?.[attempt.id], [skill]: $('notes-field').value } };
  save({ notes });
});
$('highlight').addEventListener('mousedown', event => event.preventDefault());
$('highlight').addEventListener('click', () => {
  const selected = getSelection();
  if (!selected?.rangeCount || selected.isCollapsed || !($('passage').contains(selected.anchorNode) || $('questions').contains(selected.anchorNode))) return;
  if (!CSS.highlights) return;
  const highlight = CSS.highlights.get('mock-highlight') ?? new Highlight();
  highlight.add(selected.getRangeAt(0).cloneRange());
  CSS.highlights.set('mock-highlight', highlight);
  selected.removeAllRanges();
});
$('questions').addEventListener('scrollend', saveView);
$('passage').addEventListener('scrollend', saveView);
window.addEventListener('pagehide', () => { if (skill) saveView(); });
window.addEventListener('online', () => {
  if (attempt?.phase === 'listening_setup' && localListeningStarted) void beginListeningClock();
  if (pending) void retryPending();
  else if (skill) void flushDraft();
});
window.addEventListener('offline', () => {
  if (skill) notice('Mất kết nối. Đáp án vẫn lưu trên thiết bị.');
});
$('cancel-recovery').addEventListener('click', () => $('recovery').close());
$('recovery-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.target.querySelector('button[type=submit], button:not([type])');
  button.disabled = true;
  try {
    const { token, attempt: recovered } = await json('/api/session/recover', { code: $('recovery-code').value.trim() });
    saveLearnerSession(token);
    pending = undefined;
    save({ pending: null });
    $('recovery').close();
    $('recovery-code').value = '';
    await enter(recovered);
  } catch (error) { $('recovery-status').textContent = error.message; }
  finally { button.disabled = false; }
});

async function boot() {
  if (navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent)) {
    show('device');
    return;
  }
  setVolume(saved.volume ?? 1);
  void navigator.serviceWorker?.register('./sw-preview-recovery-v3.js').catch(() => {});
  if (apiBase && location.hash === '#recover') {
    history.replaceState(history.state, '', location.pathname + location.search);
    $('recovery').showModal();
    await classes();
    return;
  }
  if (attempt?.studentId) {
    let active;
    try {
      active = await json(address('/api/attempt'));
    } catch (error) {
      if (!error.status && saved.parts?.attemptId === attempt.id) {
        await enter(attempt, { offline: true });
        return;
      }
      notice(error.message);
    }
    if (active) {
      try { await enter(active); }
      catch (error) {
        if (active.phase !== 'listening_setup') throw error;
        await classes();
        notice(error.message);
      }
      return;
    }
  }
  await classes();
}

boot().catch(error => notice(error.message));
