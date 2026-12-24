// Never serialize free text outside this tab. Reconnect only to the same
// teacher, roster member, activity and attempt after fresh detail reads.
export function createCommentRecovery() {
  const drafts = new Map();
  const fields = new WeakMap();

  function scope(owner, activity, student) {
    const ids = [owner, student?.classRef, activity, student?.studentRef, student?.sessionRef];
    if (student?.readOnly || !ids.every(id => typeof id === 'string' && id.trim())) return null;
    return JSON.stringify(ids);
  }

  function register(input, section, field, text, read, apply) {
    fields.set(input, {key:JSON.stringify([section,field]), text, read, apply});
  }

  function transfer(root, owner, activity, student, restore) {
    const id = scope(owner, activity, student);
    if (!id) return false;
    const bucket = drafts.get(id) || new Map();
    let changed = false;
    for (const input of root.querySelectorAll('.teacher-comment-composer textarea, .teacher-comment-reply textarea')) {
      if (input.disabled || input.readOnly) continue;
      const field = fields.get(input);
      const thread = input.closest('.teacher-comment-thread')?.dataset.threadRef;
      if (!field && !thread) continue;
      const key = field ? field.key : 'reply:' + thread;
      if (!restore) {
        if (!input.value.trim()) continue;
        const selected = field?.read();
        if (field && !selected) continue;
        bucket.set(key, {body:input.value, selected, text:field?.text});
      } else {
        const saved = bucket.get(key);
        if (!saved || input.value || saved.text !== field?.text) continue;
        field?.apply(saved.selected);
        input.value = saved.body;
        bucket.delete(key);
      }
      changed = true;
    }
    if (bucket.size) drafts.set(id, bucket);
    else drafts.delete(id);
    return changed;
  }
  return {
    register,
    keep: (root, owner, activity, student) => transfer(root, owner, activity, student, false),
    recover: (root, owner, activity, student) => transfer(root, owner, activity, student, true)
  };
}
