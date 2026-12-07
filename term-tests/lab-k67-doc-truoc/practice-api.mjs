const revision = "31911a9cc355b5c8b606fa77fb21d4eae63d1b7f";
const releaseId = "lab-k67-writing-live";
const storageKey = "izone-term-k67-pages-31911a9-v1";
const skills = ["reading", "listening", "writing"];
const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const students = [
  { studentId: "pages-guest-1", name: "Học viên thử 1" },
  { studentId: "pages-guest-2", name: "Học viên thử 2" },
  { studentId: "pages-guest-3", name: "Học viên thử 3" },
];
const isFinished = (section) =>
  ["submitted", "auto_collected", "audio_incident"].includes(section.status);
const isSubmitted = (section) => section.receipt !== null;
const iso = (instant) => new Date(instant).toISOString();

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function failure(code, message = "Thao tác không khả dụng trong bản thử.", status = 409) {
  return json({ error: { code, message } }, status);
}

function writingSample(gradedAt) {
  const criteria = { taskResponse: 6, coherenceCohesion: 6, lexicalResource: 6, grammaticalRange: 6 };
  const descriptions = {
    taskResponse: ["task_coverage", "Đáp ứng yêu cầu", "Kiểm tra bài đã trả lời đủ các vế của đề chưa."],
    coherenceCohesion: ["idea_organization", "Sắp xếp ý", "Mỗi đoạn nên triển khai một ý chính rõ ràng."],
    lexicalResource: ["word_choice", "Lựa chọn từ", "Ưu tiên từ đúng ngữ cảnh và kết hợp từ tự nhiên."],
    grammaticalRange: ["grammar", "Ngữ pháp", "Rà sự hòa hợp chủ ngữ và động từ khi đọc lại."],
  };
  const criterionFeedback = Object.fromEntries(
    Object.entries(descriptions).map(([criterion, [aspect, label, feedback]]) => [
      criterion,
      {
        feedback: "Đây là nhận xét mẫu minh họa cách đọc tiêu chí.",
        aspects: [{ aspect, label, summary: feedback, feedback: "Dùng tiêu chí này để tự rà từng đoạn trong bài viết." }],
      },
    ]),
  );
  return {
    criteria, criterionFeedback, gradedAt, isSample: true,
    feedback: "Bản thử trên trình duyệt hiển thị nhận xét mẫu.",
  };
}

