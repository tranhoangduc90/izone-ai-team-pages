// Only called after practiceRecovery checks the current attempt and lease.
// The nested draft is the server copy, even after the flat view restores local edits.
export function alignListeningClock(attempt, recovery, lesson) {
  const {draft, route} = attempt;
  const local = recovery.snapshot;
  if (route?.clock !== 'audio-v1' || attempt.progressRecovery ||
      draft?.phase !== 'listening') return recovery;
  const raw = local.audioPosition;
  const saved = draft.audioPosition;
  if (!Number.isFinite(raw) || raw <= 0 || Math.round(raw * 1000) / 1000 !== saved) return recovery;
  if (route.variant === 'parts34') {
    const boundary = lesson?.readAheadMs;
    if (!(boundary > 0) || (raw * 1000 < boundary) !== (saved * 1000 < boundary)) return recovery;
  } else if (route.variant !== 'full' || lesson?.readAheadMs) return recovery;

  // Match the server comparison. JSON key order can change in storage.
  const sorted = (_, value) => value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]])) : value;
  const content = snapshot => JSON.stringify({...snapshot, audioPosition:saved, activeMs:0}, sorted);
  if (content(draft) !== content(local)) return recovery;
  return {...recovery, snapshot:{...local, audioPosition:saved}};
}

// Only the outbound checkpoint is quantized. Playback and the on-screen
// gate use the actual audio clock. Never let nearest-ms rounding unlock Q31.
export function listeningSnapshotPosition(attempt,lesson) {
  const raw=attempt.audioPosition || 0;
  const boundary=lesson?.readAheadMs;
  if (attempt.route?.clock==='audio-v1' && attempt.route.variant==='parts34' &&
      attempt.phase==='listening' && boundary>0 && raw*1000<boundary &&
      Math.round(raw*1000)===boundary) return (boundary-1)/1000;
  return raw;
}
