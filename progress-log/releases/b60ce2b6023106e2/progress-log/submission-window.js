// Nhận đồng hồ máy chủ, dùng thời gian đã trôi để hiển thị hạn; backend quyết định nhận bài.
export function observeSubmissionWindow(value, observedAt) {
  return value ? { ...value, observedAt } : null;
}

export function windowCanSubmit(window, monotonicNow) {
  if (!window) return true;
  if (!window.canSubmit) return false;
  if (!window.effectiveClosesAt) return true;
  const serverNow = Date.parse(window.serverNow);
  const cutoff = Date.parse(window.effectiveClosesAt);
  if (!Number.isFinite(serverNow) || !Number.isFinite(cutoff)) return false;
  return serverNow + Math.max(0, monotonicNow - window.observedAt) < cutoff;
}

export function scheduleWindowLabel(window){
  return {not_open:'Chưa đến giờ mở phiếu',schedule_unavailable:'Chưa kiểm được lịch Portal',
    schedule_needs_review:'Buổi học cần được đối chiếu trên Portal'}[window?.reason]||'';
}

export function submissionWindowMessage(window, monotonicNow) {
  if (!window) return '';
  const count = Number(window.completeStudents) || 0;
  const cutoff = window.effectiveClosesAt;
  const date = cutoff && Number.isFinite(Date.parse(cutoff))
    ? new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short',
      timeStyle: 'short', hour12: false }).format(new Date(cutoff)) : null;
  if (!windowCanSubmit(window, monotonicNow)) {
    const schedule=scheduleWindowLabel(window);
    if(schedule){
      const opens=window.reason==='not_open'&&window.effectiveOpensAt;
      const when=opens&&Number.isFinite(Date.parse(opens))?' · '+new Intl.DateTimeFormat('vi-VN',{
        timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short',hour12:false
      }).format(new Date(opens)):'';
      return schedule+when+'. Nội dung đã lưu vẫn còn.';
    }
    return `Phiếu đã khóa nhận bài${date ? ` từ ${date}` : ''}. Bài đã nộp được giữ nguyên; bạn vẫn xem được hành trình.`;
  }
  return date ? `${window.extensionClosesAt?'Đã gia hạn · ':''}Nhận bài đến ${date} (giờ Việt Nam). Đã có ${count} học viên nộp đủ.`
    : `Đã có ${count}/3 học viên nộp đủ. Phiếu khóa lúc 22:00 ngày học viên thứ ba nộp đủ; nếu người thứ ba nộp sau 22:00, phiếu khóa ngay sau bài đó.`;
}
