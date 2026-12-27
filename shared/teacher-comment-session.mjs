import {commentOwnerKey} from '../writing-handouts/js/teacher-comment-recovery.mjs?v=2';

// One instance per teacher page. Never persist identities or unsent text.
export function createTeacherCommentSession(activity) {
  const saved = new Map();
  let owner = null, active = null;
  const empty = () => ({drafts:new Map(), composer:null});
  function verify(session) {
    const email = session?.reviewer?.email;
    if (typeof email !== 'string' || !email.trim()) throw Error('Chưa xác minh được tài khoản giảng viên.');
    owner = email;
  }
  function select(person, session, composer) {
    if (active) active.composer = composer;
    active = null;
    if (!session) return empty();
    const key = commentOwnerKey(owner, activity, session);
    if (!key || session.activitySlug !== activity || person?.id !== session.studentRef ||
        person.classRef !== session.classRef) throw Error('SESSION_OWNER_MISMATCH');
    if (!saved.has(key)) saved.set(key, empty());
    active = saved.get(key);
    return active;
  }
  function reset(composer) {
    owner = null;
    return select(null, null, composer);
  }
  function matches(session) {
    return owner !== null && owner === session?.reviewer?.email;
  }
  return {verify, select, reset, matches};
}

export function isTeacherSessionChange(key) {
  return key === 'izone:teacher-sso-logout' || key === 'izone:teacher-sso-login';
}
