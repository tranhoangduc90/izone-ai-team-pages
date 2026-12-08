import { legacyProfile } from '../substitute-skill-shared/class-directory-874-version.mjs?v=roster-picker-20261122';
import { startStudentResultLobby } from './student-result-entry-20261201-email-v1.mjs';

const notice = document.querySelector('[data-substitute-sitting]');
const testSlug = notice?.dataset.substituteSitting;
const profile = legacyProfile();
const test = /^substitute-test-1-k(56|67)-(listening|reading)-makeup$/.exec(testSlug ?? '');
if (test && profile?.testId === testSlug) void startStudentResultLobby({
  notice, testSlug, skillLobby: true,
  title: 'Substitute Test 1 · Khóa ' + test[1] + ' · ' + (test[2] === 'listening' ? 'Listening' : 'Reading'),
});
