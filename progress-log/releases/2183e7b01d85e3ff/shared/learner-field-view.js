// Loaded only by learner pages. Recheck after focus or viewport change, never on typing or polling.
(() => {
  const viewport = window.visualViewport;
  let frame, writingFrame;
  // Only opted-in writing pages with an on-screen keyboard. Leave normal
  // layout, Fast Food and manual scrolling during typing untouched.
  const writing = document.currentScript?.hasAttribute('data-writing-caret') && window.top === window;
  const direct9 = document.currentScript?.hasAttribute('data-handout9-caret');
  function editing(field) {
    return writing && viewport?.scale === 1 && viewport.height < innerHeight &&
      field.matches('.student-layout:is(:not(.lesson3-student-layout),[data-tablet-writing]) .editor-card textarea.writing-area:read-write');
  }
  function revealActiveLine(field, caret) {
    const pos = field.selectionDirection === 'backward' ? field.selectionStart : field.selectionEnd;
    if (!caret && (pos !== field.value.length || !field.value || field.scrollHeight <= field.clientHeight)) return;
    const card = field.closest('.editor-card');
    const bar = card.querySelector('.editor-bottom');
    const style = getComputedStyle(field);
    const bottom = () => field.getBoundingClientRect().top + field.clientTop +
      (caret ? caret.y + caret.line : field.scrollHeight - parseFloat(style.paddingBottom)) - field.scrollTop;
    const limit = () => {
      const footer = bar?.getBoundingClientRect();
      const edge = footer?.height && footer.top > viewport.offsetTop ? footer.top : Infinity;
      return Math.min(edge, viewport.offsetTop + viewport.height, card.getBoundingClientRect().bottom) - 6;
    };
    if (caret) {
      const gap = () => bottom() - caret.line - Math.max(viewport.offsetTop, card.getBoundingClientRect().top || 0) - 6;
      if (gap() < 0) {
        if (card.scrollTop > 0) card.scrollBy({top:Math.max(-card.scrollTop, gap()),behavior:'instant'});
        if (gap() < 0 && scrollY > 0) window.scrollBy({top:Math.max(-scrollY, gap()),behavior:'instant'});
        return;
      }
    }
    let dy = bottom() - limit();
    if (dy > 0 && card.scrollHeight > card.clientHeight) card.scrollBy({top:dy,behavior:'instant'});
    dy = bottom() - limit();
    if (dy > 0) {
      const text = field.value, start = field.selectionStart, end = field.selectionEnd;
      const direction = field.selectionDirection;
      function scrollRemaining() {
        const before = {window:scrollY, card:card.scrollTop, deficit:bottom() - limit()};
        if (before.deficit <= 0) return;
        window.scrollBy({top:before.deficit,behavior:'instant'});
        if (scrollY <= before.window) {
          if (innerWidth > 1000 && card.scrollHeight > card.clientHeight)
            extendScroll(card, card, Math.ceil(bottom() - limit()));
          return;
        }
        cancelAnimationFrame(writingFrame);
        writingFrame = requestAnimationFrame(() => {
          if (document.activeElement !== field || !editing(field) || field.value !== text ||
              field.selectionStart !== start || field.selectionEnd !== end ||
              field.selectionDirection !== direction) return;
          const remaining = bottom() - limit();
          // A pane resized by the document scroll can clamp its own scrollTop.
          // Recheck actual geometry, and continue only while a deficit makes progress.
          if (remaining > 0 && scrollY > before.window &&
              (remaining < before.deficit || card.scrollTop < before.card)) scrollRemaining();
        });
      }
      scrollRemaining();
    }
  }
  // A short page can hit its scroll limit above the keyboard.
  // Add only the missing scroll range while this editor has focus.
  let tail;
  function releaseTail() {
    tail?.remove();
    tail = undefined;
  }
  function extendScroll(host, box, missing) {
    if (missing <= 0) return;
    if (!tail) {
      tail = document.createElement('div');
      tail.setAttribute('aria-hidden','true');
      tail.style.cssText = 'position:absolute;left:0;width:1px;height:1px;pointer-events:none;visibility:hidden';
      host.append(tail);
    }
    tail.style.top = (box.scrollHeight + missing - 1) + 'px';
    (host === document.body ? window : box).scrollBy({top:missing,behavior:'instant'});
  }
  function reveal() {
    if (writing && (innerWidth <= 1000 || viewport?.scale !== 1 || viewport.height >= innerHeight)) releaseTail();
    const field = document.activeElement;
    let caret;
    if (direct9) {
      if (window.top !== window || !document.body.matches('[data-activity="lesson9"][data-view="student"]') ||
          viewport?.scale !== 1 || viewport.height >= innerHeight ||
          !field?.matches('#workspace textarea[data-field]:read-write') || !field.offsetWidth || field.readOnly || field.disabled) return releaseTail();
      caret = revealWritingLine(field, true);
    }
    if (!field?.matches('textarea, input:not([type]), input:is([type=text],[type=url],[type=number])') ||
        !field.offsetWidth || field.readOnly || field.disabled || (innerWidth > 1000 && !direct9 && !editing(field))) return;
    if (!direct9 && innerWidth > 1000) {
      revealActiveLine(field, revealWritingLine(field, true));
      return;
    }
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
    const activeRect = () => {
      const rect = field.getBoundingClientRect();
      if (!caret) return rect;
      const top = rect.top + field.clientTop + caret.y - field.scrollTop;
      return {top, bottom:top + caret.line, height:caret.line};
    };
    // A pane may be clipped even when its containing document cannot scroll.
    for (let box = field.parentElement; box && box !== document.body; box = box.parentElement) {
      if (!/auto|scroll/.test(getComputedStyle(box).overflowY) || box.scrollHeight <= box.clientHeight) continue;
      const r = box.getBoundingClientRect();
      const start = Math.max(high, r.top), end = Math.min(low, r.bottom);
      if (end <= start) continue;
      const rect = activeRect();
      const delta = shift(rect,start,end);
      if (delta) box.scrollBy({top:delta,behavior:'instant'});
    }
    if (low > high) {
      const dy = shift(activeRect(),high,low);
      if (dy) window.scrollBy({top:dy,behavior:'instant'});
      if (direct9 && dy > 0 && document.scrollingElement) {
        const missing = Math.ceil(activeRect().bottom - low + 6);
        extendScroll(document.body, document.scrollingElement, missing);
      }
    }
    if (editing(field)) revealActiveLine(field);
  }
  // A textarea has no DOM Range for its caret. Measure the active end without
  // moving the selection, rewriting the draft or firing an input event.
  function revealWritingLine(field, measure = false) {
    const overflow = field.scrollHeight > field.clientHeight;
    if (!measure && (!overflow || !field.value)) return;
    const at = field.selectionDirection === 'backward' ? field.selectionStart : field.selectionEnd;
    if (at === field.value.length && (!measure || overflow)) {
      field.scrollTop = field.scrollHeight;
      if (!measure) return;
      const css = getComputedStyle(field);
      const line = parseFloat(css.lineHeight) || parseFloat(css.fontSize) * 1.2;
      return {y:field.scrollHeight - parseFloat(css.paddingBottom) - line, line};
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
    rest.textContent = field.value.slice(at) || '\u200b';
    mirror.append(rest);
    document.body.append(mirror);
    try {
      const line = parseFloat(css.lineHeight) || parseFloat(css.fontSize) * 1.2;
      const y = rest.getClientRects()[0]?.top - mirror.getBoundingClientRect().top;
      const visible = y - field.scrollTop;
      if (visible < 0 || visible + line > field.clientHeight) {
        field.scrollTop = y - Math.max(0, (field.clientHeight - line) / 2);
      }
      if (measure && Number.isFinite(y)) return {y,line};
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
    cancelAnimationFrame(writingFrame);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(reveal);
  }
  document.addEventListener('focusin', schedule);
  if (direct9 || writing) document.addEventListener('focusout', releaseTail);
  window.addEventListener('resize', schedule);
  viewport?.addEventListener('resize', schedule);
})();
