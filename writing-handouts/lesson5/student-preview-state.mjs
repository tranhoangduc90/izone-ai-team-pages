import {beginCheck, canEdit, createState, finishCheck, openIdea2} from '../lesson5-demo/core.mjs?v=20261230-preview';
import {workflowFor} from '../shared/workflow.mjs?v=20261109-l3-v1&ideas=20261215-ideas';

export function copyLesson5({lesson, classRef, row, source}, ref) {
  if (lesson.activity !== 'lesson5' || !lesson.classes.includes(classRef) ||
      !row?.studentRef || !row.displayName ||
      (row.sessionRef ? !source || source.ref !== row.sessionRef || source.activity !== 'lesson5' ||
        source.classRef !== classRef || source.studentRef !== row.studentRef : source !== null)) {
    throw Error('Bài vừa đọc không khớp học viên đã chọn.');
  }

  const state = createState(0, lesson);
  if (source) {
    for (const field of Object.keys(state.responses)) {
      if (typeof source.responses?.[field] === 'string') state.responses[field] = source.responses[field];
    }
    for (const [key, step] of Object.entries(state.steps)) {
      const previous = source.steps?.[key];
      if (!previous) continue;
      step.history = structuredClone(previous.history || []);
      step.status = previous.status === 'pending'
        ? (step.history.length ? 'revision' : 'draft') : previous.status;
      if (previous.status !== 'pending') {
        step.approval = structuredClone(previous.approval);
        step.error = structuredClone(previous.error);
      }
    }
    state.idea2Open = source.idea2Open === true;
  }

  return {
    name: row.displayName, empty: !source,
    lesson: {...structuredClone(lesson), classes: [classRef], defaultClass: classRef},
    session: {
      ...state, ref, studentRef: ref, activity: 'lesson5', classRef,
      processing: {}, vocabulary: structuredClone(source?.vocabulary || {}),
      teacherComments: structuredClone(source?.teacherComments || []),
      commentThreads: structuredClone(source?.commentThreads || []),
      submittedSections: Object.keys(state.steps).filter(key => state.steps[key].history.length)
    }
  };
}

export function localStudentCopy({lesson, session, name}) {
  const state = structuredClone(session);
  const policy = workflowFor(lesson);
  const receipts = new Map();
  const result = () => ({ok: true, session: structuredClone(state)});
  const invalid = (error, status = 400) => ({status, data: {ok: false, error}});
  const success = (data = result()) => ({status: 200, data});
  const storage = new Map();
  const base = '/lesson5-copy';
  const path = base + '/sessions/' + state.ref;

  function request(url, {method = 'GET', body} = {}) {
    if (url === base + '/lessons/lesson5' && method === 'GET') return success({ok: true, lesson});
    if (url === base + '/roster?activity=lesson5' && method === 'GET') {
      return success({ok: true, classes: [{
        classRef: state.classRef, students: [{studentRef: state.studentRef, displayName: name}]
      }]});
    }
    const input = body ? JSON.parse(body) : {};
    if (url === base + '/sessions' && method === 'POST') {
      if (input.activity !== state.activity || input.classRef !== state.classRef ||
          input.studentRef !== state.studentRef) return invalid('SESSION_OWNER_MISMATCH', 403);
      return success({...result(), token: 'copy'});
    }
    if (url === path && method === 'GET') return success();
    if (!url.startsWith(path + '/')) return invalid('NOT_FOUND', 404);

    const action = url.slice(path.length + 1);
    const known = input.requestId && receipts.get(input.requestId);
    const signature = JSON.stringify([action, input]);
    if (known) return known.signature === signature ? known.reply : invalid('REQUEST_ID_CONFLICT', 409);
    if (input.baseVersion !== undefined && input.baseVersion !== state.version) {
      return invalid('VERSION_CONFLICT', 409);
    }

    let reply;
    if (method === 'PUT' && action === 'responses') {
      if (input.displayLoss) return success();
      const changes = Object.entries(input.responses || {});
      if (changes.some(([key, value]) =>
        typeof value !== 'string' || !policy.order.some(step => policy.fields[step].includes(key) && canEdit(state, step)))) {
        return invalid('FIELD_LOCKED', 409);
      }
      for (const [key, value] of changes) state.responses[key] = value.slice(0, 4000);
      state.version++;
      reply = success();
    } else if (method === 'POST' && action === 'checks') {
      if (!Object.hasOwn(state.steps, input.section)) return invalid('CHECK_INVALID');
      const check = beginCheck(state, input.section, input.requestId);
      if (!check.ok) return invalid(check.error === 'EMPTY' ? 'EMPTY_RESPONSE' : 'STEP_LOCKED', 422);
      finishCheck(state, check.ticket, 'passed', 'Kết quả mô phỏng. Bạn có thể thử tiếp trên bản sao.');
      if (!state.submittedSections.includes(input.section)) state.submittedSections.push(input.section);
      state.version++;
      reply = success({...result(), jobRef: input.requestId});
    } else if (method === 'POST' && action === 'idea2') {
      if (!openIdea2(state)) return invalid('STEP_LOCKED', 409);
      state.version++;
      reply = success();
    } else if (method === 'POST' && action === 'edit' && Object.hasOwn(state.responses, input.field) &&
        typeof input.value === 'string' && input.value.trim()) {
      state.responses[input.field] = input.value.slice(0, 4000);
      state.version++;
      reply = success();
    } else {
      return invalid('PREVIEW_ONLY', 422);
    }
    if (input.requestId) receipts.set(input.requestId, {signature, reply});
    return reply;
  }

  return {
    base, request,
    drafts: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    }
  };
}
