(() => {
  'use strict';

  function mount({ passage, dialog, getAnnotations, saveAnnotations, showDialog }) {
    const controller = new AbortController();
    const { signal } = controller;
    const paragraphs = new Map(window.GreenRoofsLesson.paragraphs.map(({ id, text }) => [id, text]));
    for (const group of window.GreenRoofsLesson.groups) paragraphs.set('q' + group.numbers.join('-'), group.text);
    const toolbar = document.createElement('div');
    toolbar.className = 'annotation-toolbar';
    toolbar.setAttribute('role', 'group');
    toolbar.setAttribute('aria-label', 'Đánh dấu đoạn đã chọn');
    toolbar.hidden = true;
    toolbar.innerHTML = '<button class="secondary" type="button" data-annotation-action="highlight">Tô sáng</button><button class="secondary" type="button" data-annotation-action="note">Ghi chú</button>';
    passage.append(toolbar);
    let picked;

    function sameRange(first, second) {
      return first.paragraph === second.paragraph && first.start === second.start && first.end === second.end;
    }

    function renderParagraph(id) {
      const paragraph = passage.querySelector(`[data-mark-root="${id}"]`);
      if (!paragraph) return;
      const text = paragraphs.get(id);
      const records = getAnnotations().filter(item => item.paragraph === id).sort((a, b) => a.start - b.start);
      const nodes = document.createDocumentFragment();
      let offset = 0;
      for (const item of records) {
        if (item.start < offset || item.end > text.length || item.start >= item.end) continue;
        nodes.append(text.slice(offset, item.start));
        const mark = document.createElement('mark');
        mark.className = 'annotation-mark';
        mark.dataset.start = String(item.start);
        mark.dataset.end = String(item.end);
        mark.dataset.note = String(Boolean(item.note));
        mark.tabIndex = 0;
        mark.setAttribute('role', 'button');
        mark.setAttribute('aria-label', `${item.note ? 'Mở ghi chú' : 'Mở đánh dấu'}: ${text.slice(item.start, item.end)}`);
        mark.textContent = text.slice(item.start, item.end);
        nodes.append(mark);
        offset = item.end;
      }
      nodes.append(text.slice(offset));
      paragraph.replaceChildren(nodes);
    }

    function locateSelection() {
      const selection = window.getSelection();
      if (!selection?.rangeCount || selection.isCollapsed) return null;
      const range = selection.getRangeAt(0);
      const parent = node => (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest('[data-mark-root]');
      const element = parent(range.startContainer);
      if (!element || element !== parent(range.endContainer) || !passage.contains(element)) return null;
      const selected = range.toString();
      if (!selected.trim()) return null;
      const prefix = document.createRange();
      prefix.selectNodeContents(element);
      prefix.setEnd(range.startContainer, range.startOffset);
      const offset = prefix.toString().length;
      return {
        paragraph: element.dataset.markRoot,
        start: offset + selected.length - selected.trimStart().length,
        end: offset + selected.trimEnd().length,
        range,
      };
    }

    function updateToolbar() {
      picked = locateSelection();
      const bounds = picked?.range.getBoundingClientRect();
      toolbar.hidden = !bounds || bounds.bottom < 0 || bounds.top > innerHeight;
      if (toolbar.hidden) return;
      const size = toolbar.getBoundingClientRect();
      const left = Math.max(8, Math.min(innerWidth - size.width - 8, (bounds.left + bounds.right - size.width) / 2));
      const top = bounds.bottom + size.height + 16 < innerHeight ? bounds.bottom + 8 : Math.max(8, bounds.top - size.height - 8);
      toolbar.style.left = `${left}px`;
      toolbar.style.top = `${top}px`;
    }

    function clearSelection() {
      window.getSelection()?.removeAllRanges();
      picked = null;
      toolbar.hidden = true;
    }

    function updateItem(item, note) {
      const others = getAnnotations().filter(record => !sameRange(record, item));
      const next = note === null ? others : [...others, { paragraph: item.paragraph, start: item.start, end: item.end, note }];
      if (!saveAnnotations(next)) return false;
      clearSelection();
      renderParagraph(item.paragraph);
      return true;
    }

    function editNote(item) {
      const existing = getAnnotations().find(record => sameRange(item, record));
      clearSelection();
      showDialog('Ghi chú bài đọc', '<blockquote class="annotation-quote"></blockquote><label class="annotation-label" for="annotation-note">Ghi chú</label><textarea id="annotation-note" class="annotation-note" rows="4" maxlength="500"></textarea><p id="annotation-error" class="annotation-error" role="alert" hidden>Chưa lưu được. Ghi chú vẫn ở đây để em sao chép.</p>',
        `${existing ? '<button class="quiet" type="button" id="annotation-remove">Bỏ đánh dấu</button>' : ''}<button class="primary" type="button" id="annotation-save">Lưu ghi chú</button>`);
      dialog.querySelector('.annotation-quote').textContent = paragraphs.get(item.paragraph).slice(item.start, item.end);
      const field = dialog.querySelector('#annotation-note');
      const saveButton = dialog.querySelector('#annotation-save');
      field.value = existing?.note ?? '';
      saveButton.disabled = !field.value.trim() && !existing?.note;
      field.addEventListener('input', () => { saveButton.disabled = !field.value.trim() && !existing?.note; }, { signal });
      field.focus();

      function finish(note) {
        if (!updateItem(item, note)) {
          dialog.querySelector('#annotation-error').hidden = false;
          return;
        }
        const updated = passage.querySelector(`[data-mark-root="${item.paragraph}"] mark[data-start="${item.start}"][data-end="${item.end}"]`);
        const destination = updated ?? passage.querySelector(`#paragraph-title-${item.paragraph}`);
        dialog.addEventListener('close', () => destination?.focus({ preventScroll: true }), { once: true, signal });
        dialog.close();
      }
      saveButton.addEventListener('click', () => finish(field.value.trim()), { signal });
      dialog.querySelector('#annotation-remove')?.addEventListener('click', () => finish(null), { signal });
    }

    toolbar.addEventListener('pointerdown', event => event.preventDefault(), { signal });
    toolbar.addEventListener('click', event => {
      const action = event.target.closest('[data-annotation-action]')?.dataset.annotationAction;
      if (!picked || !action) return;
      const target = picked;
      const records = getAnnotations().filter(item => item.paragraph === target.paragraph);
      if (records.some(item => !sameRange(item, target) && item.start < target.end && item.end > target.start)) {
        clearSelection();
        showDialog('Vùng chọn trùng với đánh dấu', '<p>Bấm vào phần đã tô sáng để mở hoặc sửa ghi chú. Em cũng có thể chọn một vùng chữ khác.</p>');
        return;
      }
      if (action === 'note') editNote(target);
      else if (!updateItem(target, records.find(item => sameRange(item, target))?.note ?? '')) clearSelection();
    }, { signal });

    function openMark(event) {
      const mark = event.target.closest('mark.annotation-mark');
      if (!mark || (event.type === 'click' && locateSelection())) return;
      if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      editNote({ paragraph: mark.closest('[data-mark-root]').dataset.markRoot, start: Number(mark.dataset.start), end: Number(mark.dataset.end) });
    }

    passage.addEventListener('click', openMark, { signal });
    passage.addEventListener('keydown', openMark, { signal });
    document.addEventListener('selectionchange', updateToolbar, { signal });
    document.addEventListener('scroll', updateToolbar, { signal, capture: true, passive: true });
    window.addEventListener('resize', updateToolbar, { signal });
    for (const id of paragraphs.keys()) renderParagraph(id);
    const stop = () => controller.abort();
    stop.refresh = renderParagraph;
    return stop;
  }

  window.GreenRoofsAnnotations = { mount };
})();
