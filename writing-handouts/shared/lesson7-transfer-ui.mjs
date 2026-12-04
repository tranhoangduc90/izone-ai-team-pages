import {mountFixedHandoff} from './fixed-handoff-ui.mjs?v=20261204-early-handout9';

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

export const mountLesson7Transfer = (workspace, transfer) => mountOutlineTransfer(workspace, transfer, 6, 7);
export const mountLesson9Transfer = (workspace, transfer) => mountOutlineTransfer(workspace, transfer, 8, 9);

function mountOutlineTransfer(workspace, transfer, source, target) {
  const show = mountFixedHandoff(workspace, {
    id: 'lesson'+target+'-transfer', title: 'Đã hoàn thành Lesson '+source+' · 2/2 thân bài đạt',
    ...(target===9?{detail:'Bài của bạn đã được lưu. Bạn có thể đóng trang này. Ở buổi học tới hãy nhấn nút ở đây để làm tiếp bài tập trên lớp.'}:{}),
    label: 'Luyện tập với Handout Lesson '+target+' →', progress: 'Đang chuyển ý sang Lesson '+target+'…',
    transfer, failure: error => transferError(error, target),
  });
  return (offer, completed, version, ref) => show(lesson7TransferEligible(offer, completed, version), ref+':'+version);
}

function transferError(error, number) {
  if (error.message === 'LESSON'+number+'_SOURCE_CHANGED') return 'Dàn ý Homework vừa thay đổi. Hãy xem lại rồi bấm chuyển lần nữa.';
  if (error.message === 'LESSON'+number+'_SOURCE_INCOMPLETE') return 'Dàn ý cần đạt lại phần đối chiếu trước khi chuyển.';
  return 'Chưa chuyển được ý. Bài Lesson '+(number-1)+' đã lưu vẫn được giữ.';
}
