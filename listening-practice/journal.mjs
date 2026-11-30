import { SpeakingDurableOutbox } from '../speaking-homework/journal/speaking-durable-outbox.mjs?v=20261117-cloud-r1';
import { createRecorder, fetchTransport } from '../speaking-homework/journal/recorder.mjs?v=20261117-speaking-cloud-r1';

const product = 'listening-practice';
const cloudEndpoint = 'https://izone-listening-practice-journal-ingress.tranhoangduc90.workers.dev/api/listening-practice67/journal-events';
const digest = /^[a-f0-9]{64}$/;
const uuid = /^[a-f0-9-]{36}$/i;
const valid = grant => digest.test(grant?.bindingId || '') && typeof grant.ticket === 'string' &&
  uuid.test(grant.ticketId || '') && Number.isSafeInteger(grant.issuedAt) &&
  Number.isSafeInteger(grant.expiresAt) && grant.expiresAt > Date.now();
const authFrom = ({ ticket, ticketId, issuedAt, expiresAt }) => ({ ticket, ticketId, issuedAt, expiresAt });

function packet(event) {
  const { id, pageVisitId, sequence, occurredAt, elapsedMs, build, type, data } = event;
  const base = { id, pageVisitId, sequence, occurredAt, elapsedMs, build, dataSchemaVersion: 1 };
  if (type === 'sequence_gap') return { ...base, kind: 'capture.health', traceId: id,
    data: { state: 'sequence_gap', lostCount: data.lostCount } };
  if (type === 'storage_degraded') return { ...base, kind: 'capture.health', traceId: id, data: { state: 'memory_only' } };
  const { kind, traceId, requestId, fields } = data;
  return { ...base, kind, traceId, ...(requestId ? { requestId } : {}), data: fields };
}

class CloudOutbox extends SpeakingDurableOutbox {
  nextBatch({ maxCount = 40, maxBytes = 32 * 1024 } = {}) {
    return super.nextBatch({ maxCount: Math.min(maxCount, 40), maxBytes: Math.min(maxBytes, 32 * 1024) });
  }
}

async function expired(outbox, cutoff, skip) {
  await outbox.ready;
  return new Promise((resolve, reject) => {
    const tx = outbox.db.transaction(['contexts', 'events']);
    const index = tx.objectStore('events').index('context');
    const cursor = tx.objectStore('contexts').openCursor();
    const pending = new Map();
    tx.oncomplete = () => resolve(pending);
    tx.onabort = () => reject(new Error('LISTENING_PRACTICE_OUTBOX_READ_FAILED'));
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (!row || pending.size >= 16) return;
      const { id, binding, auth, blocked } = row.value;
      if (id.startsWith('latest:') || !digest.test(binding) || pending.has(binding) || skip.has(binding) ||
          !blocked && auth?.expiresAt > cutoff) {
        row.continue();
        return;
      }
      const count = index.count(id);
      count.onsuccess = () => {
        if (count.result) pending.set(binding, auth);
        row.continue();
      };
    };
  });
}

