// Reopening a cached page must not enable saves until its saved attempt is current.
export async function verifyReviewOwner({read, identity, lastSavedAt, current, release, reload}) {
  let saved;
  try {
    saved = await read();
  } catch (error) {
    if (!current()) return false;
    release();
    throw error;
  }
  if (!current()) return false;
  const expected = identity();
  const actual = saved?.identity;
  if (!expected?.attemptId || !actual ||
      !['attemptId', 'studentRef', 'classCode', 'generation'].every(key => actual[key] === expected[key]) ||
      saved._savedAt > lastSavedAt()) {
    release();
    reload();
    return false;
  }
  return true;
}
