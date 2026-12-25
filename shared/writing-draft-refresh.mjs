// One coordinator per mounted writing workspace. The caller owns the session and UI.
export function createDraftRefresh(root, {teacher, cancelSave, resumeSave}) {
  let issued = 0, applied = 0, focusEpoch = 0;
  const composing = new WeakSet();
  const isField = el => !teacher && root.contains(el) &&
    el.matches('textarea[data-field],input[data-field],#body-choice');
  root.addEventListener('focusin', ({target}) => {
    if (isField(target)) focusEpoch++;
  });
  root.addEventListener('compositionstart', ({target}) => {
    if (!isField(target)) return;
    composing.add(target);
    cancelSave();
  });
  root.addEventListener('compositionend', ({target}) => {
    if (composing.delete(target) && root.contains(target)) resumeSave();
  });
  return {
    composing,
    begin(active) {
      return {order: ++issued, focusEpoch, focused: isField(active)};
    },
    invalidate() { applied = issued; },
    reconcile(read, {version, incoming, busy, editor, dirty, conflict, comparing}) {
      if (incoming < version) return 'ignore';
      if (teacher) return 'normal';
      if (busy || comparing || read.order <= applied) return 'ignore';
      applied = read.order;
      const newer = incoming > version;
      if (newer && editor) return 'ignore';
      if (conflict || (newer && (dirty || read.focused || read.focusEpoch !== focusEpoch))) {
        return 'compare';
      }
      return newer ? 'replace' : 'normal';
    }
  };
}
