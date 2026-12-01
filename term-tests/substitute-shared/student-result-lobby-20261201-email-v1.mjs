import { mountStudentResultReview } from './student-result-review-20261201-email-v1.mjs';

export function mountStudentResultLobby({ app, notice, title, testSlug, classCode, endpoint, authenticate, emailOtp, skillLobby = false }) {
  if (!app || !notice || typeof authenticate !== 'function') return null;
  const region = document.createElement('section');
  region.className = 'student-result-lobby';
  const info = document.createElement('header');
  const heading = document.createElement('h2');
  const message = document.createElement('p');
  const review = document.createElement('div');
  info.append(heading, message);
  region.append(info, review);
  const createViewer = (code, autoOpen) => mountStudentResultReview(review, {
    title, testSlug, classCode: code, endpoint, authenticate, emailOtp, autoOpen,
  });
  let viewer;
  function reset() {
    viewer?.destroy();
    viewer = null;
    review.replaceChildren();
  }
  function attachViewer() {
    if (classCode) {
      viewer = createViewer(classCode);
      return;
    }
    const show = document.createElement('button');
    show.className = 'student-result-action';
    show.type = 'button';
    show.textContent = 'Xem kết quả';
    const selectClass = document.createElement('section');
    selectClass.className = 'student-result-review';
    selectClass.hidden = true;
    const label = document.createElement('label');
    label.textContent = 'Mã lớp';
    const input = document.createElement('input');
    input.maxLength = 10;
    input.placeholder = 'Ví dụ IC2304';
    label.append(input);
    const proceed = document.createElement('button');
    proceed.type = 'button';
    proceed.className = 'student-result-action';
    proceed.textContent = 'Tiếp tục';
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    selectClass.append(label, proceed, status);
    review.append(show, selectClass);
    show.addEventListener('click', () => {
      selectClass.hidden = false;
      input.focus();
    });
    function continueWithClass() {
      const code = input.value.trim().toUpperCase();
      if (!/^IC[0-9]{3,8}$/.test(code)) {
        status.textContent = 'Nhập mã lớp ghi trong thông báo ca thi.';
        input.focus();
        return;
      }
      review.replaceChildren();
      viewer = createViewer(code, true);
      const changeClass = document.createElement('button');
      changeClass.type = 'button';
      changeClass.className = 'student-result-change-class';
      changeClass.textContent = 'Đổi mã lớp';
      changeClass.addEventListener('click', () => {
        reset();
        review.append(show, selectClass);
        input.focus();
      });
      review.append(changeClass);
    }
    proceed.addEventListener('click', continueWithClass);
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') continueWithClass();
    });
    if (location.hash === '#ket-qua') {
      selectClass.hidden = false;
      input.focus();
    }
  }

  let inLobby = false;
  function update() {
    const mobileNotice = app.querySelector('.exam-device-notice');
    const header = mobileNotice || app.querySelector('.cbt-bootstrap-topbar');
    const lobby = mobileNotice || app.querySelector(skillLobby ? '#lobby' : '#bootstrapClass');
    if (skillLobby && lobby && lobby !== observedLobby) {
      lobbyObserver.disconnect();
      lobbyObserver.observe(lobby, { attributes: true, attributeFilter: ['hidden'] });
      observedLobby = lobby;
    }
    if (!header || !lobby || lobby.hidden) {
      if (inLobby) reset();
      inLobby = false;
      region.remove();
      return;
    }
    if (region.previousElementSibling !== header) header.after(region);
    if (!inLobby) attachViewer();
    inLobby = true;
    const closed = notice.dataset.sittingState === 'closed';
    heading.textContent = closed ? 'Ca thi đã đóng' : 'Bài đã nộp';
    message.textContent = closed ? 'Bạn vẫn có thể xem lại bài đã nộp.' : '';
    message.hidden = !closed;
    region.dataset.sittingState = closed ? 'closed' : 'available';
  }

  let observedLobby;
  const lobbyObserver = new MutationObserver(update);
  const observer = new MutationObserver(update);
  observer.observe(app, { childList: true });
  observer.observe(notice, { attributes: true, attributeFilter: ['data-sitting-state'] });
  update();
  return { destroy() {
    observer.disconnect();
    lobbyObserver.disconnect();
    reset();
    region.remove();
  } };
}
