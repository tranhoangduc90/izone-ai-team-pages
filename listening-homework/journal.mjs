import { startHomeworkJournal } from '../shared/reading-homework-journal.mjs?v=20261117-rh-route-r1';
import { SpeakingDurableOutbox as SealedOutbox } from '../speaking-homework/journal/speaking-durable-outbox.mjs?v=20261117-cloud-r1';
import { createRecorder } from '../speaking-homework/journal/recorder.mjs?v=20261117-speaking-cloud-r1';

const product = 'listening-homework';
const cloudEndpoint = 'https://izone-listening-homework-journal-ingress.tranhoangduc90.workers.dev/api/listening-homework67/journal-events';
const bindingPattern = /^[a-f0-9]{64}$/;
const ticketIdPattern = /^[a-f0-9-]{36}$/i;

function scanExpiredContexts(outbox, before, skip, remember) {
  return new Promise((resolve, reject) => {
    const tx = outbox.db.transaction(['contexts', 'events']);
    const contexts = tx.objectStore('contexts').openCursor();
    const events = tx.objectStore('events').index('context');
    const pending = new Set();
    tx.oncomplete = () => resolve([...pending]);
    tx.onabort = () => reject(new Error('LISTENING_OUTBOX_CONTEXTS_UNAVAILABLE'));
    contexts.onsuccess = () => {
      const cursor = contexts.result;
      if (!cursor || pending.size >= 16) return;
      const { id, binding, auth, blocked } = cursor.value;
      if (id.startsWith('latest:') || !bindingPattern.test(binding) || pending.has(binding) ||
          skip.has(binding) || !blocked && auth?.expiresAt > before) {
        cursor.continue();
        return;
      }
      const read = events.count(id);
      read.onsuccess = () => {
        if (read.result > 0) {
          pending.add(binding);
          remember?.(binding, auth);
        }
        cursor.continue();
      };
    };
  });
}

class ListeningOutbox extends SealedOutbox {
  async expiredBindings(before, skip) {
    await this.ready;
    return scanExpiredContexts(this, before, skip);
  }
}

export function startListeningHomeworkJournal(endpoint, assignmentCode, getContexts) {
  if (!/^67-listening-[a-z0-9-]{2,88}$/.test(assignmentCode) || typeof getContexts !== 'function') {
    throw new Error('LISTENING_JOURNAL_CONFIGURATION_INVALID');
  }
  let pendingProof = new Map();
  class CloudOutbox extends SealedOutbox {
    nextBatch({ maxCount = 40, maxBytes = 32 * 1024 } = {}) {
      // Leave room for the cloud archive envelope and identity fields.
      return super.nextBatch({ maxCount: Math.min(maxCount, 40), maxBytes: Math.min(maxBytes, 32 * 1024) });
    }

    async expiredBindings(before, skip) {
      await this.ready;
      const proof = new Map();
      const ids = await scanExpiredContexts(this, before, skip, (bindingId, auth) => {
        if (typeof auth?.ticket === 'string' && auth.ticket.length <= 8192 &&
            ticketIdPattern.test(auth.ticketId) && Number.isSafeInteger(auth.issuedAt)) {
          proof.set(bindingId, { ticket: auth.ticket, ticketId: auth.ticketId, issuedAt: auth.issuedAt });
        }
      });
      pendingProof = proof;
      return ids;
    }
  }
  async function contexts(bindingIds, lane, previousCloudGrants) {
    const value = await getContexts({ bindingIds, lane, ...(previousCloudGrants?.length ? { previousCloudGrants } : {}) });
    const contexts = Array.isArray(value?.contexts) ? value.contexts : [];
    return contexts.filter(context => bindingIds.includes(context?.bindingId));
  }
  const collector = startHomeworkJournal(endpoint, product, {
    fetcher: (href, options) => {
      const url = new URL(href);
      url.searchParams.set('assignmentCode', assignmentCode);
      return fetch(url, options);
    },
    Outbox: ListeningOutbox, recorderFactory: createRecorder, durableBatches: true,
    recoverContexts: async ids => (await contexts(ids, 'collector')).filter(grant => grant.archiveLane !== 'cloud'),
  });
  const cloud = startHomeworkJournal(cloudEndpoint, product, {
    Outbox: CloudOutbox, recorderFactory: createRecorder, durableBatches: true,
    outboxName: 'izone-listening-homework-journal-cloud-v1',
    recoverContexts: async ids => (await contexts(ids, 'cloud', ids.map(id => pendingProof.get(id)).filter(Boolean)))
      .filter(grant => grant.archiveLane === 'cloud'),
  });
  let current = null;
  let stopped = false;
  async function refreshRoute(channel) {
    if (!channel || stopped || channel.checking) return;
    channel.checking = true;
    try {
      const grants = await contexts([channel.bindingId], 'preferred').catch(() => []);
      if (stopped || channel !== current) return;
      const grant = grants.find(value => value.archiveLane === 'cloud');
      channel.cloud = grant ? cloud.bind(grant) : null;
      channel.expiresAt = channel.cloud ? Math.min(Date.now() + 75_000, grant.expiresAt) : 0;
    } finally {
      channel.checking = false;
    }
  }
  const refresh = () => { void refreshRoute(current).catch(() => {}); };
  const timer = setInterval(refresh, 60_000);
  addEventListener('online', refresh);
  return {
    bind(context) {
      if (stopped) return null;
      const legacy = collector.bind(context);
      if (!legacy) return null;
      const { bindingId } = context;
      const channel = current?.bindingId === bindingId ? current : { bindingId, expiresAt: 0 };
      if (channel !== current) {
        current = channel;
        cloud.recoverFor(bindingId);
        refresh();
      }
      const active = () => Date.now() < channel.expiresAt ? channel.cloud ?? legacy : legacy;
      return {
        queued: (...args) => active().queued(...args),
        begin: (...args) => active().begin(...args),
        observe: (...args) => active().observe(...args),
      };
    },
    stop() {
      stopped = true;
      current = null;
      pendingProof = new Map();
      clearInterval(timer);
      removeEventListener('online', refresh);
      collector.stop();
      cloud.stop();
    },
  };
}
