import { matchesTask1Manifest } from './task1-ui-routing.js?identity=2612a&v=20261025-rollout1';
import { createApi } from "./task1-ui-api.js?v=20260911-load-guard-v1&startup=20261026-v2&roster=20261115-v1";
import { clearLegacySwInvitation } from "../../shared/sw-class-roster.mjs?v=20261115-v1";
import { installStudentMemory } from "./shared-student-memory-ui.js?v=20261115-v1";
import { SECTION_KEYS, canUnlockDraft2, claimSectionSubmission, createRequestId, draftPrerequisitesPassed, gradingFailureMessage, hasMeaningfulText, isConflict, normalizeProgress, pollingDelayWithJitter, randomDelay, rebaseLocalProgress, retryDelay, safeHttpUrl, safeLmsUrl, sectionSubmitLabel, terminalResult, wordCount } from "./core.js?v=20260921-draft-result-v1";
import { getDraft, getLatestDraft, putDraft } from "./idb.js";
import { appendInlineMarkdown, appendMarkdown } from "./markdown.js?v=20260818-numbering-v3";
import { renderStudentFieldComments, captureStudentReplies, restoreStudentReplies, deferReplyPaint } from "./teacher-comments-ui.js?read=2512a&v=20261024-master170-thread2";
import { renderLmsDraftResult } from "./lms-draft-result.js?v=20260818-numbering-v3";
import { createVocabularySection, manifestVocabularyRows } from "./vocabulary-ui.js?v=20260818-vocabulary-scroll";

import { installTask1Entry, decorateStudent, preserveView, renderTimeline, decorateTask } from "./task1-ui.js?read=2612b&v=20261025-rollout1&reading=20261027-v1";
const $ = (id) => document.getElementById(id);
const SECTION_INFO = {
  overview: { title: "Overview", kicker: "Phần 1", fields: [{ key: "overview", label: "Overview", placeholder: "Nêu những đặc điểm nổi bật nhất của biểu đồ…" }] },
  outline: { title: "Outline", kicker: "Phần 2", fields: [{ key: "body1", label: "Body 1", placeholder: "Nhóm số liệu thứ nhất…" }, { key: "body2", label: "Body 2", placeholder: "Nhóm số liệu thứ hai…" }] },
  draft: { title: "Draft 1 → Draft 2", kicker: "Phần 3", fields: [{ key: "draft1", label: "Draft 1", placeholder: "Viết liên tục phần Overview và Body 1…" }, { key: "draft2", label: "Draft 2", placeholder: "Sửa bản sao Draft 1 thành tiếng Anh hoàn chỉnh…" }] },
};
import {markReadingRegion,updateReadingRoot} from './task1-ui-reading.js?v=20261027-reading-v1';
const app = { manifest: null, activitySlug: null, api: null, roster: null, identity: null, sessionRef: null, state: null, dirty: false, idbTimer: null, saveTimer: null, saveRetryCount: 0, pollTimer: null, heartbeatTimer: null, pendingAttempts: new Map(), submittingSections: new Set(), conflict: false, conflictServer: null, teacherComments: [], teacherCommentsEtag: null, teacherCommentTimer: null, draftResult: { key: null, status: "idle", data: null, pageIndex: 0 } };

function setSaveState(text) { $("save-state").textContent = text; }
function showNotice(text = "") { const node = $("network-notice"); node.hidden = !text; node.textContent = text; }
function keyForDraft() { return `${app.activitySlug}:${app.identity?.classRef || ""}:${app.identity?.studentRef || ""}`; }
function statusLabel(state) { return ({ draft: "Chưa gửi", queued: "Đang chấm", technical_error: "Lỗi chấm — thử lại", revision: "Cần sửa", passed: "Đã đạt" })[state] || "Chưa gửi"; }
function sectionText(section) { return SECTION_INFO[section].fields.map(({ key }) => app.state.texts[key]).join("\n").trim(); }
function sectionContent(section) { return Object.fromEntries(SECTION_INFO[section].fields.map(({ key }) => [key, app.state.texts[key]])); }
function activeAttempts() { return [...app.pendingAttempts.values()]; }
function serverUpdatedAt() { return app.state?.updatedAt ? Date.parse(app.state.updatedAt) : 0; }

async function loadManifest() {
  const slug = new URLSearchParams(location.search).get("task") || "sample-task";
  const version = new URLSearchParams(location.search).get("version");
  const manifestPath = version
    ? `./manifests/${encodeURIComponent(slug)}/${encodeURIComponent(version)}.json`
    : `./manifests/${encodeURIComponent(slug)}.json`;
  const [response, configResponse] = await Promise.all([
    fetch(manifestPath + '?ui=20261025-rollout2', { cache: 'no-cache' }),
    fetch("./config.json", { cache: "no-store" }).catch(() => null),
  ]);
  if (!response.ok) throw new Error("Không tìm thấy cấu hình bài luyện.");
  const manifest = await response.json();
  if (!matchesTask1Manifest(manifest, slug)) throw new Error("Không tìm thấy cấu hình bài luyện.");
  app.manifest = manifest;
  app.activitySlug = app.manifest.activity?.slug || app.manifest.slug;
  if (!app.activitySlug) throw new Error("Cấu hình bài luyện thiếu mã hoạt động.");
  const publicConfig = configResponse?.ok ? await configResponse.json() : {};
  app.studentMemoryConfig = publicConfig.studentMemory;
  if (publicConfig.socraticTask1Slugs?.includes(app.activitySlug)) app.manifest.feedbackMode = "socratic-v2";
  app.apiBase = publicConfig.apiBase || app.manifest.apiBase || "";
  app.api = createApi(app.apiBase, { classRoster: true });
  const title = app.manifest.activity?.title || app.manifest.title || "Bài luyện Writing Task 1";
  $("task-summary").textContent = title;
  $("task-title").textContent = title;
}

function renderClassOptions() {
  const select = $("class-id");
  const classes = app.roster?.classes || app.manifest.classes || [];
  for (const item of classes) {
    const option = document.createElement("option");
    option.value = item.ref || item.classRef || item.id;
    option.textContent = item.label || item.className || item.name;
    select.append(option);
  }
}

function addTextCard(root, title, value) {
  if (!value) return;
  const card = document.createElement("section"); const heading = document.createElement("h2"); const body = document.createElement("div"); body.className = "markdown-body";
  const normalized = typeof value === "object" && !Array.isArray(value)
    ? Object.entries(value).flatMap(([key, item]) => Array.isArray(item) ? item.map(entry => `${key}: ${entry}`) : [`${key}: ${item}`])
    : value;
  heading.textContent = title; appendMarkdown(body, Array.isArray(normalized) ? normalized.join("\n") : normalized); card.append(heading, body); root.append(card);
}

