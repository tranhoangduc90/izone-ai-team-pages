import {teacherReviewHtml} from '../../homework-writing/views.js';
import {feedbackTabsHtml,setupFeedbackTabs} from '../../homework-writing/feedback-tabs.js';
import {mountIntegratedReview} from '../../homework-writing/integrated-review.js';
import {highlightHtml} from '../../homework-writing/text-highlights.js';
import {setupSplitPanes} from '../../homework-writing/split-panes.js';
import {setupSourceVersions} from '../../homework-writing/source-versions.js';

const $ = selector => document.querySelector(selector);
const esc = value => {
  const node = document.createElement('span');
  node.textContent = value ?? '';
  return node.innerHTML;
};
import {assignment,initial,text,key} from './sample.js';
let state;
try { state=JSON.parse(sessionStorage.getItem(key)); } catch {}
state ??= {draft:initial,version:1,returned:null,count:0};
const data={assignment,submission:{id:'demo',text,status:state.count?'returned':'graded',created_ms:Date.UTC(2026,11,8,12,30)},
  review:{version:state.version,result:state.draft},editingReview:true,
  publication:state.count?{publication_version:state.count,result:state.returned}:null};
const tabs = (result,editable) => feedbackTabsHtml(result,{esc,marked:highlightHtml,editable,showStudentKeepBadge:!editable});
$('#app').innerHTML=teacherReviewHtml(data,'',tabs(state.draft,true),{directEdit:true});
setupSplitPanes($('#app'));
setupSourceVersions($('#app'));
$('.handout-reader').innerHTML='<div class="section-heading"><h2>Handout Writing · Bài 9</h2><span class="badge neutral">Chỉ đọc</span></div><h3>Mở bài</h3><p>Nêu ảnh hưởng của mạng xã hội và đánh giá tiêu cực.</p><h3>Thân bài 1 · Vì sao người ta chạy theo mốt?</h3><p><b>A</b> · Thường xuyên thấy cùng một kiểu áo trên mạng.</p><p><b>X</b> · Tưởng ai cũng có chiếc áo đó, sợ mình khác biệt.</p><p><b>B</b> · Mua áo mới dù áo cũ vẫn tốt.</p><h3>Kết bài</h3><p>Khẳng định lại nguyên nhân và tác hại của việc chi tiêu không cần thiết.</p>';
const root=$('.review-column');
const status=$('#review-status');
const editor=mountIntegratedReview(root,{result:state.draft,editable:true,onDirty(){
  status.textContent='Có chỉnh sửa chưa lưu · HV chưa thấy nội dung này.';
}});
setupFeedbackTabs(root,{onSelect:editor.placeActions});
let viewer;
function preview(){
  const copy=$('#copy');
  viewer?.destroy();
  copy.innerHTML=tabs(state.returned,false);
  viewer=mountIntegratedReview(copy,{result:state.returned,showStudentKeepBadge:true});
  setupFeedbackTabs(copy,{});
  $('#version').textContent='Góc nhìn học viên · Bản '+state.count+' · Chỉ minh họa';
  $('#preview').showModal();
  $('#preview').scrollTop=0;
}
function save(publish){
  const {richReview,trccText}=editor.collect();
  if(trccText!==undefined&&!trccText.trim()){
    status.textContent='Hãy nhập nhận xét TR và CC trước khi lưu.';
    return;
  }
  if(richReview)state.draft.richReview=richReview;
  if(trccText!==undefined)state.draft.trcc=trccText;
  state.version++;
  if(publish){
    state.returned=structuredClone(state.draft);
    state.count++;
    $('.page-heading .badge').textContent='Đã trả bản '+state.count;
    $('#view').hidden=false;
  }
  status.textContent=publish?'Đã trả bản '+state.count+' trong demo. Không gửi thật.':'Đã lưu bản nháp '+state.version+' · HV chưa thấy chỉnh sửa này.';
  try{sessionStorage.setItem(key,JSON.stringify(state));}catch{status.textContent+=' Chỉ giữ tới khi tải lại.';}
  if(publish){
    parent.postMessage('fashion-approved',location.origin);
    preview();
  }
}
$('#save-review').onclick=()=>save(false);
$('#approve').onclick=()=>save(true);
$('#view').hidden=!state.count;
$('#view').onclick=preview;
$('#close').onclick=()=>$('#preview').close();
$('#reset').onclick=()=>{try{sessionStorage.removeItem(key);sessionStorage.removeItem('tour:fashion:revision');parent.postMessage('fashion-approved',location.origin);}catch{} location.reload();};

// Keep the feedback tabs directly below the wrapping review heading.
const toolbar=$('.review-toolbar');
new ResizeObserver(()=>{
  $('.review-form').style.setProperty('--review-toolbar-height',toolbar.getBoundingClientRect().height+'px');
}).observe(toolbar);
$('#preview').addEventListener('close',()=>{
  viewer?.destroy();
  viewer=null;
  $('#copy').replaceChildren();
});
