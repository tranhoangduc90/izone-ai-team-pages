import {Term1Offline as Base} from './offline-term1-cache-repair-v3-log-renewal-v1-jr1-review300.mjs';
import {withExamDeparture} from '../k56-offline-shared/exam-departure-verified-v1.mjs';
import {withProtectedListening} from '../k56-offline-shared/first-frame-preview-recovery-v3-jr1-review300.mjs';

export {BUILD,canonical,hash,ExamStore,exportHtml} from './offline-term1-cache-repair-v3-log-renewal-v1-jr1-review300.mjs';
export const Term1Offline = withExamDeparture(withProtectedListening(Base), {taskId:'task2'});
