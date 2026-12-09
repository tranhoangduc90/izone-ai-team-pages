(() => {
  'use strict';

  const code = '67-reading-materials-beyond-concrete-matching-information-nen-cap-1';
  const marker = '__MATERIALS_PRE_SETUP__';
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
  const glossSelector = '[data-materials-gloss]';
  let support, activeGloss, tooltip, dialog, frame, channel, opener, showingEntry;

  function configure({bundle, identity, content, teacher, openMain}) {
    clear();
    if (teacher || content?.code !== code || !identity?.ownerId || !identity.courseId ||
        !bundle?.glossary?.spans || typeof bundle.preHomework?.version !== 'string' ||
        typeof bundle.preHomework?.document !== 'string' || !bundle.preHomework.document.includes(marker)) return false;
    const key = 'reading67:materials-pre:' + JSON.stringify([code, identity.courseId, identity.ownerId, bundle.preHomework.version]);
    let progress;
    try { progress = JSON.parse(localStorage.getItem(key)); } catch { /* storage is optional */ }
    support = {bundle, title: content.title, root: document.querySelector('#app'), openMain, key, progress};
    return true;
  }

  function clear() {
    support = undefined;
    showingEntry = false;
    document.body.classList.remove('materials-pre-start');
    closeGloss();
    if (dialog?.open) dialog.close();
    frame?.remove();
    frame = undefined;
    channel = undefined;
  }

  function action(text, style, click) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = style;
    button.textContent = text;
    button.addEventListener('click', click);
    return button;
  }

  function enterMain() {
    if (dialog?.open) dialog.close();
    if (!showingEntry) return;
    showingEntry = false;
    document.body.classList.remove('materials-pre-start');
    support?.openMain();
  }

  function showEntry({draft, history}) {
    if (!support || draft.revision > 0 || history?.length) return false;
    showingEntry = true;
    document.body.classList.add('materials-pre-start');
    renderEntry();
    return true;
  }

  function renderEntry() {
    const {root, title, progress} = support;
    root.innerHTML = '<div class="lesson-head"><h1></h1></div><section class="materials-pre-entry" aria-labelledby="materials-pre-title"><h2 id="materials-pre-title">Chuẩn bị trước khi làm bài</h2><p>Ôn từ và luyện cách cô đọng thông tin.</p><div class="materials-pre-actions"></div></section>';
    root.querySelector('h1').textContent = title;
    root.setAttribute('aria-busy', 'false');
    const complete = progress?.completed?.length === 4 && progress.completed.every(Boolean);
    const actions = root.querySelector('.materials-pre-actions');
    const pre = action(complete ? 'Ôn Pre-homework' : progress ? 'Tiếp tục Pre-homework' : 'Làm Pre-homework',
      complete ? 'secondary' : 'primary', event => openPre(event.currentTarget));
    const main = action('Vào Homework chính', complete ? 'primary' : 'secondary', enterMain);
    actions.append(...(complete ? [main, pre] : [pre, main]));
  }

  function createDialog() {
    dialog = document.createElement('dialog');
    dialog.className = 'materials-pre-dialog';
    dialog.setAttribute('aria-labelledby', 'materials-pre-dialog-title');
    dialog.innerHTML = '<div class="materials-pre-top"><h2 id="materials-pre-dialog-title">Pre-homework Materials</h2><div class="materials-pre-actions"></div></div>';
    const actions = dialog.querySelector('.materials-pre-actions');
    actions.append(action('Vào Homework chính', 'primary', enterMain),
      action('Đóng', 'secondary', () => dialog.close()));
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      frame?.remove();
      frame = undefined;
      channel = undefined;
      if (showingEntry && support) {
        renderEntry();
        support.root.querySelector('.materials-pre-actions button').focus();
      } else if (opener?.isConnected) {
        opener.focus({preventScroll: true});
      }
      opener = undefined;
    });
  }

  function openPre(button) {
    if (!support || dialog?.open) return;
    closeGloss();
    if (!dialog) createDialog();
    opener = button;
    channel = crypto.randomUUID();
    const setup = JSON.stringify({channel, progress: support.progress ?? null}).replaceAll('<', '\\u003c');
    frame = document.createElement('iframe');
    frame.title = 'Ôn từ vựng và luyện cách cô đọng thông tin';
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.srcdoc = support.bundle.preHomework.document.replace(marker, () => setup);
    dialog.append(frame);
    dialog.showModal();
    dialog.querySelector('h2').tabIndex = -1;
    dialog.querySelector('h2').focus({preventScroll: true});
  }

  window.addEventListener('message', event => {
    if (!support || !dialog?.open || event.source !== frame?.contentWindow || event.origin !== 'null' ||
        event.data?.channel !== channel) return;
    const {type, progress} = event.data;
    if (type === 'homework') enterMain();
    if (type === 'close') dialog.close();
    if (type === 'save' && progress && typeof progress === 'object') {
      const serialized = JSON.stringify(progress);
      if (serialized.length > 64000) return;
      support.progress = progress;
      try { localStorage.setItem(support.key, serialized); } catch { /* the open frame is still usable */ }
    }
  });

  function sourceHtml(key, source, paragraph = false) {
    const spans = support?.bundle.glossary.spans[key];
    const renderLine = (line, offset) => {
      if (!Array.isArray(spans)) return escape(line);
      let output = '', previous = 0;
      for (const entry of spans) {
        if (!entry || !Number.isInteger(entry.start) || !Number.isInteger(entry.end) ||
            typeof entry.gloss !== 'string') continue;
        const start = entry.start - offset, end = entry.end - offset;
        if (start < previous || start >= end || end > line.length || line.slice(start, end) !== entry.text) continue;
        output += escape(line.slice(previous, start));
        output += '<span class="materials-gloss" tabindex="0" data-materials-gloss="' + escape(entry.gloss) + '">' +
          escape(entry.text) + '</span>';
        previous = end;
      }
      return output + escape(line.slice(previous));
    };
    if (!paragraph) return renderLine(source, 0);
    let offset = 0;
    return source.split('\n\n').map(line => {
      const rendered = renderLine(line, offset);
      offset += line.length + 2;
      return '<p>' + rendered + '</p>';
    }).join('');
  }

  function decorate(root, teacher) {
    closeGloss();
    if (!support || teacher) return;
    const head = root.querySelector('.lesson-head');
    if (!head) return;
    const button = action('Ôn Pre-homework', 'quiet materials-pre-link', event => openPre(event.currentTarget));
    (head.querySelector('.learner') ?? head).append(button);
    if (!root.querySelector(glossSelector)) return;
    const hint = document.createElement('p');
    hint.className = 'materials-gloss-hint';
    hint.textContent = 'Rê chuột hoặc chạm vào cụm gạch chân để xem nghĩa.';
    head.after(hint);
  }

  function placeGloss() {
    if (!activeGloss?.isConnected) { closeGloss(); return; }
    const {left, top, bottom} = activeGloss.getBoundingClientRect();
    const pane=activeGloss.closest('.pane-scroll')?.getBoundingClientRect();
    if (bottom < Math.max(0,pane?.top ?? 0) || top > Math.min(innerHeight,pane?.bottom ?? innerHeight)) {
      closeGloss();
      return;
    }
    const margin = 8, gap = 7;
    tooltip.style.left = Math.max(margin, Math.min(left, innerWidth - tooltip.offsetWidth - margin)) + 'px';
    const above = bottom + tooltip.offsetHeight + gap + margin > innerHeight;
    tooltip.style.top = Math.max(margin, above ? top - tooltip.offsetHeight - gap : bottom + gap) + 'px';
  }

  function closeGloss() {
    activeGloss?.removeAttribute('aria-describedby');
    activeGloss = undefined;
    if (tooltip) tooltip.hidden = true;
  }

  function showGloss(element) {
    if (!support || !element || element === activeGloss || !getSelection()?.isCollapsed) return;
    if (!tooltip) {
      tooltip = document.createElement('div');
      tooltip.className = 'materials-gloss-tooltip';
      tooltip.id = 'materials-word-meaning';
      tooltip.setAttribute('role', 'tooltip');
      document.body.append(tooltip);
    }
    closeGloss();
    activeGloss = element;
    tooltip.textContent = element.dataset.materialsGloss;
    tooltip.hidden = false;
    element.setAttribute('aria-describedby', tooltip.id);
    placeGloss();
  }

  document.addEventListener('pointerover', event => {
    if (event.pointerType === 'mouse') showGloss(event.target.closest?.(glossSelector));
  });
  document.addEventListener('pointerout', event => {
    if (event.pointerType === 'mouse' && activeGloss?.contains(event.target) &&
        !activeGloss.contains(event.relatedTarget) && document.activeElement !== activeGloss) closeGloss();
  });
  document.addEventListener('focusin', event => showGloss(event.target.closest?.(glossSelector)));
  document.addEventListener('focusout', event => { if (event.target === activeGloss) closeGloss(); });
  document.addEventListener('click', event => {
    const target = event.target.closest?.(glossSelector);
    if (target && event.pointerType !== 'mouse') showGloss(target);
    if (!target) closeGloss();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && activeGloss) closeGloss(); });
  document.addEventListener('selectionchange', () => { if (!getSelection()?.isCollapsed) closeGloss(); });
  document.addEventListener('scroll', () => { if (activeGloss) placeGloss(); }, {capture: true, passive: true});
  window.addEventListener('resize', () => { if (activeGloss) placeGloss(); });

  window.MaterialsLearningSupport = {configure, clear, sourceHtml, showEntry, decorate};
})();
