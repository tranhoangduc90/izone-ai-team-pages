// Dữ liệu nhận: bài public đã được API lọc theo người/lớp/buổi, không có khóa đáp án.
// Dựng hero, điểm khách quan và toàn bộ câu trả lời chỉ đọc; không ghi bài hoặc điểm danh.
import {partSummary,partScoreNote} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/part-score.js';
import {contentTitle,skillsLabel} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/session-presentation.js';
import {reviewItems} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/answer-review.js';
import {commentPanel} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/session-comments.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderSessionReview(root,detail,{session={},studentView=false}={}){
 const title=contentTitle(session,detail.definition||session),items=(detail.gradingItems||[]).filter(i=>i.maxScore>0&&['correct','incorrect','partial'].includes(i.verdict));
 const units=items.flatMap(i=>i.slotResults||[i]),correct=units.filter(i=>i.verdict==='correct').length,complete=detail.status==='complete';
 const unit=items.some(i=>i.slotResults)?'ô/câu':'câu';
 const date=String(detail.sessionDate||session.sessionDate||'').split('-'),when=date.length===3?date.reverse().join('/'):'Chưa xác nhận ngày';
 root.classList.add('referenceRegion');root.classList.toggle('student-review-compact',studentView);
 const person=esc(detail.student.name+(detail.student.discriminator?' · '+detail.student.discriminator:''));
 const summaries=studentView&&detail.parts?partSummary(detail.parts,detail.definition?.blocks||[]):[];
 const result=summaries.length?'<section class="studentDetailScore"><small>KẾT QUẢ TỪNG PHẦN</small>'+
   summaries.map((text,i)=>'<p><strong>'+esc(text)+'</strong> '+esc(partScoreNote(detail.parts[i]))+'</p>').join('')+'</section>':units.length?'<section class="studentDetailScore"><small>'+(studentView?'KẾT QUẢ':'KẾT QUẢ CÂU ĐÃ CHẤM')+'</small> <strong>'+correct+'/'+units.length+'</strong>'
  +(studentView?'':'<span>'+correct+' '+unit+' đúng · '+(units.length-correct)+' '+unit+' sai</span><p>Câu mở, câu khảo sát và câu chưa chấm hiển thị riêng trong bài.</p>')+'</section>':'';
 const prefix=studentView?'':'PROGRESS LOG '+(complete?'ĐÃ HOÀN THÀNH':'CỦA BUỔI HỌC')+' · ';
 const heading=studentView?'h2':'h1',metadata=studentView?'':'<p>'+esc([when,skillsLabel(title)].filter(Boolean).join(' · '))+'</p>';
 const header='<header class="studentDetailHeader"><div><span class="studentPortalEyebrow">'+prefix+'BUỔI '+esc(String(detail.sessionNumber).padStart(2,'0'))+'</span><'+heading+'>'+esc(title)+'</'+heading+'>'+metadata+'</div><span class="portalCompleteBadge">'+(detail.status==='partial'?'Chỉ xem phần đã nộp':complete?'✓ Đã hoàn thành':detail.status==='incomplete'?'Đã nộp · còn câu trống':'Dữ liệu hiện có')+'</span>'+(studentView?result:'')+'</header>';
 root.innerHTML='<div class="studentDetailPage">'+header
  +(studentView?'':'<p class="reviewPerson">'+person+'</p>'+result)
  +(detail.definition?reviewItems(detail,{studentView}):'<p>Buổi này chưa có bài Progress Log hoàn tất để xem lại.</p>')+'</div>';
 if(String(detail.classId)==='1294'&&Number(detail.sessionNumber)===4){const note=document.createElement('p');note.className='reviewPerson';note.textContent='Ôn Listening; bài mới Reading và Speaking. Giữ tên và kỹ năng theo phiếu nguồn.';root.querySelector('.studentDetailHeader').after(note);}
 const comment=commentPanel(detail.sessionComment);if(comment)root.append(comment);
 if(detail.teacherSessionFeedback?.noteText){const box=document.createElement('section');box.className='studentAnswerReview';const h=document.createElement('h2');h.textContent=detail.teacherSessionFeedback.noteText.startsWith('Cần xác minh ·')?'Nhận xét nguồn cũ · Cần xác minh':'Nhận xét Speaking từ giảng viên';const p=document.createElement('p');p.className='reviewAnswer';p.textContent=detail.teacherSessionFeedback.noteText;box.append(h,p);root.append(box);}
 if(detail.testResult){const box=document.createElement('section');box.className='studentAnswerReview';const h=document.createElement('h2');h.textContent=detail.testResult.title||'Kết quả Test';box.append(h);
  for(const skill of ['listening','reading','writing']){const value=detail.testResult[skill];if(!value)continue;const p=document.createElement('p');p.textContent=skill==='writing'?'Writing: '+(value.status==='ready'?value.score:value.status==='pending'?'đã nộp, đang chờ điểm':'chưa có bài'):skill[0].toUpperCase()+skill.slice(1)+': '+value.correct+'/'+value.total;box.append(p);}root.append(box);}
 if(detail.testCoverage==='temporarily_unavailable'){const p=document.createElement('p');p.textContent='Chưa đọc được kết quả Test; có thể thử lại.';root.append(p);}
 if(detail.attendanceStatus||detail.portalSync){const p=document.createElement('p');p.className='reviewPerson';p.textContent=(['self_confirmed','teacher_confirmed'].includes(detail.attendanceStatus)?'Đã xác nhận điểm danh trong Progress Log. ':'Progress Log hiện chưa xác nhận. ')
  +(detail.portalSync?.status==='complete'?'Luồng Portal đã xử lý; kết quả cần đối chiếu trên Portal.':detail.portalSync?.status==='review_required'?'Portal cần giảng viên kiểm tra.':['queued','processing','retry_wait'].includes(detail.portalSync?.status)?'Yêu cầu điểm danh đang chờ đồng bộ sang Portal.':detail.portalSync?.status==='failed'?'Đồng bộ Portal chưa thành công.':'Chưa có trạng thái Portal để đối chiếu.');root.append(p);}
}
