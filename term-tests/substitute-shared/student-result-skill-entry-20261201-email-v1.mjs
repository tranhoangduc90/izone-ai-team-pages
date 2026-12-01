import { startStudentResultLobby } from './student-result-entry-20261201-email-v1.mjs';

const notice = document.querySelector('[data-substitute-sitting]');
const testSlug = notice?.dataset.substituteSitting;
const test = /^substitute-test-([12])-k(56|67)-(listening|reading|writing)-makeup$/.exec(testSlug ?? '');
const skillName = { listening: 'Listening', reading: 'Reading', writing: 'Writing' };
if (test && testSlug === document.body.dataset.test) void startStudentResultLobby({
  notice, testSlug, skillLobby: true,
  title: 'Substitute Test ' + test[1] + ' · Khóa ' + test[2] + ' · ' + skillName[test[3]],
});
