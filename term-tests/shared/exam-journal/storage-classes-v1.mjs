import { IndexedOutbox as LocalOutbox } from './outbox-classes-v1.mjs';

// Use the same database for the current browser and older tabs. The bridge
// sees one serial queue even during a worker failure. Sealed-batch callbacks
// close over private JS state and always execute on the original side.
export class JournalOutbox {
  constructor({name, maxBytes = 16 * 1024 * 1024, background = false, report, ...custom} = {}) {
    if (!background || typeof Worker !== 'function' || 'indexedDB' in custom ||
        typeof window === 'undefined') return new LocalOutbox({name, maxBytes, ...custom});
    this.options = {name, maxBytes};
    this.maxBytes = maxBytes;
    this.report = report;
    this.serial = Promise.resolve();
    this.count = this.seq = 0;
    try {
      this.thread = new Worker(new URL('./storage-worker-classes-v1.mjs', import.meta.url),
        {type:'module', name:'exam-journal-storage', credentials:'same-origin'});
      this.thread.onerror = event => { event.preventDefault(); this.fallback(); };
      this.thread.onmessageerror = () => this.fallback();
      this.thread.onmessage = ({data}) => {
        const r = this.inflight;
        if (!r || data?.id !== r.id || typeof data.ok !== 'boolean') return this.fallback();
        if (!data.ok && r.method === 'open') return this.fallback();
        this.inflight = null;
        clearTimeout(r.timer);
        if (!data.ok) return r.reject(new Error(data.code || 'OUTBOX_UNAVAILABLE'));
        // Returning a batch can immediately run the next read, canonicalization
        // and transport. Yield between the clone and that work on a visible
        // page. Never add a timer to writes, a hidden tab or a closing page.
        if (!this.closing && (r.method === 'list' || r.method === 'nextBatch') &&
            (data.result?.length || data.result?.events?.length) &&
            globalThis.document?.visibilityState === 'visible') {
          setTimeout(function resumeJournalBatch() { r.resolve(data.result); }, 0);
        } else r.resolve(data.result);
      };
      this.ready = this.enqueue('open', [this.options]);
      this.ready.catch(() => {});
    } catch {
      this.fallback();
      return new LocalOutbox(this.options);
    }
  }

  fallback() {
    if (this.thread) this.thread.terminate();
    this.thread = null;
    const r = this.inflight;
    this.inflight = null;
    if (r) {
      clearTimeout(r.timer);
      // Only idempotent database requests reach the worker. If a commit
      // raced with shutdown, putMany rechecks identity and event contents.
      r.resolve(this.direct(r.method, r.args));
    }
    if (!this.warned) {
      this.warned = true;
      try { this.report?.({status:'degraded', errorCode:'JOURNAL_OUTBOX_WORKER_FALLBACK'}); } catch {}
    }
  }

  async direct(method, args) {
    this.local ||= new LocalOutbox(this.options);
    return method === 'open' ? this.local.ready : this.local[method](...args);
  }

  async run(method, args) {
    if (method === 'transaction' || !this.thread) return this.direct(method, args);
    return new Promise((resolve,reject) => {
      const id = ++this.seq;
      const timer = setTimeout(() => this.fallback(), 1600);
      this.inflight = {id, method, args, timer, resolve, reject};
      try { this.thread.postMessage({id, method, args}); } catch { this.fallback(); }
    });
  }

  enqueue(method, args) {
    if (this.closing || this.count >= 32) return Promise.reject(new Error('OUTBOX_QUEUE_BUSY'));
    this.count++;
    const work = this.serial.then(() => this.run(method, args));
    const done = () => { this.count--; };
    this.serial = work.then(done, done);
    return work;
  }

  putMany(rows) {
    if (!Array.isArray(rows) || !rows.length || rows.length > 32)
      return Promise.reject(new Error('OUTBOX_BATCH_INVALID'));
    return this.enqueue('putMany', [rows.map(({binding,event,auth}) => ({binding,event,auth}))]);
  }
  async put(binding,event,auth) { await this.putMany([{binding,event,auth}]); return true; }
  list(...args) { return this.enqueue('list', args); }
  nextBatch(...args) { return this.enqueue('nextBatch', args); }
  acknowledge(...args) { return this.enqueue('acknowledge', args); }
  blockContext(...args) { return this.enqueue('blockContext', args); }
  renewBinding(...args) { return this.enqueue('renewBinding', args); }
  size() { return this.enqueue('size', []); }
  transaction(...args) { return this.enqueue('transaction', args); }
  close() {
    if (!this.closing) this.closing = this.serial.then(async () => {
      try {
        if (this.thread) await this.run('close', []);
      } finally {
        this.thread?.terminate();
        this.thread = null;
        if (this.local) await this.local.close();
      }
    });
    return this.closing;
  }
}