function addListCard(root, title, values) {
  const items = values.filter(Boolean); if (!items.length) return;
  const card = document.createElement("section"); const heading = document.createElement("h2"); const list = document.createElement("ul"); heading.textContent = title;
  for (const value of items) { const item = document.createElement("li"); appendInlineMarkdown(item, value); list.append(item); }
  card.append(heading, list); root.append(card);
}

function renderTaskContent() {
  const root = $("task-content"); root.replaceChildren(); const manifest = app.manifest; const task = manifest.task || manifest;
  addTextCard(root, "Đề bài", task.statement || task.taskStatement);
  const chartUrl = task.chart_image?.url || task.chartImage || task.chartImageUrl || task.imageUrl;
  const imageUrl = chartUrl ? safeHttpUrl(chartUrl) : null;
  if (imageUrl) { const card = document.createElement("section"); const title = document.createElement("h2"); const link = document.createElement("a"); const image = document.createElement("img"); const hint = document.createElement("p"); card.className = "chart-card"; title.textContent = "Biểu đồ"; link.className = "chart-link"; link.href = imageUrl; link.target = "_blank"; link.rel = "noopener noreferrer"; image.src = imageUrl; image.alt = task.chart_image?.alt_text || task.chartAlt || "Biểu đồ của bài Writing Task 1"; image.decoding = "async"; hint.className = "chart-hint"; hint.textContent = "Nhấn vào ảnh để mở kích thước đầy đủ."; link.append(image); card.append(title, link, hint); root.append(card); }
  if (manifest.decoding && typeof manifest.decoding === "object") {
    addListCard(root, "Cách đọc dữ liệu", [
      manifest.decoding.what ? `Nội dung: ${manifest.decoding.what}` : "",
      manifest.decoding.unit ? `Đơn vị: ${manifest.decoding.unit}` : "",
      manifest.decoding.categories?.length ? `Nhóm dữ liệu: ${manifest.decoding.categories.join(", ")}` : "",
    ]);
  } else addTextCard(root, "Cách đọc dữ liệu", task.dataDecoding);
  if (Array.isArray(manifest.analysis?.bullets)) addListCard(root, "Gợi ý phân tích", manifest.analysis.bullets);
  else addTextCard(root, "Gợi ý phân tích", manifest.analysis || task.teacherAnalysis);
  const routes = manifest.routes || task.recommendedRoutes;
  if (Array.isArray(routes) && routes.length) {
    const card = document.createElement("section"); const heading = document.createElement("h2"); const list = document.createElement("ol"); heading.textContent = "Cách triển khai gợi ý";
    [...routes].sort((a, b) => Number(Boolean(b.recommended)) - Number(Boolean(a.recommended))).forEach((route) => { const item = document.createElement("li"); const details = route.body ? `${route.body.body_1 || ""} / ${route.body.body_2 || ""}` : route.description; const text = typeof route === "string" ? route : `${route.recommended ? "**Khuyến nghị:** " : ""}**${route.name || route.title || route.label || "Cách triển khai"}**${details ? ` — ${details}` : ""}`; appendInlineMarkdown(item, text); list.append(item); }); card.append(heading, list); root.append(card);
  }
  const rawChatbots = manifest.chatbots || task.chatbotLinks;
  const chatbots = Array.isArray(rawChatbots) ? rawChatbots : Object.values(rawChatbots || {}).filter(bot => bot.href);
  if (chatbots.length) {
    const card = document.createElement("section"); const heading = document.createElement("h2"); const list = document.createElement("ul"); heading.textContent = "Chatbot hỗ trợ";
    chatbots.forEach((bot) => { const href = safeHttpUrl(bot.url || bot.href); if (!href) return; const item = document.createElement("li"); const link = document.createElement("a"); link.href = href; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = bot.title || bot.label || "Mở chatbot hỗ trợ"; item.append(link); list.append(item); }); if (list.children.length) { card.append(heading, list); root.append(card); }
  }
}

function studentsForClass(classRef) {
  const groups = app.roster?.classes || [];
  const group = groups.find((item) => (item.ref || item.classRef || item.id) === classRef);
  return group?.students || app.roster?.studentsByClass?.[classRef] || [];
}

function updateStudentOptions() {
  const classRef = $("class-id").value;
  const select = $("student-name");
  select.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Chọn họ và tên của bạn";
  select.append(placeholder);
  select.value = "";
  select.disabled = !classRef;
  for (const student of studentsForClass(classRef)) {
    const option = document.createElement("option");
    option.value = student.studentRef || student.ref;
    option.textContent = student.alias || student.name;
    option.dataset.requiresAccessCode = student.requiresAccessCode ? "true" : "false";
    select.append(option);
  }
  $("access-code-row").hidden = true;
}

function studentFromInput() {
  const studentRef = $("student-name").value;
  const student = studentsForClass($("class-id").value).find((item) => (item.studentRef || item.ref) === studentRef);
  return student ? { studentRef: student.studentRef || student.ref, label: student.alias || student.name,
    provisional: Boolean(student.provisional), requiresAccessCode: Boolean(student.requiresAccessCode) } : null;
}

function updateAccessCode() {
  const selected = studentFromInput();
  $("access-code-row").hidden = !selected?.requiresAccessCode;
  if (!selected?.requiresAccessCode) $("access-code").value = "";
}

