import {studentViewHtml} from './views.js';
import {feedbackTabsHtml,setupFeedbackTabs} from './feedback-tabs.js';
import {mountIntegratedReview} from './integrated-review.js';
import {highlightHtml} from './text-highlights.js';
import {setupSplitPanes} from './split-panes.js';

const escapeHtml = value => String(value ?? "").replace(/[&<>"\x27]/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "\x27":"&#39;" }[char]));
const response = await fetch('./young-leaders.json');
if (!response.ok) throw new Error('Không tải được bài chữa mẫu.');
const {title, question, essay, result} = await response.json();
const app = document.querySelector('#app');
const assignment = {id:'young-leaders-demo',title,question};
const publication = {result};
const submission = {text:essay};
const model = {kind:'submission',text:essay,lastSavedText:essay,state:{assignment,publication,submission}};
app.innerHTML = studentViewHtml({
  model, isLocked:true, compactStatus:true, practiceFeedback:true,
  feedback:feedbackTabsHtml(result,{esc:escapeHtml,marked:highlightHtml}), delivery:''
});
// The demo reuses the student view without classroom account or submission actions.
for (const selector of ['#refresh','#toggle-handout','.student-workspace-tools a','.submission-confirmation','.revision-hint','.editor-status','.editor-card .mobile-jump']) {
  app.querySelector(selector)?.remove();
}
const essayLabel=app.querySelector('label[for="essay"]');
essayLabel.textContent='Bài gốc đã nộp';
app.querySelector('#processing-status')?.replaceChildren('Đã trả bài');
const review=app.querySelector('#approved-feedback');
review.querySelector('.original-disclosure > .context-line')?.remove();
setupFeedbackTabs(review,{initialTab:'overall'});
mountIntegratedReview(review,{result,guideStudent:true,practiceFeedback:true});
setupSplitPanes(app);
app.querySelector('#show-feedback')?.addEventListener('click',()=>review.scrollIntoView({block:'start'}));
