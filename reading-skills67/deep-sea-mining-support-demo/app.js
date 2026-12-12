(() => {
  "use strict";
  const key = "izone:deep-sea-mining-support-demo:v1";
  const $ = id => document.getElementById(id);
  const root = $("app");
  const dialog = $("pre-dialog");
  const confirmDialog = $("confirm-demo");
  let session = {};
  try { session = JSON.parse(localStorage.getItem(key)) || {}; } catch { /* Use memory for this tab. */ }
  let {pre, main} = session;
  let frame, channel, opener;

  function store() {
    try { localStorage.setItem(key, JSON.stringify({pre, main})); } catch { /* Use memory for this tab. */ }
  }
  function element(tag, text = "", className = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function button(text, className, run) {
    const node = element("button", text, className);
    node.type = "button";
    node.addEventListener("click", run);
    return node;
  }
  function counts() {
    const vocabulary = Number.isInteger(pre?.quick?.correctCount) ? pre.quick.correctCount : 0;
    const practice = pre?.completed?.length === 4 ? pre.completed.filter(x => x === true).length : 0;
    return {vocabulary, practice, done: vocabulary === 6 && practice === 4};
  }
  function progressText() {
    const {vocabulary, practice} = counts();
    return "Từ vựng " + vocabulary + "/6 · Bài luyện " + practice + "/4";
  }
  function progress() {
    $("pre-progress").textContent = progressText();
  }
  function intro() {
    document.body.classList.add("materials-pre-start");
    root.innerHTML = '<section class="materials-pre-entry materials-intro">' +
      '<h1 tabindex="-1">Chuẩn bị trước khi làm Deep Sea Mining</h1>' +
      '<div class="materials-intro-steps">' +
      '<section class="materials-intro-step"><h2>Bước 1 · Pre-homework</h2>' +
      '<ul><li>Học 6 nhóm từ sẽ gặp trong bài đọc.</li><li>Ôn hai cách cô đọng thông tin và làm thử một bài ngắn.</li></ul></section>' +
      '<section class="materials-intro-step"><h2>Bước 2 · Homework chính</h2>' +
      '<p>Làm 13 câu trong 20 phút. Rê chuột hoặc chạm vào cụm có gạch chấm để xem nghĩa.</p>' +
      '<p data-lock></p></section></div><p class="materials-intro-reminder" role="status"></p>' +
      '<div class="materials-pre-actions"></div></section>';
    const {done} = counts();
    root.querySelector("[data-lock]").textContent = done ? "" : "Hoàn thành Bước 1 để mở bài chính.";
    root.querySelector('[role="status"]').textContent =
      (done ? "Em đã hoàn thành Pre-homework. " : "") + progressText();
    const actions = root.querySelector(".materials-pre-actions");
    if (done) actions.append(button("Vào Homework chính", "primary", enterMain));
    actions.append(button(done ? "Ôn lại Pre-homework" : pre ? "Tiếp tục Pre-homework" : "Bắt đầu Pre-homework",
      done ? "secondary" : "primary", openPre));
  }
  function openPre(event) {
    if (dialog.open) return;
    opener = event.currentTarget;
    channel = crypto.randomUUID();
    frame = element("iframe");
    frame.title = "Ôn từ vựng và luyện cách cô đọng thông tin";
    frame.setAttribute("sandbox", "allow-scripts");
    const reviewing = Boolean(main);
    const data = JSON.stringify({channel, progress: pre ?? null, reviewing}).replaceAll("<", "\\u003c");
    frame.srcdoc = window.DeepSeaPreDocument.replace("__MATERIALS_PRE_SETUP__", () => data);
    progress();
    dialog.append(frame);
    dialog.showModal();
    $("pre-title").focus();
  }
  $("close-pre").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    frame?.remove();
    frame = null;
    channel = null;
    intro();
    root.querySelector(".materials-pre-actions button").focus();
  });
  window.addEventListener("message", event => {
    if (!dialog.open || event.source !== frame?.contentWindow || event.origin !== "null" ||
        event.data?.channel !== channel) return;
    if (event.data.type === "close") dialog.close();
    if (event.data.type === "homework") enterMain();
    if (event.data.type !== "save" || !event.data.progress ||
        JSON.stringify(event.data.progress).length > 64000) return;
    pre = event.data.progress;
    store();
    progress();
  });
  function enterMain() {
    if (!counts().done) return;
    store();
    location.assign("../../reading-practice-deep-sea-demo/");
  }
  $("restart").addEventListener("click", () => {
    $("confirm-title").textContent = "Bắt đầu lại demo?";
    $("confirm-body").textContent = "Thao tác này xóa tiến độ và bài làm của bản demo này trong trình duyệt.";
    $("confirm-action").textContent = "Bắt đầu lại";
    confirmDialog.returnValue = "";
    confirmDialog.showModal();
  });
  confirmDialog.addEventListener("close", () => {
    if (confirmDialog.returnValue !== "confirm") return;
    pre = undefined;
    main = undefined;
    store();
    const prefix = "izone:deep-sea-demo-native:";
    for (const storage of [localStorage, sessionStorage]) {
      try {
        const keys = Array.from({length: storage.length}, (_, index) => storage.key(index));
        keys.filter(item => item?.startsWith(prefix)).forEach(item => storage.removeItem(item));
      } catch { /* Use memory for this tab. */ }
    }
    intro();
    root.querySelector("h1").focus();
  });
  intro();
  window.addEventListener("pageshow", event => { if (event.persisted && !dialog.open) intro(); });
})();
