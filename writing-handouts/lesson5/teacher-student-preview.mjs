export function showStudentPreview(copy, trigger) {
  const dialog = document.createElement('dialog');
  dialog.className = 'teacher-student-preview';
  dialog.setAttribute('aria-label', 'Xem như học viên');
  const header = document.createElement('header');
  const title = document.createElement('h2');
  title.textContent = 'Xem như học viên · ' + copy.name;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'secondary';
  close.textContent = 'Đóng bản sao';
  close.autofocus = true;
  header.append(title, close);

  const frame = document.createElement('iframe');
  frame.title = 'Bản sao bài làm Handout Writing Lesson 5';
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
  frame.src = new URL('./student-preview.html?v=1', import.meta.url).href;
  dialog.append(header, frame);

  function message(event) {
    if (!dialog.open || event.origin !== location.origin || event.source !== frame.contentWindow) return;
    if (event.data === 'handout5-copy-ready') {
      frame.contentWindow.postMessage({type: 'handout5-copy-data', copy}, location.origin);
    } else if (event.data === 'handout5-copy-close') {
      dialog.close();
    }
  }
  window.addEventListener('message', message);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    window.removeEventListener('message', message);
    dialog.remove();
    if (trigger.isConnected) trigger.focus();
  }, {once: true});
  document.body.append(dialog);
  dialog.showModal();
  return {close() {if (dialog.open) dialog.close();}};
}