async function createProvisionalStudent() {
  const error = $("identity-error");
  const button = $("create-provisional");
  const classRef = $("class-id").value;
  const name = $("provisional-name").value.trim().replace(/\s+/gu, " ");
  const pin = $("provisional-pin").value;
  const confirmPin = $("provisional-pin-confirm").value;
  if (!classRef) { error.hidden = false; error.textContent = "Hãy chọn lớp trước."; return; }
  if (name.length < 2 || name.length > 100) { error.hidden = false; error.textContent = "Họ và tên cần có từ 2 đến 100 ký tự."; return; }
  if (!/^\d{4}$/.test(pin) || pin !== confirmPin) { error.hidden = false; error.textContent = "Hai ô mã phải giống nhau và gồm đúng 4 số."; return; }
  if (app.identityBusy || (app.studentMemory && !app.studentMemory.begin())) return;
  app.identityBusy = true;
  const previousDisabled = [...$("identity-form").elements].map((element) => [element, element.disabled]);
  for (const [element] of previousDisabled) element.disabled = true;
  error.hidden = true;
  try {
    const result = await app.api.registerProvisional(app.activitySlug, classRef, name, pin, $("duplicate-confirm").checked, createRequestId());
    const student = result.data.student;
    const group = (app.roster.classes || []).find((item) => (item.classRef || item.ref) === classRef);
    if (!group.students.some((item) => (item.studentRef || item.ref) === student.studentRef)) {
      group.students.push({ ...student, displayName: student.displayName, requiresAccessCode: true, provisional: true });
    }
    updateStudentOptions(); $("student-name").value = student.studentRef; updateAccessCode(); $("access-code").value = pin;
    $("provisional-panel").hidden = true; error.hidden = false; error.textContent = "Đã tạo hồ sơ tạm. Hãy bấm Tiếp tục.";
    $("provisional-pin").value = ""; $("provisional-pin-confirm").value = "";
  } catch (requestError) {
    if (requestError.data?.error === "PROVISIONAL_STUDENT_EXISTS" && requestError.data.current) {
      const existing = requestError.data.current;
      const group = (app.roster.classes || []).find((item) => (item.classRef || item.ref) === classRef);
      if (!group.students.some((item) => item.studentRef === existing.studentRef)) group.students.push({ ...existing, provisional: true, requiresAccessCode: true });
      updateStudentOptions(); $("student-name").value = existing.studentRef; updateAccessCode(); $("access-code").value = "";
      $("provisional-pin").value = ""; $("provisional-pin-confirm").value = "";
      $("duplicate-confirm-row").hidden = false;
    }
    if (requestError.data?.error === "DUPLICATE_STUDENT_NAME") $("duplicate-confirm-row").hidden = false;
    error.hidden = false; error.textContent = requestError.message;
  } finally {
    for (const [element, disabled] of previousDisabled) element.disabled = disabled;
    app.identityBusy = false;
    app.studentMemory?.end();
  }
}

// Khi đổi người hoặc lớp, xóa dữ liệu đang nhập của hồ sơ tạm, không xóa bài đã lưu.
function resetIdentityFields() {
  for (const id of ["access-code", "provisional-name", "provisional-pin", "provisional-pin-confirm"]) $(id).value = "";
  $("provisional-panel").hidden = true;
  $("duplicate-confirm-row").hidden = true;
  $("duplicate-confirm").checked = false;
  $("identity-error").hidden = true;
}

function mergeServer(payload) {
  const next = normalizeProgress(payload);
  next.updatedAt = payload.updatedAt || payload.updated_at || app.state?.updatedAt || null;
  app.state = { ...next, sections: { ...app.state?.sections, ...next.sections }, comments: next.comments.length ? next.comments : app.state?.comments || [] };
  for (const attempt of next.attempts) registerAttempt(attempt);
}

function addDraftGuidance(card) {
  const guidance = document.createElement("div"); guidance.className = "draft-guidance markdown-body";
  appendMarkdown(guidance, [
    "### Cách làm Draft",
    "Viết liên tục **Overview và Body 1**, không tra từ. Ở Draft 1, nếu thiếu từ, em có thể viết tiếng Việt hoặc tiếng Anh cơ bản rồi bọc phần đó trong `<...>`.",
    "**Ví dụ mẫu**",
    "> **Draft 1:** The percentage for one group was `<cao hơn rõ rệt>` than the corresponding figures.\n>\n> **Draft 2:** The percentage for one group was considerably higher than the corresponding figures.",
  ].join("\n\n"));
  card.querySelector(".text-fields").before(guidance);
}

function addDraftVocabulary(card) {
  const section = createVocabularySection(document, manifestVocabularyRows(app.manifest?.vocabulary), {
    className: "draft-vocabulary",
    scrollHint: "Cuộn trong bảng để xem thêm. Phần Draft ở ngay bên dưới ↓",
  });
  if (section) card.querySelector(".text-fields").append(section);
}

function addTextarea(card, section, field, disabled) {
  const fieldRoot = document.createElement("div"); fieldRoot.className = "practice-field"; fieldRoot.dataset.fieldKey = field.key;
  const label = document.createElement("label"); label.textContent = field.label;
  const textarea = document.createElement("textarea"); textarea.name = field.key; textarea.rows = section === "overview" ? 7 : section === "draft" ? 10 : 5; textarea.maxLength = 5000; textarea.placeholder = field.placeholder; textarea.value = app.state.texts[field.key]; textarea.disabled = disabled;
  const teacherComments = document.createElement("section"); teacherComments.className = "student-teacher-comments"; teacherComments.dataset.teacherCommentField = field.key;
  textarea.addEventListener("input", () => {
    app.state.texts[field.key] = textarea.value; markDirty(); refreshSection(card, section);
    renderTeacherCommentsForField(teacherComments, field.key);
    const unlock = card.querySelector(".unlock-draft2"); if (unlock) unlock.disabled = disabled || !canUnlockDraft2(app.state.texts);
    markStudentRegion(card.closest('.section-workspace'),section);
  });
  label.append(textarea); fieldRoot.append(label, teacherComments); card.querySelector(".text-fields").append(fieldRoot);
  renderTeacherCommentsForField(teacherComments, field.key);
}

function studentReplyScope() {
  const ids = [app.activitySlug, app.identity?.classRef, app.identity?.studentRef, app.sessionRef];
  return ids.every(id => typeof id === 'string' && id.trim()) ? JSON.stringify(ids) : null;
}
function renderTeacherCommentsForField(root, fieldKey) {
  const scope = studentReplyScope();
  renderStudentFieldComments(root, {
    fieldKey, replyScope:scope,
    text: app.state?.texts?.[fieldKey] || "",
    threads: app.teacherComments,
    onReply: async (thread, body) => {
      if (!scope || scope !== studentReplyScope() || !thread.threadRef ||
          !app.teacherComments.some(t => t.threadRef === thread.threadRef && t.fieldKey === fieldKey)) {
        throw new Error("Phiên hoặc nhận xét đã thay đổi. Hãy kiểm tra lại trước khi trả lời.");
      }
      await app.api.replyTeacherComment(app.sessionRef, thread.threadRef, body);
      if (scope === studentReplyScope()) await refreshTeacherComments(true);
    },
  });
}

function deferReplyRefresh() {
  const scope = studentReplyScope();
  return deferReplyPaint($("sections"),scope,app.teacherComments,() => {
    if (scope === studentReplyScope()) renderAll();
  });
}

