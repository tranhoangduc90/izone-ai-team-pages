export function commentOwnerKey(owner, activity, student) {
  const ids = [owner, student?.classRef, activity, student?.studentRef, student?.sessionRef];
  if (student?.readOnly || !ids.every(id => typeof id === 'string' && id.trim())) return null;
  return JSON.stringify(ids);
}

// Never serialize free text outside this tab. Reconnect only to the same
// teacher, roster member, activity and attempt after fresh detail reads.
export function createCommentRecovery() {
  const drafts = new Map();
  const fields = new WeakMap();

  function register(input, section, field, text, read, apply) {
    fields.set(input, {key:JSON.stringify([section,field]), text, read, apply});
  }

  function transfer(inputs, owner, activity, student, restore) {
    const id = commentOwnerKey(owner, activity, student);
    if (!id) return false;
    const bucket = drafts.get(id) || new Map();
    let changed = false;
    for (const input of inputs) {
      if (input.disabled || input.readOnly) continue;
      const field = fields.get(input);
      if (!field) continue;
      const key = JSON.stringify([field.key,field.text]);
      if (!restore) {
        if (!input.value.trim()) continue;
        const selected = field.read();
        if (!selected) continue;
        bucket.set(key, {body:input.value, selected});
      } else {
        const saved = bucket.get(key);
        if (!saved || input.value) continue;
        field.apply(saved.selected);
        input.value = saved.body;
        bucket.delete(key);
      }
      changed = true;
    }
    if (bucket.size) drafts.set(id, bucket);
    else drafts.delete(id);
    return changed;
  }
  const editors = root => root.querySelectorAll('.teacher-comment-composer textarea, .teacher-comment-reply textarea');
  // Preserve only detached replies. A retained DOM node is still the source
  // of truth, including edits or an intentional deletion after this refresh.
  function beforeRefresh(root, owner, activity, student) {
    const replies = [...root.querySelectorAll('.teacher-comment-reply textarea')];
    return () => transfer(replies.filter(input => !input.isConnected), owner, activity, student, false);
  }
  return {
    register, beforeRefresh,
    keep: (root, owner, activity, student) => transfer(editors(root), owner, activity, student, false),
    recover: (root, owner, activity, student) => transfer(editors(root), owner, activity, student, true)
  };
}
