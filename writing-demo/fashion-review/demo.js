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
const assignment = {
  id:'fashion-demo', title:'Lesson 9 · Chạy theo mốt thời trang',
  question:'Nowadays in many countries, people are following the latest fashion, hairstyles and so on.\nWhy are they so influenced by fashion? Is this a positive or a negative development?',
  experience:'lesson9-fashion-writing-v1'
};
// Synthetic response for the assigned introduction, first body paragraph and conclusion.
const sentences = [
  ['In many countries, people follows the latest trends in clothing and hairstyles.', 'follows','follow','Chủ ngữ “people” là số nhiều nên động từ ở dạng nguyên mẫu.'],
  ['I believe this is largely because of social media, and I see it as a negative development.','','','Câu này trả lời cả hai vế của đề và nêu rõ quan điểm.'],
  ['One major reason is that young people are exposed with fashion content every day.','exposed with','exposed to','Dùng cấu trúc “be exposed to something” khi nói về việc thường xuyên tiếp xúc với một nội dung.'],
  ['For example, a student may see the same jacket in several short videos on her way to school.','','','Ví dụ cụ thể hóa việc một xu hướng xuất hiện lặp lại trong thời gian ngắn.'],
  ['Each creator presents it as a must-have item for this season.','','','“It” thay cho chiếc áo ở câu trước nên người đọc dễ theo dõi.'],
  ['After seeing it repeatedly, she may think that everyone already have one.','have','has','“Everyone” đi với động từ số ít.'],
  ['She might worry about looking out of place if she wears her old coat.','','','Ý này giải thích vì sao việc nhìn thấy một món đồ lại tạo áp lực mua hàng.'],
  ['As a result, she may spend money for a new jacket even though her old one is still warm.','spend money for','spend money on','Dùng “spend money on” trước món đồ được mua.'],
  ['This pressure can make students to buy things they do not need.','make students to buy','make students buy','Sau “make + người” dùng động từ nguyên mẫu không có “to”.'],
  ['In conclusion, social media makes new styles seem more common than they really are.','','','Câu kết đã tóm tắt đúng cơ chế tác động của mạng xã hội.'],
  ['I consider this trend harmful because it encourages unnecessary spending.','','','Lập trường nhất quán với mở bài và có lý do rõ ràng.']
];
const items = sentences.map(([original_text,from,to,explanation],i) => {
  const start=original_text.indexOf(from);
  return {item:i+1,original_text,explanation,decision:from?'FIX':'KEEP',issues:[],
    revised_text:from?original_text.replace(from,to):original_text,
    highlights:from?[{original:{start,end:start+from.length},revised:{start,end:start+to.length},reason:explanation}]:[]};
});
const text = items.map((s,i)=>(i===0?'':[2,9].includes(i)?'\n\n':' ')+s.original_text).join('');
const initial = {items,feedback:'',trcc:[
  'Điểm sáng của bài làm',
  'Em trả lời cả hai câu hỏi ngay ở mở bài. Ví dụ chiếc áo khoác giúp người đọc thấy rõ vì sao một học sinh lại muốn mua đồ mới dù áo cũ vẫn dùng tốt.',
  'Task Response · Trả lời yêu cầu đề bài',
  'Chuỗi lập luận (A → X → B) của em khá rõ. Một kiểu áo xuất hiện liên tục trên mạng → người xem tưởng ai cũng có và sợ mình lạc lõng → người xem mua theo.',
  'Điểm cần làm rõ',
  'Ở câu “Each creator presents it as a must-have item”, em có thể nói rõ hơn vì sao học sinh tin những người này. Chẳng hạn, các video đến từ nhiều bạn cùng tuổi nên em ấy tưởng đây là lựa chọn phổ biến trong nhóm bạn của mình.',
  'Coherence and Cohesion · Mạch bài',
  'Câu cuối thân bài chuyển sang chuyện chi tiêu. Để đoạn này tập trung vào nguyên nhân, em có thể chốt bằng “This fear of standing out explains why even students who like their own clothes may copy a trend.”',
  'Khi sửa bài, em hãy kiểm tra lại động từ sau “people” và “everyone” ở thẻ nhận xét từng câu.'
].join('\n\n')};
const key='demo:writing9:review:v1';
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
  if(publish)preview();
}
$('#save-review').onclick=()=>save(false);
$('#approve').onclick=()=>save(true);
$('#view').hidden=!state.count;
$('#view').onclick=preview;
$('#close').onclick=()=>$('#preview').close();
$('#reset').onclick=()=>{try{sessionStorage.removeItem(key);}catch{} location.reload();};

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