function renderTeacherCommentPanels() {
  if (deferReplyRefresh()) return;
  for (const root of document.querySelectorAll("[data-teacher-comment-field]")) renderTeacherCommentsForField(root, root.dataset.teacherCommentField);
  for(const workspace of document.querySelectorAll(".section-workspace"))markStudentRegion(workspace,workspace.dataset.section);
}

function scheduleTeacherComments() {
  clearTimeout(app.teacherCommentTimer);
  if (app.sessionRef && !document.hidden) app.teacherCommentTimer = setTimeout(() => refreshTeacherComments(), randomDelay(12_000, 18_000));
}

let commentRead = 0, appliedCommentRead = 0;
async function refreshTeacherComments(force = false) {
  clearTimeout(app.teacherCommentTimer);
  if (!app.sessionRef || document.hidden) return;
  const scope = studentReplyScope();
  const ref = app.sessionRef, read = ++commentRead;
  try {
    const result = await app.api.teacherComments(ref, force ? null : app.teacherCommentsEtag);
    if (!scope || scope !== studentReplyScope() || ref !== app.sessionRef || read <= appliedCommentRead) return;
    appliedCommentRead = read;
    if (!result.notModified) {
      app.teacherComments = result.data.threads || [];
      app.teacherCommentsEtag = result.etag || null;
      renderTeacherCommentPanels();
    }
  } catch { /* Comment giảng viên độc lập; lỗi tải không được làm gián đoạn viết bài hoặc Check. */ }
  scheduleTeacherComments();
}

function renderDraftFields(card, locked, prerequisitesPassed) {
  addDraftGuidance(card);
  addDraftVocabulary(card);
  if (!prerequisitesPassed) {
    const notice = document.createElement("p"); notice.className = "draft-prerequisite"; notice.textContent = "Hãy hoàn thành và đạt Overview cùng Outline. Sau đó ô Draft 1 sẽ tự mở."; card.querySelector(".text-fields").append(notice); return;
  }
  addTextarea(card, "draft", SECTION_INFO.draft.fields[0], locked);
  if (!app.state.draft2Unlocked) {
    const unlock = document.createElement("button"); unlock.type = "button"; unlock.className = "primary unlock-draft2"; unlock.textContent = "Chuyển Draft 1 xuống Draft 2 và sửa"; unlock.disabled = locked || !canUnlockDraft2(app.state.texts);
    unlock.addEventListener("click", () => {
      if (!canUnlockDraft2(app.state.texts)) return;
      app.state.texts.draft2 = app.state.texts.draft1; app.state.draft2Unlocked = true; markDirty(); renderAll(); document.querySelector('textarea[name="draft2"]')?.focus();
    });
    const hint = document.createElement("p"); hint.className = "muted draft-unlock-hint"; hint.textContent = "Nút này chỉ mở khi Draft 1 có nội dung. Hệ thống sẽ sao chép nguyên văn để em chỉnh sửa.";
    card.querySelector(".text-fields").append(unlock, hint); return;
  }
  const banner = document.createElement("p"); banner.className = "draft-copy-banner"; banner.textContent = "Draft 1 đã được copy xuống. Hãy sửa Draft 2 thành tiếng Anh hoàn chỉnh rồi Check."; card.querySelector(".text-fields").append(banner);
  addTextarea(card, "draft", SECTION_INFO.draft.fields[1], locked);
}

function renderSections(root = $("sections")) {
  const template = $("section-template"); root.replaceChildren();
  for (const section of SECTION_KEYS) {
    const info = SECTION_INFO[section]; const workspace = template.content.firstElementChild.cloneNode(true); const card = workspace.querySelector(".section-card"); const status = card.querySelector(".section-status");
    workspace.dataset.section = section; workspace.dataset.state = app.state.sections[section].status; card.dataset.section = section; card.querySelector(".section-kicker").textContent = info.kicker; card.querySelector("h3").textContent = info.title;
    const commentsTitle = workspace.querySelector(".comments-title"); commentsTitle.id = `comments-title-${section}`; commentsTitle.textContent = section === "draft" ? "Kết quả chấm từng câu" : `Dòng thời gian ${info.title}`; workspace.querySelector(".comments-panel").setAttribute("aria-labelledby", commentsTitle.id);
    const prerequisitesPassed = section !== "draft" || draftPrerequisitesPassed(app.state.sections); const submitting = app.submittingSections.has(section); const locked = submitting || ["passed", "queued"].includes(app.state.sections[section].status) || !prerequisitesPassed;
    status.textContent = section === "draft" && !prerequisitesPassed ? "Chờ phần trước" : statusLabel(app.state.sections[section].status); status.dataset.state = app.state.sections[section].status;
    if (section === "draft") renderDraftFields(card, locked, prerequisitesPassed);
    else for (const field of info.fields) addTextarea(card, section, field, locked);
    const button = card.querySelector(".submit-section"); button.hidden = section === "draft" && !app.state.draft2Unlocked; button.disabled = locked || app.conflict; button.textContent = app.conflict ? "Xử lý xung đột bản lưu trước" : (section === "draft" && app.manifest.feedbackMode === "socratic-v2" && !submitting && !["queued","technical_error"].includes(app.state.sections[section].status) ? (locked ? "Draft đã đạt" : "Gửi nhận xét Draft") : sectionSubmitLabel(section, app.state.sections[section].status, submitting)); button.addEventListener("click", () => submitSection(section, card));
    refreshSection(card, section); root.append(workspace);
  }
}

function refreshSection(card, section) { card.querySelector(".word-count").textContent = `${wordCount(sectionText(section))} từ`; }

