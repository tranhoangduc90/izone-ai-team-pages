// A candidate for resuming a Practice attempt, never proof that a save was accepted.
// The server still checks the lease token and content at equal sequence numbers.
// Callers own the storage key, lesson limits, clock and the decision to resume.
export function practiceRecovery(attempt, local) {
  if (!attempt?.id || local?.attemptId !== attempt.id ||
      !attempt.leaseId || local.lease?.id !== attempt.leaseId) return null;
  const {snapshot, lease} = local;
  if (!Number.isSafeInteger(attempt.sequence) || attempt.sequence < 0 ||
      !Number.isSafeInteger(snapshot?.sequence) || snapshot.sequence < attempt.sequence) return null;
  return {lease, snapshot};
}

// Restore only the fields the product already accepts for preserving an in-flight edit.
// Old partial snapshots keep server defaults. Never copy a cached identity, route or server draft.
export function restorePracticeView(attempt, recovery, remainingMs, snapshotFrom) {
  const {snapshot} = recovery;
  for (const key of Object.keys(snapshotFrom(attempt))) {
    if (Object.prototype.hasOwnProperty.call(snapshot, key)) attempt[key] = snapshot[key];
  }
  if (Number.isFinite(remainingMs) && remainingMs >= 0)
    attempt.remainingMs = Math.min(attempt.remainingMs, remainingMs);
}

// A tab remembers the exact value it restored or wrote. Never treat a later
// storage event as permission to overwrite the other tab's checkpoint.
// Only a successful server handoff may replace another attempt or lease.
// This is a synchronous stale-write check, not a cross-process transaction.
export function practiceDraftTarget(previous, observed, next, handoff = false) {
  if (!next.attemptId || !Number.isSafeInteger(next.snapshot?.sequence) || next.snapshot.sequence < 0) return 'separate';
  if (previous !== observed) return 'separate';
  if (previous === null) return next.lease?.id ? 'current' : 'separate';
  let saved;
  try { saved = JSON.parse(previous); } catch { return 'separate'; }
  if (!saved?.attemptId || !Number.isSafeInteger(saved.snapshot?.sequence) ||
      saved.snapshot.sequence < 0) return 'separate';
  if (saved.attemptId !== next.attemptId || saved.lease?.id !== next.lease?.id)
    return handoff && next.lease?.id ? 'handoff' : 'separate';
  if (!saved.lease?.id || saved.snapshot.sequence >= next.snapshot.sequence) return 'separate';
  return 'current';
}
