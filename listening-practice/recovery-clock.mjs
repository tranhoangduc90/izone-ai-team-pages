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
