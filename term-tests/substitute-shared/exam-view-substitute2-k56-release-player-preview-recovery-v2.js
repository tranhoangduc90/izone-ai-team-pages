(function () {
  'use strict';
  const {playSample,cancelSample,retrySample,startOfficialAudio,report:recordPlayback}=window.SUBSTITUTE_AUDIO_RECOVERY;
  // Nhật ký là tùy chọn. Lỗi ghi nhật ký không được chặn mở đề hoặc phát audio.
  function observePlayback(data) {
    try { recordPlayback?.(data)?.catch?.(() => {}); } catch {}
  }

  const contentConfig = window.TERM_TEST_CONTENT;
  const testConfig = window.TERM_TEST_CONFIG;
  const appConfig = window.TERM_TEST_APP_CONFIG;
  const query = new URLSearchParams(window.location.search);
  const classHint = (query.get('class') || '').trim().toUpperCase();
  const classCode = query.get('demo') === 'exam' && query.get('grading') === 'server'
    ? window.SUBSTITUTE_STATE.resolveClass(classHint) : classHint;
  const isDemo = ['complete', 'listening-only', 'writing-prep', 'writing'].includes(query.get('demo'));
  const serverGradingMode = query.get('demo') === 'exam' && query.get('grading') === 'server';

  if (!contentConfig || !testConfig || contentConfig.baseTestSlug !== testConfig.slug) return;

  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && String(event.key).toLowerCase() === 'f') {
      event.preventDefault();
    }
  }, true);

  const storageSuffix = serverGradingMode ? ':server-grade' : '';
  const uiStorageKey = serverGradingMode ? window.SUBSTITUTE_STATE.key('izone-test-ui:',classCode) : 'izone-test-ui:' + testConfig.slug + ':' + classCode + ':preview:' + query.get('demo');
  const submissionStorageKey = serverGradingMode ? window.SUBSTITUTE_STATE.key('izone-test:',classCode) : 'izone-test:' + testConfig.slug + ':' + classCode + ':preview:' + query.get('demo');
  const uiState = readUiState();

  // Metadata thời hạn trong RAM thắng bản storage cũ; không chứa đáp án/bài viết.
  function readTimerSession() {
    const live = window.SUBSTITUTE_STATE?.timing;
    if (serverGradingMode && live) return live;
    for (const storage of window.SUBSTITUTE_STATE.storages()) {
      try {
        const value = JSON.parse(storage.getItem(submissionStorageKey) || '{}');
        if (!serverGradingMode || window.SUBSTITUTE_STATE.accept(value)) return value;
      } catch { /* Thử nơi lưu còn dùng được. */ }
    }
    return {};
  }

  // Dữ liệu vào: phần đang mở, câu đánh dấu, cỡ chữ, vị trí audio và hạn giờ Reading/Writing trên máy hiện tại.
  // Việc chính: đọc an toàn rồi bổ sung giá trị mặc định cho Listening, Reading và Writing.
  // Kết quả: tải lại trang vẫn trở về đúng ngữ cảnh học viên đang làm.
  // Khi lỗi: dùng cấu hình mặc định; luồng lưu bài của shared/app.js không bị ảnh hưởng.
  function readUiState() {
    let stored = {};
    // Không khôi phục vị trí/flags/audio của giao diện cũ khi người học bấm bắt đầu mới.
    // Bài làm và deadline do app/metadata giữ riêng; reload cùng lượt vẫn khôi phục UI.
    const stateStores = serverGradingMode && window.TERM_TEST_BOOTSTRAP?.startAtFirstSection ? [] : window.SUBSTITUTE_STATE.storages();
    for (const storage of stateStores) {
      try {
        stored = JSON.parse(storage.getItem(uiStorageKey) || '{}');
        const sessionId = window.TERM_TEST_BOOTSTRAP?.examSessionId;
        const sameSession = !serverGradingMode || !sessionId || stored._substitute?.examSessionId === sessionId;
        if (Object.keys(stored).length && sameSession && (!serverGradingMode || window.SUBSTITUTE_STATE.accept(stored))) break;
        stored={};
      } catch {
        stored = {};
      }
    }
    if(!Object.keys(stored).length&&serverGradingMode&&!window.TERM_TEST_BOOTSTRAP?.startAtFirstSection)
      stored=window.TERM_TEST_BOOTSTRAP?.uiState||{};
    return {
      flags: {
        listening: { ...(stored.flags?.listening || {}) },
        reading: { ...(stored.flags?.reading || {}) }
      },
      activeSection: {
        listening: Number(stored.activeSection?.listening) || 0,
        reading: Number(stored.activeSection?.reading) || 0
      },
      fontSize: {
        listening: Number(stored.fontSize?.listening) || 100,
        reading: Number(stored.fontSize?.reading) || 100
      },
      audio: {
        started: Boolean(stored.audio?.started),
        time: Number(stored.audio?.time) || 0,
        volume: Number(stored.audio?.volume) || 1
      },
      readingTimer: {
        deadline: Number(stored.readingTimer?.deadline) || 0,
        attemptToken: String(stored.readingTimer?.attemptToken || '')
      },
      writingTimer: {
        deadline: Number(stored.writingTimer?.deadline) || 0,
        attemptToken: String(stored.writingTimer?.attemptToken || '')
      }
    };
  }

  function saveUiState() {
    if(window.SUBSTITUTE_STATE?.blocked)return;
    const serialized = JSON.stringify(serverGradingMode ? window.SUBSTITUTE_STATE.stamp(uiState) : uiState);
    for (const storage of window.SUBSTITUTE_STATE.storages()) {
      try {
        storage.setItem(uiStorageKey, serialized);
      } catch {
        // Bộ nhớ trình duyệt có thể bị chặn; bài làm chính vẫn được shared/app.js quản lý.
      }
    }
    if(serverGradingMode&&window.SUBSTITUTE_OFFLINE)
      void window.SUBSTITUTE_OFFLINE.saveSnapshot('ui',JSON.parse(serialized)).catch(()=>{
        window.SUBSTITUTE_OFFLINE_STATUS='ui_checkpoint_failed';
      });
  }

  function makeButton(className, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = label;
    return button;
  }

  // Dữ liệu vào: khối chọn học viên do shared/app.js dựng, mã lớp và thanh tiêu đề của bài thi.
  // Việc chính: bỏ nhãn lặp rồi chuyển nguyên khối lớp/tên đã chọn lên cùng hàng với tiêu đề.
  // Kết quả: phần làm bài có thêm chiều cao nhưng dropdown và trạng thái khóa tên vẫn là phần tử gốc.
  // Khi thiếu phần tử: giữ nguyên bố cục cũ để không cản học viên vào bài.
  function compactIdentityPanel() {
    const panel = document.getElementById('identityView');
    const copy = panel?.querySelector('.identity-copy');
    const oldEyebrow = copy?.querySelector('.eyebrow');
    const identityTitle = document.getElementById('identityTitle');
    const classLabel = document.getElementById('classLabel');
    const select = document.getElementById('studentSelect');
    const selectLabel = select?.closest('label');
    const topbar = document.querySelector('.topbar');
    if (!panel || !copy || !classLabel || !select || !selectLabel || !topbar) return;
    if (isDemo) {
      panel.hidden = true;
      return;
    }

    oldEyebrow?.remove();
    classLabel.classList.add('eyebrow', 'cbt-class-label');
    copy.prepend(classLabel);
    select.setAttribute('aria-label', 'Họ và tên');
    selectLabel.classList.add('cbt-student-select');
    selectLabel.replaceChildren(select);
    panel.classList.add('cbt-identity-panel');
    topbar.classList.add('cbt-topbar-with-identity');
    topbar.append(panel);

    // Danh sách lớp được shared/app.js nạp bất đồng bộ sau khi enhancer chạy.
    // Khóa đúng học viên khi option xuất hiện để tải nhanh hay tải lại đều không yêu cầu chọn tên lần nữa.
    function lockPreparedIdentity() {
      if (isDemo || !window.TERM_TEST_BOOTSTRAP || !select.value) return;
      select.disabled = true;
      select.setAttribute('aria-label', 'Họ và tên đã xác nhận');
      panel.dataset.studentLocked = 'true';
      if (identityTitle) identityTitle.textContent = 'Họ và tên đã xác nhận';
    }

    lockPreparedIdentity();
    const identityObserver = new MutationObserver(lockPreparedIdentity);
    identityObserver.observe(select, { childList: true });
    window.addEventListener('pagehide', () => identityObserver.disconnect(), { once: true });
  }

  function replaceInstructions(list, instructions) {
    list.replaceChildren(...instructions.map(text => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
    const whole = Math.floor(seconds);
    const minutes = Math.floor(whole / 60);
    const remaining = whole % 60;
    return String(minutes).padStart(2, '0') + ':' + String(remaining).padStart(2, '0');
  }

  function collectFields(grid) {
    const fields = new Map();
    grid.querySelectorAll('.question').forEach(question => {
      question.querySelectorAll('[data-number]').forEach(field => {
        const number = String(field.dataset.number);
        field.setAttribute('aria-label', 'Câu ' + number);
        field.title = 'Câu ' + number;
        if (field.tagName === 'INPUT') field.placeholder = 'Nhập đáp án';
        if (field.tagName === 'SELECT' && field.options[0]) field.options[0].textContent = 'Chọn';
        fields.set(number, field);
      });
    });
    return fields;
  }

  function formatMinutes(seconds) {
    return String(Math.ceil(Math.max(0, Number(seconds) || 0) / 60));
  }

  function hideBackingField(field) {
    field.classList.add('cbt-visually-hidden-field');
    field.hidden = true;
    field.setAttribute('aria-hidden', 'true');
    field.tabIndex = -1;
  }

  function syncRadioField(field, card) {
    const groupName = 'cbt-choice-' + card.dataset.questionNumber + '-' + Math.random().toString(36).slice(2, 8);
    const radios = [...card.querySelectorAll('[data-choice-value]')].map(label => {
      label.classList.add('cbt-choice');
      label.querySelector(':scope > strong')?.classList.add('cbt-choice-letter');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = groupName;
      radio.value = label.dataset.choiceValue;
      radio.checked = field.value === radio.value;
      radio.setAttribute('aria-label', 'Câu ' + field.dataset.number + ', đáp án ' + radio.value);
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        field.value = radio.value;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
      });
      label.prepend(radio);
      return radio;
    });
    hideBackingField(field);
    field.addEventListener('input', () => {
      radios.forEach(radio => { radio.checked = field.value === radio.value; });
    });
    return radios;
  }

  function syncMultiFields(card, fields) {
    const limit = fields.length;
    const status = document.createElement('p');
    status.className = 'cbt-multi-status';
    status.setAttribute('role', 'status');

    function readValues() {
      return [...new Set(fields.map(field => field.value).filter(Boolean))].slice(0, limit);
    }

    function writeValues(values) {
      const changed = [];
      fields.forEach((field, index) => {
        const nextValue = values[index] || '';
        if (field.value === nextValue) return;
        field.value = nextValue;
        changed.push(field);
      });
      changed.forEach(field => {
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }

    const checkboxes = [...card.querySelectorAll('[data-choice-value]')].map(label => {
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = label.dataset.choiceValue;
      checkbox.setAttribute('aria-label', 'Câu ' + fields.map(field => field.dataset.number).join('–') + ', đáp án ' + checkbox.value);
      label.prepend(checkbox);
      return checkbox;
    });

    function renderSelection(message = '') {
      const values = readValues();
      checkboxes.forEach(checkbox => { checkbox.checked = values.includes(checkbox.value); });
      card.classList.toggle('is-complete', values.length === limit);
      card.classList.toggle('is-limit', Boolean(message));
      status.textContent = message || 'Đã chọn ' + values.length + '/' + limit + '. Có thể bỏ tick để đổi đáp án.';
    }

    checkboxes.forEach(checkbox => {
      checkbox.addEventListener('change', () => {
        let values = readValues();
        if (checkbox.checked) {
          if (values.length >= limit) {
            checkbox.checked = false;
            renderSelection('Tối đa ' + limit + ' phương án. Hãy bỏ tick một phương án trước khi chọn đáp án khác.');
            return;
          }
          values.push(checkbox.value);
        } else {
          values = values.filter(value => value !== checkbox.value);
        }
        writeValues(values);
        renderSelection();
      });
    });
    fields.forEach(field => {
      hideBackingField(field);
      field.addEventListener('input', () => renderSelection());
    });
    card.append(status);
    renderSelection();
    return checkboxes;
  }

  // Dữ liệu vào: HTML đề, 40 ô do shared/app.js tạo và trạng thái đánh dấu.
  // Việc chính: chuyển từng ô thật vào đúng data-answer-slot rồi nối radio hoặc checkbox HTML với select gốc.
  // Kết quả: giao diện đẹp hơn nhưng dữ liệu vẫn đi qua đúng field, draft và API cũ.
  // Khi thiếu slot: câu đó được giữ trong bản đồ để test DOM phát hiện trước khi phát hành.
  function attachAnswerFields(skill, sectionNode, sectionIndex, fields, items) {
    const processedSlots = new Set();

    sectionNode.querySelectorAll('[data-control="pair"]').forEach(card => {
      const keys = (card.dataset.answerKeys || '').split(',').filter(Boolean);
      const pairFields = keys.map(key => fields.get(key)).filter(Boolean);
      if (pairFields.length !== keys.length) return;

      keys.forEach((key, index) => {
        const slot = card.querySelector('[data-answer-slot="' + key + '"]');
        if (!slot) return;
        const field = pairFields[index];
        field.classList.add('cbt-answer-input', 'cbt-pair-answer');
        slot.append(field);
        processedSlots.add(slot);
      });

      const number = String(card.dataset.questionNumber || keys[0]);
      const flagButton = makeButton('cbt-flag-button', '⚑');
      flagButton.setAttribute('aria-label', 'Đánh dấu câu ' + number);
      flagButton.title = 'Đánh dấu để xem lại';
      card.append(flagButton);
      items.push({
        skill,
        number,
        field: pairFields[0],
        fields: pairFields,
        target: card,
        flagButton,
        radios: [],
        sectionIndex
      });
    });

    sectionNode.querySelectorAll('[data-control="multi"]').forEach(card => {
      const numbers = (card.dataset.questionNumbers || '').split(',').filter(Boolean);
      const multiFields = numbers.map(number => fields.get(number)).filter(Boolean);
      if (multiFields.length !== numbers.length) return;

      numbers.forEach((number, index) => {
        const slot = card.querySelector('[data-answer-slot="' + number + '"]');
        const field = multiFields[index];
        if (!slot) return;
        field.classList.add('cbt-answer-select');
        slot.append(field);
        processedSlots.add(slot);
      });
      const checkboxes = syncMultiFields(card, multiFields);
      const flags = document.createElement('span');
      flags.className = 'cbt-multi-flags';
      card.querySelector('.cbt-question-heading')?.append(flags);

      multiFields.forEach(field => {
        const number = String(field.dataset.number);
        const flagButton = makeButton('cbt-flag-button cbt-multi-flag', '⚑' + number);
        flagButton.setAttribute('aria-label', 'Đánh dấu câu ' + number);
        flagButton.title = 'Đánh dấu câu ' + number + ' để xem lại';
        flags.append(flagButton);
        items.push({
          skill,
          number,
          field,
          target: card,
          flagButton,
          radios: checkboxes,
          sectionIndex
        });
      });
    });

    sectionNode.querySelectorAll('[data-answer-slot]').forEach(slot => {
      if (processedSlots.has(slot)) return;
      const number = String(slot.dataset.answerSlot);
      const field = fields.get(number);
      if (!field) return;

      const target = slot.closest('[data-question-number]') || slot;
      field.classList.add(field.tagName === 'SELECT' ? 'cbt-answer-select' : 'cbt-answer-input');
      slot.append(field);

      let radios = [];
      const radioCard = target.closest('[data-control="radio"]');
      if (radioCard) radios = syncRadioField(field, radioCard);

      const flagButton = makeButton('cbt-flag-button', '⚑');
      flagButton.setAttribute('aria-label', 'Đánh dấu câu ' + number);
      flagButton.title = 'Đánh dấu để xem lại';
      const heading = target.querySelector?.(':scope > .cbt-question-heading');
      (heading || target).append(flagButton);

      items.push({
        skill,
        number,
        field,
        target,
        flagButton,
        radios,
        sectionIndex
      });
    });
  }

  function createToolbar(heading, skill, sectionConfig) {
    const toolbar = document.createElement('div');
    toolbar.className = 'cbt-toolbar';
    heading.classList.add('cbt-test-heading');

    const controls = document.createElement('div');
    controls.className = 'cbt-toolbar-controls';
    const partNav = document.createElement('nav');
    partNav.className = 'cbt-part-nav';
    partNav.setAttribute('aria-label', skill === 'listening' ? 'Chọn phần Listening' : 'Chọn bài đọc');

    const sizeControls = document.createElement('div');
    sizeControls.className = 'cbt-text-size';
    const sizeLabel = document.createElement('span');
    sizeLabel.textContent = 'Cỡ chữ';
    const smaller = makeButton('cbt-tool-button', 'A−');
    smaller.setAttribute('aria-label', 'Giảm cỡ chữ');
    const sizeValue = document.createElement('strong');
    const larger = makeButton('cbt-tool-button', 'A+');
    larger.setAttribute('aria-label', 'Tăng cỡ chữ');
    sizeControls.append(sizeLabel, smaller, sizeValue, larger);

    controls.append(partNav, sizeControls);
    toolbar.append(heading, controls);
    return { toolbar, partNav, smaller, larger, sizeValue, sectionConfig };
  }

  function createSectionPager(skill, sectionIndex, sectionCount, onActivate) {
    const noun = skill === 'listening' ? 'Part' : 'Passage';
    const pager = document.createElement('nav');
    pager.className = 'cbt-section-pager';
    pager.setAttribute('aria-label', 'Chuyển ' + noun);

    const previous = makeButton('cbt-section-page-button is-previous', '← Previous ' + noun);
    previous.disabled = sectionIndex === 0;
    previous.addEventListener('click', () => onActivate(sectionIndex - 1));

    const position = document.createElement('span');
    position.textContent = noun + ' ' + (sectionIndex + 1) + ' / ' + sectionCount;

    const next = makeButton('cbt-section-page-button is-next', 'Next ' + noun + ' →');
    next.disabled = sectionIndex === sectionCount - 1;
    next.addEventListener('click', () => onActivate(sectionIndex + 1));
    pager.append(previous, position, next);
    return pager;
  }

  function createSemanticPane(skill, sectionConfig, heading, fields) {
    const pane = document.createElement('section');
    pane.className = 'cbt-semantic-pane';
    pane.setAttribute('aria-label', skill === 'listening' ? 'Đề Listening HTML' : 'Đề Reading HTML');

    const toolbarParts = createToolbar(heading, skill, sectionConfig);
    const viewport = document.createElement('div');
    viewport.className = 'cbt-content-viewport';
    viewport.dataset.skill = skill;
    const sectionNodes = [];
    const items = [];

    sectionConfig.sections.forEach((section, sectionIndex) => {
      let sectionNode;
      let pagerHost;
      if (skill === 'reading') {
        sectionNode = document.createElement('section');
        sectionNode.className = 'cbt-reading-section';

        const passage = document.createElement('article');
        passage.className = 'cbt-reading-passage';
        const passageHeader = document.createElement('header');
        passageHeader.className = 'cbt-passage-header';
        const passageLabel = document.createElement('span');
        passageLabel.textContent = section.label;
        const passageTitle = document.createElement('h3');
        passageTitle.textContent = section.title;
        passageHeader.append(passageLabel, passageTitle);
        const passageBody = document.createElement('div');
        passageBody.className = 'cbt-passage-body';
        passageBody.innerHTML = section.passageHtml;
        passage.append(passageHeader, passageBody);

        const questions = document.createElement('div');
        questions.className = 'cbt-reading-questions';
        questions.innerHTML = section.questionsHtml;
        sectionNode.append(passage, questions);
        pagerHost = questions;
      } else {
        sectionNode = document.createElement('article');
        sectionNode.className = 'cbt-listening-section';
        sectionNode.innerHTML = section.html;
        pagerHost = sectionNode;
      }
      pagerHost.append(createSectionPager(skill, sectionIndex, sectionConfig.sections.length, activateSection));
      sectionNode.dataset.sectionIndex = String(sectionIndex);
      sectionNode.hidden = true;
      viewport.append(sectionNode);
      sectionNodes.push(sectionNode);
      attachAnswerFields(skill, sectionNode, sectionIndex, fields, items);
    });

    const partButtons = sectionConfig.sections.map((section, index) => {
      const button = makeButton('cbt-part-button', section.label + ' · ' + section.range.replace('Questions ', 'Q'));
      button.addEventListener('click', () => activateSection(index));
      toolbarParts.partNav.append(button);
      return button;
    });

    function activateSection(index, focusTop = true) {
      const safeIndex = Math.min(sectionNodes.length - 1, Math.max(0, Number(index) || 0));
      sectionNodes.forEach((node, nodeIndex) => { node.hidden = nodeIndex !== safeIndex; });
      partButtons.forEach((button, buttonIndex) => {
        const active = buttonIndex === safeIndex;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-current', active ? 'true' : 'false');
      });
      uiState.activeSection[skill] = safeIndex;
      saveUiState();
      if (focusTop) {
        if (skill === 'listening') {
          sectionNodes[safeIndex].scrollIntoView({block:'start',behavior:'auto'});
        } else {
          sectionNodes[safeIndex].querySelectorAll('.cbt-reading-passage, .cbt-reading-questions').forEach(node => node.scrollTo(0, 0));
        }
      }
    }

    function applyFontSize(nextSize) {
      const allowed = [90, 100, 110, 120];
      const selected = allowed.reduce((best, value) => Math.abs(value - nextSize) < Math.abs(best - nextSize) ? value : best, 100);
      uiState.fontSize[skill] = selected;
      viewport.dataset.fontSize = String(selected);
      toolbarParts.sizeValue.textContent = selected + '%';
      saveUiState();
    }

    toolbarParts.smaller.addEventListener('click', () => applyFontSize(uiState.fontSize[skill] - 10));
    toolbarParts.larger.addEventListener('click', () => applyFontSize(uiState.fontSize[skill] + 10));
    applyFontSize(uiState.fontSize[skill]);
    activateSection(uiState.activeSection[skill], false);

    pane.append(toolbarParts.toolbar, viewport);
    return { pane, toolbar: toolbarParts.toolbar, viewport, sectionNodes, items, activateSection };
  }

  function createQuestionNav(skill, source) {
    const wrap = document.createElement('div');
    wrap.className = 'cbt-question-nav-wrap';
    const nav = document.createElement('nav');
    nav.className = 'cbt-question-nav';
    nav.setAttribute('aria-label', 'Điều hướng câu hỏi');
    const legend = document.createElement('p');
    legend.className = 'cbt-nav-legend';
    legend.textContent = 'Viền xanh: đang chọn · Xanh lá: đã làm · Gạch vàng: cần xem lại';
    wrap.append(nav, legend);

    let activeNumber = '';
    const itemByNumber = new Map(source.items.map(item => [item.number, item]));

    function itemFields(item) {
      return item.fields || [item.field];
    }

    function itemAnswered(item) {
      return itemFields(item).every(field => Boolean(field.value.trim()));
    }

    function updateItem(item) {
      const answered = itemAnswered(item);
      const flagged = Boolean(uiState.flags[skill][item.number]);
      const active = activeNumber === item.number;
      const targetItems = source.items.filter(candidate => candidate.target === item.target);
      item.target.classList.toggle('is-answered', targetItems.some(itemAnswered));
      item.target.classList.toggle('is-flagged', targetItems.some(candidate => Boolean(uiState.flags[skill][candidate.number])));
      item.target.classList.toggle('is-active', targetItems.some(candidate => activeNumber === candidate.number));
      item.flagButton.classList.toggle('is-flagged', flagged);
      const button = nav.querySelector('[data-nav-number="' + item.number + '"]');
      if (button) {
        button.classList.toggle('is-answered', answered);
        button.classList.toggle('is-flagged', flagged);
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-label', 'Câu ' + item.number + (answered ? ', đã làm' : ', chưa làm') + (flagged ? ', đã đánh dấu' : ''));
      }
    }

    function refreshAll() {
      source.items.forEach(updateItem);
    }

    function focusItem(item) {
      activeNumber = item.number;
      source.activateSection(item.sectionIndex, false);
      window.requestAnimationFrame(() => {
        item.target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        const focusTarget = item.radios.find(radio => radio.checked)
          || item.radios[0]
          || itemFields(item).find(field => !field.value.trim())
          || item.field;
        focusTarget.focus({ preventScroll: true });
        refreshAll();
      });
    }

    [...itemByNumber.values()].sort((a, b) => Number(a.number) - Number(b.number)).forEach(item => {
      const button = makeButton('cbt-question-button', item.number);
      button.dataset.navNumber = item.number;
      button.addEventListener('click', () => focusItem(item));
      nav.append(button);

      itemFields(item).forEach(field => {
        field.addEventListener('input', refreshAll);
        field.addEventListener('focus', () => {
          activeNumber = item.number;
          refreshAll();
        });
      });
      item.radios.forEach(radio => radio.addEventListener('focus', () => {
        activeNumber = item.number;
        refreshAll();
      }));
      item.flagButton.addEventListener('click', event => {
        event.preventDefault();
        uiState.flags[skill][item.number] = !uiState.flags[skill][item.number];
        saveUiState();
        updateItem(item);
      });
    });
    refreshAll();
    return wrap;
  }

  // Dữ liệu vào: bộ đếm câu đã làm và nút nộp gốc của từng kỹ năng.
  // Việc chính: đặt hai phần tử cạnh nhau trên thanh tiêu đề và xóa khung chân trang rỗng.
  // Kết quả: nút nộp vẫn nằm trong form nên validation, trạng thái bận và API giữ nguyên.
  // Khi thiếu phần tử: không thay đổi DOM của form để luồng nộp bài cũ tiếp tục hoạt động.
  function placeSubmitInHeading(skill, heading, actions) {
    const count = document.getElementById(skill + 'Count');
    const submit = actions.querySelector('button[type="submit"]');
    if (!count || !submit) return false;

    const cluster = document.createElement('div');
    cluster.className = 'cbt-heading-actions';
    submit.classList.add('cbt-heading-submit');
    cluster.append(count, submit);
    heading.append(cluster);
    actions.remove();
    return true;
  }

  function enhanceForm(skill) {
    const form = document.getElementById(skill + 'View');
    const grid = document.getElementById(skill + 'Questions');
    const heading = form?.querySelector('.section-heading');
    const actions = form?.querySelector('.form-actions');
    if (!form || !grid || !heading || !actions) return null;

    const fields = collectFields(grid);
    const submitMoved = placeSubmitInHeading(skill, heading, actions);
    const sectionConfig = contentConfig[skill];
    if(skill==='listening' && (sectionConfig?.sections?.length!==4 ||
        fields.size!==testConfig.listening.totalQuestions)) {
      throw new Error('Chưa dựng đủ câu hỏi Listening theo phiên bản đề.');
    }
    const source = createSemanticPane(skill, sectionConfig, heading, fields);
    if(skill==='listening' && [...fields.values()].some(field=>!source.pane.contains(field))) {
      throw new Error('Có ô trả lời chưa gắn vào đúng nội dung Listening.');
    }
    grid.className = 'questions-grid cbt-semantic-stage';
    grid.replaceChildren(source.pane);
    const nav = createQuestionNav(skill, source);
    if (submitMoved) {
      form.append(nav);
    } else {
      actions.classList.add('cbt-form-actions');
      form.insertBefore(nav, actions);
    }
    form.classList.add('cbt-test-form', 'cbt-' + skill + '-form');
    return { form, source };
  }

  // Dữ liệu vào: file audio gốc, giao diện Listening và trạng thái phiên thi trong bộ nhớ trình duyệt.
  // Việc chính: ẩn toàn bộ đề, tải đủ audio, cho nghe thử tối đa 30 giây rồi mới bắt đầu bài thật từ giây 0.
  // Kết quả: học viên không thể xem trước đề; khi audio chính thức phát thành công thì đề và ô trả lời mới xuất hiện.
  // Khi lỗi: phòng chờ vẫn giữ đề bị khóa, giải thích rõ và cho tải lại mà không làm mất draft.
  function setupBufferedAudio(listeningForm) {
    if (!listeningForm) return;
    const protectedBootstrap = window.TERM_TEST_BOOTSTRAP || null;
    const continuity=protectedBootstrap?.listeningContinuityVersion===1;
    const deferredPlayback=protectedBootstrap?.deferredPlayback;
    const preparedVolume = Number(protectedBootstrap?.audioVolume);
    if (Number.isFinite(preparedVolume) && preparedVolume >= 0.1 && preparedVolume <= 1) {
      uiState.audio.volume = preparedVolume;
      saveUiState();
    }
    const studentSelect = document.getElementById('studentSelect');
    const identityPanel = document.getElementById('identityView');
    const identityTitle = document.getElementById('identityTitle');
    const examRegions = [
      listeningForm.form.querySelector('.cbt-semantic-stage'),
      listeningForm.form.querySelector('.cbt-question-nav-wrap')
    ].filter(Boolean);
    const gatedControls = examRegions.flatMap(region => [...region.querySelectorAll('button, input, select, textarea')]);
    const initialDisabled = new Map(gatedControls.map(control => [control, control.disabled]));

    const lobby = document.createElement('section');
    lobby.className = 'cbt-listening-lobby';
    lobby.setAttribute('aria-labelledby', 'cbtListeningLobbyTitle');

    const lobbyHeader = document.createElement('header');
    lobbyHeader.className = 'cbt-lobby-header';
    const lobbyBadge = document.createElement('span');
    lobbyBadge.className = 'cbt-lobby-badge';
    lobbyBadge.textContent = 'Phòng chờ Listening';
    const lobbyTitle = document.createElement('h2');
    lobbyTitle.id = 'cbtListeningLobbyTitle';
    lobbyTitle.textContent = uiState.audio.started ? 'Tiếp tục bài thi Listening' : 'Kiểm tra âm thanh trước khi bắt đầu';
    const lobbyLead = document.createElement('p');
    lobbyLead.textContent = uiState.audio.started
      ? 'Bài thi của bạn đã bắt đầu. Đề sẽ mở lại khi audio tải đủ và tiếp tục phát.'
      : 'Đề Listening đang được khóa. Hãy hoàn thành ba bước dưới đây; audio thi thật sẽ quay về đầu khi bạn bắt đầu.';
    lobbyHeader.append(lobbyBadge, lobbyTitle, lobbyLead);

    function createLobbyStep(number, title, description) {
      const step = document.createElement('section');
      step.className = 'cbt-lobby-step';
      const numberNode = document.createElement('span');
      numberNode.className = 'cbt-lobby-step-number';
      numberNode.textContent = String(number);
      const body = document.createElement('div');
      body.className = 'cbt-lobby-step-body';
      const heading = document.createElement('h3');
      heading.textContent = title;
      const copy = document.createElement('p');
      copy.textContent = description;
      body.append(heading, copy);
      step.append(numberNode, body);
      return { step, body, copy };
    }

    const downloadStep = createLobbyStep(1, 'Tải đủ audio', 'Chờ thanh tải đạt 100%. Đề vẫn bị khóa trong lúc tải.');
    const downloadStatus = document.createElement('strong');
    downloadStatus.className = 'cbt-audio-status cbt-lobby-download-status';
    downloadStatus.setAttribute('role', 'status');
    downloadStatus.textContent = 'Đang tải audio...';
    const downloadProgress = document.createElement('progress');
    downloadProgress.className = 'cbt-audio-progress';
    downloadProgress.max = 1;
    downloadProgress.value = 0;
    const retryButton = makeButton('cbt-audio-retry', 'Tải lại audio');
    retryButton.hidden = true;
    downloadStep.body.append(downloadStatus, downloadProgress, retryButton);

    const previewStep = createLobbyStep(2, 'Nghe thử 30 giây', 'Nghe đoạn đầu và chỉnh âm lượng cho vừa tai. Mức này được giữ nguyên cho toàn bộ bài thi Listening.');
    const previewControls = document.createElement('div');
    previewControls.className = 'cbt-lobby-preview-controls';
    const previewButton = makeButton('cbt-audio-preview', 'Nghe thử 30 giây đầu');
    previewButton.disabled = true;
    const volume = document.createElement('label');
    volume.className = 'cbt-volume cbt-lobby-volume';
    const volumeText = document.createElement('span');
    volumeText.textContent = 'Âm lượng';
    const volumeInput = document.createElement('input');
    volumeInput.type = 'range';
    volumeInput.min = '0.1';
    volumeInput.max = '1';
    volumeInput.step = '0.1';
    volumeInput.value = String(uiState.audio.volume);
    volumeInput.disabled = true;
    volume.append(volumeText, volumeInput);
    previewControls.append(previewButton, volume);
    const previewStatus = document.createElement('span');
    previewStatus.className = 'cbt-preview-status';
    previewStatus.setAttribute('role', 'status');
    previewStatus.textContent = 'Chờ tải audio xong để nghe thử.';
    previewStep.body.append(previewControls, previewStatus);

    const startStep = createLobbyStep(3, 'Bắt đầu thi', 'Khi đã nghe rõ, bấm nút dưới đây. Audio chính thức và đề sẽ cùng bắt đầu.');
    const startButton = makeButton('cbt-start-listening', uiState.audio.started ? 'Tiếp tục bài thi Listening' : 'Bắt đầu thi Listening');
    startButton.disabled = true;
    const startNotice = document.createElement('p');
    startNotice.className = 'cbt-start-notice';
    startNotice.textContent = uiState.audio.started
      ? 'Audio sẽ tiếp tục từ vị trí gần nhất đã lưu.'
      : 'Sau khi bắt đầu, bạn không thể quay lại chế độ nghe thử.';
    startStep.body.append(startButton, startNotice);

    const steps = document.createElement('div');
    steps.className = 'cbt-lobby-steps';
    steps.append(downloadStep.step, previewStep.step, startStep.step);
    lobby.append(lobbyHeader, steps);
    listeningForm.form.prepend(lobby);

    const examCard = document.createElement('section');
    examCard.className = 'cbt-audio-card';
    examCard.setAttribute('aria-label', 'Trạng thái audio Listening');
    examCard.hidden = true;
    const examCopy = document.createElement('div');
    examCopy.className = 'cbt-audio-copy';
    const examLabel = document.createElement('strong');
    examLabel.textContent = contentConfig.audio.label;
    const examStatus = document.createElement('span');
    examStatus.className = 'cbt-audio-status';
    examStatus.setAttribute('role', 'status');
    examCopy.append(examLabel, examStatus);
    const examControls = document.createElement('div');
    examControls.className = 'cbt-audio-controls';
    const resumeButton = makeButton('cbt-audio-play', 'Tiếp tục audio');
    resumeButton.hidden = true;
    const examRetryButton = makeButton('cbt-audio-retry', 'Khôi phục audio');
    examRetryButton.hidden = true;
    const playbackProgress = document.createElement('progress');
    playbackProgress.className = 'cbt-audio-progress';
    playbackProgress.max = 1;
    playbackProgress.value = 0;
    playbackProgress.setAttribute('aria-label', 'Tiến độ audio Listening');
    const examVolume = volume.cloneNode(true);
    examVolume.classList.remove('cbt-lobby-volume');
    const examVolumeInput = examVolume.querySelector('input');
    examVolumeInput.disabled = false;
    const cannotHear=makeButton('cbt-audio-cannot-hear','Báo lỗi âm thanh');
    cannotHear.hidden=!continuity||protectedBootstrap?.continuityReview===true;
    if(continuity)examControls.append(playbackProgress,examVolume,cannotHear);
    else examControls.append(resumeButton,examRetryButton,playbackProgress,examVolume);
    examCard.append(examCopy, examControls);
    listeningForm.source.toolbar.append(examCard);

    const audio = protectedBootstrap?.officialAudioElement || protectedBootstrap?.preparedListeningPlayer || document.createElement('audio');
    audio.controls=false;
    const report=protectedBootstrap?.listeningReportSupport;
    let listeningReportLifecycle, reportEvidence;
    let reportDecision;
    if(continuity&&report?.choices)listeningReportLifecycle=report.choices.attachListeningReportChoices({
      audio,button:cannotHear,host:examCard,profile:report.profile,assetHash:protectedBootstrap.verifiedReportAudioHash,
      active:()=>examStarted&&!listeningClosed&&!examCard.hidden&&!cannotHear.disabled&&
        window.TERM_TEST_BOOTSTRAP===protectedBootstrap&&!window.SUBSTITUTE_STATE?.blocked,
      interceptClick(event){event.stopImmediatePropagation();return true;},
      captureEvidence(positionSeconds){
        return {positionSeconds,...report.evidence.captureListeningEvidence({player:audio,
          form:listeningForm.form,titleLabel:testConfig.title,positionSeconds})};
      },
      observe(phase,detail){
        if(phase==='manual_report_classified')reportDecision=detail.decision;
        window.dispatchEvent(new CustomEvent('substitute:listening-observed',{detail:{...detail,phase,operationId:detail.reportId}}));
      },
      onConfirm({reportId,evidence}){
        cannotHear.disabled=true;
        window.dispatchEvent(new CustomEvent('substitute:listening-cannot-hear',{detail:{audio,evidence,reportId,
          decision:reportDecision||'unverified'}}));
      },
    });
    else if(continuity&&report)listeningReportLifecycle=report.view.bindListeningReport({
      audio,button:cannotHear,host:examCard,profile:report.profile,
      assetHash:protectedBootstrap.verifiedReportAudioHash,
      active:()=>examStarted&&!listeningClosed&&!examCard.hidden&&
        window.TERM_TEST_BOOTSTRAP===protectedBootstrap&&!window.SUBSTITUTE_STATE?.blocked,
      capture(positionSeconds){
        reportEvidence={positionSeconds};
        Object.assign(reportEvidence,report.evidence.captureListeningEvidence({player:audio,
          form:listeningForm.form,titleLabel:testConfig.title,positionSeconds}));
      },
      observe(result,positionSeconds){
        reportDecision=result.decision;
        window.dispatchEvent(new CustomEvent('substitute:listening-observed',{detail:{
          phase:'manual_report_classified',decision:result.decision,reason:result.reason,positionSeconds,
          mapVersion:report.profile.version,gapId:result.gap?.id,remainingSeconds:result.remainingSeconds,
        }}));
      },
    });
    cannotHear.addEventListener('click',()=>{
      if(!continuity||!examStarted||audio.ended||cannotHear.disabled)return;
      cannotHear.disabled=true;
      window.dispatchEvent(new CustomEvent('substitute:listening-cannot-hear',{detail:{
        audio,evidence:reportEvidence,decision:reportDecision||'unverified',
      }}));
      reportEvidence=undefined;
      reportDecision=undefined;
    });
    audio.preload = 'auto';
    audio.volume = uiState.audio.volume;
    audio.hidden = true;
    lobby.append(audio);

    let lastSavedSecond = Math.floor(uiState.audio.time);
    let examStarted = !deferredPlayback && Boolean(protectedBootstrap?.officialAudioElement || (continuity
      ?protectedBootstrap.continuityReview:uiState.audio.started));
    let previewHeard = false;
    let previewing = false;
    let ready = false;
    let allowPause = false;
    let downloadRun = 0;
    let downloadController = null;
    let objectUrl = protectedBootstrap?.officialAudioUrl || '';
    let lastObservedAudioTime = Number(audio.currentTime) || uiState.audio.time || 0;
    let lastAudioAdvanceAt = performance.now();
    let lastProgressReportedSecond = Math.floor(lastObservedAudioTime);
    let recoveryInFlight = false;
    let audioWatchdog = 0;
    let audioProgressQueue = Promise.resolve();
    let startPending=false, startEpoch=0, phaseStarted=false, listeningClosed=false;
    const submitButton=listeningForm.form.querySelector('button[type="submit"]');
    const initialSubmitDisabled=submitButton?.disabled;

    function readSavedStudentRef() {
      for (const storage of window.SUBSTITUTE_STATE.storages()) {
        try {
          const ref = String(JSON.parse(storage.getItem(submissionStorageKey) || '{}').studentRef || '');
          if (ref) return ref;
        } catch {
          // Tiếp tục với nguồn bộ nhớ còn lại nếu dữ liệu trình duyệt bị lỗi.
        }
      }
      return '';
    }

    function restoreStudentSelection() {
      if (!studentSelect) return '';
      const savedRef = readSavedStudentRef();
      if (savedRef && [...studentSelect.options].some(option => option.value === savedRef)) {
        studentSelect.value = savedRef;
      }
      return studentSelect.value;
    }

    function hasSelectedStudent() {
      return Boolean(restoreStudentSelection());
    }

    function updateStartAvailability() {
      const audioReady = ready && (examStarted || previewHeard);
      const identityReady = hasSelectedStudent();
      startButton.disabled = startPending || listeningClosed || !(audioReady && identityReady);
      window.IZONE_CBT_AUDIO_START_LABEL?.(startButton, previewHeard && !examStarted);
      if (audioReady && !identityReady) {
        startNotice.textContent = 'Hãy chọn họ và tên ở phía trên trước khi bắt đầu thi Listening.';
      } else {
        startNotice.textContent = examStarted
          ? 'Audio sẽ tiếp tục từ vị trí gần nhất đã lưu.'
          : 'Sau khi bắt đầu, họ tên được khóa và bạn không thể quay lại chế độ nghe thử.';
      }
    }

    function lockStudentSelection() {
      if (!studentSelect || !restoreStudentSelection()) return false;
      studentSelect.disabled = true;
      studentSelect.setAttribute('aria-label', 'Họ và tên đã xác nhận');
      if (identityPanel) identityPanel.dataset.studentLocked = 'true';
      if (identityTitle) identityTitle.textContent = 'Họ và tên đã xác nhận';
      return true;
    }

    function setStepState(step, state) {
      step.dataset.state = state;
    }

    function setListeningVisible(visible) {
      listeningForm.form.classList.toggle('cbt-listening-locked', !visible);
      for (const control of gatedControls) {
        control.disabled = visible ? Boolean(initialDisabled.get(control)) : true;
      }
      for (const region of examRegions) {
        region.hidden = !visible;
        region.inert = !visible;
        region.setAttribute('aria-hidden', visible ? 'false' : 'true');
      }
      lobby.hidden = visible;
      examCard.hidden = !visible;
    }

    function formatBytes(bytes) {
      if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
      return (bytes / 1024 / 1024).toFixed(1) + ' MB';
    }

    function revokeAudioUrl() {
      if (!objectUrl) return;
      URL.revokeObjectURL(objectUrl);
      objectUrl = '';
    }

    function failDownload(message) {
      ready = false;
      listeningForm.form.setAttribute('aria-busy', 'false');
      setListeningVisible(false);
      setStepState(downloadStep.step, 'error');
      setStepState(previewStep.step, 'locked');
      setStepState(startStep.step, 'locked');
      previewButton.disabled = true;
      volumeInput.disabled = true;
      startButton.disabled = true;
      retryButton.hidden = false;
      downloadProgress.removeAttribute('value');
      downloadStatus.textContent = message;
    }

    function restoreOfficialTime() {
      if (continuity || protectedBootstrap?.officialAudioElement || !examStarted || !Number.isFinite(audio.duration)) return;
      const safeTime = Math.min(Math.max(0, uiState.audio.time), Math.max(0, audio.duration - 1));
      audio.currentTime = safeTime;
    }

    function updateExamStatus(prefix) {
      if (!ready || !examStarted) return;
      const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
      const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      playbackProgress.max = duration || 1;
      playbackProgress.value = current;
      playbackProgress.setAttribute('aria-valuetext', formatTime(current) + ' / ' + (duration ? formatTime(duration) : contentConfig.audio.durationLabel));
      examStatus.textContent = prefix + ' · ' + formatTime(current) + ' / '
        + (duration ? formatTime(duration) : contentConfig.audio.durationLabel);
    }

    function rememberActualHeardPosition(force = false) {
      const current = Number.isFinite(audio.currentTime) ? audio.currentTime : uiState.audio.time;
      uiState.audio.time = Math.max(0, Number(current) || 0);
      const currentSecond = Math.floor(uiState.audio.time);
      if (force || currentSecond !== lastSavedSecond) {
        lastSavedSecond = currentSecond;
        saveUiState();
      }
      return uiState.audio.time;
    }

    function reportAudioProgress(playbackState, keepalive = false) {
      // Substitute giữ vị trí nghe cục bộ; mốc kết thúc đi qua SUBSTITUTE_EXAM.
      // Webhook gateway không có REST audio-progress của Term Test.
      if (window.SUBSTITUTE_EXAM && protectedBootstrap?.examSessionId) return Promise.resolve(null);
      const examSessionToken = protectedBootstrap?.examSessionToken;
      if (!examSessionToken || !examStarted || !/^substitute-test-[12]-k(?:56|67)$/.test(testConfig.slug)) return Promise.resolve(null);
      const heardSeconds = rememberActualHeardPosition(true);
      if (playbackState === 'playing') {
        const currentSecond = Math.floor(heardSeconds);
        if (currentSecond - lastProgressReportedSecond < 5) return Promise.resolve(null);
        lastProgressReportedSecond = currentSecond;
      }
      const send = async () => {
        const response = await fetch(`${appConfig.API_BASE_URL}/api/term-tests/${testConfig.slug}/session/audio-progress`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ examSessionToken, heardSeconds, state: playbackState }),
          keepalive, signal: AbortSignal.timeout(8000)
        });
        if (!response.ok) return null;
        const payload = await response.json();
        if (payload.listeningDeadlineAt) window.dispatchEvent(new CustomEvent('term-test:listening-timing-updated', { detail: payload }));
        return payload;
      };
      if (keepalive) return send().catch(() => null);
      const operation = audioProgressQueue.catch(() => null).then(send);
      audioProgressQueue = operation.catch(() => null);
      return operation;
    }

    let recoveryPosition = null;
    async function recoverInterruptedAudio(trigger, learnerRequested = false) {
      if (continuity || !examStarted || !ready || audio.ended || allowPause || examCard.hidden ||
          listeningClosed || recoveryInFlight) return;
      if (!learnerRequested) {
        if (recoveryPosition !== null) return;
        const wrongRate = trigger === 'ratechange';
        if (!wrongRate && !audio.paused && performance.now() - lastAudioAdvanceAt < 1200) return;
        recoveryPosition = wrongRate ? lastObservedAudioTime : rememberActualHeardPosition(true);
        if (wrongRate) {
          uiState.audio.time = Math.max(0, recoveryPosition);
          saveUiState();
        }
        allowPause = true;
        if (!audio.paused) audio.pause();
        allowPause = false;
        resumeButton.textContent = 'Nghe tiếp';
        resumeButton.hidden = false;
        updateExamStatus('Audio tạm dừng · bấm Nghe tiếp để tiếp tục.');
        void reportAudioProgress(trigger).catch(() => null);
        return;
      }
      if (recoveryPosition === null) return;
      const epoch = startEpoch;
      const source = audio.currentSrc;
      const active = () => epoch === startEpoch && !listeningClosed && !examCard.hidden &&
        window.TERM_TEST_BOOTSTRAP === protectedBootstrap && audio.currentSrc === source;
      const resumeAt = Math.min(Math.max(0, recoveryPosition), Math.max(0, (audio.duration || recoveryPosition + 1) - 0.05));
      recoveryInFlight = true;
      allowPause = true;
      resumeButton.disabled = true;
      try {
        audio.playbackRate = 1;
        audio.currentTime = resumeAt;
        await audio.play();
        const expires = performance.now() + 5000;
        while (active() && !audio.paused && !audio.error && audio.playbackRate === 1 && performance.now() < expires) {
          if (!audio.seeking && audio.currentTime >= resumeAt + 0.05) break;
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        if (!active() || audio.paused || audio.error || audio.seeking || audio.playbackRate !== 1 ||
            audio.currentTime < resumeAt + 0.05) throw Error('AUDIO_RESUME_UNVERIFIED');
        recoveryPosition = null;
        resumeButton.hidden = true;
        examRetryButton.hidden = true;
        lastObservedAudioTime = audio.currentTime;
        lastAudioAdvanceAt = performance.now();
        updateExamStatus('Đang phát bài thi');
        await reportAudioProgress('recovered').catch(() => null);
      } catch {
        audio.pause();
        if (active()) updateExamStatus('Audio chưa tiến ổn định · bấm Nghe tiếp để thử lại.');
      } finally {
        allowPause = false;
        recoveryInFlight = false;
        resumeButton.disabled = false;
      }
    }

    const audioEvents = new AbortController();
    const listenAudio = (type,fun) => audio.addEventListener(type,fun,{signal:audioEvents.signal});
    let waitingRecovery;
    listenAudio('loadedmetadata', () => {
      ready = true;
      restoreOfficialTime();
      listeningForm.form.setAttribute('aria-busy', 'false');
      downloadProgress.max = 1;
      downloadProgress.value = 1;
      retryButton.hidden = true;
      volumeInput.disabled = false;
      setStepState(downloadStep.step, 'complete');
      if (examStarted) {
        downloadStatus.textContent = 'Đã tải đủ audio · sẵn sàng tiếp tục bài thi.';
        previewButton.hidden = true;
        previewStatus.textContent = 'Chế độ nghe thử đã đóng vì bài thi đã bắt đầu.';
        setStepState(previewStep.step, 'skipped');
        setStepState(startStep.step, 'active');
      } else {
        downloadStatus.textContent = 'Đã tải đủ audio · 100%.';
        previewButton.hidden = false;
        previewButton.disabled = false;
        setStepState(previewStep.step, previewHeard ? 'complete' : 'active');
        setStepState(startStep.step, previewHeard ? 'active' : 'locked');
        previewStatus.textContent = previewHeard
          ? 'Đã nghe thử. Khi âm lượng vừa tai, bạn có thể bắt đầu thi.'
          : 'Bấm “Nghe thử 30 giây đầu” để kiểm tra âm lượng.';
      }
      updateStartAvailability();
    });
    listenAudio('timeupdate', () => {
      if (previewing && !examStarted) {
        const previewTime = Math.min(30, Number.isFinite(audio.currentTime) ? audio.currentTime : 0);
        previewStatus.textContent = 'Đang nghe thử · ' + formatTime(previewTime) + ' / 00:30';
        if (previewTime >= 30) {
          allowPause = true;
          audio.pause();
          allowPause = false;
          previewing = false;
          previewButton.textContent = 'Nghe lại 30 giây đầu';
          previewStatus.textContent = 'Đã nghe hết 30 giây thử. Nếu âm lượng vừa tai, bạn có thể bắt đầu thi.';
        }
        return;
      }
      if (!examStarted || recoveryPosition !== null) return;
      if (!continuity && audio.playbackRate !== 1) {
        void recoverInterruptedAudio('ratechange');
        return;
      }
      updateExamStatus(audio.paused ? 'Audio đang bị gián đoạn' : 'Đang phát bài thi');
      if(continuity)return;
      rememberActualHeardPosition();
      if (audio.currentTime > lastObservedAudioTime + 0.05) { lastObservedAudioTime = audio.currentTime; lastAudioAdvanceAt = performance.now(); }
      reportAudioProgress('playing').catch(() => null);
    });
    listenAudio('ended', () => {
      if (!examStarted) {
        previewing = false;
        previewButton.textContent = 'Nghe lại 30 giây đầu';
        previewStatus.textContent = 'Đã nghe hết đoạn thử. Nếu âm lượng vừa tai, bạn có thể bắt đầu thi.';
        return;
      }
      if (protectedBootstrap?.examSessionId && !window.SUBSTITUTE_EXAM?.validAudioEnd(audio, protectedBootstrap)) {
        if(continuity){examStatus.textContent='Audio dừng trước khi nghe đủ. Nếu bạn không nghe được, hãy báo sự cố.';return;}
        examRetryButton.hidden = false;
        updateExamStatus('Audio dừng trước khi nghe đủ · nhấn Khôi phục audio');
        saveUiState();
        return;
      }
      if(continuity)window.dispatchEvent(new CustomEvent('substitute:listening-observed',{
        detail:{phase:'ended',positionSeconds:audio.currentTime}
      }));
      else uiState.audio.time = audio.duration || uiState.audio.time;
      window.SUBSTITUTE_EXAM?.ended(audio, undefined, protectedBootstrap);
      cannotHear.hidden=true;
      resumeButton.hidden = true;
      updateExamStatus('Đã phát xong');
      saveUiState();
    });
    listenAudio('ratechange', () => {
      if (!continuity && audio.playbackRate !== 1) void recoverInterruptedAudio('ratechange');
    });
    listenAudio('pause', () => {
      if (!examStarted || audio.ended || allowPause || examCard.hidden) return;
      recoverInterruptedAudio('pause');
    });
    if (!continuity) listenAudio('waiting', () => {
      window.clearTimeout(waitingRecovery);
      waitingRecovery = window.setTimeout(() => {
        if (performance.now() - lastAudioAdvanceAt >= 1200) recoverInterruptedAudio('waiting');
      }, 1250);
    });
    listenAudio('stalled', () => recoverInterruptedAudio('stalled'));
    listenAudio('error', () => {
      if (!ready) {
        failDownload('File audio tải xong nhưng trình duyệt không đọc được. Hãy nhấn “Tải lại audio”.');
      } else if (examStarted) {
        if(continuity){examStatus.textContent='Không thể phát audio. Nếu bạn không nghe được, hãy báo sự cố.';return;}
        examStatus.textContent = 'Không thể phát audio. Hãy nhấn “Khôi phục audio”.';
        examRetryButton.hidden = false;
      } else {
        failDownload('Không thể phát đoạn nghe thử. Hãy nhấn “Tải lại audio”.');
      }
    });

    async function downloadFullAudio() {
      if (listeningClosed) return;
      cancelSample(audio);
      downloadRun += 1;
      const currentRun = downloadRun;
      downloadController?.abort();
      downloadController = new AbortController();
      allowPause = true;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      allowPause = false;
      revokeAudioUrl();
      ready = false;
      previewing = false;
      setListeningVisible(false);
      listeningForm.form.setAttribute('aria-busy', 'true');
      setStepState(downloadStep.step, 'active');
      setStepState(previewStep.step, examStarted ? 'skipped' : 'locked');
      setStepState(startStep.step, 'locked');
      previewButton.disabled = true;
      volumeInput.disabled = true;
      startButton.disabled = true;
      retryButton.hidden = true;
      examRetryButton.hidden = true;
      downloadProgress.max = 1;
      downloadProgress.value = 0;
      downloadStatus.textContent = examStarted
        ? 'Đang tải đủ audio để tiếp tục bài thi...'
        : 'Đang tải đủ audio trước khi cho nghe thử...';
      try {
        const loader = window.TERM_TEST_AUDIO_LOADER?.downloadAudio;
        if (!loader) throw new Error('AUDIO_LOADER_MISSING');
        const blob = await loader(contentConfig.audio.src, {
          signal: downloadController.signal,
          onProgress: ({ loaded, total, complete }) => {
            if (currentRun !== downloadRun) return;
            if (total > 0) {
              downloadProgress.max = total;
              downloadProgress.value = loaded;
              const percent = Math.min(100, Math.round(loaded * 100 / total));
              downloadStatus.textContent = (complete ? 'Đã tải đủ' : 'Đang tải audio')
                + ' · ' + percent + '% · ' + formatBytes(loaded) + ' / ' + formatBytes(total);
            } else {
              downloadProgress.removeAttribute('value');
              downloadStatus.textContent = 'Đang tải audio · ' + formatBytes(loaded);
            }
          }
        });
        if (currentRun !== downloadRun) return;
        objectUrl = URL.createObjectURL(blob);
        audio.src = objectUrl;
        audio.load();
      } catch (error) {
        if (currentRun !== downloadRun || error?.name === 'AbortError') return;
        failDownload('Chưa tải đủ audio nên bài vẫn đang khóa. Kiểm tra mạng rồi nhấn “Tải lại audio”.');
      }
    }

    previewButton.addEventListener('click', async () => {
      if (!ready || examStarted) return;
      if (previewing && !audio.paused) {
        cancelSample(audio);
        allowPause = true;
        audio.pause();
        allowPause = false;
        previewing = false;
        previewButton.textContent = 'Nghe lại 30 giây đầu';
        previewStatus.textContent = 'Đã dừng nghe thử. Khi âm lượng vừa tai, bạn có thể bắt đầu thi.';
        return;
      }
      audio.currentTime = 0;
      previewing = true;
      try {
        const run=downloadRun;
        if(!await playSample(audio,{
          current:()=>run===downloadRun&&!examStarted&&!listeningClosed&&!startPending&&!window.SUBSTITUTE_STATE.blocked,
          report:data=>observePlayback({...data,step:'reading_handoff',startDisabled:startButton.disabled,previewDisabled:previewButton.disabled}),
          recover:reason=>{
            previewing=false;
            retrySample(audio,previewButton,previewStatus,reason);
          }
        }))return;
        const waitForPreview = window.IZONE_CBT_AUDIO_WAIT_FOR_PREVIEW;
        if (!previewHeard && waitForPreview) {
          waitForPreview(audio, startButton, () => {
            previewHeard = true;
            updateStartAvailability();
          });
        } else {
          previewHeard = true;
        }
        previewButton.textContent = 'Dừng nghe thử';
        setStepState(previewStep.step, 'complete');
        setStepState(startStep.step, 'active');
        previewStatus.textContent = 'Đang nghe thử · 00:00 / 00:30';
        updateStartAvailability();
      } catch {
        previewing = false;
        previewStatus.textContent = 'Trình duyệt chưa cho phép phát. Hãy nhấn lại nút nghe thử.';
      }
    });
    async function startListening() {
      if (startPending || listeningClosed || examStarted || !ready || !previewHeard
          || listeningForm.form.hidden || window.SUBSTITUTE_STATE.blocked) return;
      if (!restoreStudentSelection()) {
        studentSelect?.reportValidity();
        studentSelect?.focus();
        identityPanel?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        updateStartAvailability();
        return;
      }
      const epoch=++startEpoch;
      let commandStep=0;
      const traceStart=(phase,reason)=>{
        if(!continuity||window.TERM_TEST_BOOTSTRAP!==protectedBootstrap)return;
        try{
          window.dispatchEvent(new CustomEvent('substitute:listening-observed',{detail:{
            phase,reason,commandSequence:epoch,commandStep:++commandStep,
            observedElapsedMs:Math.round(performance.now()),positionSeconds:audio.currentTime,
            paused:audio.paused,readyState:audio.readyState
          }}));
        }catch{/* Observation must not delay or interrupt the exam. */}
      };
      const stillCurrent=()=>epoch===startEpoch&&!listeningClosed&&!window.SUBSTITUTE_STATE.blocked
        &&window.TERM_TEST_BOOTSTRAP===protectedBootstrap&&listeningForm.form.isConnected&&!listeningForm.form.hidden;
      traceStart('start_requested');
      startPending=true;
      cancelSample(audio);
      window.IZONE_CBT_AUDIO_CANCEL_PREVIEW_WAIT?.(audio);
      startButton.disabled=true;
      allowPause = true;
      if(!continuity)audio.pause();
      previewing = false;
      const officialTime = !continuity&&examStarted ? uiState.audio.time : 0;
      if(!continuity)audio.currentTime = Math.min(Math.max(0, officialTime), Math.max(0, (audio.duration || 1) - 1));
      let playBlocked = false;
      let playRequested = false;
      const startClicked=performance.now();
      try {
        deferredPlayback?.verify();
        if(protectedBootstrap?.examSessionId&&protectedBootstrap.examOrder==='reading-first'
          &&!protectedBootstrap.listeningStartedAt&&!phaseStarted){
          await window.SUBSTITUTE_EXAM.startListeningPhase(stillCurrent);
          if(!stillCurrent()){traceStart('start_discarded','scope_changed_before_play');return;}
          phaseStarted=true;
        }
        if(!stillCurrent()){traceStart('start_discarded','scope_changed_before_play');return;}
        playRequested=true;
        traceStart('play_requested');
        await (audio.currentTime>0.01&&officialTime>0 ?audio.play()
          :startOfficialAudio(audio,()=>audio.play(),stillCurrent,
            data=>observePlayback({...data,step:'official_handoff'}))).catch(error => {
          playBlocked = error?.name === 'NotAllowedError';
          throw error;
        });
        if(!stillCurrent()){
          traceStart('start_discarded','scope_changed_after_play');
          notePauseCommand('stale_start');
          audio.pause();
          return;
        }
        traceStart('play_resolved');
        if(!deferredPlayback)protectedBootstrap?.markListeningPlaying?.();
        const elapsedMs=deferredPlayback?.played()??performance.now()-startClicked;
        if(continuity)window.dispatchEvent(new CustomEvent('substitute:listening-observed',{
          detail:{phase:'started',elapsedMs}
        }));
        examStarted = true;
        uiState.audio.started = true;
        if(!continuity){
          // Bắt đầu đo gián đoạn từ lúc phát được, bỏ thời gian chờ và thử lại.
          lastAudioAdvanceAt = performance.now();
          lastObservedAudioTime = audio.currentTime;
          uiState.audio.time = audio.currentTime;
        }
        lastSavedSecond = Math.floor(audio.currentTime);
        allowPause = false;
        lockStudentSelection();
        setListeningVisible(true);
        if(continuity){
          const activePart=listeningForm.source.pane.querySelector('.cbt-listening-section:not([hidden])');
          const rect=activePart?.getBoundingClientRect();
          window.dispatchEvent(new CustomEvent('substitute:listening-observed',{detail:{
            phase:'question_view_opened',parts:listeningForm.source.pane.querySelectorAll('.cbt-listening-section').length,
            questions:listeningForm.source.pane.querySelectorAll('[data-number]').length,
            displayReady:Boolean(rect?.width&&rect?.height),
          }}));
        }
        if(submitButton)submitButton.disabled=initialSubmitDisabled;
        cannotHear.disabled=false;
        traceStart('answers_unlocked');
        updateExamStatus('Đang phát bài thi');
        saveUiState();
      } catch {
        allowPause = false;
        if(!stillCurrent()){
          traceStart('start_discarded',playRequested?'scope_changed_after_play':'scope_changed_before_play');
          return;
        }
        traceStart('start_rejected',playBlocked?'play_not_allowed':playRequested?'play_failed':'phase_or_player_unavailable');
        if (playBlocked) {
          const label = officialTime > 0 ? 'Tiếp tục audio' : 'Phát audio';
          startButton.textContent = label;
          downloadStatus.textContent = `Trình duyệt chưa cho phát. Hãy bấm “${label}”.`;
        } else {
          downloadStatus.textContent = 'Chưa mở hoặc phát được Listening. Hãy nhấn lại “Bắt đầu thi Listening”.';
        }
      } finally {
        startPending=false;
        updateStartAvailability();
      }
    }
    startButton.addEventListener('click',startListening);
    resumeButton.addEventListener('click', () => recoverInterruptedAudio('pause', true));
    retryButton.addEventListener('click', downloadFullAudio);
    examRetryButton.addEventListener('click', protectedBootstrap?.officialAudioElement
      ? () => window.location.reload()
      : downloadFullAudio);
    function applyVolume(value) {
      const nextVolume = Number(value);
      audio.volume = nextVolume;
      uiState.audio.volume = nextVolume;
      volumeInput.value = String(nextVolume);
      examVolumeInput.value = String(nextVolume);
      saveUiState();
    }
    volumeInput.addEventListener('input', () => applyVolume(volumeInput.value));
    examVolumeInput.addEventListener('input', () => applyVolume(examVolumeInput.value));
    studentSelect?.addEventListener('change', updateStartAvailability);
    if (studentSelect) {
      new MutationObserver(updateStartAvailability).observe(studentSelect, { childList: true });
    }
    function notePauseCommand(reason){
      if(!continuity||window.TERM_TEST_BOOTSTRAP!==protectedBootstrap)return;
      try{window.dispatchEvent(new CustomEvent('substitute:listening-pause-command',{detail:{audio,reason}}));}catch{}
    }
    listeningForm.form.addEventListener('term-test:listening-early-confirmed',()=>{
      listeningClosed=true;
      if(!continuity)return;
      cannotHear.disabled=true;notePauseCommand('early_submit');audio.pause();
    });
    let playerReleased = false;
    function releaseListeningPlayer() {
      if (playerReleased) return;
      playerReleased = true;
      listeningClosed = true;
      startEpoch++;
      cancelSample(audio);
      downloadRun++;
      allowPause = true;
      cannotHear.disabled = true;
      window.clearInterval(audioWatchdog);
      window.clearTimeout(waitingRecovery);
      downloadController?.abort();
      listeningReportLifecycle?.close?.();
      if (!continuity && examStarted) rememberActualHeardPosition(true);
      audioEvents.abort();
      const source = audio.getAttribute('src');
      notePauseCommand('listening_closed');
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      revokeAudioUrl();
      if (source && source === protectedBootstrap?.officialAudioUrl) URL.revokeObjectURL(source);
    }
    listeningForm.form.addEventListener('term-test:listening-interrupted',releaseListeningPlayer);
    listeningForm.form.addEventListener('term-test:listening-submitted',releaseListeningPlayer);
    window.addEventListener('pagehide', () => {
      if (playerReleased) return;
      startEpoch++;
      allowPause = true;
      window.clearInterval(audioWatchdog);
      if (!continuity&&examStarted) { rememberActualHeardPosition(true); reportAudioProgress('pagehide', true).catch(() => null); }
      downloadController?.abort();
      revokeAudioUrl();
    });

    if(protectedBootstrap?.continuityReview){
      ready=true;
      lockStudentSelection();
      setListeningVisible(true);
      examStatus.textContent='Audio đã phát xong. Bạn có thể rà đáp án đến hết giờ.';
    }else if(deferredPlayback){
      ready=true;previewHeard=true;
      setListeningVisible(false);
      if(submitButton)submitButton.disabled=true;
      cannotHear.disabled=true;
      previewButton.hidden=true;
      downloadProgress.value=1;
      downloadStatus.textContent='Trình phát đã sẵn sàng.';
      setStepState(downloadStep.step,'complete');
      setStepState(previewStep.step,'complete');
      setStepState(startStep.step,'active');
      updateStartAvailability();
      deferredPlayback.start=async()=>{
        const began=performance.now();
        while(listeningForm.form.hidden){
          deferredPlayback.verify();
          if(performance.now()-began>15000)throw Error('Màn làm bài Listening chưa sẵn sàng.');
          await new Promise(resolve=>setTimeout(resolve,30));
        }
        await startListening();
      };
    }else if (protectedBootstrap?.officialAudioElement) {
      ready = true;
      uiState.audio.started = true;
      if(!continuity)uiState.audio.time = audio.currentTime || 0;
      lockStudentSelection();
      setListeningVisible(true);
      updateExamStatus(audio.ended ? 'Đã phát xong' : 'Đang phát bài thi');
      saveUiState();
    } else {
      setListeningVisible(false);
      if(continuity&&protectedBootstrap?.preparedListeningPlayer){
        ready=true;previewHeard=true;
        downloadProgress.value=1;downloadStatus.textContent='Trình phát đã sẵn sàng.';
        setStepState(downloadStep.step,'complete');setStepState(previewStep.step,'complete');
        setStepState(startStep.step,'active');previewButton.hidden=true;volumeInput.disabled=false;
        previewStatus.textContent='Đã nghe thử ở phòng chờ.';
        updateStartAvailability();
      }else if(protectedBootstrap?.preloadedAudioBlob instanceof Blob){
        objectUrl=URL.createObjectURL(protectedBootstrap.preloadedAudioBlob);
        audio.src=objectUrl;audio.load();
      }else downloadFullAudio();
    }
    if(!continuity)audioWatchdog = window.setInterval(() => {
      if (audio.playbackRate !== 1) {
        void recoverInterruptedAudio('ratechange');
        return;
      }
      if (!examStarted || !ready || audio.ended || allowPause || examCard.hidden) return;
      const current = Number(audio.currentTime) || 0;
      if (current > lastObservedAudioTime + 0.05) { lastObservedAudioTime = current; lastAudioAdvanceAt = performance.now(); return; }
      if (audio.paused) recoverInterruptedAudio('pause');
      else if (performance.now() - lastAudioAdvanceAt >= 1800) recoverInterruptedAudio(audio.readyState < 3 ? 'waiting' : 'stalled');
    }, 500);
  }

  // Dữ liệu vào: deadline Listening do máy chủ tạo khi học viên bấm Bắt đầu.
  // Việc chính: theo dõi deadline ở chế độ nền và khóa/tự nộp đúng hạn, không hiện số giây gây mất tập trung.
  // Kết quả: audio kết thúc không tạo thêm thời gian làm vô hạn; lần thử lại vẫn dùng bản đáp án đã khóa.
  // Khi lỗi mạng: form tiếp tục bị khóa và shared/app.js tự thử gửi lại cùng một payload.
  function setupListeningTimer(listeningForm) {
    if (!listeningForm) return;
    const autoSubmit = makeButton('cbt-listening-auto-submit', 'Tự nộp bài Listening');
    autoSubmit.type = 'submit';
    autoSubmit.hidden = true;
    autoSubmit.dataset.autoSubmit = 'true';
    autoSubmit.tabIndex = -1;
    listeningForm.form.append(autoSubmit);
    let intervalId = 0;
    let terminal = false;
    let lastAttempt = -Infinity;

    function readExamState() { return readTimerSession(); }

    const transferClock=document.createElement('div');
    transferClock.className='cbt-reading-clock';transferClock.setAttribute('role','timer');transferClock.hidden=true;
    listeningForm.form.querySelector('.cbt-heading-actions')?.prepend(transferClock);
    function lockAndSubmit(now) {
      if (listeningForm.form.dataset.listeningSubmitting === 'true' || now - lastAttempt < 15_000) return;
      lastAttempt = now;
      listeningForm.form.dataset.listeningTimeExpired = 'true';
      for (const control of listeningForm.form.querySelectorAll('input, select, textarea, .cbt-choice input')) {
        control.disabled = true;
      }
      if(!window.SUBSTITUTE_STATE?.blocked)listeningForm.form.requestSubmit(autoSubmit);
    }

    function render() {
      if(window.SUBSTITUTE_STATE?.blocked){stopTimer();return;}
      if(terminal || listeningForm.form.hidden)return;
      const exam = readExamState();
      const owner=window.TERM_TEST_BOOTSTRAP;
      const deadline=Date.parse(exam.listeningDeadlineAt||owner?.listeningDeadlineAt||'');
      if (!Number.isFinite(deadline)) return;
      const serverOffset=Number(exam.serverTimeOffsetMs??owner?.serverTimeOffsetMs)||0;
      const clock=window.IZONE_EXAM_CLOCK;
      // The locally durable EOF anchors this review even if the live clock cannot reconnect.
      const now=owner?.listeningContinuityVersion===1?clock?.estimate(serverOffset):clock?.now(serverOffset);
      const remaining=Math.max(0,deadline-(now??Date.now()+serverOffset));
      if (!Number.isFinite(remaining)) return;
      if(window.TERM_TEST_BOOTSTRAP?.examSessionId){
        transferClock.hidden=false;const seconds=Math.ceil(remaining/1000);
        transferClock.textContent='Điền đáp án · '+String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
        transferClock.setAttribute('aria-label','Còn '+seconds+' giây để điền đáp án Listening');
      }
      if (remaining === 0) lockAndSubmit(performance.now());
    }
    function stopTimer() {
      window.clearInterval(intervalId);
      intervalId=0;
    }
    function startTimer() {
      if(terminal || intervalId || window.SUBSTITUTE_STATE?.blocked)return;
      intervalId=window.setInterval(render,1000);
      render();
    }
    function finishTimer() { terminal=true;stopTimer(); }
    listeningForm.form.addEventListener('term-test:listening-submitted',finishTimer);
    listeningForm.form.addEventListener('term-test:listening-interrupted',finishTimer);
    window.addEventListener('pagehide',stopTimer);
    window.addEventListener('pageshow',event=>{if(event.persisted)startTimer();});
    startTimer();
  }

  // Dữ liệu vào: form Reading, mốc kết thúc đã lưu và trạng thái gửi bài của shared/app.js.
  // Việc chính: dùng deadline Reading do máy chủ cấp, cảnh báo 10 phút cuối và tự gửi khi hết giờ.
  // Kết quả: tải lại trang không được cộng lại thời gian; bài hết giờ tự chấm, đồng bộ Portal rồi chuyển sang Writing.
  // Khi lỗi mạng: giữ nguyên draft và thử nộp lại mỗi 15 giây trong lúc trang Reading còn mở.
  function setupReadingTimer(readingForm) {
    if (!readingForm) return;
    const headingActions = readingForm.form.querySelector('.cbt-heading-actions');
    if (!headingActions) return;
    const totalMinutes = Number(testConfig.reading.durationMinutes) || 40;

    const retryDelayMs = 15 * 1000;
    const clock = document.createElement('div');
    clock.className = 'cbt-reading-clock';
    clock.setAttribute('role', 'timer');
    clock.setAttribute('aria-live', 'polite');
    clock.setAttribute('aria-label', 'Thời gian còn lại của bài Reading');
    const clockLabel = document.createElement('span');
    clockLabel.textContent = 'Còn';
    const clockValue = document.createElement('strong');
    clockValue.textContent = String(totalMinutes);
    const clockTotal = document.createElement('span');
    clockTotal.textContent = '/ ' + totalMinutes + ' phút';
    clock.append(clockLabel, clockValue, clockTotal);
    headingActions.prepend(clock);

    const autoSubmitButton = makeButton('cbt-reading-auto-submit', 'Tự nộp bài Reading');
    autoSubmitButton.type = 'submit';
    autoSubmitButton.hidden = true;
    autoSubmitButton.dataset.autoSubmit = 'true';
    autoSubmitButton.tabIndex = -1;
    readingForm.form.append(autoSubmitButton);

    let intervalId = 0;
    let lastRenderedSecond = null;
    let lastAutoSubmitAttempt = -Infinity;

    function readAttemptToken() { return String(readTimerSession().attemptToken || ''); }

    function stopTimer() {
      if (intervalId) window.clearInterval(intervalId);
      intervalId = 0;
    }

    function submitExpiredReading(now) {
      if (readingForm.form.hidden || readingForm.form.dataset.readingSubmitting === 'true') return;
      if (now - lastAutoSubmitAttempt < retryDelayMs) return;
      lastAutoSubmitAttempt = now;
      readingForm.form.dataset.readingTimeExpired = 'true';
      if(!window.SUBSTITUTE_STATE?.blocked)readingForm.form.requestSubmit(autoSubmitButton);
    }

    function renderTimer() {
      if(window.SUBSTITUTE_STATE?.blocked){stopTimer();return;}
      if (readingForm.form.hidden || !uiState.readingTimer.deadline) return;
      const now = performance.now();
      const remainingMs = Math.max(0, uiState.readingTimer.deadline - (window.IZONE_EXAM_CLOCK?.now() ?? Date.now()));
      if (!Number.isFinite(remainingMs)) return;
      const remainingSeconds = Math.ceil(remainingMs / 1000);
      if (remainingSeconds !== lastRenderedSecond) {
        lastRenderedSecond = remainingSeconds;
        clockValue.textContent = formatMinutes(remainingSeconds);
        clock.dataset.seconds = String(remainingSeconds);
        clock.classList.toggle('is-warning', remainingSeconds <= 600 && remainingSeconds > 0);
        clock.classList.toggle('is-expired', remainingSeconds === 0);
        clock.setAttribute('aria-label', remainingSeconds > 0
          ? 'Còn ' + formatMinutes(remainingSeconds) + ' trên ' + totalMinutes + ' phút làm bài Reading'
          : 'Đã hết ' + totalMinutes + ' phút làm bài Reading; hệ thống đang tự nộp bài');
      }
      if (remainingMs === 0) submitExpiredReading(now);
    }

    function startTimer() {
      if (readingForm.form.hidden || intervalId) return;
      const attemptToken = readAttemptToken();
      if (attemptToken && uiState.readingTimer.attemptToken !== attemptToken) {
        uiState.readingTimer.deadline = 0;
        uiState.readingTimer.attemptToken = attemptToken;
      }
      const deadline = Date.parse(readTimerSession().readingDeadlineAt || '');
      if (Number.isFinite(deadline)) uiState.readingTimer.deadline = deadline;
      if (!uiState.readingTimer.deadline) return;
      renderTimer();
      intervalId = window.setInterval(renderTimer, 1000);
    }

    const visibilityObserver = new MutationObserver(() => {
      if (readingForm.form.hidden) stopTimer();
      else startTimer();
    });
    visibilityObserver.observe(readingForm.form, { attributes: true, attributeFilter: ['hidden'] });
    readingForm.form.addEventListener('term-test:reading-submitted', stopTimer);
    window.addEventListener('pagehide', event => {
      stopTimer();
      if(!event.persisted)visibilityObserver.disconnect();
    });
    window.addEventListener('pageshow', event => {
      if(event.persisted)startTimer();
    });
    startTimer();
  }

  // Dữ liệu vào: form Writing, attempt token đã chốt sau Reading và hạn giờ lưu trong bộ nhớ trình duyệt.
  // Việc chính: dùng deadline Writing do máy chủ cấp, cảnh báo 10 phút cuối và gọi đúng luồng nộp Writing khi hết giờ.
  // Kết quả: bản mới nhất được gửi lên database, sau đó hệ thống tự mở kết quả Listening và Reading.
  // Khi lỗi mạng: bài vẫn được giữ trên máy/database và hệ thống thử tự nộp lại mỗi 15 giây.
  function setupWritingTimer() {
    const form = document.getElementById('writingView');
    const header = form?.querySelector('.writing-exam-header');
    if (!form || !header) return;
    const totalMinutes = Number(testConfig.writing?.durationMinutes ?? contentConfig.writing?.totalMinutes ?? 30);
    const planningMinutes = Number(testConfig.writing?.planningMinutes ?? contentConfig.writing?.planningMinutes ?? 0);
    const essayMinutes = Math.max(1, totalMinutes - planningMinutes);
    const essaySeconds = essayMinutes * 60;

    const retryDelayMs = 15 * 1000;
    const clock = document.createElement('div');
    clock.className = 'cbt-reading-clock cbt-writing-clock';
    clock.setAttribute('role', 'timer');
    clock.setAttribute('aria-live', 'polite');
    clock.setAttribute('aria-label', 'Thời gian còn lại của bài Writing');
    const clockLabel = document.createElement('span');
    clockLabel.textContent = 'Còn';
    const clockValue = document.createElement('strong');
    clockValue.textContent = String(totalMinutes);
    const clockTotal = document.createElement('span');
    clockTotal.textContent = '/ ' + totalMinutes + ' phút';
    clock.append(clockLabel, clockValue, clockTotal);
    const phase = document.createElement('span');
    phase.className = 'cbt-writing-phase';
    phase.textContent = planningMinutes > 0 ? 'Lập dàn ý · còn ' + planningMinutes + ' phút' : 'Viết bài · còn ' + totalMinutes + ' phút';
    phase.setAttribute('role', 'status');
    header.insertBefore(clock, document.getElementById('submitWriting'));
    // Không hiển thị nhãn lập dàn ý; giữ nguyên đồng hồ tổng và hạn giờ.

    const autoSubmitButton = makeButton('cbt-writing-auto-submit', 'Tự nộp bài Writing');
    autoSubmitButton.type = 'submit';
    autoSubmitButton.hidden = true;
    autoSubmitButton.dataset.autoSubmit = 'true';
    autoSubmitButton.tabIndex = -1;
    form.append(autoSubmitButton);

    let intervalId = 0;
    let lastRenderedSecond = null;
    let lastAutoSubmitAttempt = -Infinity;
    let essayPhaseAnnounced = false;

    function readAttemptToken() { return String(readTimerSession().attemptToken || ''); }

    function stopTimer() {
      if (intervalId) window.clearInterval(intervalId);
      intervalId = 0;
    }

    function submitExpiredWriting(now) {
      if (window.SUBSTITUTE_STATE?.blocked || form.hidden || form.dataset.writingSubmitting === 'true') return;
      if (now - lastAutoSubmitAttempt < retryDelayMs) return;
      lastAutoSubmitAttempt = now;
      form.dataset.writingTimeExpired = 'true';
      if(!window.SUBSTITUTE_STATE?.blocked)form.requestSubmit(autoSubmitButton);
    }

    function renderTimer() {
      if(window.SUBSTITUTE_STATE?.blocked){stopTimer();return;}
      if (window.SUBSTITUTE_STATE?.blocked || form.hidden || !uiState.writingTimer.deadline) return;
      const now = performance.now();
      const remainingMs = Math.max(0, uiState.writingTimer.deadline - (window.IZONE_EXAM_CLOCK?.now() ?? Date.now()));
      if (!Number.isFinite(remainingMs)) return;
      const remainingSeconds = Math.ceil(remainingMs / 1000);
      if (remainingSeconds !== lastRenderedSecond) {
        lastRenderedSecond = remainingSeconds;
        clockValue.textContent = formatMinutes(remainingSeconds);
        clock.dataset.seconds = String(remainingSeconds);
        clock.classList.toggle('is-warning', remainingSeconds <= 600 && remainingSeconds > 0);
        clock.classList.toggle('is-expired', remainingSeconds === 0);
        clock.setAttribute('aria-label', remainingSeconds > 0
          ? 'Còn ' + formatMinutes(remainingSeconds) + ' trên ' + totalMinutes + ' phút làm bài Writing'
          : 'Đã hết ' + totalMinutes + ' phút làm bài Writing; hệ thống đang tự nộp bài');
        const planningPhase = remainingSeconds > essaySeconds;
        phase.textContent = planningPhase
          ? 'Lập dàn ý · còn ' + formatMinutes(remainingSeconds - essaySeconds) + ' phút'
          : 'Viết bài · còn ' + formatMinutes(remainingSeconds) + ' phút';
        phase.classList.toggle('is-essay', !planningPhase);
        if (!planningPhase && !essayPhaseAnnounced && remainingSeconds > 0) {
          essayPhaseAnnounced = true;
          phase.setAttribute('aria-live', 'polite');
        }
      }
      if (remainingMs === 0) submitExpiredWriting(now);
    }

    function startTimer() {
      if (form.hidden || intervalId) return;
      const attemptToken = readAttemptToken();
      if (!attemptToken) return;
      if (uiState.writingTimer.attemptToken !== attemptToken) {
        uiState.writingTimer.deadline = 0;
        uiState.writingTimer.attemptToken = attemptToken;
      }
      const deadline = Date.parse(readTimerSession().writingDeadlineAt || '');
      if (Number.isFinite(deadline)) uiState.writingTimer.deadline = deadline;
      if (!uiState.writingTimer.deadline) return;
      renderTimer();
      intervalId = window.setInterval(renderTimer, 1000);
    }

    const visibilityObserver = new MutationObserver(() => {
      if (form.hidden) stopTimer();
      else startTimer();
    });
    visibilityObserver.observe(form, { attributes: true, attributeFilter: ['hidden'] });
    form.addEventListener('term-test:writing-submitted', stopTimer);
    window.addEventListener('pagehide', event => {
      stopTimer();
      if(!event.persisted)visibilityObserver.disconnect();
    });
    window.addEventListener('pageshow', event => {
      if(event.persisted)startTimer();
    });
    startTimer();
  }

  let listeningForm;
  window.SUBSTITUTE_CBT_VIEW = {
    mountListening() {
      document.body.classList.add('cbt-mode', 'cbt-semantic-mode', 'substitute-listening-flow');
      const title = document.querySelector('.topbar h1');
      if (title) title.textContent = testConfig.title;
      const label = document.querySelector('#loadingView strong');
      if (label) label.textContent = 'Đang chuẩn bị đề thi HTML...';
      const instructions = document.getElementById('listeningInstructions');
      if (instructions) replaceInstructions(instructions, contentConfig.listening.instructions);
      listeningForm = enhanceForm('listening');
      if (!listeningForm) throw new Error('Chưa chuẩn bị được vùng đề Listening.');
    },
    attach() {
      compactIdentityPanel();
      const instructions = document.getElementById('readingInstructions');
      if (instructions) replaceInstructions(instructions, contentConfig.reading.instructions);
      const readingForm = enhanceForm('reading');
      if (!isDemo) {
        if (!window.TERM_TEST_BOOTSTRAP?.skipListeningAudio) {
          setupBufferedAudio(listeningForm);
          setupListeningTimer(listeningForm);
        }
        setupReadingTimer(readingForm);
        setupWritingTimer();
      }
      window.addEventListener('pagehide', saveUiState);
    }
  };
}());
