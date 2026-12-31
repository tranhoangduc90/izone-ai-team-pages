let resumeRevision=0;
import { focusSpeakingStart } from './journey-focus.js';
import {startSpeakingHomeworkJournal} from './journal/speaking-homework-journal.mjs?v=20261117-cloud-r1';
const speakingJournal=startSpeakingHomeworkJournal();
import {renderDocsProgress,docsProgressPending} from './docs-progress.js?v=20261105-docs-recovery1';
import { analysisStatus, analysisPending } from './analysis-status.js?v=20261020-doctor-snapshot-v1';
import { createSpeakingIdentity } from './speaking-identity.js?account=20261225&v=20261214-speaking-match&picker=20261217c&verifyBuild=3112c';
import { createSpeakingLivePoller as createPendingPoller } from './live-tracking.js?v=20261102-speaking1';
import { createAutoSubmit, submissionState } from './auto-submit.js?v=20261226-receipt-v3';
import { parseShareUrl } from './logic.mjs?chain=1';
import { resolveSpeakingCta } from './speaking-cta-code.js?v=20261207-l15';
import { freestyleInstructions } from './assignment-instructions.js';
import { lesson5Code, lesson5Parts } from './lesson-5-parts.js';
import { lesson6Code, lesson6Parts } from './lesson-6-parts.js';
import { lesson7Code, lesson7Parts } from './lesson-7-parts.js';
import { lesson8Code, lesson8Parts } from './lesson-8-parts.js';
import { lesson9Code, lesson9Parts } from './lesson-9-parts.js';
import { lesson10Code, lesson10Parts } from './lesson-10-parts.js';
import { lesson11Code, lesson11Parts } from './lesson-11-parts.js';
import { lesson15Code, lesson15Parts } from './lesson-15-parts.js';
import { lesson12Code, lesson12Parts } from './lesson-12-parts.js';
import { lesson13Code, lesson13Parts } from './lesson-13-parts.js';
import { lesson14Code, lesson14Parts } from './lesson-14-parts.js?v=20261026-lesson14';

const query = new URLSearchParams(location.search);
const independentRequested = document.body.dataset.speakingIntake === 'independent' || query.get('classroomHomework')==='1';
let independent = independentRequested;
const identityApi = independentRequested
  ? 'https://ducizone.ddns.net/mapping-api/api/speaking-homework-independent'
  : 'https://ducizone.ddns.net/mapping-api/api/speaking-homework';
let apiBase = identityApi;
const identityBase = 'https://ducizone.ddns.net/mapping-api';
const originalDocumentId = query.get('documentId') || '';
let documentId = '';
let workUnitId = '';
let classCode = '';
const lessonNumber = ['5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15'].includes(document.body.dataset.speakingLesson)
  ? Number(document.body.dataset.speakingLesson) : 4;
const expectedAssignmentCode = lessonNumber === 15 ? lesson15Code
  : lessonNumber === 14 ? lesson14Code
  : lessonNumber === 13 ? lesson13Code
  : lessonNumber === 12 ? lesson12Code
  : lessonNumber === 11 ? lesson11Code
  : lessonNumber === 10 ? lesson10Code
  : lessonNumber === 9 ? lesson9Code
  : lessonNumber === 8 ? lesson8Code
  : lessonNumber === 7 ? lesson7Code
  : lessonNumber === 6 ? lesson6Code
  : lessonNumber === 5 ? lesson5Code : '67-speaking-diem_giua';
const assignmentCode = query.get('assignmentCode') || expectedAssignmentCode;
const selectedCta = resolveSpeakingCta(location.search, lessonNumber);
const validPageCode = selectedCta.status === 'valid' && selectedCta.lesson === lessonNumber;
document.body.dataset.teacherCode = validPageCode ? assignmentCode : expectedAssignmentCode;
const classHint = query.get('class') || '';
const $ = id => document.getElementById(id);
const practiceSlots = validPageCode && assignmentCode === `${lesson13Code}-clone` ? [] : [1, 2];
// Chỉ các phần bổ trợ của bài đang mở mới có ô chọn trong trang.
const exercisePrefixes = [...practiceSlots.map(slot => `practice-${slot}`), 'extra'];
if (practiceSlots.length === 0) {
  $('doctor-section').hidden = true;
  $('completion-message').textContent = 'Biên nhận đã được lưu. Bạn có thể đóng trang và quay lại để xem bài.';
}
const parts = lessonNumber === 15 ? lesson15Parts : lessonNumber === 14 ? lesson14Parts : lessonNumber === 13 ? lesson13Parts : lessonNumber === 12 ? lesson12Parts : lessonNumber === 11 ? lesson11Parts : lessonNumber === 10 ? lesson10Parts : lessonNumber === 9 ? lesson9Parts : lessonNumber === 8 ? lesson8Parts : lessonNumber === 7 ? lesson7Parts : lessonNumber === 6 ? lesson6Parts : lessonNumber === 5 ? lesson5Parts : [
  { key: 'insert_middle', title: 'Chèn điểm giữa trong Speaking',
    url: 'https://ducizone.short.gy/chen_diem_giua_speak',
    lead: 'Luyện đủ ba giai đoạn trong một hội thoại.',
    steps: ['Xem chatbot giới thiệu cấu trúc Chèn điểm giữa.',
      'Luyện có hướng dẫn bằng cách nối dài câu có sẵn.',
      'Luyện tự do: tự tạo câu trả lời có dùng cấu trúc, rồi chia sẻ cả hội thoại.'] },
  { key: 'freestyle', title: 'Full câu Speaking · Freestyle',
    url: 'https://ducizone.short.gy/freestyle',
    lead: 'Luyện đủ ba câu Speaking, mỗi câu có góp ý và lượt nói lại.',
    steps: ['Yêu cầu ChatGPT hỏi một câu; nếu cần, hỏi thêm gợi ý ý tưởng hoặc từ vựng.',
      'Trả lời, đọc góp ý và phần sửa lỗi của ChatGPT.',
      'Nói lại toàn bộ câu trả lời sau góp ý. Làm tương tự với hai câu nữa.'] }
];
if (!practiceSlots.length) {
  $('progress-count').textContent = `Đã xác nhận 0/${parts.length} hội thoại`;
  $('progress-bar').setAttribute('aria-valuemax', String(parts.length));
}
const draftFields = new Set();
const editedDraftFields = new Set();
const state = {
  studentRef: '', accessToken: '', assignment: null, links: new Map(),
  practice: new Map(), doctor: null, doctorLoadFailed: false, localFeedback: new Map(),
  pending: new Set(), submitted: false, finishing: false,
  expanded: false, extraPending: false
};

