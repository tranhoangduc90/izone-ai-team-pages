// Same database, durability and receipt handling as existing tabs. Pipeline
// independent reads *inside* one bounded readwrite transaction. Never depend
// on an in-memory balance or a cached ticket from a previous transaction.
import { IndexedOutbox as LegacyOutbox } from './outbox.mjs';

export class IndexedOutbox extends LegacyOutbox {
  async putMany(rows) {
    if (!Array.isArray(rows) || !rows.length || rows.length > 32) throw new Error('OUTBOX_BATCH_INVALID');
    return this.transaction((tx, done, fail) => {
      const events = tx.objectStore('events');
      const contexts = tx.objectStore('contexts');
      const usage = tx.objectStore('usage');
      const previous = new Map(), tickets = new Map();
      const snapshot = rows.map(({binding, event, auth}) => {
        if (!previous.has(event.id)) previous.set(event.id, events.get(event.id));
        if (!tickets.has(binding)) tickets.set(binding, contexts.get('latest:' + binding));
        return {binding, event, auth};
      });
      // All preceding requests in the same transaction finish first. The
      // second group of reads is chosen using the ticket actually in force.
      const balance = usage.get('bytes');
      balance.onsuccess = () => {
        try {
          const scopeReads = new Map(), planned = new Map();
          const enc = new TextEncoder();
          let used = balance.result || 0;
          const add = bytes => {
            if (used + bytes > this.maxBytes) throw new Error('OUTBOX_BUDGET_REACHED');
            used += bytes;
          };
          for (const {binding, event, auth} of snapshot) {
            const latest = tickets.get(binding).result;
            const effective = latest?.binding === binding ? latest.auth : auth;
            const contextId = effective?.ticket ? effective.ticketId : '';
            if (effective?.ticket && !/^[0-9a-f-]{36}$/i.test(contextId || '')) throw new Error('OUTBOX_CONTEXT_INVALID');
            const old = planned.get(event.id) || previous.get(event.id).result;
            if (old) {
              if (old.binding !== binding || JSON.stringify(old.event) !== JSON.stringify(event))
                throw new Error('OUTBOX_ID_CONFLICT');
              continue;
            }
            const bytes = enc.encode(JSON.stringify(event)).length + binding.length + contextId.length;
            add(bytes);
            planned.set(event.id, {id:event.id, binding, bytes, event, contextId, queuedAt:Date.now()});
            if (!contextId) continue;
            const known = scopeReads.get(contextId);
            const text = JSON.stringify(effective);
            if (known) {
              if (known.binding !== binding || known.text !== text) throw new Error('OUTBOX_CONTEXT_CONFLICT');
            } else {
              scopeReads.set(contextId, {request:contexts.get(contextId), binding, text, effective});
            }
          }
          const write = () => {
            try {
              for (const [id, {request, binding, text, effective}] of scopeReads) {
                const current = request.result;
                if (current) {
                  if (current.binding !== binding || JSON.stringify(current.auth) !== text)
                    throw new Error('OUTBOX_CONTEXT_CONFLICT');
                } else {
                  const bytes = enc.encode(text).length + binding.length + id.length;
                  add(bytes);
                  contexts.add({id, binding, auth:effective, bytes});
                }
              }
              for (const row of planned.values()) events.add(row);
              if (planned.size) usage.put(used,'bytes');
              done(snapshot.length); // Resolves on transaction completion only.
            } catch (error) { fail(error); }
          };
          if (!scopeReads.size) write();
          else [...scopeReads.values()].at(-1).request.onsuccess = write;
        } catch (error) { fail(error); }
      };
    });
  }
}