function renderDraftResult(workspace, sectionComments) {
  const panel = workspace.querySelector(".comments-panel"); const list = workspace.querySelector(".comment-list"); const empty = workspace.querySelector(".empty-comments");
  panel.classList.add("draft-result-panel"); list.classList.add("draft-result-list"); list.replaceChildren();
  const latest = sectionComments.at(-1);
  if (!latest) { empty.hidden = false; empty.textContent = "Sau khi gửi Draft 2, link kết quả chấm từng câu trên LMS sẽ xuất hiện tại đây."; return; }
  empty.hidden = true;
  const item = document.createElement("li"); item.className = "draft-result-box"; item.dataset.status = latest.status || "completed";
  const meta = document.createElement("div"); meta.className = "comment-meta"; meta.textContent = latest.createdAt ? `Cập nhật ${new Date(latest.createdAt).toLocaleString("vi-VN")}` : "Kết quả Draft 2";
  const lmsUrl = safeLmsUrl(latest.artifacts?.lmsUrl || latest.feedback);
  if (lmsUrl) {
    const key = `${app.sessionRef}:${lmsUrl}`;
    const inline = document.createElement("div"); inline.className = "lms-inline-result";
    item.append(meta, inline);
    if (app.draftResult.key !== key) {
      app.draftResult = { key, status: "loading", data: null, pageIndex: 0 };
      void app.api.draftResult(app.sessionRef).then(({ data }) => {
        if (app.draftResult.key !== key) return;
        app.draftResult = { key, status: "loaded", data: data.result, pageIndex: app.draftResult.pageIndex || 0 };
        renderComments();
      }).catch(() => {
        if (app.draftResult.key !== key) return;
        app.draftResult = { key, status: "error", data: null, pageIndex: 0 };
        renderComments();
      });
    }
    if (app.draftResult.status === "loaded") {
      renderLmsDraftResult(inline, app.draftResult.data, {
        updatedAt: app.draftResult.data?.updatedAt || latest.createdAt,
        initialIndex: app.draftResult.pageIndex,
        onPageChange: (pageIndex) => { app.draftResult.pageIndex = pageIndex; },
      });
    } else {
      const message = document.createElement("p"); message.className = "draft-result-message";
      message.textContent = app.draftResult.status === "error" ? "Chưa tải được các thẻ nhận xét từ LMS." : "Đang tải các thẻ nhận xét…";
      inline.append(message);
      if (app.draftResult.status === "error") {
        // Chỉ tải lại kết quả đã chấm; không tạo lượt Check hoặc gọi AI.
        const reload = document.createElement("button");
        reload.type = "button"; reload.className = "secondary draft-result-reload";
        reload.textContent = "Tải lại kết quả";
        reload.addEventListener("click", () => { app.draftResult.key = null; renderComments(); });
        inline.append(reload);
      }
    }
    const link = document.createElement("a");
    link.className = "lms-result-link lms-result-fallback"; link.href = lmsUrl; link.target = "_blank"; link.rel = "noopener noreferrer";
    link.textContent = app.draftResult.status === "error" ? "Mở kết quả trên LMS" : "Mở bản gốc trên LMS";
    item.append(link);
  } else {
    const message = document.createElement("p"); message.className = "draft-result-message";
    message.textContent = latest.status === "queued" ? "Hệ thống đang chấm từng câu và tạo link LMS…" : latest.status === "technical_error" ? (latest.feedback || "Tạm thời chưa tạo được link LMS.") : "Kết quả đã cập nhật nhưng link LMS chưa hợp lệ. Vui lòng báo giảng viên.";
    item.append(meta, message);
    if (latest.status === "technical_error" && latest.attemptRef && latest.canRetry !== false) {
      const retry = document.createElement("button"); retry.type = "button"; retry.className = "button secondary compact"; retry.textContent = "Check lại";
      retry.addEventListener("click", () => retryComment(latest, retry)); item.append(retry);
    }
  }
  list.append(item);
}

function renderComments(root = $("sections")) {
 for(const section of SECTION_KEYS){
  const workspace=root.querySelector(`.section-workspace[data-section="${section}"]`);if(!workspace)continue;
  const items=(app.state.comments||[]).filter(x=>x.section===section).slice().reverse();
  renderTimeline(workspace.querySelector('.comment-list'),items,{section,onRetry:(item,button)=>retryComment(item,button),api:app.api,sessionRef:app.sessionRef});
  workspace.querySelector('.comments-title').textContent='Dòng thời gian · '+SECTION_INFO[section].title;
  workspace.querySelector('.empty-comments').hidden=items.length>0;
 }
}
function markStudentRegion(workspace,section){
 const fields=SECTION_INFO[section].fields.map(field=>field.key);
 markReadingRegion(workspace,section,[app.state.sections[section],fields.map(key=>app.state.texts[key]),(app.state.comments||[]).filter(c=>c.section===section),app.teacherComments.filter(t=>fields.includes(t.fieldKey)),app.conflict,app.submittingSections.has(section),section==='draft'?[app.state.draft2Unlocked,draftPrerequisitesPassed(app.state.sections)]:null]);
}
function renderAll(){
 if (deferReplyRefresh()) return;
 const root=$("sections"),next=document.createElement('div'),restore=preserveView(root),replies=captureStudentReplies(root);
 renderSections(next);renderComments(next);decorateStudent(app,next);
 for(const workspace of next.querySelectorAll('.section-workspace'))markStudentRegion(workspace,workspace.dataset.section);
 updateReadingRoot(root,next,JSON.stringify([app.activitySlug,app.identity?.classRef,app.identity?.studentRef,app.sessionRef]));
 updatePollingStates();restore();restoreStudentReplies(root,replies);
}
function resetAutosave() { clearTimeout(app.saveTimer); if (app.dirty) app.saveTimer = setTimeout(async () => { await saveRemote("timer"); resetAutosave(); }, randomDelay(9 * 60_000, 11 * 60_000)); }
function markDirty() { const wasClean = !app.dirty; app.dirty = true; app.changeSequence = (app.changeSequence || 0) + 1; setSaveState("Có thay đổi chưa lưu"); clearTimeout(app.idbTimer); app.idbTimer = setTimeout(saveLocal, 500); if (wasClean) resetAutosave(); }
async function saveLocal() { if (!app.identity || !app.state) return; await putDraft({ key: keyForDraft(), savedAt: Date.now(), dirty: app.dirty, progress: app.state, sessionRef: app.sessionRef, identity: app.identity }); }

async function restoreLocal() {
  const draft = await getDraft(keyForDraft());
  if (!draft?.progress) return;
  const restored = normalizeProgress(draft.progress);
  const localDiffers = restored.revision !== app.state.revision
    || restored.draft2Unlocked !== app.state.draft2Unlocked
    || JSON.stringify(restored.texts) !== JSON.stringify(app.state.texts);
  const localIsNewer = Number(draft.savedAt || 0) > serverUpdatedAt() && localDiffers;
  if (localIsNewer && confirm("Đã tìm thấy bản lưu cục bộ. Khôi phục bản này?")) { restored.updatedAt = draft.progress.updatedAt || app.state.updatedAt; app.state = restored; app.sessionRef = draft.sessionRef || app.sessionRef; app.dirty = true; showNotice("Đã khôi phục bản lưu trên thiết bị. Hãy lưu ngay để đồng bộ."); }
}

