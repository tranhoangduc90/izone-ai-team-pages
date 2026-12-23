// Offsets refer to the unchanged UTF-16 paragraph text. The caller supplies
// only permitted paragraphs and already-authorized evidence, never answer keys.
(function () {
  'use strict';
  window.readingEvidenceRanges = function (paragraphs, quotes) {
    const candidates = [];
    quotes.forEach((quote, index) => {
      if (typeof quote !== 'string' || !quote.trim()) return;
      let match;
      for (const p of paragraphs) {
        const start = p.text.indexOf(quote);
        if (start < 0) continue;
        // A repeated occurrence, even one overlapping the first, is ambiguous.
        if (match || p.text.indexOf(quote, start + 1) >= 0) return;
        match = { paragraph: p, start, end: start + quote.length, index };
      }
      if (match) candidates.push(match);
    });
    // Do not let array order decide which conflicting fragment receives colour.
    return candidates.filter(a => !candidates.some(b => a !== b && a.paragraph === b.paragraph &&
      a.start < b.end && b.start < a.end)).sort((a,b) => a.start - b.start);
  };
})();
