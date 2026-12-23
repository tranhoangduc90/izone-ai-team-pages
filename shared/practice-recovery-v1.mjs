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

// Restore only the fields the product already accepts for preserving an in-flight edit.
// Old partial snapshots keep server defaults. Never copy a cached identity, route or server draft.
export function restorePracticeView(attempt, recovery, remainingMs, snapshotFrom) {
  const {snapshot} = recovery;
  for (const key of Object.keys(snapshotFrom(attempt))) {
    if (Object.prototype.hasOwnProperty.call(snapshot, key)) attempt[key] = snapshot[key];
  }
  if (Number.isFinite(remainingMs) && remainingMs >= 0)
    attempt.remainingMs = Math.min(attempt.remainingMs, remainingMs);
}

function validId(value) {
  return typeof value==='string' && value.trim().length>0;
}

// Compare JSON from the two Practice services. Only their activeMs field
// is ignored. The product must apply its own audio rules before comparison.
export function practiceDraftRelation(attempt,local) {
  if (!validId(attempt?.id) || !validId(attempt.leaseId) || !['running','paused'].includes(attempt.status)) return 'separate';
  const candidate=practiceRecovery(attempt,local);
  if (!candidate || attempt.draft?.sequence!==attempt.sequence) return 'separate';
  if (local.pendingOperation) return 'pending';
  if (candidate.snapshot.sequence>attempt.sequence) return 'ahead';
  const sorted=(_,value)=>value && typeof value==='object' && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])) : value;
  const content=snapshot=>JSON.stringify({...snapshot,activeMs:0},sorted);
  return content(candidate.snapshot)===content(attempt.draft)?'same':'conflict';
}

// A tab remembers the exact value it restored or wrote. Never treat a later
// storage event as permission to overwrite the other tab's checkpoint.
// Only a successful server handoff may replace another attempt or lease.
// This is a synchronous stale-write check, not a cross-process transaction.
export function practiceDraftTarget(previous, observed, next, handoff = false) {
  if (!validId(next?.attemptId) || !validId(next.lease?.id) || !Number.isSafeInteger(next.snapshot?.sequence) || next.snapshot.sequence < 0) return 'separate';
  if (previous !== observed) return 'separate';
  if (previous === null) return 'current';
  let saved;
  try { saved = JSON.parse(previous); } catch { return 'separate'; }
  if (!validId(saved?.attemptId) || !Number.isSafeInteger(saved.snapshot?.sequence) ||
      saved.snapshot.sequence < 0) return 'separate';
  if (saved.attemptId !== next.attemptId || saved.lease?.id !== next.lease.id)
    return handoff === true ? 'handoff' : 'separate';
  if (saved.snapshot.sequence >= next.snapshot.sequence) return 'separate';
  return 'current';
}

// One synchronous fallback per page instance and attempt. The page generates
// tabId afresh on load (duplicating a tab can copy its sessionStorage).
// A backup is never authority to resume, submit, or replay an operation.
function backupPrefix({product,bindingId,studentRef,attemptId}) {
  const scope=[product,bindingId,studentRef,attemptId];
  if (!scope.every(validId)) throw new TypeError('Missing draft scope');
  return 'practice-backup-v1:'+JSON.stringify(scope)+':';
}

export function practiceBackup(storage,scope,tabId) {
  const prefix=backupPrefix(scope);
  const {attemptId}=scope;
  if (!validId(tabId)) throw new TypeError('Invalid tab');
  const key=prefix+tabId;
  return {
    save(draft) {
      if (draft.attemptId!==attemptId) return false;
      const raw=JSON.stringify(draft);
      const old=storage.getItem(key);
      if (practiceDraftTarget(null,null,draft)!=='current') return false;
      if (old===raw) return true;
      if (old!==null) {
        if (practiceDraftTarget(old,old,draft)!=='current') return false;
        const pending=JSON.parse(old).pendingOperation;
        if (pending && JSON.stringify(pending)!==JSON.stringify(draft.pendingOperation)) return false;
      }
      storage.setItem(key,raw);
      return true;
    },
    // Call only after reconciling this exact snapshot and operation.
    release(confirmed) {
      if (confirmed.attemptId!==attemptId || storage.getItem(key)!==JSON.stringify(confirmed)) return false;
      storage.removeItem(key);
      return true;
    },
    // Discovery only. No other tab may delete or silently replay this data.
    candidates() {
      const candidates=[];
      for (let i=0;i<storage.length;i++) {
        const slot=storage.key(i);
        if (!slot?.startsWith(prefix)) continue;
        const raw=storage.getItem(slot);
        let draft;
        try { draft=JSON.parse(raw); } catch { continue; }
        if (draft?.attemptId===attemptId && practiceDraftTarget(null,null,draft)==='current')
          candidates.push(draft);
      }
      return candidates;
    }
  };
}

