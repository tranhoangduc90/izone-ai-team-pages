const fields = ['examId','classId','studentId','attemptId'];
function receipt(x) {
  if (typeof x !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x))
    throw new TypeError('Invalid receipt');
  return x;
}

export function receiptBook(storage, accountKey, body) {
  if (typeof accountKey !== 'string' || !/^[a-f0-9]{64}$/.test(accountKey) ||
      !body || Object.getPrototypeOf(body) !== Object.prototype ||
      Reflect.ownKeys(body).length !== fields.length ||
      !fields.every(k => Object.hasOwn(body,k)))
    throw new TypeError('Invalid scope');
  const ids = fields.map(k => body[k]);
  if (!ids.every(x => typeof x === 'string' && x.trim()) ||
      !/^mock-test-k56-[a-z0-9]{1,32}$/.test(ids[0]))
    throw new TypeError('Invalid ID');
  const key = JSON.stringify(['mock56-review',accountKey,...ids]);

  function read() {
    const value = storage.getItem(key);
    return value === null ? null : receipt(value);
  }
  return {
    read,
    begin(value) {
      receipt(value);
      if (read() !== null) return false;
      storage.setItem(key,value);
      if (read() !== value) throw Error('Write failed');
      return true;
    },
    clear(value) {
      receipt(value);
      if (read() !== value) return false;
      storage.removeItem(key);
      if (read() !== null) throw Error('Removal failed');
      return true;
    }
  };
}
