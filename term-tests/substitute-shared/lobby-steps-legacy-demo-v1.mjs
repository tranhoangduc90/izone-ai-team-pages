const body = document.body;
const profile = body.dataset.substituteLobby;
const labels = { reading: 'Reading', writing: 'Writing', listening: 'Listening', full: 'Toàn bài' };
const withAudio = profile === 'listening' || profile === 'full';
const byId = (...ids) => ids.map(id => document.getElementById(id)).find(Boolean);

function element(tag, label, className) {
  const node = document.createElement(tag);
  if (label) node.textContent = label;
  if (className) node.className = className;
  return node;
}

function button(label, action, primary = false) {
  const node = element('button', label, primary ? 'sl-primary' : 'sl-secondary');
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function setText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

function mount(lobby) {
  const classes = byId('class', 'bootstrapClass');
  const students = byId('student', 'bootstrapStudent');
  const start = byId('start', 'bootstrapStart');
  const oldHeader = lobby.querySelector('.cbt-lobby-header');
  if (!classes || !students || !start || !oldHeader) return;

  const identity = classes.closest('.cbt-bootstrap-identity');
  const nativePrepare = byId('prepare', 'bootstrapPrepare', 'bootstrapConfirmStudent');
  const preview = byId('preview', 'bootstrapPreview');
  const previewPanel = byId('preview-step', 'bootstrapPreviewStep');
  const download = byId('download-step', 'bootstrapDownloadStep');
  const nativeReady = byId('start-step', 'bootstrapStartStep');
  const heard = byId('heard', 'bootstrapHeard');
  const hearingChoice = index => nativeReady?.querySelector('[data-audio-hearing-confirmation]')?.querySelectorAll('button')[index];
  const nativeStatus = byId('prepare-status', 'bootstrapDownloadStatus');
  const order = profile === 'full' ? byId('bootstrapOrderLabel') : null;
  const fullStartStatus = profile === 'full' ? byId('bootstrapStartStatus') : null;
  const sitting = document.querySelector('[data-substitute-sitting]');
  if (!identity || !nativeReady || (withAudio && (!preview || !previewPanel))) return;

  const nextLabel = profile === 'full' ? 'Bắt đầu thi' : `Bắt đầu thi ${labels[profile]}`;
  const title = element('h2', `${labels[profile]} · Substitute Test ${body.dataset.substituteLobbyTest} · Khóa ${body.dataset.substituteLobbyCourse}`, 'sl-title');
  title.id = 'substitute-lobby-title';
  const steps = element('ol', '', 'sl-steps');
  steps.setAttribute('aria-label', 'Các bước vào thi');
  const stepLabels = withAudio ? ['Xác nhận thông tin', 'Kiểm tra âm thanh', 'Bắt đầu thi'] : ['Xác nhận thông tin', 'Sẵn sàng vào thi'];
  const markers = stepLabels.map((label, index) => element('li', `${index + 1}  ${label}`));
  steps.append(...markers);

  const identityHeading = element('h3', 'Chọn lớp và họ tên', 'sl-heading');
  identity.prepend(identityHeading);
  const helper = element('p', 'Không thấy tên? Kiểm tra lại lớp rồi liên hệ giảng viên nếu tên vẫn chưa hiện.', 'sl-muted');
  identity.append(helper);
  const identityActions = element('div', '', 'sl-actions');
  const confirmationLabel = withAudio ? 'Xác nhận tên và chuẩn bị âm thanh' : 'Xác nhận thông tin và chuẩn bị bài';
  const confirm = button(confirmationLabel, () => {
    if (confirmationRequested || confirm.disabled || isClosed() || isUnavailable()) return;
    confirmationRequested = true;
    if (nativePrepare && !nativePrepare.disabled) nativePrepare.click();
    else if (profile === 'full') students.dispatchEvent(new Event('substitute-lobby-confirm'));
    requestPaint();
  }, true);
  confirm.dataset.slAction = 'confirm';
  const identityNote = element('p', '', 'sl-muted');
  identityNote.setAttribute('role', 'status');
  identityActions.append(confirm, identityNote);
  identity.append(identityActions);
  if (nativePrepare) nativePrepare.dataset.slOriginalConfirm = '';

  const ready = element('section', '', 'sl-panel sl-ready');
  const readyHeading = element('h3', 'Bạn đã sẵn sàng vào thi', 'sl-heading');
  readyHeading.tabIndex = -1;
  const candidate = element('dl', '', 'sl-candidate');
  const shownClass = element('dd');
  const shownName = element('dd');
  candidate.append(element('dt', 'Lớp'), shownClass, element('dt', 'Họ và tên'), shownName);
  const facts = element('p', '', 'sl-facts');
  const instructions = element('p', '', 'sl-muted');
  const readyActions = element('div', '', 'sl-actions');
  const startProxy = button(nextLabel, () => {
    if (start.disabled || ((isClosed() || isUnavailable()) && !canResume()) ||
        (withAudio && !confirmedAudio && !canResume())) return;
    startProxy.disabled = true;
    start.click();
    requestPaint();
  }, true);
  startProxy.dataset.slAction = 'start';
  readyActions.append(startProxy, button(withAudio ? 'Kiểm tra lại âm thanh' : 'Sửa lớp hoặc họ tên', () => {
    if (withAudio) setStage('audio');
    else editIdentity();
  }));
  ready.append(readyHeading, candidate, facts, instructions);
  if (order) ready.append(order);
  ready.append(readyActions);

  const notice = element('section', '', 'sl-panel sl-notice');
  const noticeTitle = element('h3', '', 'sl-heading');
  const noticeText = element('p', '', 'sl-muted');
  const noticeHelp = element('p', '', 'sl-muted');
  const retryStatus = button('Thử lại', () => sitting?.dispatchEvent(new Event('substitute-lobby-recheck')));
  notice.append(noticeTitle, noticeText, noticeHelp, retryStatus);

  let stage = 'identity';
  let confirmedAudio = false;
  let checkingAudio = false;
  let audioAccepted = false;
  let confirmationRequested = false;
  let automaticPreparationStarted = false;
  let audioStatus, previewStatus;
  const greeting=identity.querySelector('.cbt-bootstrap-identity-note');
  if(greeting?.textContent.includes('Chọn lớp'))greeting.hidden=true;
  const initialHelp=[...identity.querySelectorAll('p, small')].find(node=>
    node!==helper && node.textContent.trim().startsWith('Chọn lớp và đúng họ tên'));
  if(initialHelp)initialHelp.hidden=true;
  let frame = 0;
  let audioProgress, seconds, acceptAudio;
  function editIdentity() {
    confirmationRequested = automaticPreparationStarted = false;
    confirmedAudio = false;
    audioAccepted = false;
    const change = byId('lobby-change-person', 'bootstrapChangeStudent');
    if ((classes.disabled || students.disabled) && change && !change.hidden && !change.disabled) {
      change.click();
      return;
    }
    if ((classes.disabled || students.disabled) && document.getElementById('legacy-change-person')) {
      document.getElementById('legacy-change-person').click();
      return;
    }
    setStage('identity');
    (classes.disabled ? students : classes).focus();
  }

  function setStage(value) {
    stage = value;
    paint();
    if (value === 'ready') readyHeading.focus();
    if (value === 'audio') preview?.focus();
  }

  function isClosed() {
    const value = sitting?.dataset.sittingState;
    return value && !['open', 'unmanaged', 'unavailable'].includes(value);
  }
  function isUnavailable() { return sitting?.dataset.sittingState === 'unavailable'; }
  function canResume() { return start.hasAttribute('data-sl-resume'); }

  function preparedForPreview() {
    return preview && !preview.disabled && !preview.hidden;
  }

  function paint() {
    frame = 0;
    if (lobby.hidden || !lobby.isConnected) return;
    const closed = isClosed();
    const unavailable = isUnavailable();
    const preparation = identity.querySelector('.assignment-entry button');
    if(preparation)preparation.toggleAttribute('data-sl-manual-retry',
      preparation.textContent.trim()==='Thử chuẩn bị lại');
    if (confirmationRequested && !automaticPreparationStarted && !closed && !unavailable &&
        preparation && !preparation.disabled && preparation.textContent.trim() === 'Chuẩn bị bài') {
      automaticPreparationStarted = true;
      preparation.click();
    }
    if (stage==='identity' && confirmationRequested && !closed && !unavailable) {
      if (withAudio && preparedForPreview()) {
        stage='audio';
        requestAnimationFrame(()=>preview.focus());
      } else if (!withAudio && !start.disabled) {
        stage='ready';
        requestAnimationFrame(()=>readyHeading.focus());
      }
    }
    const resuming = canResume();
    const current = resuming ? 'ready' : closed || unavailable ? 'notice' : stage;
    if (lobby.dataset.slScreen !== current) {
      lobby.dataset.slScreen = current;
      if(closed)for(const id of ['alias-preview-audio','skill-preview-audio','substitute-full-preview'])byId(id)?.pause();
    }
    lobby.toggleAttribute('data-sl-preparing', confirmationRequested && current==='identity');
    const active = current === 'identity' ? 0 : current === 'audio' ? 1 : markers.length - 1;
    markers.forEach((marker, index) => {
      if (index === active) marker.setAttribute('aria-current', 'step');
      else marker.removeAttribute('aria-current');
    });
    setText(confirm,confirmationLabel);
    confirm.disabled = confirmationRequested || (nativePrepare ? nativePrepare.disabled : !students.value || students.disabled);
    confirm.hidden = confirmationRequested;
    setText(identityNote,!classes.value?'Hãy chọn lớp trước.':!students.value?'Hãy chọn họ và tên của bạn.':
      confirmationRequested ? (nativeStatus?.textContent.trim() || 'Đang chuẩn bị bài…') : '');
    setText(shownClass, classes.selectedOptions[0]?.textContent.trim() || classes.value);
    setText(shownName, students.selectedOptions[0]?.textContent.trim() || '');
    startProxy.disabled = start.disabled || (withAudio && !confirmedAudio && !resuming);
    setText(readyHeading, resuming ? 'Bài thi đang làm' : 'Bạn đã sẵn sàng vào thi');
    if (profile === 'full' || resuming) {
      setText(startProxy, (start.querySelector('br') ? start.lastChild.textContent : start.textContent).trim() || nextLabel);
    }
    if (fullStartStatus) setText(facts, fullStartStatus.textContent.trim());
    if (!withAudio) {
      const details = nativeStatus?.textContent.trim();
      if (details?.startsWith('Đã sẵn sàng · ') && !facts.hasAttribute('data-sl-static')) setText(facts, details.slice('Đã sẵn sàng · '.length));
    }

    if (withAudio) {
      const nativeQualified = !start.disabled || Boolean(hearingChoice(0)) || (heard?.checked === true && preparedForPreview());
      if (checkingAudio && nativeQualified) audioAccepted = true;
      acceptAudio.disabled = !audioAccepted || !nativeQualified;
      if (audioStatus) {
        const detail=previewStatus?.textContent.trim();
        const qualified=audioAccepted && nativeQualified;
        setText(audioStatus,qualified?'Nếu nghe rõ, bấm “Tôi đã nghe rõ”.':
          checkingAudio && detail && !detail.includes('Đang')?detail:
          checkingAudio?'Đang nghe thử…':'Bấm nút nghe thử để bắt đầu.');
      }
      if (audioAccepted && audioProgress.value < 10) {
        audioProgress.value = 10;
        setText(seconds, '10 / 10 giây');
      }
    }
    setText(noticeTitle, closed ? 'Ca thi đã đóng' : 'Chưa kiểm tra được trạng thái ca thi');
    setText(noticeText, closed ? 'Hiện ca thi không nhận lượt mới.' : 'Hãy thử lại để kiểm tra trạng thái ca thi.');
    const opens = sitting?.dataset.sittingOpensAt;
    const opening = opens ? new Date(opens) : null;
    setText(noticeHelp, closed && opening && Number.isFinite(opening.getTime())
      ? `Ca thi mở lúc ${new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(opening)}.`
      : closed ? 'Nếu bạn chưa biết giờ thi, hãy liên hệ giảng viên để kiểm tra lịch.' : '');
    retryStatus.hidden = !unavailable;

  }

  if (withAudio) {
    const audioHeading = previewPanel.querySelector('h3');
    if (audioHeading) setText(audioHeading, 'Kiểm tra âm thanh');
    if (profile === 'full' && audioHeading?.nextElementSibling?.matches('p')) {
      setText(audioHeading.nextElementSibling, 'Nghe ít nhất 10 giây. Âm lượng này được giữ cho bài thi chính.');
    }
    const statusRow = element('div', '', 'sl-audio-progress');
    audioProgress = element('progress');
    audioProgress.max = 10;
    audioProgress.value = 0;
    audioProgress.setAttribute('aria-label', 'Tiến độ nghe thử');
    seconds = element('span', '0 / 10 giây');
    statusRow.append(audioProgress, seconds);
    if (profile === 'listening' && preview.textContent.trim() === 'Nghe thử') setText(preview, 'Nghe thử 10 giây');
    preview.dataset.slPreview='';
    const playback = preview.closest('.cbt-lobby-preview-controls') || preview.parentElement;
    playback.after(statusRow);
    const actions = element('div', '', 'sl-actions');
    acceptAudio = button('Tôi đã nghe rõ', () => {
      if (acceptAudio.disabled) return;
      const nativeYes = hearingChoice(0);
      nativeYes?.click();
      if (nativeYes?.isConnected) return;
      confirmedAudio = true;
      setStage('ready');
    }, true);
    acceptAudio.disabled = true;
    acceptAudio.dataset.slAction = 'accept-audio';
    const help = element('p', 'Kiểm tra loa hoặc tai nghe, chỉnh âm lượng rồi bấm nghe lại.', 'sl-muted');
    help.hidden = true;
    const noSound = button('Tôi chưa nghe rõ', () => {
      hearingChoice(1)?.click();
      confirmedAudio = checkingAudio = audioAccepted = false;
      help.hidden = false;
      requestPaint();
    });
    const edit = button('Sửa lớp hoặc họ tên', editIdentity);
    edit.className='sl-edit';
    actions.classList.add('sl-audio-actions');
    actions.append(acceptAudio, noSound, edit);
    audioStatus=element('p','Bấm nút nghe thử để bắt đầu.','sl-muted');
    audioStatus.setAttribute('role','status');
    previewStatus=byId('preview-status','bootstrapPreviewStatus');
    if(previewStatus)previewStatus.dataset.slOriginalPreviewStatus='';
    previewPanel.append(audioStatus, actions, help);
    preview.addEventListener('click', () => {
      confirmedAudio = false;
      checkingAudio = true;
      audioAccepted = false;
      help.hidden = true;
      audioProgress.value = 0;
      setText(seconds, '0 / 10 giây');
      requestPaint();
    }, true);
    document.addEventListener('timeupdate', event => {
      if (stage !== 'audio' || !checkingAudio || lobby.hidden || !['alias-preview-audio', 'skill-preview-audio', 'substitute-full-preview'].includes(event.target.id)) return;
      const position = Math.min(10, Math.floor(event.target.currentTime));
      audioProgress.value = position;
      setText(seconds, `${position} / 10 giây`);
    }, true);
    if (profile === 'listening') setText(facts, 'Âm thanh phát một lượt. Sau khi nghe xong, bạn có 5 phút để rà đáp án.');
  } else {
    const initial = oldHeader.querySelector('p')?.textContent || '';
    const readingFacts = initial.match(/\d+ passages\s*·\s*\d+ câu\s*·\s*\d+ phút/);
    if (readingFacts) {
      facts.dataset.slStatic = '';
      setText(facts, readingFacts[0].replace('passages', 'bài đọc'));
    }
    setText(instructions, profile === 'reading'
      ? 'Dùng thanh số câu để chuyển câu hoặc quay lại câu chưa trả lời trước khi nộp.'
      : 'Đọc kỹ yêu cầu của đề. Kiểm tra phần bài viết trước khi nộp.');
  }

  function requestPaint() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  for (const [key, node] of [['identity', identity], ['download', download], ['audio', previewPanel], ['native-ready', nativeReady], ['ready', ready], ['notice', notice]]) {
    if (!node) continue;
    node.dataset.slPanel = key;
  }
  oldHeader.dataset.slOldHeader = '';
  lobby.prepend(title, steps);
  lobby.append(ready, notice);
  lobby.setAttribute('aria-labelledby', title.id);
  lobby.dataset.slMounted = '';

  function selectionChanged() {
    if (stage !== 'identity') stage = 'identity';
    confirmedAudio = checkingAudio = audioAccepted = false;
    confirmationRequested = automaticPreparationStarted = false;
    requestPaint();
  }
  document.addEventListener('click', event => {
    if (!lobby.isConnected || body.dataset.legacyDemo !== 'true' || classes.value !== 'DEMO' ||
        stage !== 'identity' || isClosed() || isUnavailable() ||
        !(event.target instanceof Element) ||
        !event.target.closest('#confirm-identity[open] #confirm-yes')) return;
    confirmationRequested = true;
    requestPaint();
  }, true);
  classes.addEventListener('change', selectionChanged);
  students.addEventListener('change', selectionChanged);
  const changes = new MutationObserver(records => {
    if (records.some(record => [start, preview, nativePrepare, nativeStatus, fullStartStatus, previewStatus, students, classes, lobby, sitting].includes(record.target) || nativeReady.contains(record.target) || identity.contains(record.target))) requestPaint();
  });
  changes.observe(lobby, { childList: true, attributes: true, subtree: true, attributeFilter: ['hidden', 'disabled', 'data-sl-resume'] });
  if (sitting) changes.observe(sitting, { attributes: true, attributeFilter: ['data-sitting-state', 'data-sitting-opens-at'] });
  paint();
}

if (Object.hasOwn(labels, profile)) {
  const finder = new MutationObserver(() => {
    const lobby = document.querySelector('#lobby, #app .cbt-bootstrap-card');
    if (!lobby || lobby.hasAttribute('data-sl-mounted')) return;
    mount(lobby);
  });
  finder.observe(document.body, { childList: true, subtree: true });
  const lobby = document.querySelector('#lobby, #app .cbt-bootstrap-card');
  if (lobby) mount(lobby);
}
