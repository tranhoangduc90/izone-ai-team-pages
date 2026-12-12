(() => {
  "use strict";
  const preKey = "izone:deep-sea-mining-support-demo:v1";
  const entryUrl = "../reading-skills67/deep-sea-mining-support-demo/";
  const scope = "izone:deep-sea-demo-native:";
  const local = window.localStorage;
  const session = window.sessionStorage;
  const read = (storage, key, fallback) => {
    try { return JSON.parse(storage.getItem(key)) ?? fallback; } catch { return fallback; }
  };
  // The prefix is shared only with the demo entry. Native identity, drafts and teacher keys stay isolated.
  const preSession =
    read(local, preKey, {});
  if (preSession.pre?.quick?.correctCount !== 6 ||
      preSession.pre.completed?.length !== 4 ||
      !preSession.pre.completed.every(value => value === true)) {
    window.stop();
    location.replace(entryUrl);
    return;
  }
  function scopedStorage(storage) {
    const keys = () => Array.from({length: storage.length}, (_, index) => storage.key(index))
      .filter(key => key?.startsWith(scope)).map(key => key.slice(scope.length));
    const methods = {
      getItem: key => storage.getItem(scope + key),
      setItem: (key, value) => storage.setItem(scope + key, value),
      removeItem: key => storage.removeItem(scope + key),
      clear: () => keys().forEach(key => storage.removeItem(scope + key)),
      key: index => keys()[index] ?? null,
      get length() { return keys().length; }
    };
    return methods;
  }
  const scopedLocal = scopedStorage(local);
  const scopedSession = scopedStorage(session);
  Object.defineProperty(window, "localStorage", {value: scopedLocal});
  Object.defineProperty(window, "sessionStorage", {value: scopedSession});

  const fixture = window.DeepSeaDemo;
  const API = location.origin + "/__izone_deep_sea_demo__";
  window.READING_CONFIG = Object.freeze({apiBase: API});
  const identity = {
    name: "Học viên demo", classCode: "DEMO", studentRef: "demo-student",
    bindingId: "demo-deep-sea-67", assignmentId: "demo-deep-sea", entryMode: "shared"
  };
  const demoToken = "local-demo-session";
  const route = ["#docs", "#prep", "#exercise", "#resume", "#login"].includes(location.hash) ||
    /^#(?:result\?attempt=\d+|submission=[\w-]+)$/.test(location.hash) ? location.hash : "";
  history.replaceState({
    ...history.state,
    izoneCourseStudentIdentityV1: {product: "reading-practice", entry: "lesson:deep-sea-demo", studentRef: identity.studentRef}
  }, "", location.pathname + "?lesson=deep-sea-demo" + route);
  scopedSession.setItem("reading-practice67-session:lesson:deep-sea-demo", demoToken);

  const stateKey = "practice-v2";
  const state = () => read(scopedLocal, stateKey, {attempts: [], events: [], operations: {}});
  const duration = fixture.lesson.totalMs;
  const normal = value => String(value || "").trim().toLowerCase();
  function newAttempt(no) {
    return {
      id: "deep-sea-demo-attempt-" + no, no, startedAt: new Date().toISOString(),
      usedMs: 0, remainingMs: duration, status: "paused", sequence: 0,
      answers: {}, flags: [], notes: "", annotations: [], scroll: {passage: 0, questions: {}},
      activeQuestion: 14, tab: "matching", mobilePane: "passage", notesOpen: false, highlighted: []
    };
  }
  function complete(attempt, method) {
    const rows = fixture.questions.map(([number, , , answer]) => {
      const given = normal(attempt.answers[number]);
      return {number, state: !given ? "blank" : given === normal(answer) ? "correct" : "incorrect"};
    });
    attempt.result = {rows};
    attempt.finalScore = rows.filter(row => row.state === "correct").length;
    attempt.status = "submitted";
    attempt.method = method;
    attempt.completedAt = new Date().toISOString();
    attempt.submissionId = "deep-sea-demo-submission-" + attempt.no;
  }
  if (!scopedLocal.getItem(stateKey) && ["active", "submitted"].includes(preSession.main?.status)) {
    const old = preSession.main;
    const attempt = newAttempt(1);
    Object.assign(attempt, {answers: old.answers || {}, notes: old.notes || "",
      remainingMs: Math.max(0, Math.min(duration, Math.round(old.remaining ?? duration)))});
    attempt.usedMs = duration - attempt.remainingMs;
    if (old.status === "submitted") complete(attempt, "manual");
    scopedLocal.setItem(stateKey, JSON.stringify({attempts: [attempt], events: [], operations: {}}));
  }

  const evidence = {
    14: ["C", "Demand for metals used in rechargeable bus batteries is soaring."],
    15: ["F", "Island waters occupy around three quarters of the area covered by the new marine map."],
    16: ["E", "Hot springs under the sea are created when cold water passes down through cracks and is heated by hot rock. These mineral-rich springs are also home to pale crabs and other animals."],
    17: ["D", "A regional agreement between countries has not yet been drafted."],
    18: ["F", "Company manager Theo Moss says it makes sense to look offshore because the old land mines are running low.", "Theo Moss"],
    19: ["B", "Their report describes a disregard for the needs of fishing villages.", "Ada Ruiz and Ben Park"],
    20: ["A", "Bell says a new medicine may help people for longer than a new supply of metals.", "Dr Nora Bell"],
    21: ["F", "Marine researcher Liv Ross argues that opening a mine near these islands would do more harm to local sea life than any previous project.", "Liv Ross"],
    22: ["B", "They also point out that several distant planets have been studied in more detail than the floor of this part of the ocean.", "Ada Ruiz and Ben Park"],
    23: ["E", "Dr Kim Lee says researchers in her field agree that companies should leave the springs alone.", "Dr Kim Lee"],
    24: ["C", "The company says its new process is likely to produce very little dust."],
    25: ["C", "Workers would collect rock with converted vehicles previously used in quarries."],
    26: ["D", "Until the survey is complete, these groups say a delay is necessary."]
  };
  const paragraph = (text, background) => ({runs: [{text, background}]});
  const key = Object.fromEntries(fixture.questions.map(([n, , , answer]) => [n, [answer]]));
  const explanations = {entries: Object.fromEntries(fixture.questions.map(([n, kind, text, answer, why]) => {
    const [id, quote, speaker] = evidence[n];
    const start = fixture.passage[id].indexOf(quote);
    const background = "#ffe599";
    return [n, {kind, answer: [answer], prompt: paragraph(text), reason: [paragraph(why)], evidenceGroups: [
      {paragraph: id, speaker, paragraphs: [paragraph(quote, background)], marks: [{start, end: start + quote.length, background}]}
    ]}];
  }))};
  function body(data, extra = {}) {
    return {identity, lesson: fixture.lesson, definition: fixture.definition,
      attempts: data.attempts, events: data.events, annotationLimit: 200,
      firstCompleted: data.attempts.find(attempt => attempt.status === "submitted")?.no ?? null, ...extra};
  }
  function snapshot(attempt, value, start = attempt.usedMs) {
    if (!value || value.sequence < attempt.sequence) return;
    for (const field of ["answers", "flags", "notes", "annotations", "scroll", "activeQuestion",
      "tab", "mobilePane", "notesOpen", "highlighted", "sequence"]) {
      if (field in value) attempt[field] = value[field];
    }
    attempt.usedMs = Math.min(duration, Math.max(attempt.usedMs, start + (value.activeMs || 0)));
    attempt.remainingMs = duration - attempt.usedMs;
  }
  function error(code, message, status = 409) {
    return Response.json({error: {code, message}}, {status});
  }
  window.fetch = async (input, options) => {
    const url = new URL(typeof input === "string" ? input : input.url ?? String(input), location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith("/__izone_deep_sea_demo__/")) {
      throw new Error("Demo sử dụng dữ liệu trong trình duyệt.");
    }
    const path = url.pathname.slice("/__izone_deep_sea_demo__".length);
    const payload = options?.body ? JSON.parse(options.body) : {};
    const data = state();
    if (path === "/state" || path === "/shared-login") return Response.json(body(data, {token: demoToken}));
    if (path.startsWith("/library/")) {
      return Response.json({lesson: fixture.lesson, classes: [{id: "demo-class", classCode: identity.classCode}],
        students: [{id: identity.studentRef, name: identity.name}]});
    }
    if (path.startsWith("/result/") || path.startsWith("/teacher/result/")) {
      const id = path.split("/").at(-1);
      const attempt = data.attempts.find(item => item.id === id || item.submissionId === id);
      return attempt?.status === "submitted"
        ? Response.json(body(data, {attempt, key, explanations}))
        : error("NO_RESULT", "Lượt này chưa có kết quả.", 404);
    }
    if (path === "/teacher/logout") return Response.json({});
    if (data.operations[payload.operationId]) return Response.json(body(data, data.operations[payload.operationId]));
    let attempt = data.attempts.at(-1);
    if (payload.attemptId && payload.attemptId !== attempt?.id) return error("ATTEMPT", "Lượt này đã thay đổi.");
    let extra = {};
    if (["/begin", "/resume", "/reset"].includes(path)) {
      if (path === "/resume") {
        if (!attempt || attempt.status === "submitted") return error("ATTEMPT", "Lượt này đã kết thúc.");
        if (payload.recovery?.lease?.id === attempt.leaseId) {
          snapshot(attempt, payload.recovery.snapshot, attempt.leaseStart);
        }
      } else {
        if (attempt && attempt.status !== "submitted") {
          if (payload.lease?.id === attempt.leaseId) snapshot(attempt, payload.snapshot, attempt.leaseStart);
          attempt.status = "reset";
        }
        attempt = newAttempt(data.attempts.length + 1);
        data.attempts.push(attempt);
      }
      attempt.status = "running";
      attempt.owner = payload.owner;
      attempt.leaseId = crypto.randomUUID();
      attempt.leaseStart = attempt.usedMs;
      extra = {lease: {id: attempt.leaseId, owner: attempt.owner}};
    } else if (["/activate", "/pulse", "/pause", "/submit"].includes(path)) {
      if (!attempt || attempt.status === "submitted") return Response.json(body(data));
      if (payload.lease?.id !== attempt.leaseId) return error("LEASE", "Lượt này đang mở ở tab khác.");
      snapshot(attempt, payload.snapshot, attempt.leaseStart);
      if (path === "/pause") attempt.status = "paused";
      if (path === "/submit" || attempt.remainingMs === 0) {
        complete(attempt, payload.method || "timeout");
        data.events.push({attempt: attempt.no, type: "completed", sequence: data.events.length + 1});
      }
    } else {
      return error("DEMO_ROUTE", "Thao tác này chưa có trong bản mô phỏng.", 404);
    }
    if (payload.operationId) data.operations[payload.operationId] = extra;
    scopedLocal.setItem(stateKey, JSON.stringify(data));
    return Response.json(body(data, extra));
  };
})();
