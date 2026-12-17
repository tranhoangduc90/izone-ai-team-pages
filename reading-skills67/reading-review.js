(() => {
  'use strict';

  const normalize = value => String(value ?? '').toLowerCase().normalize('NFD')
    .replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();

  const labels = { correct: 'Đúng', partial: 'Đúng một phần', incorrect: 'Cần sửa', blank: 'Bỏ trống' };

  function assessCompression(value, concepts, hint, samples = []) {
    const text = normalize(value);
    if (!text) return { kind: 'blank', reason: `Em chưa viết phần nén này. ${hint}` };
    if (samples.some(sample => sample && text === normalize(sample))) return { kind: 'correct', reason: 'Bản nén đã nêu được ý chính.' };

    const matches = concepts.filter(variants => variants.split('|').some(term => ` ${text} `.includes(` ${normalize(term)} `))).length;
    if (matches === concepts.length) return { kind: 'correct', reason: 'Bản nén đã nêu được ý chính.' };
    if (matches > 0) return { kind: 'partial', reason: `Em đã nắm được một phần ý chính. ${hint}` };
    return { kind: 'incorrect', reason: `Bản nén chưa bám được ý chính của đoạn. ${hint}` };
  }

  function mayReveal(attempt, completedAttempts, assess) {
    const current = assess(attempt);
    if (current === 'correct' || current === 'blank') return false;
    for (const previous of completedAttempts.toReversed()) {
      if (previous.number >= attempt.number) continue;
      const kind = assess(previous);
      if (kind !== 'blank') return kind !== 'correct';
    }
    return false;
  }

  window.ReadingReview = { assessCompression, labels, mayReveal };
})();
