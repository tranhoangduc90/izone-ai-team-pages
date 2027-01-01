(function () {
  'use strict';

  const el = (tag, className, content) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = String(content);
    return node;
  };
  const button = (label, action, primary = false) => {
    const node = el('button', primary ? 'recovery-primary' : '', label);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  };
  const append = (parent, ...nodes) => { nodes.forEach(node => parent.append(node)); return parent; };
  function comparison(change) {
    const block = el('div', 'recovery-change');
    append(block, el('strong', '', change.label==='Chuỗi sau khi ghép'?'Chuỗi lập luận':change.label),
      el('p', '', `Trước: ${change.before || 'Trống'}`),
      el('p', '', `Sau: ${change.after || 'Trống'}`));
    return block;
  }
  const date = value => {
    if (!value) return 'Chưa rõ thời điểm';
    const parsed = new Date(value);
    return Number.isNaN(parsed.valueOf()) ? 'Chưa rõ thời điểm' : parsed.toLocaleString('vi-VN');
  };
  const statusName = { draft: 'Bản nháp', sent: 'Đã nộp', returned: 'Đã trả bài' };

  window.Recovery = {
    open({ role, api, L, who, identity }) {
      const shell = el('dialog', 'recovery-shell');
      shell.setAttribute('aria-label', 'Lịch sử và phục hồi bài làm');
      const state = { role, api, history: null, diff: null, version: null, choices: new Map(), preview: null, busy: false };
      const message = el('p', 'recovery-message');
      message.setAttribute('role', 'status');
      const body = el('div', 'recovery-body');
      let applied=false; const title = role === 'operator' ? 'Phục hồi bài làm' : 'Lịch sử bài làm';
      const header = el('header', 'recovery-head');
      const heading = el('div');
      append(heading, el('small', 'recovery-eyebrow', 'Writing Homework · Fast Food'), el('h1', '', title), el('p', 'recovery-identity', identity ? identity+' · Lesson '+L : `Lesson ${L} · ${who}`));
      append(header, heading, button(role === 'operator' ? '← Danh sách bài' : 'Đóng', () => {
        if (state.busy) return;
        if (role === 'operator') location.href = '/';
        else shell.close();
      }));
      append(shell, header, message, body);
      document.body.append(shell);
      shell.addEventListener('close', () => {shell.remove();if(applied&&role==='student')location.reload()});
      shell.addEventListener('cancel', event => { if (state.busy || role === 'operator') event.preventDefault(); });
      shell.showModal();

      function say(text, kind = '') { message.textContent = text; message.dataset.kind = kind; }
      async function call(payload, onSuccess) {
        if (state.busy) return;
        state.busy = true;
        shell.setAttribute('aria-busy', 'true');
        say('Đang kiểm tra bản mới nhất…');
        try { await onSuccess(await api(payload)); }
        catch (error) { say(error && error.message ? error.message : 'Không thể hoàn tất. Tải lại lịch sử rồi thử tiếp.', 'error'); }
        finally { state.busy = false; shell.removeAttribute('aria-busy'); }
      }
      function headingFor(text) { return el('h2', '', text); }
      function note(text) { return el('p', 'recovery-note', text); }
      function panel(text) { const node = el('section', 'recovery-panel'); node.append(headingFor(text)); return node; }
      function render() {
        body.replaceChildren();
        if (!state.history) { body.append(note('Đang tải lịch sử…')); return; }
        const history = state.history;
        const intro = panel(role==='student'?'Bài làm của bạn':'Bài làm của học viên');
        append(intro, note(`${statusName[history.status] || 'Trạng thái chưa rõ'} · ${identity ? identity+' · Lesson '+L : `Lesson ${L} · ${who}`}`));
        if (role === 'student') intro.append(note(history.status === 'draft'
          ? 'Chọn đúng phần muốn lấy lại. Phần mới bạn đã viết được giữ nguyên.'
          : 'Bài đã nộp hoặc đã trả không thể tự phục hồi. Báo sự cố để giảng viên xem.'));
        if (role === 'teacher') intro.append(note(history.versions.length
          ? 'Bạn có thể xem khác biệt và báo sự cố. Người vận hành xử lý phục hồi.'
          : 'Chưa có bản nộp. Lịch sử dành cho giảng viên sẽ hiện sau khi học viên nộp bài.'));
        if (role === 'operator' && history.status !== 'draft') intro.append(note('Bản phục hồi chỉ dành cho người vận hành. Xem phần đã thay đổi ở Lần phục hồi gần đây. Bài học viên đã nộp hoặc đã nhận lại được giữ nguyên.'));
        body.append(intro);

        if(role==='teacher' && !history.versions.length)return;
        const columns = el('div', 'recovery-columns');
        const versions = panel('Các bản đã lưu');
        const list = el('ol', 'recovery-list');
        for (const [ix,version] of (history.versions || []).entries()) {
          const item = el('li');
          const chosen = version.id === state.version;
          const pick = button(`Bản ${history.versions.length-ix} · ${version.label || 'Bản lưu'}${ix===0?' · Mới nhất':''} · ${date(version.time)}`, () => loadDiff(version.id));
          pick.setAttribute('aria-current', chosen ? 'true' : 'false');
          item.append(pick); list.append(item);
        }
        if (!list.children.length) versions.append(note('Chưa có bản lưu để đối chiếu.'));
        else versions.append(list);
        columns.append(versions);

        const details = panel(state.diff ? 'So sánh từng phần' : 'Chọn bản để xem');
        if (state.diff) renderDiff(details);
        else details.append(note('Chọn một bản trong danh sách. Nội dung hiện tại sẽ được giữ nếu bạn không chọn phần đó.'));
        columns.append(details);
        body.append(columns);

        if (history.actions && history.actions.length) {
          const actions = panel('Lần phục hồi gần đây');
          for (const action of history.actions) {
            const row = el('div', 'recovery-action');
            append(row, el('strong', '', action.label || 'Đã phục hồi'), note(`${date(action.time)}${action.reason ? ` · ${action.reason}` : ''}`));
            if (role==='operator' && action.changes?.length) {
              const detail=el('details');detail.append(el('summary','','Xem phần đã thay đổi'))
              for(const c of action.changes)detail.append(comparison(c))
              row.append(detail)
            }
            if (role !== 'teacher' && action.canUndo) row.append(button('Xem trước hoàn tác', () => previewUndo(action.id)));
            actions.append(row);
          }
          body.append(actions);
        }
        if (history.reports && history.reports.length) {
          const reports = panel('Báo cáo đã ghi nhận');
          for (const report of history.reports) append(reports, el('p', 'recovery-action', `${date(report.time)} · ${report.note || ''}`));
          body.append(reports);
        }
        if (role !== 'operator') renderReport();
      }
      function renderDiff(target) {
        const items = state.diff.items || [];
        if (!items.length) { target.append(note('Bản này không có phần khác biệt để phục hồi.')); return; }
        target.append(note('Đối chiếu bản đã lưu với bài hiện tại. Chỉ đánh dấu phần cần lấy lại.'));
        for (const item of items) {
          const row = el('section', 'recovery-diff');
          const canSelect = role === 'operator' || (role === 'student' && state.history.status === 'draft');
          const choice = state.choices.get(item.key);
          const label = el('label', 'recovery-pick');
          const check = el('input'); check.type = 'checkbox'; check.checked = Boolean(choice); check.disabled = !canSelect;
          check.addEventListener('change', () => {
            const list=row.querySelector('select'); if(list)list.parentNode.hidden=!check.checked; if (check.checked) state.choices.set(item.key, list?{ key:item.key,position:list.value }:{ key: item.key });
            else state.choices.delete(item.key);
            state.preview = null;
            target.querySelector('.recovery-preview')?.remove();
          });
          append(label, check, el('strong', '', item.label || item.key));
          row.append(label);
          const compare = el('div', 'recovery-compare');
          for (const [caption, value] of [['Hiện tại', item.before], ['Bản muốn lấy lại', item.after]]) {
            const cell = el('div'); append(cell, el('small', '', caption), el('p', '', value || 'Trống')); compare.append(cell);
          }
          row.append(compare);
          if (canSelect && item.positions && item.positions.length) {
            const posLabel = el('label', 'recovery-position', 'Đặt vào vị trí');
            const select = el('select');
            for (const position of item.positions) {
              const option = el('option', '', position.label); option.value = position.value; select.append(option);
            }
            select.value = choice?.position ?? item.positions.at(-1).value; posLabel.hidden=!check.checked;
            if(check.checked)state.choices.set(item.key, { key: item.key, position: select.value });
            select.addEventListener('change', () => { state.choices.set(item.key, { key: item.key, position: select.value }); state.preview = null; target.querySelector('.recovery-preview')?.remove(); });
            posLabel.append(select); row.append(posLabel);
          }
          target.append(row);
        }
        if (role === 'teacher' || (role === 'student' && state.history.status !== 'draft')) return;
        target.append(button('Xem trước phần đã chọn', previewSelection, true));
        if (state.preview) renderPreview(target);
      }
      function renderPreview(target) {
        const result = panel('Tác động trước khi lưu');
        result.classList.add('recovery-preview');
        if (state.preview.copy) result.append(note('Sẽ tạo bản phục hồi liên kết. Bài đã nộp hoặc đã trả không thay đổi.'));
        for (const change of state.preview.changes || []) {
          result.append(comparison(change));
        }
        if (state.preview.recheck && state.preview.recheck.length) result.append(note(`Cần Check lại sau khi đổi nội dung ·  ${state.preview.recheck.join(' · ')}`));
        let reason;
        if (role === 'operator') {
          const label = el('label', 'recovery-reason', 'Lý do phục hồi');
          reason = el('textarea'); reason.rows = 2; reason.placeholder = 'Ghi lý do để đối soát biên nhận';
          label.append(reason); result.append(label);
        }
        result.append(button(state.preview.undo?'Xác nhận hoàn tác':'Xác nhận phục hồi', async () => {
          if (role === 'operator' && !reason.value.trim()) { say('Cần ghi lý do trước khi phục hồi.', 'error'); reason.focus(); return; }
          await call({ op: 'restore', token: state.preview.token, reason: reason ? reason.value.trim() : '' }, async receipt => { applied=true;
            say(`${state.preview.undo?'Đã hoàn tác':'Đã phục hồi'} lúc ${date(receipt.time)}.${receipt.copy ? ' Bản đã nộp hoặc đã trả được giữ nguyên.' : ''} ${receipt.recheck && receipt.recheck.length ? `Cần Check lại sau khi đổi nội dung ·  ${receipt.recheck.join(' · ')}.` : ''}`, 'success');
            state.preview = null; state.diff = null; state.choices.clear();
            try { state.history = await api({ op: 'history' }); render(); }
            catch (_) { body.replaceChildren(note('Phục hồi đã có biên nhận. Không tải được lịch sử mới. Đóng và mở lại để đối soát.')); }
          });
        }, true));
        target.append(result);
      }
      function renderReport() {
        const section = panel('Báo sự cố');
        section.append(note('Mô tả phần thiếu hoặc sai. Gửi báo cáo không tự thay đổi bài làm.'));
        const label = el('label', '', 'Nội dung sự cố');
        const input = el('textarea'); input.rows = 3;
        label.append(input); section.append(label);
        section.append(button('Gửi báo cáo', async () => {
          const text = input.value.trim();
          if (!text) { say('Vui lòng mô tả sự cố.', 'error'); input.focus(); return; }
          await call({ op: 'report', note: text }, async () => { say('Đã ghi nhận báo cáo. Bài làm chưa thay đổi.', 'success'); input.value = ''; });
        }));
        body.append(section);
      }
      async function loadDiff(version) {
        state.version = version; state.diff = null; state.preview = null; state.choices.clear(); render();
        await call({ op: 'diff', version }, async data => { state.diff = data; render(); shell.querySelector('.recovery-diff')?.scrollIntoView({block:'nearest'}); say('Đã mở bản để đối chiếu.'); });
      }
      async function previewSelection() {
        if (!state.choices.size) { say('Chọn ít nhất một phần cần phục hồi.', 'error'); return; }
        await call({ op: 'preview', version: state.version, choices: [...state.choices.values()], rev: state.diff.rev }, async result => {
          state.preview = result; render(); shell.querySelector('.recovery-preview')?.scrollIntoView({block:'nearest'}); say('Kiểm tra phần thay đổi trước khi xác nhận.');
        });
      }
      async function previewUndo(id) {
        await call({ op: 'preview', undo: id, rev: state.history.rev }, async result => {
          state.diff = { items: [], rev: state.history.rev }; state.preview = {...result,undo:true};
          body.replaceChildren(); const section = panel('Xem trước hoàn tác'); renderPreview(section); body.append(section);
          say('Kiểm tra phần sẽ hoàn tác. Phần mới hơn phải được giữ nguyên.');
        });
      }
      render();
      call({ op: 'history' }, async result => { state.history = result; render(); say(state.history.versions.length ? 'Đã tải lịch sử. Chọn bản cần đối chiếu.' : 'Chưa có bản để đối chiếu.'); });
      return shell;
    }
  };
}());
