// Each proof has a separate retry clock. Never serialize the proof into
// diagnostics, persistent storage or a timer from another exam.
export function retryAfterMs(response, now = Date.now()) {
  const value = response?.headers?.get?.('Retry-After')?.trim?.();
  if (!value) return 0;
  const ms = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - now;
  return Number.isFinite(ms) ? Math.max(0, ms) : 0;
}
export function retryDelay(attempt, floor = 0, random = Math.random) {
  const cap = Math.min(20000, 1600 * 2 ** Math.min(4, Math.max(0, attempt - 1)));
  // A server-wide Retry-After is a lower bound, not a rendezvous time.
  return Math.ceil(Math.max(floor, cap / 2) + random() * cap / 2);
}
export function terminalStatus(status) {
  return status >= 400 && status < 500 && ![408, 425, 429].includes(status);
}
export function proofPacing(clock = Date.now, random = Math.random) {
  const due = new Map();
  return {
    waiting(key) { return clock() < (due.get(key)?.at || 0); },
    clear(key) { due.delete(key); },
    reset() { due.clear(); },
    failed(key, response, invalid = false) {
      const count = Math.min(6, (due.get(key)?.count || 0) + 1);
      const now = clock();
      const at = invalid || terminalStatus(response?.status) ? Infinity
        : now + retryDelay(count, retryAfterMs(response, now), random);
      due.delete(key);
      due.set(key, {count, at});
      if (due.size > 16) due.delete(due.keys().next().value);
    }
  };
}
