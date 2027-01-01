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
    const introduction = bundle.entryIntro === true;
    let progress, destination;
    try {
      progress = JSON.parse(localStorage.getItem(key));
      if (introduction) destination = localStorage.getItem(key + ':destination');
    } catch { /* storage is optional */ }
    support = {
      bundle, title: content.title, root: document.querySelector('#app'), openMain,
      key, progress, introduction, destination,
    };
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

  function rememberDestination(destination) {
    if (!support?.introduction || support.destination === destination) return;
    support.destination = destination;
    try { localStorage.setItem(support.key + ':destination', destination); }
    catch { /* the current page can still continue */ }
  }

  function enterMain() {
    if (dialog?.open) dialog.close();
    if (!showingEntry) return;
    rememberDestination('homework');
    showingEntry = false;
    document.body.classList.remove('materials-pre-start');
    support?.openMain();
  }

  function showEntry({draft, history}) {
    if (!support) return false;
    if (draft.revision > 0 || history?.length || support.destination === 'homework') {
      rememberDestination('homework');
      return false;
    }
    showingEntry = true;
    document.body.classList.add('materials-pre-start');
    renderEntry();
    if (support.destination === 'pre') {
      openPre(support.root.querySelector('[data-materials-start-pre]'));
    }
    return true;
  }

  function renderIntroduction() {
    const {root, progress} = support;
    root.innerHTML = `
      <section class="materials-pre-entry materials-intro" aria-labelledby="materials-lab-title">
        <h1 id="materials-lab-title">Materials to take us beyond concrete</h1>
        <p class="materials-intro-subtitle">Matching Information</p>
        <div class="materials-intro-steps">
          <section class="materials-intro-step" aria-labelledby="materials-intro-pre">
            <h2 id="materials-intro-pre">Bước 1 · Pre-homework</h2>
            <ul>
              <li>Học 6 nhóm từ sẽ gặp trong bài đọc.</li>
              <li>Ôn hai cách cô đọng thông tin và làm thử một bài ngắn.</li>
            </ul>
          </section>
          <section class="materials-intro-step" aria-labelledby="materials-intro-main">
            <h2 id="materials-intro-main">Bước 2 · Homework chính</h2>
            <ul>
              <li>Đọc bài Materials và làm bài Matching Information.</li>
              <li>${support.bundle.assignedGloss?'Chạm vào một số từ trong bài đọc để xem nghĩa.':'Rê chuột hoặc chạm vào cụm từ có nền xanh nhạt để xem nghĩa.'}</li>
            </ul>
          </section>
        </div>
        <p class="materials-intro-reminder">Em có thể mở lại Pre-homework để ôn trong lúc làm bài chính.</p>
        <div class="materials-pre-actions"></div>
        <p data-materials-entry-error role="status" hidden></p>
      </section>`;
    root.setAttribute('aria-busy', 'false');
    const complete = progress?.completed?.length === 4 && progress.completed.every(Boolean);
    const label = complete ? 'Ôn Pre-homework' : progress ? 'Tiếp tục Pre-homework' : 'Bắt đầu Pre-homework';
    const pre = action(label, complete ? 'secondary' : 'primary', event => openPre(event.currentTarget));
    pre.dataset.materialsStartPre = '';
    const main = action('Vào Homework chính', complete ? 'primary' : 'secondary', enterMain);
    root.querySelector('.materials-pre-actions').append(...(complete ? [main, pre] : [pre, main]));
  }

  function renderEntry() {
    if (support.introduction) {
      renderIntroduction();
      return;
    }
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
        rememberDestination('introduction');
        renderEntry();
        support.root.querySelector('.materials-pre-actions button').focus();
      } else if (opener?.isConnected) {
        opener.focus({preventScroll: true});
      }
      opener = undefined;
    });
  }

  // Keep the lesson script, progress channel and sandbox unchanged. Scope the layout
  // to the single-card template only, including the copy used in the demo.
  function preDocument(html, setup) {
    if (html.includes('class="single-card"') && html.includes('id="card-count"')) {
      html = html.replace('</head>', `<style>
        @media(max-width:740px) {
          main:has(> #vocab:not([hidden]) .single-card) {width:100%;padding:8px}
          main:has(> #vocab:not([hidden]) .single-card) > .intro {margin:0}
          main:has(> #vocab:not([hidden]) .single-card) > .intro h1 {font-size:1.15rem;margin:0}
          main:has(> #vocab:not([hidden]) .single-card) > .intro p {display:none}
          main:has(> #vocab:not([hidden]) .single-card) > .track {margin:6px 0}
          #vocab:has(.single-card) {padding:10px;margin:0}
          #vocab #vocab-title {font-size:1rem;margin:0}
          #vocab #vocab-title + p {margin:4px 0;line-height:1.35}
          #vocab .single-card, #vocab .cards, #vocab .actions, #card-count {margin:6px 0}
          #vocab .card-face {gap:6px;padding:12px;line-height:1.4}
        }
      </style></head>`);
    }
    return html.replace(marker, () => setup);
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
    frame.srcdoc = preDocument(support.bundle.preHomework.document, setup);
    dialog.append(frame);
    try {
      dialog.showModal();
    } catch (error) {
      frame.remove();
      frame = undefined;
      channel = undefined;
      const message = support.root.querySelector('[data-materials-entry-error]');
      if (!message) throw error;
      message.textContent = 'Chưa mở được Pre-homework. Em có thể thử lại hoặc vào Homework chính.';
      message.hidden = false;
      return;
    }
    if (showingEntry) rememberDestination('pre');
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
      const previous=support.progress?.completed;
      support.progress = progress;
      // Only a new completion from this frame, never restored historical storage.
      if (support.bundle.receiptKey && Array.isArray(progress.completed) && progress.completed.length===4 &&
          [0,1,2,3].every(i=>progress.completed[i]===true) &&
          !(previous?.length===4 && [0,1,2,3].every(i=>previous[i]===true))) {
        const prefix=window.READING67_API_BASE||new URL('../api/reading-skills67',location.href).pathname;
        const body=JSON.stringify({key:support.bundle.receiptKey,completed:progress.completed});
        fetch(prefix+'/materials-receipt',{method:'POST',credentials:'include',keepalive:true,
          headers:{...window.Reading67Access?.headers,'Content-Type':'application/json','X-Izone-Csrf':'1'},body})
          .then(r=>{if(!r.ok)console.warn('materials_receipt_unconfirmed');})
          .catch(()=>console.warn('materials_receipt_unconfirmed'));
      }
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
    hint.textContent = 'Rê chuột hoặc chạm vào cụm từ có nền xanh nhạt để xem nghĩa.';
    head.after(hint);
  }

  function placeGloss() {
    if (!activeGloss?.isConnected) { closeGloss(); return; }
    const pane = activeGloss.closest('.pane-scroll')?.getBoundingClientRect();
    const left = Math.max(0, pane?.left ?? 0) + 8;
    const right = Math.min(innerWidth, pane?.right ?? innerWidth) - 8;
    // On small screens the whole page scrolls behind the sticky controls.
    const heading = activeGloss.closest('.study-pane')?.querySelector('.pane-heading');
    const footer = support.root.querySelector('.study-footer')?.getBoundingClientRect();
    const top = Math.max(0, pane?.top ?? 0, heading?.getBoundingClientRect().bottom ?? 0);
    const bottom = Math.min(innerHeight, pane?.bottom ?? innerHeight, footer?.height ? footer.top : innerHeight);
    // A wrapped inline has one rectangle per line. Anchor to the first visible one.
    const lines = Array.from(activeGloss.getClientRects()).filter(rect =>
      rect.bottom > top && rect.top < bottom && rect.right > left && rect.left < right);
    if (!lines.length || right <= left || bottom <= top) { closeGloss(); return; }

    tooltip.style.setProperty('--reading-width', (right - left) + 'px');
    const first = lines[0], last = lines[lines.length - 1];
    const {width, height} = tooltip.getBoundingClientRect();
    const above = first.top - height - 5;
    const y = above >= top ? above : last.bottom + 5;
    tooltip.style.left = Math.max(left, Math.min(first.left, right - width)) + 'px';
    tooltip.style.top = Math.max(top, Math.min(y, bottom - height)) + 'px';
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
  // Touch may focus the term before click. Remember its state before that focus.
  let pressedGloss;
  document.addEventListener('pointerdown', event => {
    const target = event.target.closest?.(glossSelector);
    pressedGloss = event.pointerType !== 'mouse' && target === activeGloss ? target : undefined;
    if (!target) closeGloss();
  });
  document.addEventListener('pointercancel', () => { pressedGloss = undefined; });
  document.addEventListener('focusin', event => showGloss(event.target.closest?.(glossSelector)));
  document.addEventListener('focusout', event => { if (event.target === activeGloss) closeGloss(); });
  document.addEventListener('click', event => {
    const target = event.target.closest?.(glossSelector);
    if (!target || target === pressedGloss) closeGloss();
    else if (event.pointerType !== 'mouse') showGloss(target);
    pressedGloss = undefined;
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && activeGloss) closeGloss(); });
  document.addEventListener('selectionchange', () => { if (!getSelection()?.isCollapsed) closeGloss(); });
  document.addEventListener('scroll', () => { if (activeGloss) placeGloss(); }, {capture: true, passive: true});
  window.addEventListener('resize', () => { if (activeGloss) placeGloss(); });

  window.MaterialsLearningSupport = {configure, clear, sourceHtml, showEntry, decorate, preDocument};
})();
