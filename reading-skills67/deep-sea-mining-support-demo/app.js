(() => {
  "use strict";
  const lesson = window.DeepSeaDemo;
  const key = "izone:deep-sea-mining-support-demo:v1";
  const duration = 20 * 60 * 1000;
  const $ = id => document.getElementById(id);
  const root = $("app");
  const dialog = $("pre-dialog");
  const confirmDialog = $("confirm-demo");
  const tooltip = $("demo-tooltip");
  let session = {};
  try { session = JSON.parse(localStorage.getItem(key)) || {}; } catch { /* Use memory for this tab. */ }
  let {pre, main} = session;
  let frame, channel, opener, confirmAction, glossAnchor;
  let runningSince = null;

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
    if (!main) {
      intro();
      root.querySelector(".materials-pre-actions button").focus();
    } else if (opener?.isConnected) {
      opener.focus();
    }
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
    if (main) {
      if (dialog.open) dialog.close();
      return;
    }
    main = {remaining: duration, answers: {}, status: "ready", notes: ""};
    store();
    if (dialog.open) dialog.close();
    renderMain();
    root.querySelector("h1").focus();
  }

  function ask(title, body, action, run) {
    $("confirm-title").textContent = title;
    $("confirm-body").textContent = body;
    $("confirm-action").textContent = action;
    confirmAction = run;
    confirmDialog.returnValue = "";
    confirmDialog.showModal();
  }
  confirmDialog.addEventListener("close", () => {
    if (confirmDialog.returnValue === "confirm") confirmAction?.();
    confirmAction = null;
  });
  $("restart").addEventListener("click", () => ask("Bắt đầu lại demo?",
    "Thao tác này xóa tiến độ và bài làm của bản demo này trong trình duyệt.", "Bắt đầu lại", () => {
      pre = undefined;
      main = undefined;
      runningSince = null;
      store();
      intro();
      root.querySelector("h1").focus();
    }));

  function drawGloss(anchor) {
    glossAnchor = anchor;
    tooltip.textContent = anchor.dataset.meaning;
    tooltip.hidden = false;
    anchor.setAttribute("aria-describedby", tooltip.id);
    const rect = anchor.getBoundingClientRect();
    const left = Math.max(8, Math.min(innerWidth - tooltip.offsetWidth - 8, rect.left));
    tooltip.style.left = left + "px";
    const top = rect.top - tooltip.offsetHeight - 6;
    tooltip.style.top = (top < 8 ? rect.bottom + 6 : top) + "px";
  }
  function closeGloss() {
    glossAnchor?.removeAttribute("aria-describedby");
    glossAnchor = null;
    tooltip.hidden = true;
  }
  document.addEventListener("keydown", event => { if (event.key === "Escape") closeGloss(); });
  document.addEventListener("pointerdown", event => {
    if (!event.target.closest(".demo-gloss")) closeGloss();
  });
  window.addEventListener("scroll", closeGloss, true);
  window.addEventListener("resize", closeGloss);

  function passagePane() {
    const pane = element("section", "", "demo-pane demo-scroll demo-passage");
    pane.id = "main-reading";
    pane.append(element("h2", "Bài đọc"), element("p", "Rê chuột hoặc chạm vào cụm có gạch chấm để xem nghĩa."));
    const pattern = new RegExp("(" + Object.keys(lesson.glossary).join("|") + ")", "gi");
    for (const [letter, text] of Object.entries(lesson.passage)) {
      const article = element("article");
      article.lang = "en";
      const paragraph = element("p");
      for (const part of text.split(pattern)) {
        const meaning = lesson.glossary[part.toLowerCase()];
        if (!meaning) {
          paragraph.append(document.createTextNode(part));
          continue;
        }
        const term = button(part, "demo-gloss", () => drawGloss(term));
        term.dataset.meaning = meaning;
        term.addEventListener("pointerenter", event => { if (event.pointerType === "mouse") drawGloss(term); });
        term.addEventListener("pointerleave", event => {
          if (event.pointerType === "mouse" && document.activeElement !== term) closeGloss();
        });
        term.addEventListener("focus", () => drawGloss(term));
        term.addEventListener("blur", closeGloss);
        paragraph.append(term);
      }
      article.append(element("h3", letter), paragraph);
      pane.append(article);
    }
    return pane;
  }
  const instructions = {
    info: ["Questions 14–17 · Matching Information", "Which paragraph contains the following information? Choose A–F."],
    names: ["Questions 18–23 · Matching Names", "Match each statement with a person or group. You may use a letter more than once."],
    word: ["Questions 24–26 · Summary Completion", "Choose ONE WORD ONLY from the passage for each answer."]
  };
  const normal = value => (value ?? "").trim().toLowerCase();
  function answered() {
    return lesson.questions.filter(([n]) => normal(main.answers[n])).length;
  }
  function answerChanged(n, value) {
    main.answers[n] = value.trim().slice(0, 64);
    $("jump-" + n).toggleAttribute("data-answered", Boolean(value.trim()));
    $("answer-count").textContent = "Đã trả lời " + answered() + "/13";
    store();
  }
  function questionPane() {
    const pane = element("section", "", "demo-pane demo-scroll demo-questions");
    pane.id = "main-questions";
    let previous;
    for (const [n, kind, stem, answer, reason] of lesson.questions) {
      if (previous !== kind) {
        const [heading, tip] = instructions[kind];
        pane.append(element("h2", heading), element("p", tip));
        if (kind === "names") {
          const list = element("ul", "", "demo-legend");
          for (const [letter, name] of Object.entries(lesson.names)) list.append(element("li", letter + " · " + name));
          pane.append(list);
        }
        previous = kind;
      }
      const item = element("section", "", "demo-item");
      item.id = "question-" + n;
      const heading = element("h3", n + ". " + stem);
      heading.lang = "en";
      heading.tabIndex = -1;
      item.append(heading);
      if (main.status === "submitted") {
        const given = main.answers[n];
        item.append(element("p", "Em chọn: " + (given || "Chưa trả lời")),
          element("p", "Đáp án: " + answer + " · " + reason));
      } else if (kind === "word") {
        const field = element("input");
        field.type = "text";
        field.lang = "en";
        field.autocomplete = "off";
        field.spellcheck = false;
        field.maxLength = 64;
        field.setAttribute("aria-label", "Câu " + n + " · Điền một từ");
        field.value = main.answers[n] || "";
        field.addEventListener("input", () => answerChanged(n, field.value));
        item.append(field);
      } else {
        const options = element("div", "", "demo-options");
        const letters = kind === "info" ? Object.keys(lesson.passage) : Object.keys(lesson.names);
        for (const letter of letters) {
          const label = element("label");
          const field = element("input");
          field.type = "radio";
          field.name = "question-" + n;
          field.checked = main.answers[n] === letter;
          field.addEventListener("change", () => answerChanged(n, letter));
          label.append(field, document.createTextNode(letter));
          options.append(label);
        }
        item.append(options);
      }
      pane.append(item);
    }
    return pane;
  }
  function renderMain() {
    closeGloss();
    document.body.classList.remove("materials-pre-start");
    const section = element("section", "", main.status === "ready" ? "materials-pre-entry materials-intro" : "demo-main");
    const heading = element("h1", lesson.title);
    heading.tabIndex = -1;
    section.append(heading);
    root.replaceChildren(section);
    if (main.status === "ready") {
      section.append(element("h2", "Chuẩn bị làm bài"), element("p", "13 câu · 20 phút · Đề mô phỏng"));
      section.append(element("p", "Đồng hồ bắt đầu khi em bấm Bắt đầu."));
      const actions = element("div", "", "materials-pre-actions");
      actions.append(button("Bắt đầu", "primary", () => {
        main.status = "active";
        store();
        renderMain();
        tick();
        root.querySelector("h1").focus();
      }), button("Ôn lại Pre-homework", "secondary", openPre));
      section.append(actions);
      return;
    }
    const top = element("div", "", "demo-top");
    if (main.status === "submitted") {
      const score = lesson.questions.filter(([n, , , answer]) => normal(main.answers[n]) === normal(answer)).length;
      top.append(element("h2", "Kết quả demo · " + score + "/13"),
        button("Ôn lại Pre-homework", "secondary", openPre));
    } else {
      const time = element("span", "", "demo-timer");
      time.id = "time-left";
      time.setAttribute("role", "timer");
      const count = element("span", "Đã trả lời " + answered() + "/13");
      count.id = "answer-count";
      count.setAttribute("role", "status");
      top.append(time, count, button("Nộp bài", "primary", () => ask("Nộp bài demo?",
        answered() === 13 ? "Em đã trả lời đủ 13 câu." : "Em còn " + (13 - answered()) + " câu chưa trả lời.",
        "Nộp bài", submit)));
    }
    section.append(top);
    const split = element("div", "", "demo-split");
    const controls = element("nav", "", "demo-tabs");
    controls.setAttribute("aria-label", "Vùng làm bài");
    const selectPane = value => {
      split.dataset.pane = value;
      controls.querySelectorAll("button").forEach(tab => {
        tab.setAttribute("aria-pressed", String(tab.dataset.pane === value));
      });
    };
    for (const [value, label] of [["reading", "Bài đọc"], ["questions", "Câu hỏi"]]) {
      const tab = button(label, "secondary", () => selectPane(value));
      tab.dataset.pane = value;
      controls.append(tab);
    }
    selectPane("questions");
    split.append(passagePane(), questionPane());
    const nav = element("nav", "", "demo-navigation");
    nav.setAttribute("aria-label", "Đi đến câu hỏi");
    for (const [n] of lesson.questions) {
      const jump = button(String(n), "secondary", () => {
        selectPane("questions");
        const target = $("question-" + n);
        target.scrollIntoView({block: "nearest"});
        target.querySelector("h3").focus({preventScroll: true});
      });
      jump.id = "jump-" + n;
      jump.toggleAttribute("data-answered", Boolean(main.answers[n]));
      nav.append(jump);
    }
    section.append(controls, split, nav);
    if (main.status === "active") {
      const label = element("label", "Ghi chú riêng");
      label.htmlFor = "demo-notes";
      const field = element("textarea");
      field.id = label.htmlFor;
      field.maxLength = 4000;
      field.value = main.notes;
      field.addEventListener("input", () => { main.notes = field.value; store(); });
      const notes = element("details", "", "demo-pane");
      notes.append(element("summary", "Ghi chú"), label, field);
      section.append(notes);
    }
  }
  function submit() {
    if (main?.status !== "active") return;
    main.status = "submitted";
    runningSince = null;
    if (confirmDialog.open) confirmDialog.close();
    store();
    renderMain();
    root.querySelector("h1").focus();
  }
  function tick(pause = false) {
    if (main?.status !== "active") return;
    const now = performance.now();
    if (runningSince !== null) main.remaining = Math.max(0, main.remaining - (now - runningSince));
    runningSince = pause || document.hidden || !navigator.onLine ? null : now;
    if (!main.remaining) {
      submit();
      return;
    }
    const seconds = Math.ceil(main.remaining / 1000);
    const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
    const label = minutes + ":" + String(seconds % 60).padStart(2, "0");
    if ($("time-left")?.textContent !== label) {
      $("time-left").textContent = label;
      store();
    }
  }
  document.addEventListener("visibilitychange", () => tick());
  window.addEventListener("offline", () => tick(true));
  window.addEventListener("online", () => tick());
  window.addEventListener("pagehide", () => { tick(true); store(); });
  setInterval(tick, 250);

  if (main && counts().done) {
    renderMain();
    tick();
  } else {
    main = undefined;
    intro();
  }
})();
