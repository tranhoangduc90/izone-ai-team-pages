// The host owns authentication, synchronization with ordinary edits and navigation.
// Dispose synchronously on identity changes. Refresh after saving or resuming the tab.
const mounts = new WeakMap();
const fieldName = field => 'Thân bài ' + field[4] + ' · Ý ' + field.at(-1);
const filled = value => typeof value === 'string' && value.trim().length > 0;
const same = (row, source) => row.sourceId === source.id && row.sourceVersion === source.version;

function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function button(label, action, className = 'secondary') {
  const el = node('button', label, className);
  el.type = 'button';
  el.addEventListener('click', event => {
    if (el.closest('.ff-panel:not([inert])')) action(event);
  });
  return el;
}

function message(error) {
  const code = error?.message || '';
  if (/403|401|FORBIDDEN|UNAUTHORIZED|SESSION|ACCESS/.test(code))
    return 'Hãy xác nhận lại người học để xem bài của bạn.';
  if (/OUTLINE_INCOMPLETE/.test(code))
    return 'Chọn quan điểm và bổ sung nội dung cho cả hai thân bài rồi xác nhận lại.';
  if (/LOCKED|READ_ONLY/.test(code)) return 'Bài đang khóa. Bạn có thể xem lại bài đã lưu.';
  if (/SOURCE|CONFLICT|IMPORT_CHANGED|VERSION/.test(code))
    return 'Bài đã thay đổi. Hãy đối chiếu lại trước khi tiếp tục.';
  if (/DIRTY|UNSAVED/.test(code)) return 'Chờ Handout lưu xong rồi xem lại các ý.';
  return /[À-ỹ]/u.test(code) ? code : 'Chưa kết nối được. Hãy kiểm tra mạng và đọc lại bài đã lưu.';
}