async function saveRemote(reason = "manual") {
  // Chờ lần lưu trước, rồi mới gửi bản mới; phản hồi cũ không được xóa chữ vừa gõ thêm.
  while (app.savingPromise) if (!(await app.savingPromise)) return false;
  if (app.conflict) {
    setSaveState("Cần xử lý xung đột bản lưu");
    showNotice("Bài chưa được lưu lên hệ thống. Hãy chọn một phương án trong thẻ xung đột trước khi Check.");
    return false;
  }
  if (!app.dirty) return true;
  const savingSequence = app.changeSequence || 0;
  app.savingPromise = (async () => {
  setSaveState(reason === "close" ? "Đang lưu trước khi đóng…" : "Đang lưu…");
  try {
    const result = await app.api.saveDraft(app.sessionRef, app.state);
    const newerChanges = (app.changeSequence || 0) !== savingSequence;
    const latestTexts = { ...app.state.texts };
    const latestUnlock = app.state.draft2Unlocked;
    mergeServer(result.data.session || result.data);
    if (newerChanges) { app.state.texts = latestTexts; app.state.draft2Unlocked = latestUnlock; }
    app.dirty = newerChanges;
    app.saveRetryCount = 0;
    resetAutosave(); await saveLocal();
    setSaveState(newerChanges ? "Có thay đổi chưa lưu" : `Đã lưu lúc ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`);
    if (!newerChanges) renderAll();
    return true;
  } catch (error) {
    if (isConflict(error)) { app.conflict = true; app.conflictServer = error.data?.current || null; $("conflict-card").hidden = false; setSaveState("Cần xử lý xung đột bản lưu"); renderAll(); return false; }
    const wait = retryDelay(error, app.saveRetryCount); app.saveRetryCount += 1;
    clearTimeout(app.saveTimer); app.saveTimer = setTimeout(() => saveRemote("retry").catch(() => {}), wait);
    showNotice("Chưa thể lưu vào hệ thống. Bản trên thiết bị vẫn được giữ và sẽ tự thử lại."); setSaveState("Chưa đồng bộ"); return false;
  }
  })().finally(() => { app.savingPromise = null; });
  return app.savingPromise;
}

async function submitSection(section, card) {
  const content = sectionContent(section); const filled = section === "overview" ? hasMeaningfulText(content.overview) : section === "outline" ? Object.values(content).some(hasMeaningfulText) : app.state.draft2Unlocked && Object.values(content).every(hasMeaningfulText);
  const errorNode = card.querySelector(".field-error"); errorNode.hidden = filled;
  if (!filled) { errorNode.textContent = section === "overview" ? "Bạn cần viết Overview trước khi gửi." : section === "outline" ? "Bạn cần viết ít nhất một trong hai ô Body trước khi gửi." : "Bạn cần hoàn thành Draft 1, mở Draft 2 và sửa Draft 2 trước khi Check."; return; }
  if (!claimSectionSubmission(app.submittingSections, section)) return;
  renderAll();
  if (!(await saveRemote("check"))) { app.submittingSections.delete(section); renderAll(); return; }
  const previousStatus = app.state.sections[section].status;
  app.state.sections[section].status = "queued";
  renderAll();
  let requestError = null;
  try {
    const snapshot = { overview: app.state.texts.overview, body1: app.state.texts.body1, body2: app.state.texts.body2, draft1: app.state.texts.draft1, draft2: app.state.texts.draft2 };
    const result = await app.api.checkSection(app.sessionRef, section, snapshot, app.state.revision);
    const attempt = result.data.attempt || result.data;
    if (terminalResult(attempt)) { applyTerminalAttempt(attempt, section); renderAll(); return; }
    app.state.sections[section].status = "queued"; registerAttempt(attempt); resetAutosave(); renderAll();
    const number = attempt.attemptNumber || attempt.commentNumber || attempt.sequence || app.state.sections[section].attemptsWithoutPass + 1;
    upsertComment({ commentRef: attempt.commentRef, attemptRef: attempt.attemptRef, section, commentNumber: number, status: "queued", feedback: section === "draft" ? (app.manifest.feedbackMode === "socratic-v2" ? "Đang đọc Draft và chuẩn bị phản hồi gợi mở…" : "Hệ thống đang chấm từng câu và tạo link LMS…") : "Đang chấm", createdAt: new Date().toISOString() });
    renderComments(); setSaveState("Đã nhận Check — đang chấm, không cần bấm lại");
  } catch (error) {
    app.state.sections[section].status = previousStatus;
    requestError = error;
  } finally {
    app.submittingSections.delete(section);
    renderAll();
    const currentError = document.querySelector(`[data-section="${section}"] .field-error`); if (requestError && currentError) { currentError.hidden = false; currentError.textContent = requestError.message; }
  }
}

function upsertComment(comment) {
  const comments = app.state.comments;
  const index = comments.findIndex((item) =>
    (comment.commentRef && item.commentRef === comment.commentRef)
    || (comment.attemptRef && item.attemptRef === comment.attemptRef));
  if (index >= 0) comments[index] = { ...comments[index], ...comment };
  else comments.push(comment);
}

async function retryComment(comment, button) {
  button.disabled = true; button.textContent = "Đang thử lại…";
  try {
    const result = await app.api.retryAttempt(comment.attemptRef); const attempt = result.data.attempt || result.data;
    upsertComment({ commentRef: attempt.commentRef, attemptRef: attempt.attemptRef, section: comment.section,
      commentNumber: attempt.commentNumber, status: "queued",
      feedback: comment.section === "draft" ? (app.manifest.feedbackMode === "socratic-v2" ? "Đang đọc Draft và chuẩn bị phản hồi gợi mở…" : "Hệ thống đang chấm từng câu và tạo link LMS…") : "Đang chấm",
      createdAt: new Date().toISOString() });
    app.state.sections[comment.section].status = "queued"; registerAttempt(attempt); renderAll(); setSaveState("Đã bắt đầu check...");
  } catch (error) { showNotice(error.message); button.disabled = false; button.textContent = "Check lại"; }
}

function registerAttempt(attempt) {
  const ref = attempt?.attemptRef || attempt?.ref || attempt?.id; if (!ref || terminalResult(attempt)) return;
  app.pendingAttempts.set(ref, { ref, etag: attempt.etag || null, submittedAt: Date.now(), section: attempt.section }); schedulePoll();
}

