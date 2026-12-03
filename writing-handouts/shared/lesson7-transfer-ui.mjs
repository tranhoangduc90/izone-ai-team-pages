import {mountFixedHandoff} from './fixed-handoff-ui.mjs?v=20261203-fixed-handoff-l6';

export function lesson6CompletionConfirmed(state, hasUnsavedChanges) {
  return !hasUnsavedChanges && state.completed === true && state.practice?.status === 'accepted' &&
    ['body1_topic', 'body2_topic'].every(key => state.steps?.[key]?.status === 'passed');
}

export function lesson7TransferEligible(offer, completed, version) {
  return completed && offer?.eligible === true && !offer.suspended && offer.version === version;
}

export function mountLesson6Completion(container,number=6) {
  const notice = document.createElement('section');
  notice.className = 'answer-card homework-completion';
  const title = document.createElement('h2');
  title.textContent = 'Bạn đã hoàn thành Homework Writing Lesson '+number;
  const detail = document.createElement('p');
  detail.textContent = 'Bài của bạn đã được lưu. Bạn có thể đóng trang này.';
  notice.append(title, detail);
  container.replaceChildren(notice);
}

export function mountLesson7Transfer(workspace, transfer) {
  const show = mountFixedHandoff(workspace, {
    id: 'lesson7-transfer', title: 'Đã hoàn thành Lesson 6 · 2/2 thân bài đạt',
    label: 'Luyện tập với Handout Lesson 7 →', progress: 'Đang chuyển ý sang Lesson 7…',
    transfer, failure: error => transferError(error, 7),
  });
  return (offer, completed, version, ref) => show(lesson7TransferEligible(offer, completed, version), ref+':'+version);
}

function transferError(error, number) {
  if (error.message === 'LESSON'+number+'_SOURCE_CHANGED') return 'Dàn ý Homework vừa thay đổi. Hãy xem lại rồi bấm chuyển lần nữa.';
  if (error.message === 'LESSON'+number+'_SOURCE_INCOMPLETE') return 'Dàn ý cần đạt lại phần đối chiếu trước khi chuyển.';
  return 'Chưa chuyển được ý. Bài Lesson '+(number-1)+' đã lưu vẫn được giữ.';
}
export const mountLesson9Transfer = (prompt,transfer) => mountOutlineTransfer(prompt,transfer,9);

function mountOutlineTransfer(prompt, transfer, number) {
  const region = document.createElement('div');
  region.className = 'lesson5-bridge';
  region.id = 'lesson'+number+'-transfer';
  region.hidden = true;
  const description = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = 'Tiếp tục với Handout Lesson '+number;
  const help = document.createElement('p');
  help.textContent = 'Dùng các ý của Thân bài '+(number===9?1:2)+' để xây dàn ý A–X–B.';
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  description.append(title, help, status);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'primary';
  button.textContent = 'Luyện tập Handout Writing Lesson '+number+' →';
  region.append(description, button);
  prompt.after(region);

  button.addEventListener('click', async () => {
    if (region.hidden || button.disabled) return;
    button.disabled = true;
    status.textContent = 'Đang chuyển ý sang Lesson '+number+'…';
    try { await transfer(); }
    catch (error) {
      status.textContent = transferError(error, number);
    } finally { button.disabled = false; }
  });

  return (offer, completed, version) => {
    const hidden = !lesson7TransferEligible(offer, completed, version);
    if (region.hidden === hidden) return;
    region.hidden = hidden;
    if (hidden) status.textContent = '';
  };
}
