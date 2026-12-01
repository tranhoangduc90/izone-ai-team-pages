import { mountStudentResultLobby } from './student-result-lobby-20261201-email-v1.mjs';
import { createStudentResultGoogleAuth } from './student-result-google-auth.mjs';

const endpoint = 'https://ducizone.ddns.net/substitute-teacher-api/student/result-review';

async function readGoogleConfig(testSlug) {
  const url = new URL(endpoint + '/sign-in');
  url.searchParams.set('test', testSlug);
  const response = await fetch(url, {
    cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) return null;
  const config = await response.json();
  if (config?.testSlug !== testSlug || config.provider !== 'google') return null;
  return { endpoint, authenticate: createStudentResultGoogleAuth(config.clientId), emailOtp: config.emailOtp === true };
}

export async function startStudentResultLobby({ notice, testSlug, title, skillLobby = false }) {
  const classes = new URLSearchParams(location.search).getAll('class');
  if (classes.length > 1 || (classes.length === 1 && !/^IC[0-9]{3,8}$/i.test(classes[0]))) return;
  try {
    const localTest = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    const fixture = localTest ? window.IZONE_STUDENT_RESULT_AUTH : null;
    const auth = fixture?.testSlug === testSlug ? fixture : await readGoogleConfig(testSlug);
    if (auth) mountStudentResultLobby({
      app: document.getElementById('app'), notice, title, testSlug, skillLobby,
      classCode: classes[0]?.toUpperCase(),
      endpoint: auth.endpoint,
      authenticate: auth.authenticate,
      emailOtp: auth.emailOtp === true,
    });
  } catch {
    // Exam entry and resume also work without the result service.
  }
}