function applyTerminalAttempt(payload, fallbackSection) {
  const section = payload.section || fallbackSection; const outcome = payload.resultStatus || payload.status;
  if (section && app.state.sections[section]) {
    app.state.sections[section].status = payload.status === "failed"
      ? "technical_error"
      : outcome === "passed" ? "passed" : Number(payload.attemptsWithoutPass || 0) > 0 ? "revision" : "draft";
    app.state.sections[section].attemptsWithoutPass = payload.attemptsWithoutPass ?? app.state.sections[section].attemptsWithoutPass;
    if (payload.supportWarning) showNotice("Cần liên hệ giảng viên để được hỗ trợ...");
  }
  if (payload.comment || payload.feedback) upsertComment(payload.comment || { attemptRef: payload.attemptRef, section, commentNumber: payload.commentNumber, feedback: payload.feedback, createdAt: new Date().toISOString() });
  if (payload.status === "failed") {
    showNotice(gradingFailureMessage(payload));
    setSaveState("Lượt chấm lỗi — có thể Check lại");
  } else setSaveState("Đã nhận kết quả chấm");
}

function schedulePoll(minimumDelayMs = 0) {
  clearTimeout(app.pollTimer);
  updatePollingStates();
  if (document.hidden || !activeAttempts().length) return;
  const earliest = Math.min(...activeAttempts().map((item) => item.submittedAt)); const base = pollingDelayWithJitter(Date.now() - earliest);
  const minimum = Math.max(0, Number(minimumDelayMs) || 0); const wait = minimum > base ? randomDelay(minimum, Math.min(60_000, minimum + 5_000)) : base;
  app.pollTimer = setTimeout(pollAttempts, wait);
}

function updatePollingStates() {
  for (const section of SECTION_KEYS) {
    const node = document.querySelector(`.section-workspace[data-section="${section}"] .polling-state`); if (!node) continue;
    const active = activeAttempts().some((item) => item.section === section);
    node.textContent = active ? (document.hidden ? "Đã tạm dừng cập nhật" : section === "draft" ? "Đang tạo kết quả · không cần bấm lại" : "Đang chấm · thường 10–60 giây · không cần bấm lại") : "—"; node.dataset.state = active && !document.hidden ? "polling" : "idle";
  }
}

async function pollAttempts() {
  if (document.hidden) return schedulePoll();
  let retryAfterMs = 0,changed=false;
  const ref = app.sessionRef;
  for (const attempt of activeAttempts()) {
    if (ref !== app.sessionRef || app.pendingAttempts.get(attempt.ref) !== attempt) continue;
    try {
      const result = await app.api.attempt(attempt.ref, attempt.etag);
      if (ref !== app.sessionRef || app.pendingAttempts.get(attempt.ref) !== attempt) continue;
      if (result.notModified) continue;
      const payload = result.data.attempt || result.data; attempt.etag = result.etag || attempt.etag;
      if (terminalResult(payload)) {
        app.pendingAttempts.delete(attempt.ref); applyTerminalAttempt(payload, attempt.section);changed=true;
      }
    } catch (error) { retryAfterMs = Math.max(retryAfterMs, Number(error.retryAfterMs) || 0); if (error.status !== 304) showNotice("Đang chờ phản hồi chấm. Hệ thống sẽ tự thử lại."); }
  }
  if(changed)renderAll(); schedulePoll(retryAfterMs);
}

async function openSession(event) {
  event.preventDefault(); const classRef = $("class-id").value; const student = studentFromInput(); const error = $("identity-error");
  if (!classRef || !student) { error.hidden = false; error.textContent = "Hãy chọn đúng lớp và tên có trong danh sách."; return; }
  if (app.identityBusy || (app.studentMemory && !app.studentMemory.begin())) return;
  error.hidden = true; app.identity = { classRef, studentRef: student.studentRef, label: student.label };
  try {
    const accessCode = student.requiresAccessCode ? $("access-code").value : undefined;
    if (student.requiresAccessCode && !/^\d{4}$/.test(accessCode)) throw new Error("Hãy nhập đúng mã 4 số của hồ sơ tạm.");
    const result = await app.api.createSession(app.activitySlug, classRef, student.studentRef, accessCode); const payload = result.data.session || result.data;
    if (app.studentMemory && !app.studentMemory.isCurrent()) throw new Error('Người đã nhớ vừa đổi. Chưa mở bằng phản hồi cũ; hãy chọn lại người học.');
    app.sessionRef = payload.sessionRef || payload.ref || payload.id;
    if (!app.sessionRef) throw new Error("API không trả mã phiên làm bài.");
    if (payload.studentRef !== student.studentRef || payload.classRef !== classRef || payload.activitySlug !== app.activitySlug)
      throw new Error('Phiên trả về chưa khớp đúng bài, lớp và người học. Bài cũ được giữ.');
    const session = await app.api.session(app.sessionRef);
    if (app.studentMemory && !app.studentMemory.isCurrent()) throw new Error('Người đã nhớ vừa đổi. Chưa mở bằng phản hồi cũ; hãy chọn lại người học.');
    const owner = session.data.session || session.data;
    if (owner.studentRef !== student.studentRef || owner.classRef !== classRef || owner.activitySlug !== app.activitySlug)
      throw new Error('Bản bài trả về chưa khớp người học. Chưa hiển thị bài của người khác.');
    app.state = normalizeProgress(session.data.session || session.data); app.state.updatedAt = session.data.updatedAt || session.data.session?.updatedAt || null; await restoreLocal();
    await app.studentMemory?.complete(app.identity);
    // Mã chỉ dùng để mở phiên hồ sơ tạm; xóa khỏi DOM ngay sau khi xác thực thành công.
    $("access-code").value = ""; $("provisional-pin").value = ""; $("provisional-pin-confirm").value = "";
    $("student-label").textContent = `${student.label} · ${$("class-id").selectedOptions[0].textContent}`; $("setup-card").hidden = true; $("workspace").hidden = false; renderAll(); setSaveState(app.dirty ? "Đã khôi phục bản lưu cục bộ" : "Đã tải bài làm");
    renderTaskContent(); decorateTask(); for (const attempt of app.state.attempts) registerAttempt(attempt); schedulePoll(); void refreshTeacherComments(true);
    schedulePresence(); startPresenceHeartbeat();
  } catch (requestError) { app.identity = null; app.sessionRef = null; error.hidden = false; error.textContent = requestError.message; }
  finally { app.studentMemory?.end(); }
}

function schedulePresence() {
  if (!app.sessionRef || document.hidden) return;
  app.api.publishLive(app.sessionRef).catch(() => {});
}

