const key = 'izone:writing67:lesson9-entry';
const assignmentPattern = /^hw-(?:k67-writing-lesson8-[1-9]\d{0,17}|classroom-writing-lesson8-[1-9]\d{0,19}-[1-9]\d{0,19})$/;
const valid = value => assignmentPattern.test(value?.assignmentId || '') && /^[\w-]{20,200}$/.test(value?.documentId || '');

export function rememberLesson9Entry(context) {
  if (!valid(context)) throw Error('WRITING_ENTRY_REQUIRED');
  sessionStorage.setItem(key, JSON.stringify({ assignmentId: context.assignmentId, documentId: context.documentId }));
}

export function lesson9Entry(search = location.search) {
  const query = new URLSearchParams(search);
  if (query.get('from') !== 'lesson8' || query.get('mode') !== 'student' ||
      query.get('workspace') !== 'k67' || query.has('documentId')) return null;
  try {
    const context = JSON.parse(sessionStorage.getItem(key));
    return valid(context) && context.assignmentId === query.get('assignment') ? context : null;
  } catch { return null; }
}
