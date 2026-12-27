const retentionMs = 30 * 24 * 60 * 60 * 1000;

export async function draftMarker(attemptToken) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(attemptToken));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function openDraftRecovery({key, definitionHash, attemptToken, tabOnly=false}) {
  const marker = await draftMarker(attemptToken);
  const storage = () => tabOnly ? sessionStorage : localStorage;
  const prefix = key + (tabOnly ? ':tab-review:' : ':recovery:');
  const pointer = prefix + 'resume';
  const documentId = crypto.randomUUID();
  let previousId = null;
  try { previousId = sessionStorage.getItem(pointer); } catch { /* Recovery still works via explicit selection. */ }
  function list() {
    const result = [];
    try {
      const keys = Object.keys(storage()).filter(name => name.startsWith(prefix));
      for (const name of keys) {
        const raw = storage().getItem(name);
        let entry;
        try { entry = JSON.parse(raw); } catch { continue; }
        if (entry?.expiresAt < Date.now()) {
          storage().removeItem(name);
          continue;
        }
        if (entry?.marker === marker && entry.definitionHash === definitionHash &&
            entry.id === name.slice(prefix.length) && Number.isInteger(entry.revision) &&
            entry.responses && entry.base && typeof entry.responses === 'object' && typeof entry.base === 'object') {
          result.push(entry);
        }
      }
    } catch { /* The normal draft path still works when storage is unavailable. */ }
    return result.sort((a, b) => b.expiresAt - a.expiresAt);
  }
  return {
    key, marker, documentId,
    list,
    resume: () => list().find(entry => entry.id === previousId),
    store({revision, base, responses, conflict, pending, verifyScore}) {
      const entry = {id: documentId, marker, definitionHash, revision, base, responses, conflict, pending, verifyScore, expiresAt: Date.now() + (tabOnly ? 12 * 60 * 60 * 1000 : retentionMs)};
      storage().setItem(prefix + documentId, JSON.stringify(entry));
      try { sessionStorage.setItem(pointer, documentId); } catch { /* The saved copy can be recovered explicitly. */ }
    },
    remove(id) {
      try { if (id) storage().removeItem(prefix + id); } catch { /* A saved server revision stays authoritative. */ }
    }
  };
}

function hasValue(value, key) {
  return Object.hasOwn(value, key);
}

export function changedDraftResponses(entry) {
  const keys = new Set([...Object.keys(entry.base), ...Object.keys(entry.responses)]);
  return Array.from(keys).filter(key => hasValue(entry.base, key) !== hasValue(entry.responses, key) ||
    JSON.stringify(entry.base[key]) !== JSON.stringify(entry.responses[key]));
}

export function applyDraftResponses(server, entry, editableIds) {
  const result = {...server};
  for (const key of changedDraftResponses(entry)) {
    if (!editableIds.has(key)) continue;
    if (hasValue(entry.responses, key)) result[key] = entry.responses[key];
    else delete result[key];
  }
  return result;
}
