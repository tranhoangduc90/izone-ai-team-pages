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
