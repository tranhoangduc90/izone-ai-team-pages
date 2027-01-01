// Personal entry URLs identify the assignment. Only the signed-in service can resolve a learner's work.
const homework = /^hw-classroom-writing-lesson([12])-[1-9]\d{0,19}-[1-9]\d{0,19}$/;
const unavailable = () => new Error('Chưa xác minh được đúng lượt Fast Food. Hãy mở lại từ Docs của bạn.');

export async function resolveEntry(query, person, access, api) {
  const explicit = query.get('fastFood');
  const assignment = query.get('assignment');
  const lesson = homework.exec(assignment || '')?.[1];
  const personal = lesson && person.role === 'student' && query.has('documentId') && query.get('workspace') === 'k67';
  if (!explicit && (!personal || query.get('view') === 'assignments' || query.has('submission'))) return null;
  if (query.getAll('fastFood').length > 1 || !person.fastFood) throw unavailable();
  // Teacher and workspace links already contain the server-issued reference. Open rechecks access.
  if (!personal) return explicit;
  if (!access?.verifiedDocsOwner() || ['assignment','documentId','workspace'].some(key => query.getAll(key).length !== 1))
    throw unavailable();
  const cards = await api('/fast-food/list', {});
  if (!Array.isArray(cards)) throw unavailable();
  const matches = cards.filter(row => row?.assignmentId === assignment);
  const card = matches[0];
  if (matches.length !== 1 || card.lesson !== Number(lesson) || card.trial ||
      !/^[a-f0-9]{64}$/.test(card.ref) || (explicit && explicit !== card.ref)) throw unavailable();
  return card.ref;
}
