import { startStudentResultLobby } from './student-result-entry-20261201-email-v1.mjs';

const notice = document.querySelector('[data-substitute-sitting]');
const testSlug = notice?.dataset.substituteSitting;
const test = /^substitute-test-([12])-k(56|67)$/.exec(testSlug ?? '');
if (test) void startStudentResultLobby({
  notice, testSlug, title: 'Substitute Test ' + test[1] + ' · Khóa ' + test[2],
});