export function mountBrainstorm(root, {call, onChange, onIntro}) {
  mounts.get(root)?.();
  const card = node('section', null, 'answer-card ff-brainstorm');
  const panel = node('div', null, 'ff-panel');
  const status = node('p', 'Đang tìm ý từ Brainstorm…', 'ff-status');
  status.setAttribute('role', 'status');
  status.tabIndex = -1;
  card.append(panel, status);
  root.replaceChildren(card);
  let state, selectedId, open = false, serial = 0, writing = false, pending;
  let refreshQueued = false;
  const skipped = new Set();
  const alive = () => mounts.get(root) === dispose && card.parentNode === root;

  function dispose() {
    serial++;
    state = pending = selectedId = undefined;
    skipped.clear();
    if (mounts.get(root) !== dispose) return;
    mounts.delete(root);
    panel.replaceChildren();
    card.remove();
  }
  dispose.refresh = refresh;
  mounts.set(root, dispose);

  function report(text, focus = false) {
    status.textContent = text;
    if (focus && text) status.focus();
  }

  function accept(snapshot) {
    if (!Array.isArray(snapshot?.sources) || !snapshot.responses || !Array.isArray(snapshot.touched)
        || !Array.isArray(snapshot.imports) || !Number.isSafeInteger(snapshot.version)
        || (state?.ref && state.ref !== snapshot.ref)) throw Error('SESSION');
    state = snapshot;
    if (!state.sources.some(s => s.id === selectedId))
      selectedId = state.sources.length === 1 ? state.sources[0].id : undefined;
  }

  async function refresh(manual = false) {
    if (!alive()) return;
    if (writing) { refreshQueued = true; return; }
    const turn = ++serial;
    try {
      const result = await call({op:'read'});
      if (!alive() || turn !== serial) return;
      if (state && !pending && JSON.stringify(state) === JSON.stringify(result)) {
        if (manual === true) report('Bạn đang xem bản mới nhất.', true);
        return;
      }
      let sourceChanged = false;
      if (open && state && selectedId) {
        const before = state.sources.find(s => s.id === selectedId);
        const after = result.sources?.find(s => s.id === selectedId);
        if (!after || before?.version !== after.version) {
          sourceChanged = true;
          open = false;
          skipped.clear();
        }
      }
      const changed = open && state && result.version !== state.version;
      accept(result);
      let recoveredSource;
      let notice = sourceChanged ? 'Brainstorm đã thay đổi. Hãy xem lại các ý trước khi nhập.' :
        changed ? 'Handout đã thay đổi. Hãy kiểm tra lại các ô trước khi nhập.' :
        manual === true ? 'Đã đọc lại bài đã lưu.' : '';
      if (pending) {
        const {requestId, reason} = pending;
        if(pending.op==='import' && requestId && result.lastRequestId===requestId)
          recoveredSource=pending.sourceId;
        notice = requestId && result.lastRequestId === requestId
          ? 'Đã kiểm tra lại. Thay đổi của bạn đã được lưu.'
          : reason + ' Đã đọc lại bài đã lưu. Hãy kiểm tra các ô trước khi tiếp tục.';
        open = false;
        await onChange(result);
        if (!alive() || turn !== serial) return;
        pending = undefined;
      }
      render();
      const undo=recoveredSource && Array.from(panel.querySelectorAll('.ff-undo'))
        .find(row=>row.dataset.source===recoveredSource)?.querySelector('button');
      report(notice, manual === true && !undo);
      if(undo){
        undo.focus({preventScroll:true});
        undo.closest('.ff-undo').scrollIntoView({block:'center'});
      }
    } catch (error) {
      if (!alive() || turn !== serial) return;
      state = selectedId = undefined;
      open = false;
      panel.replaceChildren(button('Đọc lại bài đã lưu', () => refresh(true)));
      report((pending ? 'Chưa rõ thay đổi đã lưu hay chưa. ' : '') + message(error), manual === true);
    }
  }

  async function save(op, extra = {}) {
    if (!alive() || writing || pending || !state) return;
    const turn = ++serial;
    writing = true;
    panel.inert = true;
    report('Đang lưu…');
    let requestId;
    try {
      requestId = crypto.randomUUID();
      const result = await call({op, version:state.version, requestId, ...extra});
      if (!alive() || turn !== serial) return;
      accept(result);
      await onChange(result);
      if (!alive() || turn !== serial) return;
      open = false;
      skipped.clear();
      render();
      const undo = op === 'import' && panel.querySelector('.ff-undo button');
      report({
        import:'Đã nhập ý vào Handout. Bạn có thể sửa trong từng thân bài.',
        undo:'Đã hoàn tác nhập ý. Các ô bạn đã sửa vẫn được giữ nguyên.',
        confirm:'Đã xác nhận dàn ý. Bạn có thể dùng dàn ý này khi viết mở bài.'
      }[op], !undo);
      if (undo) {
        panel.inert = false;
        undo.focus({preventScroll:true});
        undo.closest('.ff-undo').scrollIntoView({block:'center'});
      }
    } catch (error) {
      if (!alive() || turn !== serial) return;
      pending = {op, sourceId:extra.sourceId, requestId, reason:message(error)};
      panel.replaceChildren();
      report('Đang kiểm tra lại bài đã lưu…');
      refreshQueued = true;
    } finally {
      writing = false;
      panel.inert = false;
      if (alive() && refreshQueued) {
        refreshQueued = false;
        await refresh(Boolean(pending));
      }
    }
  }

  function compare(source) {
    const actions = node('div', null, 'ff-actions');
    const choices = new Map();
    const targets = new Set();
    const submit = button('Nhập ý đã chọn', () => {
      if (choices.size) save('import', {sourceId:source.id, sourceVersion:source.version,
        items:Array.from(choices, ([id, field]) => ({id, field}))});
    }, 'primary');
    const count = node('span', null, 'instruction');
    function update() {
      count.textContent = choices.size ? 'Đã chọn ' + choices.size + ' ý' : 'Chưa chọn ý nào.';
      submit.disabled = !choices.size;
    }
    panel.append(node('p', 'Chỉ những ô trống bạn chưa sửa mới được chọn sẵn.', 'instruction'));
    const old = state.imports.filter(row => row.sourceId === source.id);
    for (const item of source.items) {
      const previous = old.find(row => row.id === item.id);
      const body = 'body' + item.body + '_idea';
      const field = previous?.field || [body+'1', body+'2'].find(key =>
        !targets.has(key) && !state.imports.some(row => row.field === key) &&
        !state.lockedFields?.includes(key) && !state.touched.includes(key) && state.responses[key] === '') ||
        [body+'1', body+'2'].find(key =>
        !targets.has(key) && !state.imports.some(row => row.field === key)) ||
        [body+'1',body+'2'].find(key => !targets.has(key));
      if (![1,2].includes(item.body) || !filled(item.value)) continue;
      if (field) targets.add(field);
      const value = state.responses[field];
      const blocked = !field ? 'Đã đủ hai ô. Bạn có thể sao chép ý này để tự sửa.'
        : state.lockedFields?.includes(field) ? 'Ô đang khóa.'
        : state.touched.includes(field) ? value ? 'Giữ ý bạn đã sửa.' : 'Giữ ô bạn đã xóa.'
        : previous ? 'Đã nhập từ Brainstorm.'
        : value !== '' || state.imports.some(row => row.field === field) ? 'Giữ nội dung hiện tại.' : '';
      const pair = node('div', null, 'ff-pair');
      const left = node('div');
      const right = node('div');
      const sourceText = node('p', item.value, 'ff-value');
      left.append(node('strong', 'Brainstorm · Thân bài ' + item.body), sourceText);
      if (previous && previous.value !== item.value) {
        left.append(node('span','Lúc nhập', 'instruction'), node('p', previous.value, 'ff-value'));
      }
      if (field) right.append(node('strong', fieldName(field)), node('p', value || 'Ô trống', 'ff-value'));
      if (blocked) {
        right.append(node('span', blocked, 'instruction'));
        const copy = button('Sao chép ý', async () => {
          try {
            await navigator.clipboard.writeText(item.value);
            if (panel.contains(copy)) copy.textContent = 'Đã sao chép';
          } catch {
            if (!panel.contains(copy)) return;
            const range = document.createRange();
            range.selectNodeContents(sourceText);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
            copy.textContent = 'Chọn Sao chép trên thiết bị';
          }
        }, 'text-button');
        left.append(copy);
      } else {
        const label = node('label', null, 'ff-choice');
        const input = node('input');
        input.type = 'checkbox';
        input.checked = !skipped.has(item.id);
        if (input.checked) choices.set(item.id, field);
        input.addEventListener('change', () => {
          if (input.checked) {
            choices.set(item.id, field);
            skipped.delete(item.id);
          } else {
            choices.delete(item.id);
            skipped.add(item.id);
          }
          update();
        });
        label.append(input, 'Nhập vào ' + fieldName(field));
        right.append(label);
      }
      pair.append(left, right);
      panel.append(pair);
    }
    for (const row of old.filter(r => !source.items.some(item => item.id === r.id))) {
      panel.append(node('p', fieldName(row.field) + ' · Ý này đã được bỏ khỏi Brainstorm. Handout vẫn giữ nội dung hiện tại.', 'instruction'),
        node('p', state.responses[row.field] || 'Ô trống', 'ff-value'));
    }
    if (panel.querySelector('input[type=checkbox]')) actions.append(submit, count);
    else actions.append(node('span', source.items.length ? 'Không còn ô trống phù hợp.' : 'Bạn chưa chọn ý trong bài này.'));
    update();
    actions.append(button('Giữ bản hiện tại', close));
    panel.append(actions);
  }

  function close() {
    open = false;
    skipped.clear();
    render();
    report('Đã giữ nguyên Handout. Bạn có thể viết tiếp bên dưới.', true);
  }

  function render() {
    panel.replaceChildren();
    const {sources, responses, imports, confirmed} = state;
    if (state.trial === true) panel.append(node('strong', 'GV làm thử · Bài riêng của giảng viên', 'ff-trial'));
    if (state.targetLabel) panel.append(node('strong', 'Handout nhận ý · ' + state.targetLabel));
    const changed = sources.filter(s => imports.some(row => row.sourceId === s.id && !same(row, s)));
    const actions = node('div', null, 'ff-actions');
    if (changed.length) actions.append(node('strong', 'Ý nguồn đã thay đổi', 'ff-alert'));
    if (sources.length) {
      const toggle = button(changed.length ? 'Xem khác biệt' : 'Dùng ý từ Brainstorm', () => {
        open = !open;
        render();
        report('');
        (panel.querySelector('select, input') || panel.querySelector('button'))?.focus();
      }, open || confirmed ? 'secondary' : 'primary');
      toggle.setAttribute('aria-expanded', String(open));
      actions.append(toggle);
    } else actions.append(node('span', 'Chưa có ý từ Brainstorm. Bạn vẫn có thể tự viết.'));
    actions.append(button('Tự viết', () => {
      close();
      root.closest('#workspace')?.querySelector('#field-stance')?.focus();
    }, 'text-button'));
    panel.append(actions);
    if (open && sources.length) {
      if (sources.length > 1) {
        const select = node('select');
        select.setAttribute('aria-label', 'Chọn bài Brainstorm');
        select.add(new Option('Chọn bài Brainstorm…', ''));
        sources.forEach((source, i) => select.add(new Option(source.label, String(i), false, source.id === selectedId)));
        select.addEventListener('change', () => {
          skipped.clear();
          selectedId = select.value === '' ? undefined : sources[Number(select.value)].id;
          render();
          panel.querySelector('select')?.focus();
        });
        panel.append(select);
      }
      const source = sources.find(s => s.id === selectedId);
      if (source) {
        panel.append(node('strong', 'Nguồn ý · ' + source.label));
        compare(source);
      }
      return;
    }
    const eligible = imports.filter(row => sources.some(s => s.id === row.sourceId) && !state.touched.includes(row.field) &&
      !state.lockedFields?.includes(row.field) && responses[row.field] === row.value);
    const latest = eligible.at(-1);
    if (latest) {
      const {sourceId, sourceVersion} = latest;
      const items = eligible.filter(row => row.sourceId === sourceId && row.sourceVersion === sourceVersion)
        .map(({id,field}) => ({id,field}));
      const undo = node('div', null, 'ff-undo');
      undo.dataset.source=sourceId;
      undo.append(node('span', 'Đã nhập từ ' + sources.find(s => s.id === sourceId).label, 'ff-import-source'),
        button('Hoàn tác nhập ý', () => save('undo',{sourceId,sourceVersion,items}), 'secondary'),
        node('span', 'Chỉ bỏ các ý chưa sửa · ' + items.map(i => fieldName(i.field)).join(', '), 'instruction'));
      panel.append(undo);
    }
    if (confirmed) {
      actions.append(button('Mở Viết mở bài để tham khảo →', () => onIntro(state.version)));
      panel.append(node('span','Dàn ý dùng để tham khảo. Bạn vẫn cần Check đạt trên Handout để nộp bài.', 'instruction'));
    } else if (filled(responses.stance) && [1,2].every(n =>
      ['topicSentence','idea1','idea2'].some(key => filled(responses['body'+n+'_'+key])))) {
      actions.append(button('Xác nhận dàn ý để tham khảo', () => save('confirm')));
    } else panel.append(node('span','Để xác nhận dàn ý, chọn quan điểm và viết nội dung cho cả hai thân bài.', 'instruction'));
    actions.append(button('Đọc lại bài đã lưu', () => refresh(true), 'text-button'));
  }

  void refresh();
  return dispose;
}
