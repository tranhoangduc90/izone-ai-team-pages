// Nhận mã lesson từ route; đọc cấu hình công khai từ backend và cùng một mẫu Lesson 5.
// Chỉ sau khi đủ cấu hình mới mở app. Thiếu bài hoặc lỗi mạng hiện cách tải lại, không mở nhầm bài.
// Chỉ máy xem thử tại loopback dùng API cùng origin; trang phát hành giữ API HTTPS.
const localPreview=['127.0.0.1','localhost'].includes(location.hostname)&&['3199','3211'].includes(location.port);
import {lessonEntryClass} from './test-class-entry.mjs?v=20261125-lesson7';
import {installTeacherEntry} from '../../shared/teacher-entry.js?v=20261019-v1';
const handoff=globalThis.handout67WritingHandoff;
const apiBase=handoff?.apiBase||(localPreview?location.origin+'/api/handout67/v1':'https://ducizone.ddns.net/api/handout67/v1');
if(localPreview)globalThis.handout67ApiBase=apiBase;
async function boot(){
 const activity=document.body.dataset.activity,view=document.body.dataset.view;
 const shareHomework=['lesson4','lesson6','lesson8'].includes(activity);
 const fromVerifiedDocs=['lesson3','lesson4','lesson5','lesson6','lesson7','lesson8','lesson9','lesson11','lesson13','lesson15'].includes(activity)&&view==='student'&&!!handoff?.verifiedDocsStudent;
 try{
  if(!/^lesson[1-9]\d*$/.test(activity)||!['student','teacher'].includes(view))throw new Error('ROUTE_INVALID');
  const [response,template]=await Promise.all([(handoff?.request||fetch)(apiBase+'/lessons/'+encodeURIComponent(activity),{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)}),fetch(new URL('./'+view+'.html?v=20261026-startup2',import.meta.url),{redirect:'error',signal:AbortSignal.timeout(15000)})]);
  const value=await response.json();
  if(!response.ok||!value.ok||value.lesson?.activity!==activity||!template.ok)throw Object.assign(Error('LESSON_UNAVAILABLE'),{status:response.status});
  const lesson=value.lesson;
  if(activity==='lesson15'&&fromVerifiedDocs){
   lesson.helpItems=[...(lesson.helpItems||[]),'Trình bày công bằng cả hai quan điểm. Mỗi thân bài phát triển hai ý. Làm rõ vì sao em chọn phương án của mình, kể cả khi lựa chọn tùy mức độ vi phạm.'];
  }
  if(activity==='lesson13'&&fromVerifiedDocs){
   lesson.helpItems=[...(lesson.helpItems||[]),'Thử thay người quản lý bằng một nhân viên. Nếu lập luận vẫn đúng y nguyên, hãy làm rõ người lãnh đạo quyết định điều gì và quyết định đó ảnh hưởng tới đội nhóm ra sao.'];
  }
  if(activity==='lesson11'&&fromVerifiedDocs){
   lesson.ideaHint='Nêu ngắn gọn ý em muốn triển khai cho phương án này.';
   lesson.description='Thân bài 1 đánh giá phương án không chọn. Thân bài 2 bảo vệ phương án em chọn bằng hai ý khác nhau.';
   lesson.helpItems=[
    'Thân bài 1 đánh giá phương án không chọn, có thể nhượng bộ. Ý 2 không bắt buộc. Thân bài 2 cần 2 ý khác nhau để bảo vệ phương án em chọn.',
    'Em có thể so sánh hai phương án trên cùng một khía cạnh để liên kết hai đoạn.',
    'Viết Topic sentence, sau đó phát triển từng ý theo A → X → B. Nếu chọn một ý, em sẽ cần Check độ sâu của lập luận trước khi sang viết.'
   ];
   lesson.bodies=lesson.bodies.map(body=>body.body===1?{...body,ideaHint:'Dùng ý đã chốt ở Thân bài 1.',
     topicInstruction:'Viết Topic sentence bao quát ý em đã chốt và đúng hướng đánh giá.'}:body);
  }
  if(activity==='lesson6'&&shareHomework){
   lesson.ideaHint='Nêu ngắn gọn ý em chọn từ phần luyện.';
   lesson.description='Thân bài 1 cần một hoặc hai ý. Thân bài 2 cần hai ý khác nhau để luyện viết ở Bài 7.';
  }
  if(activity==='lesson8'&&shareHomework){
   lesson.ideaHint='Chọn hai nguyên nhân khác nhau và ít nhất một ý đánh giá, rồi viết thông điệp của từng thân bài.';
   lesson.description='Thân bài 1 cần hai nguyên nhân. Thân bài 2 cần một hoặc hai ý đánh giá.';
  }
  globalThis.handout67Lesson=Object.freeze(lesson);
  const verifiedLesson9=activity==='lesson9'&&fromVerifiedDocs;
  const entryClass=verifiedLesson9?'':lessonEntryClass(lesson,location.search);
  if(entryClass)document.body.dataset.classRef=entryClass;
  const html=await template.text();
  if(fromVerifiedDocs){
   const layout=document.createElement('template');
   layout.innerHTML=html;
   layout.content.getElementById('identity').hidden=true;
   if(handoff.openingHost)document.body.append(layout.content);
   else {
    const opening=document.createElement('section');
    opening.id='verified-handout-opening';
    opening.className='login-shell';
    const status=document.createElement('p');
    status.setAttribute('role','status');
    status.textContent='Đang mở dàn ý của bạn…';
    opening.append(status);
    layout.content.getElementById('workspace').before(opening);
    document.getElementById('lesson-access-style')?.remove();
    document.body.replaceChildren(layout.content);
   }
  }else document.body.innerHTML=html;
  if(view==='teacher'&&activity==='lesson4'){
   document.querySelector('.topbar .brand').href='./dashboard.html';
   document.querySelector('.topbar>.text-button').remove();
  }
  if(view==='student'&&activity==='lesson15')document.querySelector('[data-lesson-text="classLesson"]')?.remove();
  if(view==='student'&&!shareHomework)installTeacherEntry({product:'handout67',teacherPath:handoff&&activity==='lesson3'?'../lesson3/teacher.html':'./teacher.html',context:{class:entryClass},hosts:[document.querySelector('.topbar')]});
  if(lesson.workflowMode==='whole-chain-v1'&&view==='student'){
   document.querySelector('.login-description').textContent='Giải thích vì sao người ta theo thời trang. Nhập cả A–X–B và Check chung từng ý.';
   document.querySelector('.journey h2').textContent='Thân bài 1 · WHY';document.querySelector('.lesson-tag').textContent='Thân bài 1';
   document.querySelector('.journey-note p').textContent='Đọc cả chuỗi để kiểm quan hệ nguyên nhân – kết quả.';
   const help=document.createElement('details');help.className='why-guide';
   const summary=document.createElement('summary');summary.textContent='Ba cách triển khai WHY · Xem khi cần';help.append(summary);
   const list=document.createElement('ol');for(const text of lesson.whyOptions||lesson.helpItems||[]){const li=document.createElement('li');li.textContent=text;list.append(li);}help.append(list);
   const note=document.createElement('p');note.textContent='Chọn cách phù hợp với nội dung. Không cần chọn tên phương án trước khi Check; không bắt mọi điểm B có cùng vai trò.';help.append(note);document.getElementById('prompt').after(help);
  }
  if(lesson.handoutMode==='two-bodies-v1'&&view==='student'){
   document.querySelector('.login-description').textContent=lesson.description;
   document.querySelector('.journey h2').textContent='Hai thân bài';document.querySelector('.lesson-tag').textContent='Hai thân bài';
   document.querySelector('.journey-note p').textContent='Mỗi thân bài có Topic, hai chuỗi và bảng từ vựng riêng.';
   document.querySelector('.why-guide summary').textContent=lesson.helpTitle;
   document.querySelector('.why-guide>p').textContent='Đọc cả chuỗi để kiểm quan hệ giữa A, X và B; tự chọn hai ý phù hợp với từng quan điểm.';
   if(lesson.preparationMode==='ideas-first-v1'){
    document.querySelector('.journey-note p').textContent='Chốt idea cả hai thân bài trước, rồi viết Topic và phát triển từng chuỗi A → X → B.';
    document.querySelector('.why-guide>p').textContent=(lesson.preparationKind==='discussion-v1'?lesson.helpItems[1]:lesson.preparationKind==='opinion-v1'?'Thân bài 1 bàn phương án không ủng hộ; thân bài 2 bảo vệ phương án ủng hộ. Đồng ý một phần vẫn cần phía nghiêng về và điều kiện rõ.':'Chê phương án không chọn và khen phương án chọn trên cùng khía cạnh giúp hai đoạn liên hệ rõ hơn; đây là gợi ý, không bắt buộc.');
    document.querySelector('.work-content>.page-title p:last-child').textContent='Chốt hướng so sánh và idea trước, rồi lần lượt phát triển từng thân bài.';
   }
  }
  if(lesson.outlineOnly&&view==='student'){
   document.querySelector('[data-lesson-text="classLesson"]')?.remove();
   if(activity==='lesson6')document.querySelector('.why-guide>p').remove();
   else document.querySelector('.why-guide').remove();
   document.querySelector('.journey-note p').textContent='Check từng thân bài, rồi đối chiếu với quan điểm của cả bài.';
   document.querySelector('.work-content>.page-title p:last-child').textContent=lesson.ideaHint;
  }
  if(shareHomework&&view==='student'){
   document.querySelector('.journey-note').remove();
   document.querySelector('.page-footer').remove();
   document.querySelector('.brand-product span').textContent='Homework';
   document.querySelector('.work-content>.page-title [data-lesson-text="writingLesson"]').textContent='WRITING HOMEWORK';
   document.querySelector('.work-content>.page-title [data-lesson-text="writingLesson"]').removeAttribute('data-lesson-text');
  }
  if(localPreview){const banner=document.createElement('aside');banner.className='preview-banner';banner.innerHTML='<b>Bản xem thử riêng · Dữ liệu mẫu</b><p>Không ghi vào bài học viên thật. Check dùng Cổng AI thật; bài và góp ý lưu trong kho thử trên máy này.</p><a href="/writing-handouts/'+activity+'/">Trang học viên</a> · <a href="/writing-handouts/'+activity+'/teacher.html">Trang giảng viên</a>';document.body.prepend(banner);}
  const classes=lesson.classes??[];
  const classLabel=verifiedLesson9?'':entryClass||(['lesson5','lesson7'].includes(activity)&&classes.length>1?'Khóa 67':classes.join(', '));
  const texts={...lesson,classLesson:(verifiedLesson9?'':classLabel+' · ')+'Lesson '+lesson.number,courseLesson:'Khóa 6–7 · Writing lesson '+lesson.number,writingLesson:'Writing · Lesson '+lesson.number,contextLesson:'Khóa 67 · Lesson '+lesson.number,teacherTopic:lesson.title+(lesson.handoutMode==='two-bodies-v1'?' · Hai thân bài':' · Thân bài '+lesson.body),teacherTitle:'Theo dõi Lesson '+lesson.number,promptTitle:'Đề bài · '+lesson.title};
  for(const el of document.querySelectorAll('[data-lesson-text]'))el.textContent=texts[el.dataset.lessonText];
  document.querySelector('[data-lesson-brand]')?.setAttribute('aria-label','IZONE Writing Lesson '+lesson.number);
  document.title=view==='teacher'?'Theo dõi Lesson '+lesson.number+' · IZONE Writing':shareHomework?lesson.title:'Lesson '+lesson.number+' · Writing · IZONE';
  if(view==='student'&&(handoff||shareHomework)&&['lesson3','lesson4','lesson5','lesson6','lesson7','lesson8','lesson9','lesson11','lesson13','lesson15'].includes(activity)){
    const style=document.createElement('link');
    style.rel='stylesheet';style.href=new URL('./idea-progress.css?v=20261215-ideas',import.meta.url).href;
    document.head.append(style);
  }
  const editorVersion=activity==='lesson15'&&handoff?'20261225-law':activity==='lesson13'&&handoff?'20261225-young-limit8':activity==='lesson11'&&handoff?'20261211-traffic':activity==='lesson9'&&handoff?'20261206-verified-class-label&save9=5':activity==='lesson8'?'20261204-early-handout9':activity==='lesson3'&&handoff?.attach?'20270101ff1':activity==='lesson3'&&handoff?.fixedWritingBar?'20261202-lesson3-fixed-cta':activity==='lesson6'?'20261203-fixed-handoff-l6':activity==='lesson7'?'20261202-lesson7-fixed-cta':shareHomework||activity==='lesson5'?'20261203-fixed-handoff-l4':lesson.outlineOnly||['opinion-v1','discussion-v1'].includes(lesson.preparationKind)
   ?'20261113-save-log-v1':'20261109-l3-v1&check=20261101-v1&poll=20261104-v1';
  const teacherVersion=activity==='lesson9'?'20261204-fashion-preparation':activity==='lesson7'?'20261125-lesson7':activity==='lesson5'?'20261230-teacher-copy':activity==='lesson4'?'20261117-teacher-library67':'20261109-l3-v1';
  await import(view==='teacher'?'../lesson5/teacher.js?session=20261227&v='+teacherVersion+'&startup=20261026-v2'+(activity==='lesson11'?'&ideas=20261215-ideas':''):'../lesson5-thu/app.js?v='+editorVersion+(activity==='lesson4'?'&next=20261230':activity==='lesson6'||activity==='lesson7'?'&lesson7=1':'')+(['lesson4','lesson6','lesson8'].includes(activity)?'&chain=1':'')+(handoff||shareHomework?'&ideas=20261215-1':'')+(handoff?.previewStorage?'&teacherCopy=1':''));
 }catch(error){
  if(fromVerifiedDocs){
   const host=handoff.openingHost||document.getElementById('lesson-access')||document.getElementById('verified-handout-opening')||document.body;
   const retry=handoff.openingHost&&!document.getElementById('workspace')?boot:()=>location.reload();
   handoff.showOpeningError(host,error,retry);
   return;
  }
  document.body.textContent='Chưa mở được bài học. Hãy tải lại trang khi kết nối ổn định; bài đã lưu vẫn được giữ.';
 }
}
void boot();