async function post(path, body, timeout = 20_000) {
  const capture=speakingJournal.begin(path,body);let logResponse,logData,logError;
  const changeButton = $('change-student');
  state.requestCount = (state.requestCount || 0) + 1;
  changeButton.disabled = true;
  try {
  const response = logResponse = await fetch(`${apiBase}${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json',...capture?.headers },
    body: JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(timeout)
  });
  const data = logData = await response.json().catch(() => ({}));
  if (!response.ok || data.ok !== true) {
    const error = new Error(data.message || 'Hệ thống chưa xử lý được yêu cầu. Hãy thử lại.');
    error.code = data.error || `HTTP_${response.status}`;
    error.status = response.status;
    const retryAfter = response.headers.get('retry-after');
    error.retryAfterMs = retryAfter && /^\d+$/.test(retryAfter)
      ? Number(retryAfter) * 1000 : Math.max(0, Date.parse(retryAfter) - Date.now()) || 0;
    throw error;
  }
  return data;
  } catch(error) {logError=error;throw error;} finally {
    capture?.finish({response:logResponse,data:logData,error:logError});
    state.requestCount -= 1;
    changeButton.disabled = state.requestCount > 0 || state.finishing;
  }
}
function identity() { return { accessToken: state.accessToken, studentRef: state.studentRef }; }
const reviewRequestIds = new Map();
async function requestCheck(path, payload, saved, input) {
  const body = { ...identity(), ...payload };
  if (!independent || !saved?.id || saved.share_url !== payload.url
    || (payload.exerciseId && payload.exerciseId !== saved.exercise_id)) {
    const result = await post(path, body);
    delete input.dataset.shareEdited;
    return result;
  }
  const captureTime = Date.parse(saved.review_captured_at);
  const reviewAvailable = Number.isFinite(captureTime) && Date.now() < captureTime + 7 * 86_400_000;
  if (saved.retryable && reviewAvailable && input.dataset.shareEdited !== 'true') {
    const requestId = reviewRequestIds.get(saved.id) || crypto.randomUUID();
    reviewRequestIds.set(saved.id, requestId);
    try {
      const result = await post('/checks/retry', { ...identity(), linkId: saved.id, requestId });
      reviewRequestIds.delete(saved.id);
      return result;
    } catch (error) {
      if (error.code !== 'CHECK_REVIEW_SNAPSHOT_UNAVAILABLE') throw error;
      reviewRequestIds.delete(saved.id);
    }
  }
  const result = await post(path, { ...body, previousLinkId: saved.id });
  delete input.dataset.shareEdited;
  return result;
}
function draftKey() {
  const scope = validPageCode && assignmentCode !== expectedAssignmentCode ? assignmentCode : `lesson-${lessonNumber}`;
  return `speaking-homework:${scope}:${independent ? workUnitId : documentId}:${state.studentRef}`;
}
// Chỉ giữ ô rỗng khi người dùng đã sửa ô; nháp rỗng tự sinh vẫn nạp link máy chủ.
// Sau nộp, hiện lại link của biên nhận và khóa sửa như trước.
function hydrateField(input, savedValue) {
  if (state.submitted || !draftFields.has(input.id)) {
    if (state.submitted || !input.value) input.value = savedValue || '';
    draftFields.add(input.id);
  }
}
function saveDraft() {
  if (!state.studentRef) return true;
  const draft = Object.fromEntries(parts.map(part => [part.key, $(`${part.key}-link`).value]));
  for (const slot of practiceSlots) {
    draft[`practice_${slot}_exercise`] = $(`practice-${slot}-exercise`).value;
    draft[`practice_${slot}_link`] = $(`practice-${slot}-link`).value;
  }
  draft.extraExercise = $('extra-exercise').value;
  draft.extraLink = $('extra-link').value;
  draft.editedFields = [...editedDraftFields];
  try { localStorage.setItem(draftKey(), JSON.stringify(draft)); return true; }
  catch {
    $('draft-status').textContent = 'Thiết bị chưa lưu được link đang gõ. Hãy giữ link hoặc thử lưu lại trước khi đổi người học. Các link đã xác nhận vẫn được giữ trên máy chủ.';
    return false;
  }
}
function restoreDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey()) || '{}');
    // Nháp cũ không có dấu sửa: giữ nội dung đang nhập, cho ô trống nhận lại dữ liệu đã lưu.
    const edited = new Set(Array.isArray(draft.editedFields) ? draft.editedFields : []);
    const hasDraft = (key, id) => typeof draft[key] === 'string'
      && (draft[key].trim() !== '' || edited.has(id));
    for (const part of parts) if (hasDraft(part.key, `${part.key}-link`)) {
      const input = $(`${part.key}-link`);
      input.value = draft[part.key];
      draftFields.add(input.id);
      if (edited.has(input.id)) editedDraftFields.add(input.id);
    }
    for (const slot of practiceSlots) {
      if (hasDraft(`practice_${slot}_exercise`, `practice-${slot}-exercise`)) {
        const select = $(`practice-${slot}-exercise`);
        select.dataset.draft = draft[`practice_${slot}_exercise`];
        draftFields.add(select.id);
        if (edited.has(select.id)) editedDraftFields.add(select.id);
      }
      if (hasDraft(`practice_${slot}_link`, `practice-${slot}-link`)) {
        const input = $(`practice-${slot}-link`);
        input.value = draft[`practice_${slot}_link`];
        draftFields.add(input.id);
        if (edited.has(input.id)) editedDraftFields.add(input.id);
      }
    }
    if (typeof draft.extraExercise === 'string') $('extra-exercise').dataset.draft = draft.extraExercise;
    if (typeof draft.extraLink === 'string') $('extra-link').value = draft.extraLink;
  } catch { $('draft-status').textContent = 'Không khôi phục được link đang gõ; các link đã xác nhận vẫn ở trên máy chủ.'; }
}
function showResult(id, kind, title, message) {
  renderCheckResult($(id), kind, title, message);
}
function localError(id, input, title, message) {
  state.localFeedback.set(id, { value: input.value.trim(), title, message });
  showResult(id, 'blocked', title, message);
}
function currentPractice(slot) { return state.practice.get(slot); }
function practiceAccepted(slot) {
  const link = currentPractice(slot);
  return link?.status === 'accepted'
    && $(`practice-${slot}-link`).value.trim() === link.share_url
    && $(`practice-${slot}-exercise`).value === link.exercise_id;
}
function mainAccepted(part) {
  const link = state.links.get(part.key);
  return link?.check_status === 'accepted'
    && $(`${part.key}-link`).value.trim() === link.share_url;
}
function allAccepted() {
  return parts.every(mainAccepted) && practiceSlots.every(practiceAccepted);
}
function renderMain() {
  for (const part of parts) {
    const link = state.links.get(part.key);
    const input = $(`${part.key}-link`);
    const resultId = `${part.key}-result`;
    hydrateField(input, link?.share_url);
    const changed = link && input.value.trim() !== link.share_url;
    const local = state.localFeedback.get(resultId);
    if (local && input.value.trim() !== local.value) state.localFeedback.delete(resultId);
    input.disabled = state.submitted || state.finishing;
    updateCheckControl($(`${part.key}-confirm`), link, { changed, disabled: state.submitted || state.finishing || state.pending.has(part.key) });
    if (link?.check_status === 'accepted' && !changed) {
      showResult(resultId, 'pass', 'Đã xác nhận hội thoại',
        part.linkOnly ? 'Đã nhận link. Phần này không yêu cầu số lượng luyện tập.'
          : acceptanceMessage(link, `Đã xác nhận ${link.question_count} ${['object_intro', 'object_description'].includes(part.key) ? 'lượt luyện đầy đủ' : 'giai đoạn/câu luyện'} theo tiêu chuẩn của phần này.`, part.key));
    } else if (!changed && technicalCheckFeedback(link)) {
      const feedback = technicalCheckFeedback(link);
      showResult(resultId, feedback.kind, feedback.title, feedback.message);
    } else if (link?.check_status === 'pending' && !changed) {
      showResult(resultId, 'loading', 'Đang kiểm nội dung', 'Hệ thống đang đọc và phân tích hội thoại.');
    } else if (link?.check_status === 'rejected' && !changed) {
      showResult(resultId, 'blocked', 'Chưa nhận link',
        checkReason(link));
    } else if (state.localFeedback.has(resultId)) {
      const note = state.localFeedback.get(resultId);
      showResult(resultId, 'blocked', note.title, note.message);
    } else $(resultId).hidden = true;
    $(`${part.key}-status`).textContent = link?.check_status === 'accepted' && !changed
      ? 'Đạt yêu cầu' : !changed && technicalCheckFeedback(link) ? 'Chờ kiểm tra lại' : link?.check_status === 'pending' && !changed ? 'Đang kiểm tra' : 'Chưa kiểm tra';
  }
}
function doctorOptions() {
  const personal = [...(state.doctor?.allNeeded || []), ...(state.doctor?.practiced || [])]
    .map(item => ({ ...item, source: 'personal' }));
  const shared = (state.doctor?.sharedCatalog || [])
    .map(item => ({ ...item, source: 'shared' }));
  const all = [...personal, ...shared];
  return [...new Map(all.map(item => [item.exercise_id, item])).values()];
}
function updateExerciseLinks() {
  const choices = new Map(doctorOptions().map(item => [item.exercise_id, item]));
  for (const prefix of exercisePrefixes) {
    const link = $(`${prefix}-open`);
    const chosen = choices.get($(`${prefix}-exercise`).value);
    let url;
    try { url = new URL(chosen?.exercise_url || ''); } catch { url = null; }
    link.hidden = url?.protocol !== 'https:';
    if (!link.hidden) link.href = url.href;
    else link.removeAttribute('href');
  }
}
function renderDoctor() {
  if (!practiceSlots.length) return;
  const doctor = state.doctor;
  const unavailable = !doctor && state.doctorLoadFailed;
  $('retry-doctor-catalog').hidden = !unavailable;
  if (!doctor) {
    const message = unavailable ? 'Chưa tải được danh sách bài bổ trợ.' : 'Đang tải danh sách bài tập của bạn…';
    if ($('doctor-sync').textContent !== message) $('doctor-sync').textContent = message;
    const placeholder = unavailable ? 'Chưa tải được danh sách' : 'Đang tải danh sách…';
    for (const prefix of exercisePrefixes) {
      const id = `${prefix}-exercise`;
      const option = $(id).options[0];
      if (option?.value === '' && option.text !== placeholder) option.text = placeholder;
    }
    return;
  }
  const items = state.expanded ? doctor.allNeeded : doctor.needed;
  const list = $('doctor-list');
  const listSignature=JSON.stringify([state.studentRef,state.expanded,items.map(item=>[item.exercise_id,item.title,item.exercise_url,item.recommendation_count,item.practice_count]),doctor.neededCount]);
  const changedList=list.dataset.renderSignature!==listSignature;
  if(changedList){
  list.replaceChildren();
  if (!items.length) {
    const empty = document.createElement('li');
    empty.textContent = doctor.neededCount
      ? 'Danh sách đang được tải lại.' : 'Hiện chưa có bài cần luyện. Bác sĩ AI sẽ cập nhật khi bài Speaking được phân tích.';
    list.append(empty);
  }
  for (const item of items) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    try { const url = new URL(item.exercise_url); if (url.protocol === 'https:') a.href = url.href; }
    catch { /* Bài không có URL hợp lệ: giữ tên để học viên báo giảng viên. */ }
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = item.title;
    const count = document.createElement('small');
    count.textContent = `Đề xuất ${item.recommendation_count} lần · đã luyện ${item.practice_count} lần`;
    li.append(a, count);
    list.append(li);
  }
  list.dataset.renderSignature=listSignature;
  }
  $('doctor-expand').hidden = doctor.neededCount <= 5;
  $('doctor-expand').textContent = state.expanded ? 'Thu gọn còn 5 bài đầu'
    : `Xem tất cả ${doctor.neededCount} bài cần luyện`;
  $('doctor-sync').textContent = `Đang chờ luyện: ${doctor.neededCount} bài`;
  if (state.submitted) $('doctor-sync').textContent += ` · ${analysisStatus(state.doctorAnalysis).label}`;
  $('doctor-fallback').hidden = Number(doctor.personalCount) >= 2;
  const choices = doctorOptions();
  const optionsSignature=JSON.stringify([state.studentRef,choices.map(item=>[item.exercise_id,item.title,item.source,item.recommendation_count])]);
  for (const prefix of exercisePrefixes) {
    const select = $(`${prefix}-exercise`);
    const selected = select.value || select.dataset.draft || '';
    if(select.dataset.optionsSignature!==optionsSignature){
    select.replaceChildren(new Option('Chọn bài luyện tập', ''));
    for (const item of choices) {
      select.add(new Option(item.source === 'shared'
        ? `Kho bài chung · ${item.title}`
        : `${item.title} · đề xuất ${item.recommendation_count} lần`, item.exercise_id));
    }
    if (choices.some(item => item.exercise_id === selected)) select.value = selected;
    select.dataset.optionsSignature=optionsSignature;
    }
    select.dataset.draft = '';
  }
  for (const slot of practiceSlots) {
    const row = currentPractice(slot);
    const select = $(`practice-${slot}-exercise`);
    if (row && (state.submitted || !draftFields.has(select.id))
      && choices.some(item => item.exercise_id === row.exercise_id)) {
      select.value = row.exercise_id;
    }
    draftFields.add(select.id);
  }
  updateExerciseLinks();
}
const historyJump = document.createElement('button');
historyJump.type = 'button';
historyJump.id = 'extra-history-jump';
historyJump.className = 'text-button';
historyJump.style.minHeight = '44px';
historyJump.textContent = 'Xem lần luyện thêm gần nhất ↓';
historyJump.hidden = true;
if (practiceSlots.length) $('completion-message').after(historyJump);
historyJump.addEventListener('click', () => {
  const target = $('extra-history').lastElementChild;
  if (!target) return;
  target.tabIndex = -1;
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'center'});
});
function renderPractice() {
  if (!practiceSlots.length) return;
  for (const slot of practiceSlots) {
    const row = currentPractice(slot);
    const input = $(`practice-${slot}-link`);
    const select = $(`practice-${slot}-exercise`);
    const resultId = `practice-${slot}-result`;
    hydrateField(input, row?.share_url);
    // Danh sách Doctor tạm lỗi không làm mất lựa chọn đã được máy chủ công nhận.
    // Chỉ khôi phục ô chưa sửa; không thay nháp hoặc tự công nhận bài mới.
    if (!state.doctor && row?.status === 'accepted'
      && (state.submitted || !draftFields.has(select.id))) {
      if (![...select.options].some(option => option.value === row.exercise_id)) {
        select.add(new Option(row.exercise_title || `Bài bổ trợ ${slot} đã xác nhận`, row.exercise_id));
      }
      select.value = row.exercise_id;
      draftFields.add(select.id);
    }
    const changed = row && (input.value.trim() !== row.share_url
      || select.value !== row.exercise_id);
    input.disabled = state.submitted || state.finishing;
    select.disabled = state.submitted || state.finishing;
    updateCheckControl($(`practice-${slot}-confirm`), row, { changed, disabled: state.submitted || state.finishing || state.pending.has(`practice-${slot}`) });
    if (row && !changed) {
      if (row.status === 'accepted') {
        showResult(resultId, 'pass', 'Đã nhận bài bổ trợ',
          acceptanceMessage(row) + ' ' + analysisStatus(row.analysis_status).message);
      } else if (technicalCheckFeedback(row)) {
        const feedback = technicalCheckFeedback(row);
        showResult(resultId, feedback.kind, feedback.title, feedback.message);
      } else if (row.status === 'pending') {
        showResult(resultId, 'loading', 'Đang kiểm bài bổ trợ',
          'Hệ thống đang đọc hội thoại và bước áp dụng vào câu Speaking.');
      } else showResult(resultId, 'blocked', 'Chưa nhận bài bổ trợ',
        checkReason(row));
    } else if (state.localFeedback.has(resultId)) {
      const note = state.localFeedback.get(resultId);
      if (input.value.trim() === note.value) showResult(resultId, 'blocked', note.title, note.message);
      else { state.localFeedback.delete(resultId); $(resultId).hidden = true; }
    } else $(resultId).hidden = true;
  }
  $('extra-practice').hidden = !state.submitted;
  const extra = [...state.practice.values()].filter(row => Number(row.slot) >= 3)
    .sort((a, b) => Number(a.slot) - Number(b.slot));
  const history=$('extra-history');
  historyJump.hidden = !state.submitted || !extra.length;
  const historyNodes=new Map([...history.children].map(node=>[node.dataset.slot,node]));
  for (const [index,row] of extra.entries()) {
    const key=String(row.slot);
    const li=historyNodes.get(key)||document.createElement('li');
    li.dataset.slot=key;historyNodes.delete(key);
    const exercise = doctorOptions().find(item => item.exercise_id === row.exercise_id);
    const text = `${exercise?.title || 'Bài bổ trợ'} · ${row.status === 'accepted'
      ? analysisStatus(row.analysis_status).label
      : technicalCheckFeedback(row) ? 'Chờ kiểm tra lại' : row.status === 'pending' ? 'Đang kiểm' : 'Chưa đạt'}`;
    const info = row.status === 'accepted' ? analysisStatus(row.analysis_status) : null;
    const hint = !info ? '' : info.tone === 'warning'
      ? '. Không cần nộp lại. Khi cần hỗ trợ, gửi tên bài và mã biên nhận cho giảng viên.'
      : info.tone === 'pass' ? '. Bác sĩ AI đã cập nhật danh sách bài cần luyện.'
      : '. Bác sĩ AI đang xử lý. Bạn không cần nộp lại.';
    const details = text + hint;
    if (li.dataset.details !== details) {
      li.dataset.details = details;
      li.textContent = details;
    }
    if (info?.tone === 'pass' && !$('doctor-section').hidden && !li.querySelector('a')) {
      const link = document.createElement('a');
      link.href = '#doctor-section';
      link.textContent = 'Xem danh sách bài cần luyện';
      li.append(' ',link);
    }
    if(history.children[index]!==li)history.insertBefore(li,history.children[index]||null);
  }
  for(const node of historyNodes.values())node.remove();
  const currentExtra=extra.findLast(row=>row.share_url===$('extra-link').value.trim()&&row.exercise_id===$('extra-exercise').value);
  updateCheckControl($('extra-confirm'), currentExtra, { disabled: state.extraPending || extra.some(row => row.status === 'pending') });
  if(currentExtra?.status==='pending'){
    showResult('extra-result','loading','Đang kiểm bài luyện thêm','Hệ thống đang đọc lại hội thoại. Kết quả sẽ tự cập nhật.');
  }else if(technicalCheckFeedback(currentExtra)){
    const feedback=technicalCheckFeedback(currentExtra);
    showResult('extra-result',feedback.kind,feedback.title,feedback.message);
  }else if(currentExtra?.status==='rejected'){
    showResult('extra-result','blocked','Bài luyện cần bổ sung',checkReason(currentExtra));
  }
  if (currentExtra?.status === 'accepted') {
    $('extra-link').value = '';
    $('extra-link').dispatchEvent(new Event('extra-completed'));
    saveDraft();
    const analysis = analysisStatus(currentExtra.analysis_status);
    showResult('extra-result', analysis.tone, 'Đã nhận bài luyện thêm', analysis.message);
  }
}
function render() {
  renderMain();
  renderDoctor();
  renderPractice();
  const total = parts.length + practiceSlots.length;
  const count = state.submitted ? total
    : parts.filter(mainAccepted).length + practiceSlots.filter(practiceAccepted).length;
  $('progress-count').textContent = `Đã xác nhận ${count}/${total} hội thoại`;
  $('progress-bar').setAttribute('aria-valuemax', String(total));
  $('progress-bar').setAttribute('aria-valuenow', String(count));
  $('progress-fill').style.width = `${count / total * 100}%`;
  $('completion-card').hidden = !state.submitted;
  updateSubmitControl({ ready: allAccepted(), submitted: state.submitted, phase: state.submitPhase, error: state.submitError, onSubmit: () => autoSubmit.retry() });
}
function applySnapshot(data,doctor,{preserveDocs=false}={}) {
  speakingJournal.observe({open:data});
  if (state.progressWarning && $('draft-status').textContent === state.progressWarning) $('draft-status').textContent = '';
  state.progressWarning = '';
  state.links = new Map((data.links || []).map(link => [link.part, link]));
  state.practice = new Map((data.practiceLinks || []).map(link => [Number(link.slot), link]));
  if (doctor) {
    state.doctor = doctor;
    state.doctorLoadFailed = false;
  }
  if(!preserveDocs&&poller.acceptDocs(data.docsProgress||null,data.documentId||data.assignment?.documentId||documentId||null)){
    state.docsProgress=data.docsProgress||null;renderDocsProgress(state.docsProgress);
  }
  state.doctorAnalysis = (data.processing?.analyze_homework || data.processing?.doctor_analyze)?.status;
  const result = submissionState(data);
  state.draftConfirmed = result === 'draft';
  state.submitted = state.submitted || result === 'submitted';
  if (independent && result === 'submitted' && !documentId) $('completion-message').textContent = `Biên nhận ${data.receipt.id} đã được lưu. Bạn có thể đóng trang và quay lại để xem bài${practiceSlots.length ? ' hoặc luyện thêm' : ''}.`;
  render();
  poller.settled();
  autoSubmit.consider();
}
async function refresh() {
  if (!state.accessToken) return;
  const token = state.accessToken;
  const revision = state.refreshRevision = (state.refreshRevision || 0) + 1;
  const [snapshot, catalog] = await Promise.allSettled([
    post('/open', identity()), practiceSlots.length ? post('/doctor/list', identity()) : null
  ]);
  if (token !== state.accessToken || revision !== state.refreshRevision) return false;
  state.doctorLoadFailed = catalog.status === 'rejected';
  if (snapshot.status === 'rejected') {
    state.doctorLoadFailed = true;
    renderDoctor();
    throw snapshot.reason;
  }
  applySnapshot(snapshot.value, catalog.value);
  poller.observed(snapshot.value);
  return state.draftConfirmed;
}
// Nhận kết quả đủ phần của đúng phiên; khóa sửa trong lúc gửi/đọc lại biên nhận.
// Dữ liệu lỗi mạng vẫn được giữ, nút thử lại dùng cùng bộ chống gửi đôi.
const autoSubmit = createAutoSubmit({
  key: () => state.accessToken && JSON.stringify([state.accessToken,
    ...parts.map(part => $(`${part.key}-link`).value.trim()),
    ...practiceSlots.flatMap(slot => [$(`practice-${slot}-link`).value.trim(), $(`practice-${slot}-exercise`).value])]),
  ready: allAccepted,
  canSend: () => state.draftConfirmed === true,
  submitted: () => state.submitted,
  busy: () => state.pending.size > 0 || state.requestCount > 0,
  send: () => post('/finish', identity(), 30_000),
  readBack: refresh,
  onSubmitted() {
    state.submitted = true;
    state.doctorAnalysis ||= 'pending';
    poller.settled();
    state.finishing = false;
    $('change-student').disabled = state.requestCount > 0;
    render();
    $('completion-card').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' });
  },
  onState(phase, error) {
    state.submitPhase = phase;
    state.submitError = phase === 'failed' ? error?.message || '' : '';
    state.finishing = ['sending', 'verifying'].includes(phase);
    $('change-student').disabled = state.finishing || state.requestCount > 0;
    render();
  },
});
for (const [index, part] of parts.entries()) {
  const section = document.createElement('section');
  section.className = 'task-card';
  section.id = `${part.key}-card`;
  section.innerHTML = `<div class="task-header"><div class="task-number">0${index + 1}</div><div><span class="section-kicker">PHẦN ${index + 1}</span><h2>${part.title}</h2></div><span class="task-status" id="${part.key}-status">Chưa kiểm tra</span></div><div class="task-body"><div class="instructions"><p class="instruction-lead">${part.lead}</p><ol>${part.steps.map(step => `<li>${step}</li>`).join('')}</ol></div><div class="submission-panel">${index === 0 ? '<button id="open-share-guide" class="button button-outline guide-button" type="button">Xem hướng dẫn lấy link có hình minh họa ?</button>' : ''}<a class="button button-primary practice-button" href="${part.url}" target="_blank" rel="noopener noreferrer">Mở bài luyện ${part.title} ↗</a><label for="${part.key}-link">Link ChatGPT Share của phần này</label><input id="${part.key}-link" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://chatgpt.com/share/..."><p class="field-hint">Dán link chia sẻ toàn bộ hội thoại, rồi bấm Xác nhận.</p><button id="${part.key}-confirm" class="button button-primary confirm-button" type="button">Xác nhận link ${part.title} →</button><div id="${part.key}-result" class="check-result" role="status" aria-live="polite" hidden></div></div></div>`;
  $('parts').append(section);
}
for (const slot of practiceSlots) {
  const section = document.createElement('section');
  section.className = 'practice-slot';
  section.innerHTML = `<h4>Bài bổ trợ ${slot}</h4><label for="practice-${slot}-exercise">Chọn bài tập</label><select id="practice-${slot}-exercise"><option value="">Đang tải danh sách…</option></select><a id="practice-${slot}-open" class="text-button" target="_blank" rel="noopener noreferrer" hidden>Mở bài đã chọn ↗</a><label for="practice-${slot}-link">Link ChatGPT Share của bài này</label><input id="practice-${slot}-link" type="url" inputmode="url" autocomplete="off" placeholder="https://chatgpt.com/share/..."><button id="practice-${slot}-confirm" class="button button-primary" type="button">Xác nhận bài bổ trợ ${slot} →</button><div id="practice-${slot}-result" class="check-result" role="status" aria-live="polite" hidden></div>`;
  $('practice-slots').append(section);
}
const retryDoctorCatalog = document.createElement('button');
retryDoctorCatalog.id = 'retry-doctor-catalog';
retryDoctorCatalog.className = 'button button-outline';
retryDoctorCatalog.type = 'button';
retryDoctorCatalog.textContent = 'Tải lại danh sách bài bổ trợ';
retryDoctorCatalog.hidden = true;
$('practice-slots').before(retryDoctorCatalog);
retryDoctorCatalog.addEventListener('click', async () => {
  retryDoctorCatalog.disabled = true;
  try { await refresh(); }
  catch { poller.retry(); }
  finally { retryDoctorCatalog.disabled = false; }
});
const guide = $('share-guide-dialog');
$('open-share-guide').addEventListener('click', () => guide.showModal());
$('close-share-guide-x').addEventListener('click', () => guide.close());
$('close-share-guide').addEventListener('click', () => guide.close());
guide.addEventListener('click', event => {
  if (event.target !== guide) return;
  const rect = guide.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right
    || event.clientY < rect.top || event.clientY > rect.bottom) guide.close();
});
for (const part of parts) {
  $(`${part.key}-link`).addEventListener('input', event => {
    // Đánh dấu thao tác nhập/xóa thật trước khi lưu và cập nhật tiến độ.
    event.target.dataset.shareEdited = 'true';
    draftFields.add(event.target.id); editedDraftFields.add(event.target.id);
    saveDraft(); render(); autoSubmit.consider();
  });
  $(`${part.key}-confirm`).addEventListener('click', async () => {
    if (!state.accessToken || state.pending.has(part.key) || state.submitted) return;
    const input = $(`${part.key}-link`);
    const parsed = parseShareUrl(input.value);
    if (!parsed.ok) { localError(`${part.key}-result`, input, 'Link chưa đúng', parsed.reason); return; }
    input.value = parsed.url;
    const others = [
      ...parts.filter(item => item.key !== part.key).map(item => $(`${item.key}-link`).value),
      ...practiceSlots.map(slot => $(`practice-${slot}-link`).value)
    ];
    if (others.some(url => parseShareUrl(url).url === parsed.url)) {
      localError(`${part.key}-result`, input, 'Trùng hội thoại', 'Mỗi phần cần một hội thoại riêng.');
      return;
    }
    state.localFeedback.delete(`${part.key}-result`);
    state.pending.add(part.key);
    showResult(`${part.key}-result`, 'loading', 'Đang nhận link', part.linkOnly
      ? 'Hệ thống đang lưu link; phần này không kiểm số lượng luyện tập.' : 'Hệ thống đang đọc hội thoại.');
    try {
      poller.expect();
      await requestCheck('/checks/request', { part: part.key, url: parsed.url }, state.links.get(part.key), input);
      saveDraft(); await refresh();
    } catch (error) { localError(`${part.key}-result`, input, 'Chưa nhận link', error.message); }
    finally { poller.update(); state.pending.delete(part.key); render(); autoSubmit.consider(); }
  });
}
for (const slot of practiceSlots) {
  const input = $(`practice-${slot}-link`);
  const select = $(`practice-${slot}-exercise`);
  input.addEventListener('input', () => {
    input.dataset.shareEdited = 'true';
    draftFields.add(input.id); editedDraftFields.add(input.id);
    saveDraft(); render(); autoSubmit.consider();
  });
  select.addEventListener('change', () => {
    draftFields.add(select.id); editedDraftFields.add(select.id);
    saveDraft(); updateExerciseLinks(); render(); autoSubmit.consider();
  });
  $(`practice-${slot}-confirm`).addEventListener('click', async () => {
    if (!state.accessToken || state.submitted || state.pending.has(`practice-${slot}`)) return;
    if (!select.value) { showResult(`practice-${slot}-result`, 'blocked', 'Chưa chọn bài', 'Hãy chọn một bài trong danh sách cá nhân hoặc Kho bài chung.'); return; }
    if (practiceSlots.some(other => other !== slot
      && $(`practice-${other}-exercise`).value === select.value)) {
      showResult(`practice-${slot}-result`, 'blocked', 'Trùng bài tập', 'Hai bài bổ trợ bắt buộc cần khác nhau.');
      return;
    }
    const parsed = parseShareUrl(input.value);
    if (!parsed.ok) { localError(`practice-${slot}-result`, input, 'Link chưa đúng', parsed.reason); return; }
    input.value = parsed.url;
    const others = [...parts.map(part => $(`${part.key}-link`).value),
      $(`practice-${slot === 1 ? 2 : 1}-link`).value];
    if (others.some(url => parseShareUrl(url).url === parsed.url)) {
      localError(`practice-${slot}-result`, input, 'Trùng hội thoại', 'Mỗi bài cần hội thoại riêng.');
      return;
    }
    state.pending.add(`practice-${slot}`);
    showResult(`practice-${slot}-result`, 'loading', 'Đang nhận bài', 'Hệ thống đang kiểm bài bổ trợ.');
    try {
      poller.expect();
      await requestCheck('/doctor/practice/request', { slot, exerciseId: select.value, url: parsed.url }, currentPractice(slot), input);
      saveDraft(); await refresh();
    } catch (error) { localError(`practice-${slot}-result`, input, 'Chưa nhận bài', error.message); }
    finally { state.pending.delete(`practice-${slot}`); render(); autoSubmit.consider(); }
  });
}
$('doctor-expand').addEventListener('click', () => { state.expanded = !state.expanded; renderDoctor(); });
$('extra-exercise').addEventListener('change', () => { saveDraft(); updateExerciseLinks(); });
$('extra-link').addEventListener('input', event => { event.target.dataset.shareEdited = 'true'; saveDraft(); });
$('extra-confirm').addEventListener('click', async () => {
  if (!practiceSlots.length || !state.submitted || state.extraPending) return;
  const input = $('extra-link');
  const parsed = parseShareUrl(input.value);
  if (!parsed.ok) { localError('extra-result', input, 'Link chưa đúng', parsed.reason); return; }
  input.value = parsed.url;
  if (!$('extra-exercise').value) {
    showResult('extra-result', 'blocked', 'Chưa chọn bài', 'Hãy chọn bài muốn luyện thêm.');
    return;
  }
  state.extraPending = true;
  showResult('extra-result', 'loading', 'Đang nhận bài luyện thêm', 'Hệ thống đang lưu lượt mới.');
  try {
    poller.expect();
    const extraExercise = $('extra-exercise').value;
    const saved = [...state.practice.values()].findLast(row => row.slot >= 3
      && row.share_url === parsed.url && row.exercise_id === extraExercise);
    await requestCheck('/doctor/practice/extra/request', { exerciseId: extraExercise, url: parsed.url }, saved, input);
    saveDraft(); await refresh();
  } catch (error) { localError('extra-result', input, 'Chưa nhận bài', error.message); }
  finally { state.extraPending = false; render(); }
});
// Chỉ tự tải khi máy chủ đang kiểm/phân tích; lỗi mạng tăng thời gian chờ.
const poller = createPendingPoller({
  fetcher:speakingJournal.fetch,
  refresh,
  getContext:()=>({base:apiBase,identity:identity(),unitId:workUnitId||null,documentId}),
  readEpoch:()=>state.refreshRevision||0,isBusy:()=>Boolean(state.requestCount)||state.finishing,
  onView:view=>applySnapshot(view.open,view.doctor,{preserveDocs:true}),
  onDocs:value=>{speakingJournal.observe({unitId:value.unitId,docs:value.docsProgress});state.docsProgress=value.docsProgress;renderDocsProgress(state.docsProgress);},
  hasSession: () => Boolean(state.accessToken),
  isPending: () => docsProgressPending(state.docsProgress) || (state.submitted && analysisPending(state.doctorAnalysis))
    || [...state.links.values()].some(link => link.check_status === 'pending' || analysisPending(link.analysis_status))
    || [...state.practice.values()].some(link => link.status === 'pending' || analysisPending(link.analysis_status)),
  onError: error => { speakingJournal.observe({unitId:workUnitId,error});$('draft-status').textContent = state.progressWarning = 'Tạm mất kết nối; các link đã gửi vẫn được giữ. Trang sẽ tự thử lại.'; },
});

// Nhận lớp/tên đã xác nhận và phiên máy chủ; giữ đích Docs trong suốt lượt làm.
const defaultReceiptMessage = $('completion-message').textContent;
const identityController = createSpeakingIdentity({
  sharedIdentityEnabled: true,
  apiBase: identityApi, identityBase, assignmentCode, lessonNumber, originalDocumentId, classHint, allowWebReceipt: independentRequested,
  validateAssignment: assignment => (assignmentCode === expectedAssignmentCode || validPageCode)
    && assignment.parts?.length === parts.length && parts.every((part,index) => assignment.parts[index]?.part_key === part.key)
    && (lessonNumber !== 5 || (Number(assignment.parts[0].min_questions) === 3 && Number(assignment.parts[1].min_questions) === 1))
    && (lessonNumber !== 6 || assignment.parts.every((part, index) => Number(part.min_questions) === [0, 2, 1][index]))
    && (lessonNumber !== 7 || Number(assignment.parts[0].min_questions) === 4)
    && (lessonNumber !== 8 || assignment.parts.every((part, index) => Number(part.min_questions) === [6, 6, 1][index]))
    && (lessonNumber !== 9 || Number(assignment.parts[0].min_questions) === 1)
    && (lessonNumber !== 10 || assignment.parts.every(part => Number(part.min_questions) === 1))
    && Number(assignment.requiredPracticeCount) === practiceSlots.length && assignment.doctorEnabled === true,
  async onOpened(context) {
    poller.stop();
    independent = Boolean(context.session.workUnitId);
    apiBase = context.session.intakeMode === 'legacy' ? 'https://ducizone.ddns.net/mapping-api/api/speaking-homework' : identityApi;
    workUnitId = context.session.workUnitId || '';
    if (state.accessToken !== context.session.accessToken) state.finishing = false;
    state.studentRef = context.studentRef;
    if(state.accessToken!==context.session.accessToken)resetResume();
    state.draftConfirmed = false;
    state.accessToken = context.session.accessToken;
    try{speakingJournal.opened({apiBase,identity:identity(),unitId:workUnitId,independent:independent&&context.session.intakeMode!=='legacy'});}catch{}
    state.assignment = context.assignment;
    // Dùng ngưỡng của bài đang mở, không áp yêu cầu IC2304 cho lớp khác.
    if (parts.some(part => part.key === 'freestyle')) {
      const instructions = freestyleInstructions(context.assignment);
      $('freestyle-card').querySelector('.instruction-lead').textContent = instructions.lead;
      $('freestyle-card').querySelectorAll('.instructions li')[2].textContent = instructions.repeat;
    }
    documentId = context.documentId;
    workUnitId = context.session.workUnitId || '';
    classCode = context.classCode;
    restoreDraft();
    $('return-homework').hidden = !documentId;
    if (documentId) $('return-homework').href = `https://docs.google.com/document/d/${encodeURIComponent(documentId)}/edit?tab=${encodeURIComponent(context.tabId || 't.0')}`;
    if (independent && !documentId) $('completion-message').textContent = `Biên nhận đã được lưu. Bạn có thể đóng trang và quay lại để xem bài${practiceSlots.length ? ' hoặc luyện thêm' : ''}.`;
    try { await refresh(); }
    catch (error) {
      $('draft-status').textContent = state.progressWarning = `Đã mở phiên, nhưng chưa tải được tiến trình: ${error.message} Trang sẽ tự thử lại.`;
      poller.retry();
    }
    window.dispatchEvent(new Event('draft-open'));
    focusSpeakingStart(state.submitted);
  },
  onReset() {
    // Chưa giữ được nháp thì giữ nguyên người và nội dung đang gõ; không chuyển sang màn chọn người.
    if (saveDraft() === false) return false;
    speakingJournal.reset();
    autoSubmit.reset();
    poller.stop();
    resetResume();state.studentRef = ''; state.accessToken = '';
    reviewRequestIds.clear();
    state.links.clear(); state.practice.clear(); state.doctor = null; state.submitted = false;
    state.doctorLoadFailed = false;
    state.expanded = false;
    $('doctor-list').replaceChildren();
    delete $('doctor-list').dataset.renderSignature;
    $('doctor-expand').hidden = true;
    $('doctor-fallback').hidden = true;
    state.localFeedback.clear();
    editedDraftFields.clear();
    for (const part of parts) $(`${part.key}-link`).value = '';
    for (const slot of practiceSlots) {
      $(`practice-${slot}-link`).value = '';
    }
    for (const prefix of exercisePrefixes) {
      const id = `${prefix}-exercise`;
      const select = $(id);
      select.replaceChildren(new Option('Đang tải danh sách…', ''));
      delete select.dataset.optionsSignature;
      delete select.dataset.draft;
    }
    renderDoctor();
    updateExerciseLinks();
    $('extra-link').value = '';
    state.pending.clear(); state.finishing = false;
    if ('extraPending' in state) state.extraPending = false;
    documentId = ''; workUnitId = ''; classCode = '';state.docsProgress=null;renderDocsProgress(null);
    $('draft-status').textContent = '';
    // A new learner may open while the first progress read is unavailable.
    state.submitPhase = ''; state.submitError = ''; state.doctorAnalysis = null;
    $('return-homework').removeAttribute('href');
    historyJump.hidden = true;
    $('completion-message').textContent = defaultReceiptMessage;
    $('extra-result').hidden = true;
    render();
    // Rendering the empty state also marks inputs as hydrated. Let the new owner's first read fill them.
    draftFields.clear();
    state.progressWarning = '';
    $('progress-count').textContent = 'Đang tải tiến trình…';
    $('progress-bar').removeAttribute('aria-valuenow');
  },
});
window.addEventListener('beforeunload', event => {
  if (!state.studentRef || state.submitted) return;
  saveDraft(); event.preventDefault(); event.returnValue = '';
});
identityController.start();
import { acceptanceMessage, checkReason, updateSubmitControl, technicalCheckFeedback, renderCheckResult, updateCheckControl } from './check-feedback.js?chain=1&v=20261208-share-context-r1&gradeProgress=1&attachmentTitle=20261210';

function resetResume(){
  resumeRevision++;
  window.dispatchEvent(new Event('speaking-session-change'));
}
export function version(){return resumeRevision;}
export function prepare(url){return post('/resume',{...identity(),url},120000);}

export function drafts(body){return post('/drafts',{...identity(),...body},20000);}
