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
