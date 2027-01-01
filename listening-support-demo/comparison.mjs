// Only used after the demo has revealed the phrase. Keep the existing comparison rules.
export function contrast(typed, phrase, esc) {
  const tokens = text => text.split(/[-.,!? ]+/).filter(Boolean);
  const a = tokens(typed), b = tokens(phrase);
  const same = (i,j) => a[i].toLowerCase() === b[j].toLowerCase();
  let start = 0, end = 0;
  const limit = Math.min(a.length,b.length);
  while (start < limit && same(start,start)) start++;
  while (end < limit-start && same(a.length-1-end,b.length-1-end)) end++;
  function paint(text,words) {
    let i = 0;
    return text.split(/([-. ,!?]+)/).map((part,n) => {
      const safe = esc(part);
      if (!part || n%2) return safe;
      const index = i++;
      return index >= start && index < words.length-end ? '<mark>'+safe+'</mark>' : safe;
    }).join('');
  }
  return [paint(typed,a),paint(phrase,b)];
}
