// Only installed on learner writing pages. Preserve native plain text paste, including spaces.
(() => {
  const fields = '#essay,#essay-body1,#essay-body2,#essay-conclusion,#private-essay,#course-text,#w-essay,textarea[data-q51],.practice-field textarea[name]';
  let clearNotice;
  document.addEventListener('paste', event => {
    const field = event.target;
    if (!(field instanceof HTMLTextAreaElement) || !field.matches(fields) ||
        field.readOnly || field.disabled || event.defaultPrevented) return;
    const data = event.clipboardData;
    if (!data || !data.types.includes('text/html') || data.getData('text/plain') !== '') return;
    event.preventDefault();
    clearNotice?.();
    const notice = document.createElement('div');
    notice.setAttribute('role', 'alert');
    notice.style.cssText = 'position:fixed;z-index:2147483646;box-sizing:border-box;padding:6px 10px;border:1px solid #b45309;border-radius:6px;background:#fffbeb;color:#78350f;font:500 14px/1.4 system-ui,sans-serif;pointer-events:none';
    const view = window.visualViewport;
    const events = new AbortController();
    const options = { signal: events.signal, capture: true };
    clearNotice = () => {
      events.abort();
      notice.remove();
      clearNotice = undefined;
    };
    const place = () => {
      const rect = field.getBoundingClientRect();
      const left = view?.offsetLeft ?? 0;
      const top = view?.offsetTop ?? 0;
      const right = left + (view?.width ?? innerWidth);
      const bottom = top + (view?.height ?? innerHeight);
      if (!field.isConnected || rect.bottom <= top || rect.top >= bottom || !rect.width) {
        clearNotice();
        return;
      }
      const width = Math.min(Math.max(rect.width, 260), 440, right - left - 16);
      notice.style.width = width + 'px';
      notice.style.left = Math.max(left + 8, Math.min(rect.left, right - width - 8)) + 'px';
      const above = rect.top - notice.offsetHeight - 4;
      const below = rect.bottom + 4;
      notice.style.top = (above >= top + 4 ? above :
        Math.min(below, bottom - notice.offsetHeight - 4)) + 'px';
    };
    field.addEventListener('input', clearNotice, options);
    field.addEventListener('blur', clearNotice, options);
    window.addEventListener('scroll', place, options);
    window.addEventListener('resize', place, options);
    view?.addEventListener('resize', place, options);
    view?.addEventListener('scroll', place, options);
    document.body.append(notice);
    notice.textContent = 'Chưa có chữ thuần để dán. Hãy sao chép lại dưới dạng văn bản rồi dán vào ô này.';
    place();
  }, true);
})();