function createLane(endpoint, lane, getContexts) {
  const isCloud = lane === 'cloud';
  const Store = isCloud ? CloudOutbox : SpeakingDurableOutbox;
  const outbox = new Store({ name: 'izone-' + product + '-journal' + (isCloud ? '-cloud' : '') + '-v1',
    maxBytes: 2 * 1024 * 1024 });
  const send = fetchTransport(endpoint);
  let active = null, stopped = false, recovering = false, retryAt = 0;
  const skippedUntil = new Map();
  const recorder = createRecorder({ outbox, context: () => active, durableBatches: true,
    build: product + '-journal-20261201',
    transport: (body, options) => send({ ...body, events: body.events.map(packet) }, options) });
  const flush = options => { void recorder.flush(options).catch(() => {}); };
  async function recover() {
    const now = Date.now();
    if (stopped || recovering || now < retryAt) return;
    recovering = true;
    retryAt = now + 12_000;
    try {
      for (const [binding, until] of skippedUntil) if (until <= now) skippedUntil.delete(binding);
      const pending = await expired(outbox, now + 60_000, skippedUntil);
      if (stopped || !pending.size) return;
      const body = { bindingIds: [...pending.keys()], lane };
      if (isCloud) body.previousCloudGrants = [...pending.values()].flatMap(auth =>
        typeof auth?.ticket === 'string' && auth.ticket.length <= 8192 && uuid.test(auth.ticketId || '') &&
        Number.isSafeInteger(auth.issuedAt) ? [{ ticket: auth.ticket, ticketId: auth.ticketId, issuedAt: auth.issuedAt }] : []);
      const reply = await getContexts(body);
      const renewed = new Set();
      for (const grant of Array.isArray(reply?.contexts) ? reply.contexts : []) {
        if (stopped) return;
        if (!valid(grant) || grant.archiveLane !== lane || !pending.has(grant.bindingId) || renewed.has(grant.bindingId)) continue;
        const auth = authFrom(grant);
        await outbox.renewBinding(grant.bindingId, auth);
        if (active?.bindingId === grant.bindingId) active.auth = auth;
        renewed.add(grant.bindingId);
      }
      for (const binding of pending.keys()) if (!renewed.has(binding)) skippedUntil.set(binding, now + 60_000);
      if (renewed.size) flush({ force: true });
    } finally {
      recovering = false;
    }
  }
  return {
    bind(grant) {
      if (stopped || !valid(grant)) return null;
      const captured = { bindingId: grant.bindingId, auth: authFrom(grant) };
      active = captured;
      void outbox.renewBinding(captured.bindingId, captured.auth).catch(() => {});
      const emit = (kind, fields, traceId, requestId) => recorder.record('listening_diagnostic',
        { kind, traceId: traceId || crypto.randomUUID(), ...(requestId ? { requestId } : {}), fields }, captured);
      return {
        control: (fields, traceId, requestId) => emit('control.exchange', fields, traceId, requestId),
        audio: (fields, traceId) => emit('audio.state', fields, traceId),
        visibility: fields => emit('page.visibility', fields),
      };
    },
    flush,
    recover() { void recover().catch(() => {}); },
    async stop() {
      stopped = true;
      try { await recorder.flush({ force: true, keepalive: true }); }
      finally { await recorder.stop(); await recorder.idle(); await outbox.close(); }
    },
  };
}

export function startListeningPracticeJournal(endpoint, getContexts) {
  const legacy = createLane(endpoint, 'collector', getContexts);
  const cloud = createLane(cloudEndpoint, 'cloud', getContexts);
  let current = null, stopped = false;
  async function refresh(channel) {
    if (!channel || channel.checking || stopped) return;
    channel.checking = true;
    try {
      const reply = await getContexts({ bindingIds: [channel.bindingId], lane: 'preferred' }).catch(() => null);
      if (stopped || current !== channel) return;
      const grants = Array.isArray(reply?.contexts) ? reply.contexts : [];
      const grant = grants.find(value => value?.archiveLane === 'cloud' && value.bindingId === channel.bindingId && valid(value));
      channel.cloud = grant ? cloud.bind(grant) : null;
      channel.expiresAt = channel.cloud ? Math.min(Date.now() + 75_000, grant.expiresAt) : 0;
    } finally { channel.checking = false; }
  }
  const poll = () => { void refresh(current).catch(() => {}); };
  const tick = (options, renew = true) => {
    if (renew && current) {
      legacy.recover();
      cloud.recover();
    }
    legacy.flush(options);
    cloud.flush(options);
  };
  const online = () => { poll(); tick({ force: true }); };
  const pagehide = () => tick({ force: true, keepalive: true }, false);
  const routeTimer = setInterval(poll, 60_000);
  const flushTimer = setInterval(() => tick(), 12_000);
  addEventListener('online', online);
  addEventListener('pagehide', pagehide);
  return {
    bind(grant) {
      if (stopped) return null;
      const collector = legacy.bind(grant);
      if (!collector) return null;
      if (current?.bindingId !== grant.bindingId) {
        current = { bindingId: grant.bindingId, expiresAt: 0 };
        poll();
      }
      const channel = current;
      const selected = () => Date.now() < channel.expiresAt ? channel.cloud ?? collector : collector;
      return {
        control: (...args) => selected().control(...args),
        audio: (...args) => selected().audio(...args),
        visibility: (...args) => selected().visibility(...args),
      };
    },
    stop() {
      if (stopped) return;
      stopped = true;
      current = null;
      clearInterval(routeTimer);
      clearInterval(flushTimer);
      removeEventListener('online', online);
      removeEventListener('pagehide', pagehide);
      void legacy.stop().catch(() => {});
      void cloud.stop().catch(() => {});
    },
  };
}
