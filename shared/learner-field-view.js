// Loaded only by learner pages. Recheck after focus or viewport change, never on typing or polling.
(() => {
  const viewport = window.visualViewport;
  let frame;
  function reveal() {
    const field = document.activeElement;
    if (!field?.matches('textarea, input:not([type]), input:is([type=text],[type=url],[type=number])') ||
        !field.offsetWidth || field.readOnly || field.disabled || innerWidth > 1000) return;
    // Resizing a textarea can leave its caret below the last visible line.
    // Only follow the end if there is no active range or earlier insertion point.
    if (field.matches('textarea.writing-area')) {
      field.style.setProperty('--writing-window', Math.floor((viewport?.height ?? innerHeight) * .65) + 'px');
      if (field.selectionStart === field.value.length) field.scrollTop = field.scrollHeight;
    }
    const height = viewport?.height ?? innerHeight;
    const top = viewport?.offsetTop ?? 0;
    const edge = document.querySelector('.study-footer, .lesson-footer, .editor-bottom');
    const footer = edge?.getBoundingClientRect();
    let low = top + height;
    if (footer?.height && footer.top > top && footer.bottom >= low - 2) low = Math.min(low, footer.top);
    const tabs = document.querySelectorAll('.mobile-tabs, .study-pane.active .pane-heading');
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
