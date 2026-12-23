// The lesson owns submission and polling. Only the still-visible wait may open feedback.
window.readingGradeDialog = function (dialog, show, current, openResult) {
  let marker, pending, timer;
  function active() {
    return dialog.open && marker && dialog.contains(marker);
  }
  function clear() {
    clearTimeout(timer);
    pending = marker = null;
  }
  dialog.addEventListener('close', () => { if (!dialog.open) clear(); });
  function start() {
    clear();
    show('Đang chấm bài');
    marker = dialog.querySelector('.reading-grade-wait');
    dialog.querySelector('h2')?.setAttribute('tabindex', '-1');
    dialog.querySelector('h2')?.focus({preventScroll:true});
    marker.setAttribute('role','status');
    marker.textContent = 'Đang gửi bài…';
    timer = setTimeout(() => {
      if (active()) marker.textContent = 'Chưa có kết quả. Em có thể đóng cửa sổ và kiểm tra Lịch sử trước khi nộp lại.';
    }, 90000);
    return marker;
  }
  function received(token, attempt) {
    if (!active() || token !== marker) return;
    pending = attempt;
    marker.textContent = 'Chấm xong, phần chữa bài sẽ tự mở tại đây.';
  }
  function update(attempt, status) {
    if (!active() || !attempt || pending !== attempt || current() !== attempt || status === 'waiting') return;
    clear();
    openResult(attempt);
  }
  function offline() {
    if (active()) marker.textContent = 'Chưa đọc được tiến độ. Em có thể đóng và xem lại trong Lịch sử.';
  }
  return { start, received, update, offline, visible: token => active() && marker === token };
};
