(() => {
  'use strict';

  const shared = window.MaterialsLearningSupport;
  const vocabularyTotal = 6;
  const practiceTotal = 4;
  let support, progress, destination, entry, dialog, frame, channel, opener, status;

  function progressCounts() {
    const correct = progress?.quick?.correctCount;
    const vocabulary = Number.isInteger(correct) && correct >= 0 && correct <= vocabularyTotal ? correct : 0;
    const practice = Array.isArray(progress?.completed) && progress.completed.length === practiceTotal
      ? progress.completed.filter(answer => answer === true).length
      : 0;
    return {vocabulary, practice};
  }

  function complete() {
    const {vocabulary, practice} = progressCounts();
    return vocabulary === vocabularyTotal && practice === practiceTotal;
  }

  function progressText() {
    const {vocabulary, practice} = progressCounts();
    return 'Từ vựng ' + vocabulary + '/' + vocabularyTotal + ' · Bài luyện ' + practice + '/' + practiceTotal;
  }

  function configure(options) {
    if (!shared.configure(options)) return false;
    const {content, identity, bundle, openMain} = options;
    const key = 'reading67:materials-pre:' + JSON.stringify([
      content.code, identity.courseId, identity.ownerId, bundle.preHomework.version,
    ]);
    support = {key, bundle, openMain, title: content.title, root: document.querySelector('#app')};
    progress = undefined;
    destination = undefined;
    entry = false;
    try {
      progress = JSON.parse(localStorage.getItem(key));
      destination = localStorage.getItem(key + ':destination');
    } catch { /* Keep the demo usable in a tab with storage disabled. */ }
    return true;
  }

  function remember(next) {
    destination = next;
    try { localStorage.setItem(support.key + ':destination', next); } catch { /* The current tab can continue. */ }
  }

  function action(text, style, handler) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = style;
    button.textContent = text;
    button.addEventListener('click', handler);
    return button;
  }

  function enterMain() {
    if (!complete()) return;
    if (entry) {
      entry = false;
      remember('homework');
      document.body.classList.remove('materials-pre-start');
      if (dialog?.open) dialog.close();
      support.openMain();
    } else if (dialog?.open) {
      dialog.close();
    }
  }

  function renderEntry() {
    const {root, title} = support;
    root.innerHTML = '<section class="materials-pre-entry materials-intro" aria-labelledby="materials-demo-title">' +
      '<h1 id="materials-demo-title"></h1><p class="materials-intro-subtitle">Matching Information</p>' +
      '<div class="materials-intro-steps">' +
      '<section class="materials-intro-step"><h2>Bước 1 · Pre-homework</h2>' +
      '<ul><li>Học 6 nhóm từ sẽ gặp trong bài đọc.</li><li>Ôn hai cách cô đọng thông tin và làm thử một bài ngắn.</li></ul></section>' +
      '<section class="materials-intro-step"><h2>Bước 2 · Homework chính</h2>' +
      '<p data-homework-step></p></section></div>' +
      '<p class="materials-intro-reminder" data-pre-progress></p><div class="materials-pre-actions"></div></section>';
    root.querySelector('h1').textContent = title;
    root.querySelector('[data-homework-step]').textContent = complete()
      ? 'Đọc bài Materials và làm bài Matching Information có chú giải.'
      : 'Hoàn thành Bước 1 để mở bài chính.';
    root.querySelector('[data-pre-progress]').textContent = complete()
      ? 'Em đã hoàn thành Pre-homework. ' + progressText()
      : progressText();
    const buttons = root.querySelector('.materials-pre-actions');
    if (complete()) buttons.append(action('Vào Homework chính', 'primary', enterMain));
    const label = complete() ? 'Ôn lại Pre-homework' : progress ? 'Tiếp tục Pre-homework' : 'Bắt đầu Pre-homework';
    const pre = action(label, complete() ? 'secondary' : 'primary', event => openPre(event.currentTarget));
    pre.dataset.materialsStartPre = '';
    buttons.append(pre);
    root.setAttribute('aria-busy', 'false');
  }

  function startedMain(draft, history) {
    const body = draft?.body;
    return Boolean(history?.length || (draft?.revision > 0 && (
      Object.values(body?.answers ?? {}).some(value => String(value ?? '').trim()) ||
      body?.notes?.trim() || body?.annotations?.length || body?.flags?.length
    )));
  }

  function showEntry({draft, history}) {
    if (!support || startedMain(draft, history) || (complete() && destination === 'homework')) return false;
    entry = true;
    document.body.classList.add('materials-pre-start');
    renderEntry();
    if (destination === 'pre' && !complete()) openPre(support.root.querySelector('[data-materials-start-pre]'));
    return true;
  }

  function createDialog() {
    dialog = document.createElement('dialog');
    dialog.className = 'materials-pre-dialog';
    dialog.setAttribute('aria-labelledby', 'materials-pre-dialog-title');
    dialog.innerHTML = '<div class="materials-pre-top"><div><h2 id="materials-pre-dialog-title" tabindex="-1">Pre-homework Materials</h2>' +
      '<p class="materials-demo-pre-progress" role="status"></p></div><div class="materials-pre-actions"></div></div>';
    status = dialog.querySelector('[role="status"]');
    dialog.querySelector('.materials-pre-actions').append(action('Đóng', 'secondary', () => dialog.close()));
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      frame?.remove();
      frame = undefined;
      channel = undefined;
      if (entry) {
        remember('introduction');
        renderEntry();
        support.root.querySelector('.materials-pre-actions button').focus();
      } else if (opener?.isConnected) {
        opener.focus({preventScroll: true});
      }
      opener = undefined;
    });
  }

  function openPre(button) {
    if (dialog?.open) return;
    if (!dialog) createDialog();
    opener = button;
    channel = crypto.randomUUID();
    status.textContent = progressText();
    frame = document.createElement('iframe');
    frame.title = 'Ôn từ vựng và luyện cách cô đọng thông tin';
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.setAttribute('referrerpolicy', 'no-referrer');
    const stage = complete() ? {...progress, stage: 'review'} : progress;
    const setup = JSON.stringify({channel, progress: stage ?? null, reviewing: !entry}).replaceAll('<', '\u003c');
    frame.srcdoc = support.bundle.preHomework.document.replace('__MATERIALS_PRE_SETUP__', () => setup);
    dialog.append(frame);
    dialog.showModal();
    if (entry) remember('pre');
    dialog.querySelector('h2').focus({preventScroll: true});
  }

  window.addEventListener('message', event => {
    if (!dialog?.open || event.source !== frame?.contentWindow || event.origin !== 'null' ||
        event.data?.channel !== channel) return;
    const {type, progress: saved} = event.data;
    if (type === 'homework') enterMain();
    if (type === 'close') dialog.close();
    if (type !== 'save' || !saved || typeof saved !== 'object') return;
    const serialized = JSON.stringify(saved);
    if (serialized.length > 64000) return;
    progress = saved;
    let stored = true;
    try { localStorage.setItem(support.key, serialized); } catch { stored = false; }
    const text = progressText() + (stored ? '' : ' · Tiến độ chỉ lưu trong tab này.');
    if (status.textContent !== text) status.textContent = text;
  });

  function decorate(root, teacher) {
    if (!support || teacher) return;
    const head = root.querySelector('.lesson-head');
    if (!head) return;
    const review = action('Ôn Pre-homework', 'quiet materials-pre-link', event => openPre(event.currentTarget));
    (head.querySelector('.learner') ?? head).append(review);
    if (root.querySelector('[data-materials-gloss]')) {
      const hint = document.createElement('p');
      hint.className = 'materials-gloss-hint';
      hint.textContent = 'Rê chuột hoặc chạm vào cụm từ có nền xanh nhạt để xem nghĩa.';
      head.after(hint);
    }
  }

  window.MaterialsLearningSupport = {...shared, configure, showEntry, decorate};
})();
