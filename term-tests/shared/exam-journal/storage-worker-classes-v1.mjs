// Dedicated to one journal store. No HTTP access or exam API operations.
// Keep strict IndexedDB durability and the existing ticket/byte checks.
import { IndexedOutbox } from './outbox-classes-v1.mjs';

const allowed = new Set(['putMany', 'renewBinding', 'acknowledge', 'nextBatch', 'list', 'size', 'blockContext', 'close']);
let store, previous = 0;
self.onmessage = async ({data}) => {
  const {id, method, args} = data || {};
  try {
    if (id !== previous + 1 || !Array.isArray(args)) throw new Error('OUTBOX_MESSAGE_INVALID');
    previous = id;
    let result;
    if (method === 'open' && !store) {
      store = new IndexedOutbox(args[0]);
      await store.ready;
    } else {
      if (!store || !allowed.has(method)) throw new Error('OUTBOX_OPERATION_INVALID');
      result = await store[method](...args);
    }
    self.postMessage({id, ok:true, result});
  } catch (error) {
    const code = /^OUTBOX_[A-Z_]{1,80}$/.test(error?.message || '') ? error.message : 'OUTBOX_UNAVAILABLE';
    self.postMessage({id, ok:false, code});
  }
};
