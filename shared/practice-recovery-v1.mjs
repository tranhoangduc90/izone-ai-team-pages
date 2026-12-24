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
  if (saved.attemptId === next.attemptId && saved.snapshot.sequence > next.snapshot.sequence) return 'separate';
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

// Capture once, before dispatching the request. A later response cannot grant
// permission to replace changes made in another tab while the request ran.
export function observePracticeDraft(storage,key) {
  return {key,raw:storage.getItem(key)};
}

// Only pass a grant following a confirmed begin/resume/reset. Ordinary saves
// must stay on the same lease and advance the existing sequence.
// The primary key stays readable by already open pages.
export function savePracticeDraft(storage,key,draft,scope,tabId,grant,confirmed) {
  // Validate the scope before accessing either the primary or the backup.
  backupPrefix(scope);
  if (scope.attemptId!==draft?.attemptId || !validId(tabId)) throw Error('PRACTICE_DRAFT_SCOPE');
  const raw=JSON.stringify(draft);
  const previous=storage.getItem(key);
  const handoff=grant!==undefined && grant.key===key && grant.leaseId===draft.lease?.id &&
    grant.attemptId===draft.attemptId;
  const observed=grant===undefined?previous:grant.raw;
  if ((grant===undefined || handoff) &&
      practiceDraftTarget(previous,observed,draft,handoff)!=='separate') {
    const saved=previous===null?null:JSON.parse(previous);
    const pending=saved?.pendingOperation;
    const sameAttempt=saved?.attemptId===draft.attemptId;
    const retained=sameAttempt && JSON.stringify(pending)===JSON.stringify(draft.pendingOperation);
    const resolved=validId(pending?.payload?.operationId) &&
      (sameAttempt || confirmed?.payload?.attemptId===saved.attemptId) &&
      JSON.stringify(pending)===JSON.stringify(confirmed);
    if(pending && !retained && !resolved) {
      // This tab has no receipt for that operation. Keep the original snapshot
      // with it. Discovery is manual; backups are never an automatic retry queue.
      const owner={...scope,attemptId:saved.attemptId};
      const archive=practiceBackup(storage,owner,tabId+':receipt:'+pending.payload?.operationId);
      if(!archive.save(saved)) throw Error('PRACTICE_RECEIPT_CONFLICT');
      if(storage.getItem(key)!==previous) throw Error('PRACTICE_DRAFT_CHANGED');
    }
    storage.setItem(key,raw);
    return true;
  }
  // Do not silently replace an unconfirmed edit or its pending receipt.
  if (!practiceBackup(storage,scope,tabId).save(draft)) throw Error('PRACTICE_BACKUP_CONFLICT');
  return false;
}

// A storage failure can outlive the tab's write lease. Retry only the
// captured edit, never a command, and never take over another tab's slot.
export function retryPracticeDraft(storage,failed,scope,tabId,lease) {
  if (backupPrefix(scope)!==backupPrefix(failed.scope)||tabId!==failed.tabId) return false;
  const draft=JSON.parse(failed.raw);
  if (lease?.id===draft.lease?.id) return savePracticeDraft(storage,failed.key,draft,scope,tabId) ? 'current' : 'separate';
  return practiceBackup(storage,scope,tabId).save(draft) ? 'separate' : false;
}
