// Lesson 9 still uses the editor's existing draft storage. Bind a saved
// revision to the learner verified at the document entry, never to a name.
export function lesson9Scope(session, verifiedStudent) {
  if (session?.activity !== 'lesson9' || session.studentRef !== verifiedStudent) return null;
  const ids=[session.classRef, session.studentRef, session.ref];
  if (!ids.every(id=>typeof id==='string' && id.trim())) return null;
  return JSON.stringify(ids);
}

export function disposition(saved, session, student) {
  const owner=lesson9Scope(session,student);
  if (!owner || saved?.ref!==session.ref || saved.owner!==owner) return 'hidden';
  return Number.isSafeInteger(saved.version) && saved.version===session.version ? 'restore' : 'compare';
}

export function saveBlock(code) {
  if (code==='LESSON9_ROSTER_REMOVED') return 'removed';
  if (code==='LESSON9_ROSTER_PENDING') return 'pending';
  return null;
}