// Reuse the identity coordinator's short-lived connection pattern. The
// comparison and write must share an IndexedDB transaction, not a second
// storage engine. A lost completion signal never authorizes another write.
export function practiceCheckpoint(scope,stillCurrent,db=globalThis.indexedDB) {
  const key=backupPrefix(scope);
  const {attemptId}=scope;
  function access(change) {
    return new Promise((resolve,reject)=>{
      let connection,tx,done=false;
      const finish=(error,value)=>{
        if (done) return;
        done=true;
        clearTimeout(timer);
        connection?.close();
        if (error) reject(error);
        else resolve(value);
      };
      const fail=()=>finish(new Error('PRACTICE_STORAGE_UNKNOWN'));
      const timer=setTimeout(()=>{
        try { tx?.abort(); } catch { /* A transaction may already have committed. */ }
        fail();
      },2000);
      try {
        const open=db.open('izone-practice-checkpoint-v1',1);
        open.onupgradeneeded=()=>open.result.createObjectStore('draft');
        open.onerror=open.onblocked=fail;
        open.onsuccess=()=>{
          connection=open.result;
          if (done) { connection.close(); return; }
          try {
            if (!stillCurrent()) return fail();
            tx=connection.transaction('draft',change?'readwrite':'readonly');
            const store=tx.objectStore('draft');
            const get=store.get(key);
            let result;
            tx.onabort=tx.onerror=fail;
            tx.oncomplete=()=>{
              try {
                if (!stillCurrent() || result===undefined) return fail();
                finish(null,result);
              } catch { fail(); }
            };
            get.onsuccess=()=>{
              try {
                if (done || !stillCurrent()) return tx.abort();
                const raw=get.result===undefined?null:get.result;
                if (!change) {
                  if (raw!==null && JSON.parse(raw)?.attemptId!==attemptId) return tx.abort();
                  result=raw;
                  return;
                }
                if (change.receipt) {
                  result=false;
                  if (raw!==change.observed || raw===null) return;
                  const draft=JSON.parse(raw);
                  if (draft.attemptId!==attemptId ||
                      draft.pendingOperation?.payload?.operationId!==change.receipt) return;
                  draft.pendingOperation=null;
                  store.put(JSON.stringify(draft),key);
                  result=true;
                  return;
                }
                const {observed,next,handoff}=change;
                result=practiceDraftTarget(raw,observed,next,handoff);
                if (result==='separate') return;
                if (raw!==null) {
                  const prior=JSON.parse(raw);
                  if (prior.attemptId!==attemptId || prior.pendingOperation &&
                      JSON.stringify(prior.pendingOperation)!==JSON.stringify(next.pendingOperation)) {
                    result='separate';
                    return;
                  }
                }
                store.put(change.raw,key);
              } catch { tx.abort(); }
            };
          } catch { fail(); }
        };
      } catch { fail(); }
    });
  }
  return {
    read:()=>access(null),
    // The caller checks the server receipt against the account and attempt.
    // Clear only that operation. Retain the answers and the sequence.
    async acknowledge(observed,operationId) {
      if (!validId(operationId)) return false;
      return access({observed,receipt:operationId});
    },
    async commit(observed,draft,handoff=false) {
      // Snapshot before yielding. A caller may continue typing during open().
      const raw=JSON.stringify(draft);
      const next=JSON.parse(raw);
      if (next?.attemptId!==attemptId) return 'separate';
      return access({observed,next,raw,handoff});
    }
  };
}