function startPresenceHeartbeat() {
  clearTimeout(app.heartbeatTimer);
  const tick = () => { schedulePresence(); app.heartbeatTimer = setTimeout(tick, randomDelay(25_000, 35_000)); };
  app.heartbeatTimer = setTimeout(tick, randomDelay(25_000, 35_000));
}

async function resumeRecent() {
  const local = await getLatestDraft(`${app.activitySlug}:`);
  if (!local) return;
  const error = $("identity-error"); error.hidden = true;
  try {
    app.identity = local.identity; app.sessionRef = local.sessionRef;
    const result = await app.api.session(app.sessionRef); app.state = normalizeProgress(result.data.session || result.data); app.state.updatedAt = result.data.updatedAt || result.data.session?.updatedAt || null; await restoreLocal();
    const className = (app.roster.classes || []).find(item => (item.classRef || item.ref) === app.identity.classRef)?.className || "Lớp đã chọn";
    $("student-label").textContent = `${app.identity.label || "Bài gần nhất"} · ${className}`;
    $("setup-card").hidden = true; $("workspace").hidden = false; renderAll(); renderTaskContent(); decorateTask(); setSaveState(app.dirty ? "Đã khôi phục bản lưu cục bộ" : "Đã tải bài làm");
    for (const attempt of app.state.attempts) registerAttempt(attempt); schedulePoll(); schedulePresence(); void refreshTeacherComments(true);
    startPresenceHeartbeat();
  } catch (requestError) { error.hidden = false; error.textContent = `Chưa thể tiếp tục bài gần nhất: ${requestError.message}`; }
}

function closeWithKeepalive() {
  if (!app.dirty || !app.sessionRef || app.conflict) return;
  const payload = JSON.stringify({ baseVersion: app.state.revision, overview: app.state.texts.overview, body1: app.state.texts.body1, body2: app.state.texts.body2, draft1: app.state.texts.draft1, draft2: app.state.texts.draft2, draft2Unlocked: app.state.draft2Unlocked, requestId: createRequestId() });
  fetch(app.api.beaconUrl(app.sessionRef), { method: "PUT", credentials: "include", headers: { "content-type": "application/json", ...(app.state.revision == null ? {} : { "if-match": String(app.state.revision) }) }, body: payload, keepalive: true }).catch(() => {});
}

async function init() {
  try {
    await loadManifest(); const roster = await app.api.roster(app.activitySlug); app.roster = roster.data;
    clearLegacySwInvitation();
    $("resume-recent").hidden = !(await getLatestDraft(`${app.activitySlug}:`));
    renderClassOptions();
    $("class-id").addEventListener("change", updateStudentOptions); $("student-name").addEventListener("change", updateAccessCode); installTask1Entry({ app, openSession, updateStudentOptions, updateAccessCode, saveRemote, studentsForClass });
    // Giữ bộ nhớ/nhận diện chung và kho nháp hiện hành khi chuyển giao diện.
    if (app.studentMemoryConfig?.enabled !== false) app.studentMemory = installStudentMemory({ config: app.studentMemoryConfig, apiBase: app.apiBase,
      roster: app.roster, form: $("identity-form"), classSelect: $("class-id"), studentSelect: $("student-name"),
      refreshStudents: updateStudentOptions, refreshAccessCode: updateAccessCode, resetIdentityFields,
      resumeButton: $("resume-recent"), workspace: $("workspace"),
      workspaceActions: $("workspace").querySelector(".actions"), notice: showNotice,
      beforeSwitch: async () => !app.submittingSections.size && await saveRemote("close") && !app.dirty,
    });
    $("show-provisional").addEventListener("click", () => {
      const opening = $("provisional-panel").hidden;
      resetIdentityFields();
      // Người không thấy tên đang khai hồ sơ mới; không để nút Mở dùng nhầm tên cũ.
      $("student-name").value = "";
      updateAccessCode();
      $("provisional-panel").hidden = !opening;
      app.studentMemory?.refresh();
    });
    $("create-provisional").addEventListener("click", createProvisionalStudent);
    $("resume-recent").addEventListener("click", resumeRecent);
    $("manual-save").addEventListener("click", () => saveRemote()); $("save-close").addEventListener("click", async () => { if (!(await saveRemote("close"))) return; window.close(); setTimeout(() => showNotice("Đã lưu an toàn, bạn có thể đóng tab"), 250); });
    $("reload-server").addEventListener("click", async () => {
      try {
        const result = await app.api.session(app.sessionRef); app.state = normalizeProgress(result.data.session || result.data); app.state.updatedAt = result.data.updatedAt || result.data.session?.updatedAt || null;
        app.conflict = false; app.conflictServer = null; app.dirty = false; $("conflict-card").hidden = true; renderAll(); setSaveState("Đã tải bản trên hệ thống"); showNotice("Đã dùng bản trên hệ thống. Bản cục bộ cũ vẫn còn an toàn trên thiết bị.");
      } catch { showNotice("Chưa tải được bản trên hệ thống. Bản trên thiết bị vẫn an toàn; hãy thử lại khi mạng ổn định."); }
    });
    $("keep-local").addEventListener("click", async () => {
      if (!confirm("Dùng bản trên thiết bị và lưu đè bản cũ trên hệ thống?")) return;
      try {
        let current = app.conflictServer;
        if (!current) { const result = await app.api.session(app.sessionRef); current = result.data.session || result.data; }
        app.state = rebaseLocalProgress(app.state, current); app.conflict = false; app.conflictServer = null; app.dirty = true; $("conflict-card").hidden = true; await saveLocal(); renderAll();
        if (await saveRemote("manual")) showNotice("Đã lưu an toàn bản trên thiết bị lên hệ thống. Bây giờ bạn có thể Check.");
      } catch { app.conflict = true; $("conflict-card").hidden = false; renderAll(); showNotice("Chưa đồng bộ được. Bản trên thiết bị vẫn an toàn; hãy thử lại khi mạng ổn định."); }
    });
    document.addEventListener("visibilitychange", () => document.hidden ? (clearTimeout(app.pollTimer), clearTimeout(app.teacherCommentTimer)) : (schedulePoll(), schedulePresence(), refreshTeacherComments()));
    window.addEventListener("beforeunload", (event) => { if (app.dirty) { closeWithKeepalive(); event.preventDefault(); event.returnValue = ""; } });
  } catch (error) { $("task-summary").textContent = error.message; $("identity-form").querySelector('button[type="submit"]').disabled = true; setSaveState("Không thể khởi động bài luyện"); }
}
init();
