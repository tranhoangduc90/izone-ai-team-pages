// Loaded only by learner pages. Recheck after focus or viewport change, never on typing or polling.
(() => {
  const viewport = window.visualViewport;
  let frame;
  function reveal() {
    const field = document.activeElement;
    if (!field?.matches('textarea, input:not([type]), input:is([type=text],[type=url],[type=number])') ||
        !field.offsetWidth || field.readOnly || field.disabled || innerWidth > 1000) return;
    if (field.matches('textarea.writing-area')) {
      field.style.setProperty('--writing-window', Math.floor((viewport?.height ?? innerHeight) * .65) + 'px');
      revealWritingLine(field);
    }
    const height = viewport?.height ?? innerHeight;
    const top = viewport?.offsetTop ?? 0;
    if (field.closest('.student-screen dialog')) return;
    const edge = document.querySelector('.study-footer, .lesson-footer, .editor-bottom, .student-screen .studentNav');
    const footer = edge?.getBoundingClientRect();
    let low = top + height;
    if (footer?.height && footer.top > top && footer.bottom >= low - 2) low = Math.min(low, footer.top);
    const tabs = document.querySelectorAll('.mobile-tabs, .study-pane.active .pane-heading, .student-screen .studentHeader');
    let high = top;
    for (const bar of tabs) {
      if (bar.offsetWidth && getComputedStyle(bar).position === 'sticky') {
        high = Math.max(high, bar.getBoundingClientRect().bottom);
      }
    }
    // A pane may be clipped even when its containing document cannot scroll.
    for (let box = field.parentElement; box && box !== document.body; box = box.parentElement) {
      if (!/auto|scroll/.test(getComputedStyle(box).overflowY) || box.scrollHeight <= box.clientHeight) continue;
      const r = box.getBoundingClientRect();
      const start = Math.max(high, r.top), end = Math.min(low, r.bottom);
      if (end <= start) continue;
      const rect = field.getBoundingClientRect();
      const delta = shift(rect,start,end);
      if (delta) box.scrollBy({top:delta,behavior:'instant'});
    }
    if (low > high) {
      const dy = shift(field.getBoundingClientRect(),high,low);
      if (dy) window.scrollBy({top:dy,behavior:'instant'});
    }
  }
  // A textarea has no DOM Range for its caret. Measure the active end without
  // moving the selection, rewriting the draft or firing an input event.
  function revealWritingLine(field) {
    if (field.scrollHeight <= field.clientHeight || !field.value) return;
    const at = field.selectionDirection === 'backward' ? field.selectionStart : field.selectionEnd;
    if (at === field.value.length) {
      field.scrollTop = field.scrollHeight;
      return;
    }
    const css = getComputedStyle(field);
    const mirror = document.createElement('div');
    mirror.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;box-sizing:border-box;margin:0;border:0;';
    for (const prop of ['font','fontKerning','fontFeatureSettings','fontVariationSettings','lineHeight',
      'letterSpacing','wordSpacing','whiteSpace','overflowWrap','wordBreak','tabSize','textIndent',
      'textTransform','direction','padding']) mirror.style[prop] = css[prop];
    mirror.style.width = field.clientWidth + 'px';
    mirror.textContent = field.value.slice(0, at);
    const rest = document.createElement('span');
    rest.textContent = field.value.slice(at);
    mirror.append(rest);
    document.body.append(mirror);
    try {
      const line = parseFloat(css.lineHeight) || parseFloat(css.fontSize) * 1.2;
      const y = rest.getClientRects()[0]?.top - mirror.getBoundingClientRect().top;
      const visible = y - field.scrollTop;
      if (visible < 0 || visible + line > field.clientHeight) {
        field.scrollTop = y - Math.max(0, (field.clientHeight - line) / 2);
      }
    } finally {
      mirror.remove();
    }
  }
  function shift(rect,top,bottom) {
    if (rect.top >= top + 6 && rect.bottom <= bottom - 6) return 0;
    const gap = Math.max(0, bottom - top - rect.height);
    return rect.top - top - Math.min(48, gap / 2);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(reveal);
  }
  document.addEventListener('focusin', schedule);
  window.addEventListener('resize', schedule);
  viewport?.addEventListener('resize', schedule);
})();
