import {Term2Offline as Base} from './offline-term2-export-v2-log-renewal-v1-jr1-review300.mjs';
import {withProtectedListening} from '../k56-offline-shared/first-frame-preview-recovery-v3-jr1-review300.mjs';

import {withExamDeparture} from '../k56-offline-shared/exam-departure-verified-v1.mjs';

export {ExamStore} from './offline-term2-export-v2-log-renewal-v1-jr1-review300.mjs';
export const Term2Offline = withExamDeparture(withProtectedListening(Base), {taskId:'task1'});
