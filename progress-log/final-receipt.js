// Giữ mã của một lần nộp theo đúng lượt, kể cả khi mất phản hồi rồi tải lại.
// Không lưu câu trả lời. Bản ghi trong thẻ chỉ là đầu mối để đọc, không phải biên nhận.
export function hasFinalReceipt(value) {
  const r = value?.receipt;
  return typeof r?.submissionId === 'string' && !!r.submissionId.trim()
    || (r?.submissionId === undefined && typeof r?.message === 'string' && !!r.message.trim()
      && ['complete','incomplete'].includes(r.completeness));
}

export function createFinalReceipt({request, storage, uuid}) {
  const memory = new Map(), active = new Set();
  function pending(key) {
    if (memory.has(key)) return memory.get(key);
    try {
      const item = JSON.parse(storage().getItem(key));
      if (item?.key === key && typeof item.id === 'string' && item.id.trim() && typeof item.token === 'string' && item.token.trim()) return item;
    } catch {}
    return null;
  }
  function forget(key, token) {
    if (pending(key)?.token !== token) return;
    memory.delete(key);
    try { storage().removeItem(key); } catch {}
  }
  async function read(attemptToken) {
    const value = await request('/attempts/result',{body:{attemptToken},signal:AbortSignal.timeout(7000)});
    if (!hasFinalReceipt(value)) throw Error('Chưa đọc lại được bài đã nộp. Hãy thử lại.');
    return value;
  }
  async function submit(key, body, current) {
    if (active.has(key)) return;
    active.add(key);
    try { return await sendOnce(key, body, current); }
    finally { active.delete(key); }
  }
  async function sendOnce(key, body, current) {
    if (!current()) return;
    const token = body.attemptToken;
    const prior = pending(key);
    if (prior?.token === token) {
      try {
        const saved = await read(token);
        return current() ? saved : undefined;
      } catch (error) {
        if (!current()) return;
        if (error.code !== 'RESULT_NOT_READY') throw error;
      }
    }
    const item = prior?.token === token ? prior : {key,token,id:uuid()};
    memory.set(key,item);
    try { storage().setItem(key,JSON.stringify(item)); } catch {}
    try {
      const value = await request('/attempts/submit',{body:{...body,submissionId:item.id}});
      if (!current()) return;
      if (hasFinalReceipt(value) && (!value.receipt.submissionId || value.receipt.submissionId === item.id || value.replayed === true)) return value;
      throw Error('Chưa đọc lại được bài đã nộp. Hãy thử lại.');
    } catch (error) {
      if (!current()) return;
      try {
        const saved = await read(token);
        return current() ? saved : undefined;
      } catch {
        if (current()) throw error;
      }
    }
  }
  return {pending,forget,read,submit};
}
