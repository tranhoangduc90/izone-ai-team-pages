// A response may have left fetch() before the other tab changes teachers.
// Recheck the submission and the current read after decoding the body.
export function createTeacherResultScope(product, readSubmission) {
  let latest;
  const events = new Set([product + '-teacher-logout', 'izone:teacher-sso-login', 'izone:teacher-sso-logout']);
  return {
    changed: key => events.has(key),
    begin() {
      const submissionId = readSubmission();
      const ticket = {};
      latest = ticket;
      return {submissionId, current: () => latest === ticket && readSubmission() === submissionId};
    }
  };
}

// A blank placeholder keeps the document tall while removing all private
// material. Rendering the result, login or error replaces it in one step.
export function clearTeacherResult(root) {
  const banner=root.querySelector('.teacher-banner');
  if (!banner) {
    if (root.firstElementChild?.className!=='pending-teacher-result') root.replaceChildren();
    return;
  }
  const placeholder=root.ownerDocument.createElement('div');
  placeholder.className='pending-teacher-result';
  // The first banner margin collapses through #app. Keep its computed value.
  placeholder.style.marginTop=root.ownerDocument.defaultView.getComputedStyle(banner).marginTop;
  // The container still provides its padding while the placeholder is shown.
  const style=root.ownerDocument.defaultView.getComputedStyle(root);
  const padding=parseFloat(style.paddingTop)+parseFloat(style.paddingBottom);
  placeholder.style.height=Math.max(0,root.clientHeight-padding)+'px';
  placeholder.setAttribute('aria-busy','true');
  placeholder.setAttribute('aria-label','Đang mở kết quả');
  root.replaceChildren(placeholder);
}
