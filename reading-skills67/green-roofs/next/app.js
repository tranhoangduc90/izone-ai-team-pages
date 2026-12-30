(() => {
  'use strict';
  function partialLabel(p){
    const count='Đã chấm '+p.checked+'/'+p.total+' mục';
    return p.review ? count+' · '+p.review+' mục cần đối chiếu, chưa tính là sai' : count;
  }
  function historyLabel(a,label){
    if(a.reviewNotice)return a.reviewNotice;
    if(a.partial)return partialLabel(a.partial);
    const rows=Object.values(a.feedback||{});
    if(![14,15].includes(rows.length)||rows.some(x=>!['correct','partial','incorrect','blank'].includes(x?.status)))return label;
    const ok=rows.filter(x=>x.status==='correct').length;
    return 'Đã chấm xong · Đúng '+ok+'/'+rows.length+' mục · '+(ok===rows.length?'Đã làm đúng toàn bộ':'Còn '+(rows.length-ok)+' mục cần sửa');
  }


  const lesson = window.GreenRoofsLesson;
  const state = window.GreenRoofsState;
  const reviewModel = window.ReadingReview;
  const backend = window.ReadingBackend;
  let connection;
  let connecting = false;
  let submitting = false;
  const demo = document.body.dataset.mode === 'demo';
  const app = document.querySelector('#app');
  const dialog = document.querySelector('#dialog');
  const narrow = matchMedia('(max-width: 800px)');
  const groups = new Map(lesson.groups.map(group => [group.paragraph, group]));
  const find = selector => document.querySelector(selector);
  const escape = text => String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const label = group => `Câu ${group.numbers.join('–')}`;
  const focus = element => element?.focus({ preventScroll: true });
  let learner = null;
  let record = state.initialRecord('01');
  let savedRaw = null;
  let pane = 'passage';
  let paneScroll = { passage: 0, work: 0 };
  let openGroup = null;
  let choiceSplit = 100 / 3;
  let viewingAttempt = false;
  let storageProblem = '';
  let attemptTimer;
  let dialogOrigin;
  let stopAnnotations;
  let feedbackSwipe;

  const draft = () => record.draft;
  const questionsVisible = () => demo || draft().started;
  const demoName = id => `Học viên DEMO ${id}`;
  const logo = backend?.native ? '../../../shared/master170/assets/izone-logo-color.png' : '../../assets/master170/assets/izone-logo-color.png';

  function masthead() {
    return `<header class="masthead"><img src="${logo}" alt="IZONE" width="108"><span class="product-name">READING 67</span><span class="mode">${backend?.native ? 'READING HOMEWORK' : demo ? 'Lớp DEMO' : 'Bản xem giao diện'}</span></header>`;
  }

  function entry() {
    clearTimeout(attemptTimer);
    stopAnnotations?.();
    learner = null;
    delete app.dataset.working;
    app.innerHTML = `${masthead()}<section class="entry"><div class="entry-card">
      <p class="eyebrow">Reading 67 · Vào bài</p><h1 tabindex="-1">Green roofs</h1>
      <p class="description">Chọn lớp và tên học viên để mở bài.</p>
      <form id="entry-form">
        <label for="course">Lớp học</label><select id="course" required><option value="">Chọn lớp…</option><option value="demo">Lớp DEMO · Reading 67</option></select>
        <label for="learner">Học viên</label><select id="learner" required disabled><option value="">Chọn lớp trước</option></select>
        <button class="primary" type="submit" disabled>Vào bài</button>
      </form>
      <small>${backend?.realGrading ? 'Bài thử được gửi tới bộ chấm thật. Chỉ nhập nội dung dùng để thử.'
        : backend ? 'Hồ sơ thử được lưu trên máy chủ cục bộ.' : 'Dữ liệu của từng hồ sơ thử được lưu riêng trong trình duyệt này.'}</small>
      <p id="entry-error" role="alert"></p>
    </div></section>`;
    focus(find('.entry h1'));
  }

  async function enter(id) {
    if (connecting || (!backend?.native && !state.learnerList.some(profile => profile.id === id))) return;
    connecting = true;
    learner = id;
    storageProblem = '';
    try {
      if (backend) {
        connection = await backend.open(id);
        record = state.initialRecord(id);
        Object.assign(record.draft, connection.draft);
        record.attempts = connection.attempts;
      } else {
        const loaded = state.readRecord(id);
        savedRaw = loaded.raw;
        record = loaded.record;
        if (savedRaw === null) save();
      }
      if (!backend?.native) localStorage.setItem(state.activeKey, id);
    } catch (error) {
      if (backend) {
        if (backend.native) app.innerHTML = '<p class="entry" role="alert" id="entry-error"></p>';
        else if (!find('#entry-error')) entry();
        learner = null;
        find('#entry-error').textContent = backend.message(error);
        return;
      }
      savedRaw = null;
      record = state.initialRecord(id);
      storageProblem = 'Không đọc được nháp đã lưu. Phần đang mở được giữ trong tab này.';
    } finally { connecting = false; }
    pane = 'work';
    paneScroll = { passage: 0, work: 0 };
    openGroup = null;
    viewingAttempt = Boolean(currentAttempt());
    renderLesson();
      if (connection?.requested) showAttempt(connection.requested.number);
    window.scrollTo(0, 0);
  }

  function save() {
    if (!demo) return true;
    if (connection) {
      connection.save(draft(), error => {
        storageProblem = backend.message(error);
        updateWarning();
      }, () => {
        storageProblem = '';
        updateWarning();
        const repair = find('#repair-save');
        if (repair?.textContent === 'Đang lưu bản sửa…') repair.textContent = 'Đã lưu bản sửa vào nháp.';
      });
      return true;
    }
    try {
      const nextRaw = state.writeRecord(learner, record, savedRaw);
      if (nextRaw === null) throw new Error('Tab khác đã lưu nháp mới. Nội dung trong tab này chưa được ghi.');
      savedRaw = nextRaw;
      storageProblem = '';
      updateWarning();
      return true;
    } catch (error) {
      storageProblem = error.message.includes('Tab khác') ? error.message : 'Chưa lưu được vào trình duyệt. Giữ tab đang mở để tránh mất phần vừa nhập.';
      updateWarning();
      return false;
    }
  }

  function updateWarning() {
    const warning = find('#storage-warning');
    if (!warning) return;
    warning.hidden = !storageProblem;
    warning.textContent = storageProblem;
  }

  function renderLesson() {
    stopAnnotations?.();
    app.innerHTML = `${masthead()}<section class="lesson" aria-labelledby="lesson-title">
      <div class="lesson-heading"><div class="title-area"><div class="eyebrow">Reading Homework · Buổi 4</div><h1 id="lesson-title" tabindex="-1">Green roofs</h1><p class="meta">Multiple choice · Câu 10–13</p></div>
      ${demo ? `<div class="learner"><strong>${escape(backend?.native ? connection.session.identity?.name || '' : demoName(learner))}</strong><button type="button" class="quiet" data-action="change-learner">Đổi học viên</button></div>` : ''}</div>
      <div id="storage-warning" class="alert" role="alert" hidden></div>
      <nav class="mobile-nav" aria-label="Vùng bài"><button type="button" class="step-tab" data-action="pane" data-value="passage">Bài đọc</button><button type="button" class="step-tab" data-action="pane" data-value="work">Câu hỏi &amp; nén</button></nav>
      <div class="study" id="study" data-pane="${pane}">
        <section class="pane" id="passage" aria-labelledby="passage-heading"><div class="pane-header"><h2 id="passage-heading" tabindex="-1">Bài đọc</h2><nav class="jump-group" aria-label="Đi tới đoạn">${lesson.paragraphs.map(({ id }) => `<button type="button" class="jump" data-action="paragraph" data-value="${id}" aria-label="Đến đoạn ${id}">${id}</button>`).join('')}</nav></div>
        <div class="pane-scroll" id="passage-scroll"><button class="secondary mobile-return" data-action="return-work" hidden></button>
        ${lesson.paragraphs.map(({ id, text }) => `<article class="paragraph" id="paragraph-${id}"><h3 id="paragraph-title-${id}" tabindex="-1">${id}</h3><p data-mark-root="${id}" lang="en">${escape(text)}</p></article>`).join('')}
        ${demo ? '' : '<div class="actions paragraph"><button class="primary" data-action="start-questions"></button></div>'}</div></section>
        <div class="splitter" id="splitter" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Độ rộng cột bài đọc" aria-controls="passage" aria-valuemin="33" aria-valuemax="67"></div>
        <section class="pane" id="work" aria-labelledby="work-heading"><div class="pane-header" id="work-header"></div><div class="pane-scroll" id="work-scroll"></div></section>
        <section class="pane" id="choice-pane" aria-label="Phương án" hidden><div class="pane-scroll" id="choice-scroll"></div></section>
      </div>
      <footer class="lesson-footer"><p class="progress" id="progress"></p><div class="attempt-status" id="attempt-status" hidden><div class="attempt-message" role="status"></div><span class="attempt-summary"></span></div><div class="footer-actions"><button class="primary" id="attempt-action" data-action="repair" hidden>Xem phần cần sửa</button><button class="quiet" data-action="tools">Công cụ</button><button class="quiet" data-action="history" ${demo ? '' : 'hidden'}>Lịch sử</button><button class="quiet" data-action="review">Rà soát</button><button class="primary" id="edit-draft" data-action="edit-draft" hidden>Sửa bài</button><button class="primary" id="submit" data-action="submit" ${demo ? '' : 'hidden'}>Nộp bài để chấm</button></div></footer>
    </section>`;
    renderWork();
    setPane(pane, false);
    updateWarning();
    updateAttemptAction();
    bindSplitter();
    stopAnnotations = window.GreenRoofsAnnotations?.mount({ passage: find('#study'), dialog, showDialog,
      getAnnotations: () => draft().annotations ?? [],
      saveAnnotations(annotations) {
        const previous = draft().annotations;
        draft().annotations = annotations;
        if (save()) return true;
        draft().annotations = previous;
        return false;
      },
    });
    focus(find('#lesson-title'));
  }

  function renderWork() {
    const answer = draft();
    const showQuestions = questionsVisible();
    app.dataset.working = String(showQuestions);
    const id = answer.active;
    const group = groups.get(id);
    const tabs = lesson.groups.map(item => ({ value: item.paragraph, text: label(item) }));
    const compressionOnly = lesson.paragraphs.map(({ id: value }) => value).filter(value => !groups.has(value));
    if (demo) tabs.push(...compressionOnly.map(value => ({ value, text: `Đoạn ${value}` })));
    const buttons = tabs.map(({ value, text }) => `<button type="button" class="step-tab" data-action="group" data-value="${value}" aria-pressed="${id === value}">${text}</button>`).join('');
    const extra = demo ? '' : `<select id="extra" aria-label="Nén thêm đoạn A, B hoặc D"><option value="">Nén thêm</option>${compressionOnly.map(value => `<option value="${value}" ${value === id ? 'selected' : ''}>Nén đoạn ${value}</option>`).join('')}</select>`;
    find('#work-header').innerHTML = `<h2 id="work-heading" tabindex="-1">${showQuestions ? 'Câu hỏi &amp; nén' : 'Đọc bài trước'}</h2>
      ${showQuestions ? `<nav class="question-nav${demo ? ' paragraph-tabs' : ''}" aria-label="${demo ? 'Câu hỏi và đoạn nén' : 'Nhóm câu'}">${buttons}${extra}</nav>` : ''}`;
    const tabsBar = find('.paragraph-tabs');
    const currentTab = tabsBar?.querySelector('[aria-pressed="true"]');
    if (currentTab) {
      const hiddenWidth = currentTab.getBoundingClientRect().right - tabsBar.getBoundingClientRect().right;
      if (hiddenWidth > 0) tabsBar.scrollLeft = hiddenWidth + 4;
    }

    const work = find('#work-scroll');
    find('#choice-pane').hidden = true;
    find('#choice-scroll').replaceChildren();
    if (!showQuestions) {
      work.innerHTML = '<div class="reading-next"><h3>Đọc các đoạn A–E</h3><p>Khi đọc xong, bấm <strong>Sang câu hỏi</strong> ở cuối bài.</p></div>';
    } else {
      const showCompression = demo || answer.expanded[id];
      work.innerHTML = `<article class="work-card"><h3 tabindex="-1" id="active-heading">${group ? label(group) : `Nén ${demo ? '' : 'thêm '}đoạn ${id}`}</h3>
        ${group ? `<p class="stem" data-mark-root="q${group.numbers.join('-')}" lang="en">${escape(group.text)}</p>` : '<p>Hai ô này góp vào mốc 12/14 mục.</p>'}
        <div class="actions"><button type="button" class="secondary" data-action="read-again">Đọc đoạn ${id} trong bài</button>
          ${showCompression ? '' : `<button type="button" class="primary" data-action="start-compression">Nén đoạn ${id}</button>`}</div>
        ${showCompression ? compressionForm(id, group) : (group ? '<p>Tự nén hai cấp để mở các phương án.</p>' : '')}</article>`;
    }
    if (group && showQuestions) {
      stopAnnotations?.refresh?.('q' + group.numbers.join('-'));
      const bar = find('.work-card .actions');
      for (const number of group.numbers) {
        const flag = document.createElement('button');
        flag.className = 'quiet';
        flag.textContent = '⚑ ' + number;
        flag.setAttribute('aria-label', 'Đánh dấu câu ' + number);
        flag.setAttribute('aria-pressed', String(answer.flags?.includes(number) || false));
        flag.onclick = () => {
          const flags = new Set(answer.flags);
          if (flags.has(number)) flags.delete(number); else flags.add(number);
          answer.flags = [...flags];
          flag.setAttribute('aria-pressed', String(flags.has(number)));
          save();
        };
        bar.append(flag);
      }
    }
    work.scrollTop = 0;
    if (!demo) find('[data-action="start-questions"]').textContent = showQuestions ? 'Về câu hỏi' : 'Sang câu hỏi';
    find('.mobile-return').textContent = group ? `Về ${label(group).toLowerCase()}` : `Về ô nén đoạn ${id}`;
    if (!demo) find('.mobile-return').hidden = !showQuestions;
    find('[data-action="pane"][data-value="work"]').disabled = !showQuestions;
    find('.lesson-footer [data-action="review"]').disabled = !showQuestions;
    applySplit();
    updateProgress();
  }

  function compressionForm(id, group) {
    const hints = ['Ghi ngắn các ý chính theo từng câu hoặc cụm câu, bằng lời của em.', 'Nối các ý cấp 1 thành một câu nói rõ mạch chính của đoạn.'];
    const fields = draft().notes[id].map((text, index) => {
      const number = index + 1;
      const hint = demo ? '' : `<span class="hint" id="hint-${number}">${hints[index]}</span>`;
      const descriptions = demo ? `count-${number}` : `hint-${number} count-${number}`;
      return `<div class="field"><label for="level-${number}">Nén cấp ${number} · Đoạn ${id}</label>${hint}
        <textarea id="level-${number}" data-level="${index}" rows="3" maxlength="12000" aria-describedby="${descriptions}">${escape(text)}</textarea><span class="counter" id="count-${number}"></span></div>`;
    }).join('');
    return `<div class="field-group">${fields}</div>${group ? `<section class="options-step"><button class="primary" type="button" data-action="show-options" aria-describedby="gate" aria-expanded="false" aria-controls="options">Xem phương án</button><p id="gate" class="gate"></p><div class="options" id="options"></div></section>` : demo ? `<div class="actions"><button type="button" class="primary" data-action="advance" hidden>${id === "D" ? "Rà soát bài" : "Câu tiếp theo →"}</button></div>` : ''}`;
  }

  function countLabel(count) {
    const missing = state.range.characters - count;
    return `${count}/${state.range.characters} ký tự${missing > 0 ? ` · Còn thiếu ${missing}` : ' · Đã đủ'}`;
  }

  function updateProgress() {
    const current = draft();
    const info = state.progress(current);
    const id = current.active;
    const meter = find('#progress');
    let message = 'Đọc bài rồi bấm Sang câu hỏi.';
    if (questionsVisible()) {
      if (info.canSubmit) message = 'Đã đủ điều kiện nộp.';
      else if (!demo && info.missing.length) message = `Cần hoàn thành nhóm ${info.missing.map(paragraph => label(groups.get(paragraph)).toLowerCase()).join(' và ')}.`;
      else message = `Còn thiếu ${state.range.minimum - info.filled} mục để nộp.`;
    }
    if (currentAttempt()?.reviewNotice) message = viewingAttempt ? 'Bản đã nhận.' : 'Bản nháp đang sửa.';
    meter.dataset.short = info.filled + '/' + state.range.total;
    meter.innerHTML = `<strong>${info.filled}/${state.range.total} mục</strong> · ${message}`;
    find('#submit').disabled = !!currentAttempt()?.partial || !info.canSubmit;
    find('#submit').hidden = !demo || viewingAttempt;
    find('#edit-draft').hidden = !demo || !viewingAttempt;

    const level2 = find('#level-2');
    if (!level2) return;
    const level = info.byParagraph[id];
    level2.disabled = !demo && !level.first;
    level.counts.forEach((count, index) => {
      const counter = find(`#count-${index + 1}`);
      counter.dataset.met = String(index === 0 ? level.first : level.second);
      counter.textContent = index === 1 && !level.first && !demo ? `Đủ ${state.range.characters} ký tự cấp 1 để mở cấp 2.` : countLabel(count);
    });
    const reveal = find('[data-action="show-options"]');
    if (!reveal) {
      const advance = find('.work-card [data-action="advance"]');
      if (advance) advance.hidden = !level.second;
      return;
    }
    if (!level.second && openGroup === id) openGroup = null;
    reveal.disabled = !level.second;
    find('#gate').textContent = level.second ? 'Đã đủ hai bản nén của đoạn này.' : `Đủ ${state.range.characters} ký tự ở mỗi ô để mở phương án.`;
    updateOptions();
  }

  function updateOptions() {
    const current = draft();
    const id = current.active;
    const region = find('#options');
    const reveal = find('[data-action="show-options"]');
    const visible = openGroup === id && state.compression(current.notes[id]).second;
    const sideBySide = demo && visible && !narrow.matches;
    const mount = sideBySide ? find('#choice-scroll') : reveal.closest('.options-step');
    if (region.parentElement !== mount) mount.append(region);
    find('#choice-pane').hidden = !sideBySide;
    applySplit();
    reveal.setAttribute('aria-expanded', String(visible));
    reveal.textContent = visible ? 'Thu phương án' : 'Xem phương án';
    if (!visible) {
      region.replaceChildren();
      return;
    }
    const group = groups.get(id);
    if (!region.hasChildNodes()) {
      const recap = demo ? '<details class="recap"><summary>Xem lại nén cấp 2</summary><p id="recap"></p></details>' : '<p class="recap"><strong>Ý em đã nén</strong> <span id="recap"></span></p>';
      region.innerHTML = `${recap}<fieldset><legend tabindex="-1">Chọn đúng 2 phương án A–E</legend>
        <div class="option-list">${group.options.map(({ value, text }) => `<label class="choice"><input type="checkbox" data-option="${value}"><span class="letter">${value}</span><span lang="en">${escape(text)}</span></label>`).join('')}</div></fieldset>
        <p class="selection-status" id="selection-status" role="status"></p>
        <div class="actions" id="next-actions" hidden>${id === 'C' ? '<button class="primary" data-action="group" data-value="E">Sang câu 12–13</button>' : '<button type="button" class="primary" data-action="advance">Câu tiếp theo →</button>'}</div>`;
    }
    find('#recap').textContent = current.notes[id][1];
    region.querySelectorAll('[data-option]').forEach(control => { control.checked = current.picks[id].includes(control.dataset.option); });
    const count = current.picks[id].length;
    find('#selection-status').textContent = `${count}/2 đã chọn${count === 2 ? ' · Bỏ một phương án nếu muốn đổi.' : ''}`;
    find('#next-actions').hidden = count !== 2;
  }

  function setPane(next, moveFocus = true) {
    if (demo && narrow.matches && pane !== next) paneScroll[pane] = window.scrollY;
    pane = next;
    find('#study').dataset.pane = next;
    app.querySelectorAll('[data-action="pane"]').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.value === next)));
    if (!moveFocus || !narrow.matches) return;
    const heading = find(next === 'passage' ? '#passage-heading' : '#active-heading');
    if (demo) window.scrollTo(0, paneScroll[next]);
    else heading?.scrollIntoView({ block: 'start' });
    focus(heading);
  }

  function goToParagraph(id) {
    const element = find(`#paragraph-${id}`);
    if (!element) return;
    setPane('passage', false);
    find('[data-arrival]')?.removeAttribute('data-arrival');
    element.dataset.arrival = '';
    if (narrow.matches) {
      if (questionsVisible()) {
        const returnButton = find('.mobile-return');
        find(`#paragraph-title-${id}`).after(returnButton);
        returnButton.hidden = false;
      }
      element.scrollIntoView({ block: 'start' });
    }
    else {
      const scroller = find('#passage-scroll');
      scroller.scrollTop += element.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 10;
    }
    focus(find(`#paragraph-title-${id}`));
  }

  function startQuestions() {
    if (!questionsVisible()) {
      draft().started = true;
      save();
      renderWork();
    }
    setPane('work');
    if (!narrow.matches) window.scrollTo({ top: 0, behavior: 'instant' });
    focus(find('#active-heading'));
  }

  function showGroup(id) {
    if (!questionsVisible() || !Object.hasOwn(draft().notes, id)) return;
    draft().active = id;
    openGroup = null;
    save();
    renderWork();
    setPane('work');
    if (!narrow.matches) window.scrollTo({ top: 0, behavior: 'instant' });
    focus(find('#active-heading'));
  }

  function startCompression() {
    const id = draft().active;
    draft().expanded[id] = true;
    save();
    renderWork();
    if (!narrow.matches) goToParagraph(id);
    setPane('work', false);
    const first = find('#level-1');
    first?.scrollIntoView({ block: 'nearest' });
    focus(first);
  }

  function toggleOptions() {
    const id = draft().active;
    if (!state.compression(draft().notes[id]).second) return;
    openGroup = openGroup === id ? null : id;
    if (openGroup) choiceSplit = 100 / 3;
    updateOptions();
    const legend = find('#options legend');
    legend?.scrollIntoView({ block: 'nearest' });
    focus(legend);
  }

  function applySplit() {
    const handle = find('#splitter');
    const study = find('#study');
    const sideBySide = !find('#choice-pane').hidden;
    const proportion = sideBySide ? choiceSplit : draft().split;
    study.dataset.choicesOpen = String(sideBySide);
    study.style.setProperty('--reading-width', `${proportion}fr`);
    study.style.setProperty('--working-width', `${(100 - proportion) / (sideBySide ? 2 : 1)}fr`);
    handle.setAttribute('aria-valuemax', sideBySide ? '48' : '67');
    handle.setAttribute('aria-valuenow', String(Math.round(proportion)));
    handle.setAttribute('aria-valuetext', `${Math.round(proportion)}% cho bài đọc`);
  }

  function bindSplitter() {
    const handle = find('#splitter');
    const study = find('#study');
    function resize(value) {
      const max = Number(handle.getAttribute('aria-valuemax'));
      const proportion = Math.max(33, Math.min(max, Math.round(value)));
      if (study.dataset.choicesOpen === 'true') choiceSplit = proportion;
      else draft().split = proportion;
      applySplit();
    }
    const drag = event => {
      const bounds = study.getBoundingClientRect();
      const gutters = study.dataset.choicesOpen === 'true' ? 26 : 14;
      resize(100 * (event.clientX - bounds.left - 7) / (bounds.width - gutters));
    };
    handle.addEventListener('pointerdown', event => {
      handle.setPointerCapture(event.pointerId);
      drag(event);
    });
    handle.addEventListener('pointermove', event => {
      if (handle.hasPointerCapture(event.pointerId)) drag(event);
    });
    handle.addEventListener('lostpointercapture', save);
    handle.addEventListener('keydown', event => {
      const current = Number(handle.getAttribute('aria-valuenow'));
      const keys = { ArrowLeft: current - 3, ArrowRight: current + 3, Home: 33, End: 67 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      resize(keys[event.key]);
      save();
    });
    applySplit();
  }

  // A history read belongs to one choice in one dialog, including its error path.
  let historyRead = 0;
  function showDialog(title, content, actions = '') {
    historyRead++;
    if (!dialog.open) dialogOrigin = document.activeElement;
    delete dialog.dataset.attempt;
    delete dialog.dataset.feedbackCard;
    feedbackSwipe = null;
    dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title" tabindex="-1">${title}</h2><button class="quiet" type="button" data-action="close" aria-label="Đóng">Đóng</button></div><div class="dialog-body">${content}</div>${actions ? `<div class="dialog-footer">${actions}</div>` : ''}`;
    if (!dialog.open) dialog.showModal();
    if (demo) dialog.scrollTop = 0;
    focus(find('#dialog-title'));
  }

  function review() {
    const info = state.progress(draft());
    const rows = lesson.paragraphs.map(({ id }) => {
      const group = groups.get(id);
      const count = info.byParagraph[id].filled;
      const detail = group ? `${label(group)} · ${count}/2 ô nén · ${info.pairs[id]}/2 phương án${info.pairs[id] ? ' · Đã lưu ' + escape(info.picks[id].join(', ')) + (info.byParagraph[id].second ? '' : ' (đang thu lại)') : ''}` : `Đoạn ${id} · ${count}/2 ô nén`;
      return `<li><span>${detail}${group?.numbers.filter(n => draft().flags?.includes(n)).map(n => ' · ⚑ ' + n).join('') || ''}</span><button class="secondary" data-action="review-group" data-value="${id}">Đến đoạn ${id}</button></li>`;
    }).join('');
    const requirement = demo ? `Để nộp, cần điền ít nhất ${state.range.minimum}/${state.range.total} mục.` : `Để nộp, cần đủ ${state.range.minimum} mục và hoàn thành cả hai nhóm câu của đoạn C và E.`;
    showDialog('Rà soát bài làm', `<p><strong>${info.filled}/${state.range.total} mục</strong>. ${requirement}</p><ul class="review-list">${rows}</ul>`,
      demo ? `<button class="primary" data-action="submit" ${info.canSubmit ? '' : 'disabled'}>Nộp bài để chấm</button>` : '');
  }

  function confirmSubmission() {
    if (!demo || currentAttempt()?.partial || !state.progress(draft()).canSubmit) return;
    showDialog('Nộp bài để chấm?', '<p>Hệ thống sẽ lưu nội dung hiện tại thành một lượt riêng. Em có thể tiếp tục sửa nháp trong lúc chờ.</p>',
      '<button class="secondary" data-action="close">Quay lại</button><button class="primary" data-action="confirm-submission">Xác nhận nộp</button>');
  }

  const grading = window.readingGradeDialog(dialog,
    title => showDialog(title, '<div class="reading-grade-wait"></div>'),
    currentAttempt, attempt => showAttempt(attempt.number));

  async function submit(control) {
    if (!demo || !state.progress(draft()).canSubmit) return;
    control.disabled = true;
    if (connection) {
      if (submitting) return;
      submitting = true;
      const session = connection;
      const token = grading.start();
      try {
        save();
        const attempt = await session.submit();
        if (session !== connection) return;
        if (!record.attempts.some(row => row.id === attempt.id)) record.attempts.push(attempt);
        viewingAttempt = true;
        if (!attempt.unchanged) grading.received(token, currentAttempt());
        updateProgress();
        updateAttemptAction();
        if (attempt.unchanged && grading.visible(token)) {
          const message = 'Bản nháp đã được lưu. Em có thể xem lại biên nhận lượt ' + attempt.number + '.';
          showDialog('Đáp án chưa thay đổi', '<p>' + message + '</p>');
        }
      } catch (error) {
        if (connection !== session) return;
        if (!grading.visible(token)) { storageProblem = backend.message(error); updateWarning(); return; }
        const title = error.code === 'SUBMIT_ACK_UNKNOWN' ? 'Chưa nhận được biên nhận' : 'Chưa nộp được bài';
        showDialog(title, '<p>' + escape(backend.message(error)) + '</p>');
      } finally { submitting = false; }
      return;
    }
    const now = Date.now();
    const attempt = { number: (record.attempts.at(-1)?.number ?? 0) + 1, sentAt: now, readyAt: now + 8500, answers: state.snapshot(draft()) };
    record.attempts.push(attempt);
    if (!save()) {
      record.attempts.pop();
      showDialog('Chưa nộp được bài', `<p>${escape(storageProblem)}</p>`);
      return;
    }
    viewingAttempt = true;
    updateProgress();
    updateAttemptAction();
    dialog.close();
  }

  const ready = attempt => attempt.readyAt <= Date.now();
  const time = value => new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const attemptOutcome = attempt => ready(attempt) ? attempt.outcome || 'result' : 'waiting';
  const attemptLabels = { waiting: 'Đã nhận bài · Đang chờ chấm', result: backend ? 'Đã chấm' : 'Có phản hồi mẫu', failed: 'Chấm lỗi', needs_review: 'Cần đối chiếu' };

  function editDraft() {
    viewingAttempt = false;
    updateProgress();
    setPane('work', false);
    const first = find('#level-1') ?? find('#active-heading');
    first?.scrollIntoView({ block: 'nearest' });
    focus(first);
  }

  function currentAttempt() {
    const last = record.attempts.at(-1);
    return connection?.client && last?.runNo !== connection.client.runNo ? undefined : last;
  }

  function updateAttemptAction() {
    clearTimeout(attemptTimer);
    const control = find('#attempt-action');
    const latest = currentAttempt();
    if(demo && control && !latest && backend?.priorReceipt) {
      backend.showReceipt(find('#attempt-status'),backend.priorReceipt(record.attempts.at(-1)),showHistory);
    }
    if (!demo || !latest || !control) return;
    const outcome = attemptOutcome(latest);
    const status = find('#attempt-status');
    const complete = outcome === 'result';
    control.hidden = !complete && !latest.partial;
    control.textContent = complete ? 'Xem lại kết quả' : 'Xem phần cần sửa';
    control.dataset.action = complete ? 'reopen' : 'repair';
    control.dataset.value = String(latest.number);
    status.hidden = false;
    status.dataset.outcome = outcome;
    const title = latest.reviewNotice || (latest.partial ? partialLabel(latest.partial) : complete ? `Lượt ${latest.number} đã chấm` : attemptLabels[outcome]);
    let summary = `Lượt ${latest.number} · ${time(latest.sentAt)}`;
    if (complete) {
      const matchedChoices = lesson.groups.reduce((total, group) => total + choiceResult(latest, group).matches, 0);
      const correctNotes = lesson.paragraphs.reduce((total, { id }) =>
        total + [0, 1].filter(level => noteResult(latest, id, level).kind === 'correct').length, 0);
      const correct = matchedChoices + correctNotes;
      summary = `${correct} đúng · ${state.range.total - correct} cần sửa`;
    }
    status.querySelector('.attempt-message').innerHTML = `${outcome === 'waiting' ? '<span class="grading-spinner" aria-hidden="true"></span>' : ''}<strong>${title}</strong>`;
    status.querySelector('.attempt-summary').textContent = latest.partial ? '' : summary;
    backend?.showReceipt?.(status,latest,showHistory);
    grading.update(latest, outcome);
    const next = record.attempts.filter(attempt => !attempt.lazy && (attempt.watchPending || !ready(attempt))).sort((a, b) => a.readyAt - b.readyAt)[0];
    if (next && connection?.watch) {
      connection.watch(next, () => {
          const alreadyOpen = dialog.open && dialog.dataset.attempt === String(next.number);
        storageProblem = '';
        updateWarning();
        updateAttemptAction();
        if (alreadyOpen && dialog.open && dialog.dataset.attempt === String(next.number)) {
          const el=document.activeElement;
          const card=Number(dialog.dataset.feedbackCard||0),mode=dialog.dataset.feedbackMode==='repair';
          const start=el.selectionStart,end=el.selectionEnd,level=el.dataset.repairNote;
          showAttempt(next.number,card,mode);
          const target=level!=null && dialog.querySelector('[data-repair-note="'+level+'"]');
          if(target){target.focus();target.setSelectionRange(start,end);}
        }
        updateProgress();
      }, error => { grading.offline(); storageProblem = backend.message(error); updateWarning(); });
    } else if (next) attemptTimer = setTimeout(async () => {
      const current = connection;
      if (current) {
        try { Object.assign(next, await current.readAttempt(next.id, next.number)); }
        catch (error) { storageProblem = backend.message(error); updateWarning(); }
        if (connection !== current) return;
      }
      const alreadyOpen = dialog.open && dialog.dataset.attempt === String(next.number);
      updateAttemptAction();
      if (alreadyOpen && dialog.open && dialog.dataset.attempt === String(next.number)) showAttempt(next.number);
    }, connection ? 1800 : Math.max(60, next.readyAt - Date.now() + 20));
  }

  function showHistory() {
    const rows = [...record.attempts].reverse().map(attempt => `<li><span><strong>Lượt ${attempt.number}</strong> · ${time(attempt.sentAt)} · ${escape(historyLabel(attempt,attemptLabels[attemptOutcome(attempt)]))}</span><button class="secondary" data-action="attempt" data-value="${attempt.number}">Mở lượt ${attempt.number}</button></li>`).join('');
    showDialog('Lịch sử nộp bài', rows ? `<ol class="history-list">${rows}</ol>` : '<p>Chưa có lần nộp nào. Em vẫn có thể tiếp tục làm bản nháp.</p>');
    connection?.showTools?.(dialog.querySelector('.dialog-body'));
  }

  const repairCards = [
    ...lesson.groups.map(group => ({ group, paragraph: lesson.paragraphs.find(paragraph => paragraph.id === group.paragraph) })),
    ...lesson.paragraphs.filter(paragraph => !groups.has(paragraph.id)).map(paragraph => ({ paragraph })),
  ];

  function answerCodes(value) {
    const codeList = String(value || '').trim().match(/^[A-E](?!\w)(?:(?:\s*[,/+&]\s*|\s+(?:or|and|và|hoặc)\s+)[A-E](?!\w))*/i);
    return codeList?.[0].toUpperCase().match(/\b[A-E]\b/g) || [];
  }

  function choiceResult(attempt, group) {
    const id = group.paragraph;
    const picked = attempt.answers.picks[id] ?? [];
    const items = group.numbers.map(number => attempt.feedback?.['q' + number]);
    const correct = connection ? [...new Set(items.flatMap(item => answerCodes(item?.modelAnswer)))] : state.expected[id];
    const matches = correct.filter(letter => picked.includes(letter)).length;
    const outcome = picked.length ? ['incorrect', 'partial', 'correct'][matches] : 'blank';
    return { picked, correct, matches, outcome };
  }

  document.addEventListener('click',event=>{
    const details=event.target.closest?.('[data-return-to-answer]')?.closest('[data-review-source]');
    if(!details)return;
    details.open=false;
    const summary=details.querySelector('summary');
    summary.focus({preventScroll:true});
    summary.scrollIntoView({block:'center',behavior:'instant'});
  });
  function choiceFeedback(attempt, group, editable) {
    const id = group.paragraph;
    const { picked, correct, matches, outcome } = choiceResult(attempt, group);
    // Only reuse the passage already shown to this learner, beside released answers.
    const passage=!attempt.partial&&correct.length===2&&lesson.paragraphs.find(entry=>entry.id===id);
    const source=passage?.text ? `<details class="submitted-annotations" data-review-source>
      <summary>Đối chiếu đoạn ${escape(id)} trong bài đọc</summary>
      <p lang="en">${escape(passage.text)}</p>
      <button type="button" class="quiet" data-return-to-answer>Về phần giải thích</button>
    </details>` : '';
    const outcomeLabel = { incorrect: 'Sai', partial: 'Đúng một phần', correct: 'Đúng', blank: 'Bỏ trống' }[outcome];
    const letters = choices => choices.map(letter => `<span class="feedback-letter" data-match="${correct.includes(letter)}">${escape(letter)}</span>`).join('');
    const explanationFor = option => {
      if (!connection) return state.resultNotes[id][option.value];
      const item = group.numbers.map(number => attempt.feedback?.['q' + number])
        .find(entry => answerCodes(entry?.modelAnswer).includes(option.value));
      return item?.optionReasons?.[option.value] || item?.reason || 'Đối chiếu phương án với đoạn văn trong bài đọc.';
    };
    const lines = !attempt.partial && correct.length === 2 &&
      attempt.feedback?.['q' + group.numbers[0]]?.choiceDetails;
    const full = Array.isArray(lines) && lines.length && lines.every(line => typeof line === 'string')
      ? lines.map(line => {
          const tag = /^(CHỐT PHƯƠNG ÁN|PHÂN TÍCH BẪY)/.test(line) ? 'h5' : 'p';
          return '<' + tag + ' class="choice-detail">' + escape(line) + '</' + tag + '>';
        }).join('') : '';
    const explanations = group.options.filter(option => correct.includes(option.value)).map(option => `<li>
      <span class="feedback-letter" data-match="true">${escape(option.value)}</span><div>
        <p class="feedback-option-text" lang="en">${escape(option.text)}</p>
        <p class="feedback-reason"><strong>Lý do chọn</strong> ${escape(explanationFor(option))}</p>
      </div></li>`).join('');
    const unlocked = state.compression(draft().notes[id]).second;
    const choices = editable && outcome !== 'correct'
      ? `<div data-repair-choices="${id}" data-unlocked="${unlocked}">${repairChoices(group, unlocked)}</div>` : '';
    return {
      title: `${label(group)} · Đoạn ${id}`,
      outcome,
      badge: `<p class="feedback-outcome"><strong>${outcomeLabel}</strong> · ${matches}/2 phương án khớp</p>`,
      content: `<p class="feedback-stem" lang="en">${escape(group.text)}</p>
        <dl class="feedback-answers">
          <div><dt>Đáp án đã chọn</dt><dd>${letters(picked) || '<span class="muted">Bỏ trống</span>'}</dd></div>
          <div><dt>Đáp án đúng</dt><dd>${letters(correct)}</dd></div>
        </dl>
        ${source}
        <div class="feedback-explanation"><h4>Đáp án chi tiết</h4>${full || `<ul class="feedback-reasons">${explanations}</ul>`}</div>
        ${choices}`,
    };
  }

  function repairChoices(group, unlocked) {
    const { paragraph, options } = group;
    if (!unlocked) {
      return `<fieldset class="repair-options"><legend>Sửa lựa chọn</legend>
        <p>Điền đủ 20 ký tự mỗi ô ở phần <strong>Nén đoạn ${paragraph}</strong> bên dưới để mở lựa chọn.</p></fieldset>`;
    }
    const picks = draft().picks[paragraph];
    return `<fieldset class="repair-options"><legend>Sửa lựa chọn · Chọn 2 phương án</legend>
      <div class="option-list">${options.map(({ value, text }) => `<label class="choice"><input type="checkbox" data-repair-option="${value}" data-paragraph="${paragraph}" ${picks.includes(value) ? 'checked' : ''}><span class="letter">${value}</span><span lang="en">${escape(text)}</span></label>`).join('')}</div>
    </fieldset>`;
  }

  function submittedAnnotations(annotations, paragraph) {
    if (!Array.isArray(annotations)) return '<p class="feedback-annotation-status">Dữ liệu lượt cũ chưa có bản lưu đánh dấu bài đọc.</p>';
    const group = groups.get(paragraph.id);
    const questionNotes = group ? annotations.filter(mark => mark.paragraph === 'q' + group.numbers.join('-')).map(mark =>
      '<li><mark>' + escape(group.text.slice(mark.start, mark.end)) + '</mark> ' + escape(mark.note || '') + '</li>').join('') : '';
    const marks = annotations.filter(item => item.paragraph === paragraph.id && item.start >= 0 && item.start < item.end && item.end <= paragraph.text.length)
      .sort((first, second) => first.start - second.start);
    if (!marks.length && !questionNotes) return '<p class="feedback-annotation-status">Đoạn này chưa có dấu bài đọc lúc nộp.</p>';
    const items = marks.map(item => `<li><mark lang="en">${escape(paragraph.text.slice(item.start, item.end))}</mark>${item.note ? `<p><strong>Ghi chú</strong> ${escape(item.note)}</p>` : ''}</li>`).join('');
    return `<details class="submitted-annotations"><summary>Highlight/Ghi chú khi nộp (${marks.length + (questionNotes ? annotations.filter(m => m.paragraph === 'q' + group.numbers.join('-')).length : 0)})</summary><ul>${questionNotes}${items}</ul></details>`;
  }

  function noteResult(attempt, id, level) {
    if (!connection) return state.assessNote(attempt.answers, id, level);
    const item = attempt.feedback?.[id + '.' + (level + 1)];
    return { kind: item?.status ?? 'blank', reason: item?.reason ?? 'Chưa có nhận xét cho mục này.', modelAnswer: item?.modelAnswer, coaching: item?.coaching };
  }

  function compressionFeedback(attempt, paragraph, editable, completed) {
    const id = paragraph.id;
    const answers = attempt.answers;
    const model = connection ? ['', ''] : state.modelCompression[id];
    const comparisons = model.map((sample, index) => {
      const item = noteResult(attempt, id, index);
      const { kind, reason, modelAnswer } = item;
      const reveal = connection ? Boolean(modelAnswer) : reviewModel.mayReveal(attempt, completed, entry => state.assessNote(entry.answers, id, index).kind);
      const waitingLabel = {processing:'◌ Đang kiểm tra',needs_review:'Cần đối chiếu'}[kind];
      const canEdit = editable && !waitingLabel && kind !== 'correct';
      const hintId = `repair-${id}-${index}-hint`;
      return `<div class="submitted-compression"><h4>Nén cấp ${index + 1} · ${waitingLabel || reviewModel.labels[kind]}</h4>
        ${reveal || !canEdit || item.coaching ? `<dl class="feedback-comparison">
          <div><dt>Bài em đã nộp</dt><dd>${escape(answers.notes[id][index] || 'Bỏ trống')}</dd></div>
          ${reveal ? `<div class="feedback-model"><dt>Nén mẫu</dt><dd>${escape(connection ? modelAnswer : sample)}</dd></div>` : ''}
        </dl>` : ''}
        ${item.coaching && window.readingCompressionCoach ? window.readingCompressionCoach(item, hintId).outerHTML :
          `<p class="repair-hint" id="${hintId}">${escape(reason)}</p>`}
        ${canEdit ? `<label class="repair-note">Sửa nén cấp ${index + 1}<textarea rows="2" maxlength="12000" aria-invalid="true" aria-describedby="${hintId}" data-repair-note="${index}" data-paragraph="${id}">${escape(draft().notes[id][index])}</textarea></label>` : ''}</div>`;
    }).join('');
    return { title: `Nén đoạn ${paragraph.id}`, outcome: '', content: `${connection ? '' : '<p class="muted">Nhận xét nén mô phỏng</p>'}${comparisons}${submittedAnnotations(answers.annotations, paragraph)}` };
  }

  function showAttempt(number, card = 0, repairsOnly = false) {
    const attempt = record.attempts.find(item => item.number === Number(number));
    if (!attempt) return;
    if (attempt.lazy) {
      const current = connection;
      const read = ++historyRead;
      const active = () => historyRead === read && connection === current && dialog.open;
      find('#dialog-title').textContent = 'Đang mở lượt ' + attempt.number + '…';
      current.readAttempt(attempt.id, attempt.number).then(item => {
        if (!active()) return;
        Object.assign(attempt, item);
        showAttempt(number, card, repairsOnly);
      }).catch(error => {
        if (active()) showDialog('Chưa tải được lượt này', escape(backend.message(error)),
          '<button class="secondary" data-action="history">Về lịch sử</button>');
      });
      return;
    }
    const outcome = attemptOutcome(attempt);
    if (outcome !== 'result' && !attempt.partial) {
      showDialog(`Lượt ${attempt.number} · ${attemptLabels[outcome]}`, `<p>${escape(attempt.reviewNotice || ('Đã lưu bản nộp lúc '+time(attempt.sentAt)+'.'))}</p>`,
        '<button class="secondary" data-action="history">Về lịch sử</button>');
    } else {
      const completed = record.attempts.filter(entry => attemptOutcome(entry) === 'result');
      const complete = repairCards.every(({group,paragraph}) =>
        (!group || choiceResult(attempt,group).outcome === 'correct') &&
        [0,1].every(level=>noteResult(attempt,paragraph.id,level).kind === 'correct'));
      const editable = !complete && repairsOnly && attempt === record.attempts.at(-1);
      const cards = repairCards;
      const { group, paragraph } = cards[card];
      const compression = paragraph && compressionFeedback(attempt, paragraph, editable, completed);
      const { title, outcome, badge = '', content } = group ? choiceFeedback(attempt, group, editable) : compression;
      const related = group && compression ? `<section class="feedback-compression" aria-labelledby="related-compression"><h4 id="related-compression">${compression.title}</h4>${compression.content}</section>` : '';
      const navigation = `<nav class="feedback-navigation" aria-label="Chuyển thẻ phản hồi"><button class="secondary" data-action="feedback-step" data-value="-1" ${card === 0 ? 'disabled' : ''}><span aria-hidden="true">←</span> Trước</button><span aria-live="polite">Thẻ ${card + 1}/${cards.length}</span><button class="secondary" data-action="feedback-step" data-value="1" ${card === cards.length - 1 ? 'disabled' : ''}>Tiếp <span aria-hidden="true">→</span></button></nav>`;
      const source = attempt.gradingSource === 'real-grader-live' ? '<p class="muted">Đã chấm bằng bộ chấm thật</p>'
        : attempt.gradingSource === 'archived-verdict' ? '<p class="muted">Kết quả cũ đã ẩn danh</p>'
        : attempt.gradingSource === 'real-grader-replay' ? '<p class="muted">Đã chấm thật trên bài ẩn danh</p>'
        : attempt.gradingSource === 'simulation' ? '<p class="muted">Nhận xét mô phỏng</p>'
        : attempt.partial ? '<p class="muted">Kết quả tạm thời</p>'
        : '';
      const dialogTitle = attempt.partial ? partialLabel(attempt.partial) : complete ? 'Đã hoàn thành · Tất cả các mục đều đúng' : repairsOnly ? 'Xem phần cần sửa' : connection ? 'Phản hồi bài làm' : 'Phản hồi mẫu';
      showDialog(`Lượt ${attempt.number} · ${dialogTitle}`, `<section class="feedback-card" data-outcome="${outcome}" aria-labelledby="feedback-heading"><div class="feedback-card-heading"><h3 id="feedback-heading" tabindex="-1">${title}</h3>${badge}</div>${source}${content}${related}</section>`,
        `${navigation}<div class="feedback-actions">${!editable && !complete && attempt === currentAttempt() ? '<button class="secondary" data-action="repair" data-value="' + attempt.number + '">Xem phần cần sửa</button>' : ''}<button class="quiet" data-action="history">Lịch sử</button>${editable ? `<button class="primary" id="submit-repair" data-action="submit" ${!attempt.partial && state.progress(draft()).canSubmit ? '' : 'disabled'}>Nộp bản sửa</button>` : '<button class="primary" data-action="close">Về bản nháp</button>'}</div>${editable ? '<p id="repair-save" role="status"></p>' : ''}`);
      if (attempt.note) {
        const note = document.createElement('p');
        note.textContent = 'Ghi chú · ' + attempt.note;
        dialog.querySelector('.dialog-body').append(note);
      }
      dialog.dataset.feedbackCard = String(card);
      dialog.dataset.feedbackMode = repairsOnly ? 'repair' : 'all';
      focus(find('#feedback-heading'));
    }
    dialog.dataset.attempt = String(attempt.number);
  }

  function moveFeedback(step) {
    const card = Number(dialog.dataset.feedbackCard) + Number(step);
    if (!find('.feedback-card')) return;
    const attempt = record.attempts.find(item => item.number === Number(dialog.dataset.attempt));
    const repairsOnly = dialog.dataset.feedbackMode === 'repair';
    const cards = repairCards;
    if (attempt && card >= 0 && card < cards.length) showAttempt(attempt.number, card, repairsOnly);
  }

  function firstRepairCard(attempt) {
    const needsAction = kind => ['blank', 'incorrect', 'partial'].includes(kind);
    return repairCards.findIndex(({ group, paragraph }) =>
      (group && needsAction(choiceResult(attempt, group).outcome)) ||
      [0, 1].some(level => needsAction(noteResult(attempt, paragraph.id, level).kind)));
  }

  function showRepairs(number) {
    const attempt = record.attempts.find(item => item.number === Number(number));
    if (!attempt) return;
    let first = firstRepairCard(attempt);
    if (first < 0 && attempt.partial) {
      first = repairCards.findIndex(({ paragraph }) =>
        [0, 1].some(level => ['needs_review', 'processing'].includes(noteResult(attempt, paragraph.id, level).kind)));
    }
    showAttempt(number, Math.max(0, first), true);
  }

  function updateRepairSave() {
    viewingAttempt = false;
    updateProgress();
    find('#repair-save').textContent = connection ? 'Đang lưu bản sửa…' : 'Đã lưu bản sửa vào nháp.';
    find('#submit-repair').disabled = !!currentAttempt()?.partial || !state.progress(draft()).canSubmit;
  }

  function changeRepairChoice(control) {
    const { paragraph, repairOption } = control.dataset;
    const current = draft().picks[paragraph];
    const message = find('#repair-save');
    if (!state.compression(draft().notes[paragraph]).second) {
      control.checked = current.includes(repairOption);
      return;
    }
    if (control.checked && !current.includes(repairOption) && current.length >= 2) {
      control.checked = false;
      message.textContent = 'Bỏ một phương án trước khi chọn phương án khác.';
      return;
    }
    draft().picks[paragraph] = control.checked ? [...new Set([...current, repairOption])] : current.filter(value => value !== repairOption);
    if (!save()) {
      draft().picks[paragraph] = current;
      control.checked = current.includes(repairOption);
      message.textContent = storageProblem;
      return;
    }
    updateRepairSave();
  }

  function changeRepairNote(control) {
    const { paragraph, repairNote } = control.dataset;
    const level = Number(repairNote);
    const previous = draft().notes[paragraph][level];
    draft().notes[paragraph][level] = control.value;
    if (!save()) {
      draft().notes[paragraph][level] = previous;
      find('#repair-save').textContent = storageProblem;
      return;
    }
    const field = find(`#level-${level + 1}`);
    if (draft().active === paragraph && field) field.value = control.value;
    const choices = dialog.querySelector(`[data-repair-choices="${paragraph}"]`);
    const unlocked = state.compression(draft().notes[paragraph]).second;
    if (choices && choices.dataset.unlocked !== String(unlocked)) {
      choices.innerHTML = repairChoices(groups.get(paragraph), unlocked);
      choices.dataset.unlocked = String(unlocked);
    }
    updateRepairSave();
  }

  async function changeLearner() {
    if (connection) {
      if (submitting) return;
      try { await connection.flush(); }
      catch (error) { storageProblem = backend.message(error); updateWarning(); return; }
      if (backend?.native) {
        try { await backend.changeIdentity(); }
        catch (error) { storageProblem = backend.message(error); updateWarning(); }
        return;
      }
      connection = null;
    }
    try { localStorage.removeItem(state.activeKey); } catch { /* Vẫn có thể đổi hồ sơ khi kho bị chặn. */ }
    entry();
  }

  const actions = {
    paragraph: goToParagraph,
    pane: setPane,
    group: showGroup,
    advance() {
      const id = draft().active;
      if (!state.compression(draft().notes[id]).second) return;
      if (id === 'E' && (openGroup !== id || draft().picks.E.length !== 2)) return;
      if (id === 'D') return review();
      const next = { E: 'A', A: 'B', B: 'D' }[id];
      if (!next) return;
      showGroup(next);
      if (!narrow.matches) goToParagraph(next);
      setPane('work', false);
      focus(find('#active-heading'));
    },
    'start-questions': startQuestions,
    'read-again': () => goToParagraph(draft().active),
    'return-work': () => setPane('work'),
    'start-compression': startCompression,
    'show-options': toggleOptions,
    'change-learner': changeLearner,
    'review-group': id => { dialog.close(); startQuestions(); showGroup(id); focus(find(!draft().notes[id][0].trim() ? '#level-1' : !draft().notes[id][1].trim() ? '#level-2' : '[data-action="show-options"]') || find('#active-heading')); },
    'confirm-submission': (_value, control) => submit(control),
    'edit-draft': editDraft,
    review,
    submit: confirmSubmission,
    tools() {
      showDialog('Công cụ', '<div class="actions"><button class="secondary" id="smaller">A−</button><output id="zoom"></output><button class="secondary" id="larger">A+</button></div><label class="field">Ghi chú chung<textarea id="general-notes" maxlength="16000"></textarea></label>');
      const notes = find('#general-notes');
      notes.value = draft().generalNote || '';
      notes.oninput = () => { draft().generalNote = notes.value; save(); };
      const adjust = by => {
        const scale = Math.min(150, Math.max(90, Number(app.dataset.scale || 100) + by));
        app.dataset.scale = scale;
        app.style.setProperty('--reading-size', scale * 0.18 + 'px');
        find('#zoom').textContent = scale + '%';
      };
      find('#smaller').onclick = () => adjust(-10);
      find('#larger').onclick = () => adjust(10);
      adjust(0);
    },
    history: showHistory,
    attempt: number => showAttempt(number),
    reopen: number => {
      if (currentAttempt()?.lazy) showDialog('Đang mở kết quả', '');
      showAttempt(number);
    },
    repair: showRepairs,
    'feedback-step': moveFeedback,
    close: () => dialog.close(),
  };

  document.addEventListener('click', event => {
    const control = event.target.closest('[data-action]');
    if (control && !control.disabled) actions[control.dataset.action]?.(control.dataset.value, control);
    if (event.target === dialog) {
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    }
  });

  document.addEventListener('submit', event => {
    if (event.target.id !== 'entry-form') return;
    event.preventDefault();
    if (find('#course').value === 'demo') enter(find('#learner').value);
  });

  document.addEventListener('change', event => {
    const control = event.target;
    if (dialog.open && control.matches('[data-repair-option]')) {
      changeRepairChoice(control);
      return;
    }
    if (control.id === 'course') {
      const available = control.value === 'demo';
      const select = find('#learner');
      select.disabled = !available;
      select.innerHTML = available ? '<option value="">Chọn học viên…</option>' + state.learnerList.map(({ id, description }) => `<option value="${id}">${demoName(id)}${description ? ` · ${description}` : ''}</option>`).join('') : '<option value="">Chọn lớp trước</option>';
      find('#entry-form button').disabled = true;
    }
    if (control.id === 'learner') find('#entry-form button').disabled = !control.value;
    if (control.id === 'extra' && control.value) showGroup(control.value);
    if (!control.matches('[data-option]')) return;
    const id = draft().active;
    const selected = draft().picks[id];
    const letter = control.dataset.option;
    if (openGroup !== id || !state.compression(draft().notes[id]).second || (control.checked && selected.length >= 2)) {
      control.checked = false;
      const note = find('#selection-status');
      note.textContent = selected.length >= 2
        ? 'Đã chọn 2/2. Bỏ một phương án trước khi chọn phương án khác.'
        : 'Hoàn thành hai ô nén trước khi chọn.';
      note.scrollIntoView({block:'nearest',behavior:'instant'});
      return;
    }
    draft().picks[id] = control.checked ? [...selected, letter] : selected.filter(value => value !== letter);
    save();
    updateProgress();
  });

  document.addEventListener('input', event => {
    const field = event.target;
    if (dialog.open && field.matches('[data-repair-note]')) {
      changeRepairNote(field);
      return;
    }
    if (!field.matches('[data-level]') || field.disabled) return;
    draft().notes[draft().active][Number(field.dataset.level)] = field.value;
    save();
    updateProgress();
  });

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    if (dialog.dataset.attempt) dialogOrigin = find('#attempt-action:not([hidden])') || dialogOrigin;
    delete dialog.dataset.attempt;
    delete dialog.dataset.feedbackCard;
    feedbackSwipe = null;
    const edit = find('#edit-draft:not([hidden])');
    focus(dialogOrigin?.isConnected && !dialogOrigin.hidden ? dialogOrigin : edit ?? find('#active-heading'));
  });

  dialog.addEventListener('keydown', event => {
    if (!find('.feedback-card') || event.target.closest('textarea, select, input') || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    moveFeedback(event.key === 'ArrowRight' ? 1 : -1);
  });

  dialog.addEventListener('touchstart', event => {
    const card = event.target.closest('.feedback-card');
    const touch = event.touches[0];
    feedbackSwipe = card && event.touches.length === 1 && !event.target.closest('summary, button, label, textarea, input')
      ? { card, id: touch.identifier, x: touch.clientX, y: touch.clientY }
      : null;
  }, { passive: true });

  dialog.addEventListener('touchend', event => {
    const start = feedbackSwipe;
    feedbackSwipe = null;
    if (!start?.card.isConnected || event.touches.length) return;
    const end = Array.from(event.changedTouches).find(touch => touch.identifier === start.id);
    if (!end) return;
    const deltaX = end.clientX - start.x;
    const deltaY = end.clientY - start.y;
    if (Math.abs(deltaX) >= 55 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) moveFeedback(deltaX < 0 ? 1 : -1);
  }, { passive: true });

  dialog.addEventListener('touchcancel', () => { feedbackSwipe = null; }, { passive: true });

  window.addEventListener('storage', event => {
    if (learner && event.key === state.recordKey(learner) && event.newValue !== savedRaw) {
      storageProblem = 'Một tab khác đã lưu bản mới. Tab này sẽ giữ phần đang gõ và không ghi đè bản đã lưu.';
      updateWarning();
    }
  });

  narrow.addEventListener('change', () => {
    if (openGroup && find('#options')) updateOptions();
  });

  if (backend?.native) enter('native');
  else if (demo) {
    let active;
    try { active = localStorage.getItem(state.activeKey); } catch { /* Màn chọn vẫn mở khi kho bị chặn. */ }
    if (state.learnerList.some(profile => profile.id === active)) enter(active);
    else entry();
  } else renderLesson();
})();