export function createPracticeApi({ exam, storage, now = Date.now, random = globalThis.crypto }) {
  const durations = Object.fromEntries(exam.sections.map(({ skill, durationMs }) => [skill, durationMs]));
  const release = {
    termTestReleaseId: releaseId,
    title: exam.title,
    classCode: "K67–BẢN THỬ",
    className: "Lưu trên trình duyệt",
    availability: "open",
    students,
  };
  const load = () => JSON.parse(storage.getItem(storageKey) ?? '{"attempts":{}}');
  const save = (state) => storage.setItem(storageKey, JSON.stringify(state));
  const id = () => random.randomUUID();

  function submit(attempt, section, instant, automatic = false) {
    if (section.receipt) return;
    section.status = automatic ? "auto_collected" : "submitted";
    section.receipt = {
      receiptId: id(),
      submissionId: id(),
      receiptCode: [...random.getRandomValues(new Uint8Array(8))].map((n) => alphabet[n % 32]).join(""),
      receivedAt: iso(instant),
      isAutoCollected: automatic,
    };
    const next = attempt.sections.find((candidate) => candidate.status === "locked");
    if (next) next.status = "ready";
  }

  function synchronize(state, instant) {
    let changed = false;
    for (const attempt of Object.values(state.attempts)) {
      for (const section of attempt.sections) {
        if (section.status === "in_progress" && Date.parse(section.deadlineAt) <= instant) {
          submit(attempt, section, Date.parse(section.deadlineAt), true);
          changed = true;
        }
      }
    }
    if (changed) save(state);
  }

  function publicSection(section, instant) {
    const { answers: _answers, pausedRemaining, ...fields } = section;
    return {
      ...fields,
      remainingMs: section.status === "paused_audio"
        ? pausedRemaining
        : section.deadlineAt
          ? Math.max(0, Date.parse(section.deadlineAt) - instant)
          : null,
    };
  }

  function publicAttempt(attempt, instant) {
    return {
      ...attempt,
      serverNowAt: iso(instant),
      sections: attempt.sections.map((section) => publicSection(section, instant)),
    };
  }

  function scores(attempt) {
    return {
      attemptId: attempt.attemptId,
      isReleased: attempt.sections.every(isFinished),
      sections: attempt.sections.map((section) => {
        const previewWriting = section.skill === "writing" && isSubmitted(section);
        return {
          skill: section.skill,
          status: section.status === "audio_incident" ? "audio_incident" : isSubmitted(section) ? "scored" : "not_submitted",
          correctCount: null,
          questionCount: section.skill === "writing" ? 1 : 40,
          band: previewWriting ? 6 : null,
          isBelowBandTable: false,
          questions: [],
          ...(previewWriting && { writingGrade: writingSample(section.receipt.receivedAt) }),
        };
      }),
    };
  }

  function handleSection(state, attempt, section, suffix, method, data, instant) {
    const view = () => json(publicSection(section, instant));
    if (method === "GET" && suffix === "answers") {
      return json({
        sectionAttemptId: section.sectionAttemptId,
        answers: Object.values(section.answers),
        ...(section.receipt && { receiptCode: section.receipt.receiptCode }),
      });
    }
    if (method === "GET" && suffix === "submission-status") {
      if (section.receipt) return json({ status: "received", section: publicSection(section, instant) });
      if (section.status === "audio_incident") return json({ status: "interrupted" });
      return section.status === "in_progress"
        ? json({ status: "in_progress", section: publicSection(section, instant), deadlineAt: section.deadlineAt })
        : json({ status: "not_received" });
    }
    if (method === "POST" && suffix === "start") {
      if (section.status === "in_progress") return view();
      if (section.status !== "ready") return failure("SECTION_LOCKED");
      section.status = "in_progress";
      section.startedAt = iso(instant);
      section.deadlineAt = iso(instant + durations[section.skill]);
      attempt.status = "official";
      save(state);
      return view();
    }
    if (method === "PUT" && suffix === "answers") {
      if (section.status !== "in_progress") return failure("SECTION_NOT_IN_PROGRESS");
      const savedAnswers = [];
      const skippedAnswers = [];
      for (const entry of data.answers ?? []) {
        const current = section.answers[entry.partId];
        const version = current?.version ?? 0;
        if (current && entry.baseVersion !== version) {
          skippedAnswers.push(current);
          continue;
        }
        const answer = { partId: entry.partId, value: entry.value, version: version + 1 };
        section.answers[entry.partId] = answer;
        savedAnswers.push({ partId: answer.partId, version: answer.version });
      }
      save(state);
      return json({ savedAt: iso(instant), savedAnswers, skippedAnswers });
    }
    if (method === "POST" && suffix === "submit") {
      if (!section.receipt && section.status !== "in_progress") return failure("SECTION_NOT_IN_PROGRESS");
      submit(attempt, section, instant);
      save(state);
      return view();
    }
    if (method === "POST" && suffix === "reconciliation-drafts" && section.receipt) {
      return json({ receipt: section.receipt, recordedAt: iso(instant) }, 201);
    }
    if (section.skill !== "listening") return failure("SECTION_ATTEMPT_NOT_FOUND", undefined, 404);
    if (method === "PUT" && suffix === "audio-checkpoint" && section.status === "in_progress") {
      section.audioCheckpointMs = Math.max(0, Number(data.audioCheckpointMs) || 0);
    } else if (method === "POST" && suffix === "pause" && section.status === "in_progress") {
      section.pausedRemaining = Math.max(0, Date.parse(section.deadlineAt) - instant);
      section.audioCheckpointMs = Math.max(0, Number(data.audioCheckpointMs) || 0);
      section.status = "paused_audio";
    } else if (method === "POST" && suffix === "resume" && section.status === "paused_audio") {
      section.status = "in_progress";
      section.deadlineAt = iso(instant + section.pausedRemaining);
      section.resumeCount += 1;
    } else if (method === "POST" && suffix === "audio-incidents") {
      return json(publicSection(section, instant), 201);
    } else {
      return failure("SECTION_NOT_IN_PROGRESS");
    }
    save(state);
    return view();
  }

  return async (request) => {
    try {
      const { pathname } = new URL(request.url);
      const method = request.method;
      const instant = now();
      const state = load();
      synchronize(state, instant);
      const data = request.body ? await request.json() : {};
      if (pathname === "/api/healthz" && method === "GET") {
        return json({ status: "ok", version: revision, mode: "browser-only" });
      }
      if (pathname === "/api/term-test/releases/" + releaseId && method === "GET") return json(release);
      if (pathname === "/api/term-test/releases/" + releaseId + "/entry-session" && method === "POST") {
        const attempt = state.attempts[data.studentId];
        return json({ verified: attempt?.attemptId === data.attemptId && data.sectionOrder === "reading_first" });
      }
      if (pathname === "/api/term-test/attempts" && method === "POST") {
        const student = students.find(({ studentId }) => studentId === data.studentId);
        if (!student || data.termTestReleaseId !== releaseId || data.sectionOrder !== "reading_first") {
          return failure("STUDENT_NOT_IN_CLASS", "Chọn học viên thử và luồng Đọc trước.");
        }
        const prior = state.attempts[student.studentId];
        if (prior) return json(publicAttempt(prior, instant), 201);
        const attempt = {
          attemptId: id(),
          termTestReleaseId: releaseId,
          student,
          status: "provisional",
          sectionOrder: "reading_first",
          sections: skills.map((skill, index) => ({
            sectionAttemptId: id(), skill, status: index === 0 ? "ready" : "locked",
            startedAt: null, deadlineAt: null, resumeCount: 0, audioCheckpointMs: null, receipt: null,
            answers: {},
          })),
        };
        state.attempts[student.studentId] = attempt;
        save(state);
        return json(publicAttempt(attempt, instant), 201);
      }

      const attemptPath = pathname.match(/^\/api\/term-test\/attempts\/([^/]+)(?:\/(.*))?$/);
      const sectionPath = pathname.match(/^\/api\/term-test\/section-attempts\/([^/]+)\/([^/]+)$/);
      const attempts = Object.values(state.attempts);
      if (attemptPath) {
        const [, attemptId, suffix = ""] = attemptPath;
        const attempt = attempts.find((candidate) => candidate.attemptId === attemptId);
        if (!attempt) return failure("ATTEMPT_NOT_FOUND", undefined, 404);
        if (method === "GET" && suffix === "") return json(publicAttempt(attempt, instant));
        if (method === "GET" && suffix === "exam") return json(exam);
        if (method === "GET" && suffix === "scores") return json(scores(attempt));
        if (method === "PUT" && suffix === "presence") return json({ receivedAt: iso(instant) });
        if (method === "DELETE" && suffix === "session") return json({ closed: true });
      } else if (sectionPath) {
        const [, sectionId, suffix] = sectionPath;
        for (const attempt of attempts) {
          const section = attempt.sections.find((candidate) => candidate.sectionAttemptId === sectionId);
          if (section) return handleSection(state, attempt, section, suffix, method, data, instant);
        }
      }
      return failure("NOT_FOUND", undefined, 404);
    } catch (error) {
      if (error instanceof DOMException && ["QuotaExceededError", "SecurityError"].includes(error.name)) {
        return failure("INTERNAL_ERROR", "Trình duyệt chưa lưu được. Hãy kiểm tra quyền lưu dữ liệu cho trang này.", 503);
      }
      if (error instanceof SyntaxError) return failure("BAD_REQUEST", "Dữ liệu thử không đọc được.", 400);
      throw error;
    }
  };
}
