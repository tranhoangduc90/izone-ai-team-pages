// One old, sealed batch at a time. The live binding retains its own transport
// and independent retry budget. Never touch a receipt, payload or destination.
export function legacyRetry(fetcher = globalThis.fetch, {
  now = () => performance.now(), random = Math.random, wall = Date.now
} = {}) {
  let key, failures = 0, retryAt = 0, waitFor = 0;
  return {
    async fetch(...args) {
      const response = await fetcher(...args);
      const hint = response.headers?.get?.('Retry-After')?.trim();
      if (!response.ok && hint) {
        const ms = /^\d+$/.test(hint) ? Number(hint) * 1000 : Date.parse(hint) - wall();
        if (Number.isFinite(ms) && ms > 0) waitFor = ms;
      }
      return response;
    },
    begin(binding, ticket, firstId) {
      const current = JSON.stringify([binding, ticket, firstId]);
      if (key !== current) { key = current; failures = 0; retryAt = 0; }
      if (now() < retryAt) return false;
      waitFor = 0;
      return true;
    },
    success() { key = undefined; failures = 0; retryAt = 0; },
    fail(error) {
      const code = error?.code || error?.message || '';
      const http = /^JOURNAL_HTTP_(\d{3})$/.exec(code);
      const denied = http && Number(http[1]) >= 400 && Number(http[1]) < 500
        && !['408','425','429'].includes(http[1]);
      if (denied || /^(JOURNAL_TICKET_(EXPIRED|INVALID)|UNKNOWN_JOURNAL_DESTINATION|SEALED_BATCH_.*|LEGACY_SCOPE_CHANGED)$/.test(code)) {
        retryAt = Infinity;
        return 'LEGACY_SCOPE_REAUTHORIZATION_REQUIRED';
      }
      // Five quick attempts at most. Continue in the background at 45-60s.
      const ceiling = Math.min(60_000, 2000 * 2 ** Math.min(failures++, 5));
      retryAt = now() + Math.max(waitFor, ceiling * (0.75 + 0.25 * random()));
      return 'LEGACY_OUTBOX_DRAIN_FAILED';
    }
  };
}
