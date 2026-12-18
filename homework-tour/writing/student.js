import {studentViewHtml} from '../../homework-writing/views.js';
import {feedbackTabsHtml,setupFeedbackTabs} from '../../homework-writing/feedback-tabs.js';
import {mountIntegratedReview} from '../../homework-writing/integrated-review.js';
import {highlightHtml} from '../../homework-writing/text-highlights.js';
import {setupSplitPanes} from '../../homework-writing/split-panes.js';
import {assignment,initial,text,key} from './sample.js';
const $=sel=>document.querySelector(sel);
const esc=s=>{const x=document.createElement('div');x.textContent=s;return x.innerHTML};
const revisionKey='tour:fashion:revision';
const teacher=JSON.parse(sessionStorage.getItem(key)||'{}');
const result=teacher.returned||initial;
const saved=JSON.parse(sessionStorage.getItem(revisionKey)||'null');
const draft=saved?.parts||text.split('\n\n');
const model={kind:'revision',text:draft.join('\n\n'),lastSavedText:draft.join('\n\n'),state:{assignment,submission:{text},publication:{result}}};
$('#app').innerHTML=studentViewHtml({model,isLocked:false,feedback:feedbackTabsHtml(result,{esc,marked:highlightHtml,showStudentKeepBadge:true}),delivery:'',compactStatus:true});
$('#version').textContent=teacher.count?'Đang xem bản '+teacher.count+' do giảng viên vừa trả trong demo.':'Bản trả mẫu · Có thể thử ngay hoặc trả bài ở màn giảng viên.';
for(const id of ['#refresh','#toggle-handout','#sample','.student-workspace-tools a'])$(id)?.remove();
const pane=$('#approved-feedback');
setupFeedbackTabs(pane,{initialTab:'overall'});
mountIntegratedReview(pane,{result,guideStudent:true,showStudentKeepBadge:true,revisionTarget:$('#essay')});
setupSplitPanes($('#app'));
$('#show-feedback').onclick=()=>pane.scrollIntoView({block:'start'});
$('#open-writing-prompt').onclick=()=>$('#writing-prompt-dialog').showModal();
const fields=['#essay','#essay-body2','#essay-conclusion'].map($);
const labels=['#intro-word-count','#body-word-count','#conclusion-word-count'].map($);
fields.forEach((el,i)=>{el.value=draft[i];el.oninput=()=>save(false)});
function save(sent){
 const parts=fields.map(el=>el.value);
 let total=0;
 parts.forEach((value,i)=>{const count=value.match(/\S+/g)?.length||0;total+=count;if(labels[i])labels[i].textContent=count+' từ'});
 $('#word-count').textContent=total+' từ';
 sessionStorage.setItem(revisionKey,JSON.stringify({parts,sent}));
 $('#save-status').textContent=sent?'Đã nộp thử · Không gửi thật':'Đã lưu nháp trong thẻ này';
 $('#editor-error').textContent='';
 if(sent){
   fields.forEach(x=>x.readOnly=true);
   $('#save').hidden=true;$('#submit').disabled=true;$('#submit').textContent='Đã nộp bản sửa';
   $('.save-hint').textContent='Bản sửa chỉ lưu trong demo.';
   $('#submit-progress').textContent='Đã nhận bản sửa của em.';
   $('#revision-guide')?.remove();
 }
}
$('#save').onclick=()=>{save(false);$('#save-status').textContent='Đã lưu nháp · Chưa nộp'};
$('#submit').onclick=()=>{
 const missing=fields.find(x=>!x.value.trim());
 if(missing){$('#editor-error').textContent='Em cần điền cả ba phần.';missing.focus();return}
 if(fields.every((x,i)=>x.value.trim()===text.split('\n\n')[i].trim())){
   $('#editor-error').textContent='Hãy sửa ít nhất một chỗ, chẳng hạn đổi “people follows” thành “people follow”.';return
 }
 save(true);
};
$('#reset').onclick=()=>{sessionStorage.removeItem(revisionKey);location.reload()};
if(saved)save(saved.sent);else $('#save-status').textContent='Bản gốc đã điền sẵn để em sửa';
