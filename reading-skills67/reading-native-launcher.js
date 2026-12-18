(() => {
  'use strict';
  let flush = null;
  async function mount(loaded) {
    const access = window.Reading67Access;
    if (loaded.teacher || window.ReadingServerClient?.state?.error ||
        !access?.person || new URL(location.href).searchParams.get('readingUi') === 'classic') return false;
    if (loaded.content?.type === 'green-roofs' &&
        loaded.draft?.body?.annotations?.some(item => !/^green-roofs-(?:paragraph-[A-E]|question-q10-11|question-q12-13)$/.test(item.rootKey || ''))) return false;
    let gate;
    try { gate = await access.request('/learner-v2/availability', { cache: 'no-store' }); }
    catch { return false; }
    if (gate.protocol !== 7 || gate.allowed !== true || gate.code !== loaded.content?.code || gate.version !== loaded.content?.version) return false;
    const app = document.querySelector('#app');
    if (!app) return false;
    window.ReadingNativeUi.loaded = loaded;
    flush = window.ReadingServerClient.flush;
    const notice = document.createElement('p');
    notice.setAttribute('role', 'status');
    notice.hidden = true;
    const frame = document.createElement('iframe');
    frame.src = new URL('./next/index.html?v=issue1223', location.href).href;
    frame.title = loaded.content.title;
    frame.style.cssText = 'display:block;width:100%;height:100%;border:0';
    const toolbar = document.createElement('div');
    toolbar.style.cssText = 'position:absolute;top:0;left:50%;transform:translateX(-50%);max-width:96%;z-index:9;background:white;color:#153355;font-size:14px;border-radius:6px';
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    notice.style.margin = '0';
    toolbar.append(status, notice);
    toolbar.style.alignItems = 'center';
    window.ReadingNativeUi.gradeStatus = async (attempt, reconnecting) => {
      if (attempt.recovery) status.textContent = 'Đã phục hồi lượt chấm. Bản nộp được giữ nguyên.';
      else if (!['queued','processing'].includes(attempt.outcome)) status.textContent = '';
      else {
        const module = await import('../shared/grading-status.mjs?v=1').catch(() => null);
        if (module && ['queued','processing'].includes(attempt.outcome)) {
          const view = module.gradingStatus({...attempt, status:attempt.outcome}, {reading:true, reconnecting});
          module.renderGradingStatus(status, {...view, busy:false});
        }
      }
    };
    function sync({detail: state}) {
      const hw = state.homework;
      notice.textContent = state.accessRevoked ? 'Quyền truy cập đã thay đổi. Hãy vào lại lớp.'
        : state.conflict ? 'Nháp trên máy chủ đã đổi. Hãy giữ tab này để đối chiếu trước khi tải lại.'
        : state.error ? 'Chưa lưu được bài. Kiểm tra kết nối hoặc dung lượng thiết bị.'
        : state.status !== 'saved' ? 'Đang lưu nháp…'
        : state.unscopedBackup ? 'Thiết bị có nháp cũ chưa xác định được lớp. Hãy nhờ giáo viên đối chiếu trước khi làm tiếp.'
        : hw?.syncErrorCode === 'DOC_WRITE_UNAVAILABLE' ? 'Bài đã lưu. Homework Docs đang chờ quyền ghi và sẽ tự thử lại.'
        : hw?.jobs?.some(job => job.errorCode === 'HOMEWORK_NOT_FOUND') ? 'Đã lưu bài. Đang chờ giao Homework cá nhân.'
        : hw?.status === 'verified' && hw.cta === 'verified' ? 'Đã cập nhật trạng thái và link vào Homework.'
        : hw?.status === 'blocked' || hw?.status === 'unavailable' || hw?.jobs?.some(job => job.status === 'blocked')
          ? 'Bài đã lưu. Chưa đồng bộ được Homework, cần giảng viên kiểm tra.'
        : hw && hw.status !== 'not_started' ? 'Đã lưu nháp. Đang chờ đồng bộ Homework.' : '';
      notice.hidden = !notice.textContent;
      if (state.accessRevoked) frame.inert = true;
    }
    window.addEventListener('reading67:server-state', sync);
    sync({detail: window.ReadingServerClient.state});
    if (loaded.restored) flush().catch(() => {});
    document.querySelector('.app-header')?.setAttribute('hidden', '');
    document.documentElement.style.overflow = 'hidden';
    app.style.cssText = 'position:fixed;inset:0;display:block;width:100%;height:100dvh;max-width:none;max-height:none;min-height:0;margin:0;padding:0;overflow:hidden';
    app.replaceChildren(toolbar, frame);
    app.setAttribute('aria-busy', 'false');
    return true;
  }
  window.ReadingNativeUi = { mount, setFlush(callback) { flush = callback; } };
})();
