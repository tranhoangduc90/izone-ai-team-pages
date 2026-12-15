import {bodyKey,isPrepared,isOpinion,planFields,bodyConfig} from './workflow.mjs?v=20261109-l15-discussion1&ideas=20261215-ideas';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Mirror the active outline without remounting the teacher's reading position or comment form.
export function syncTeacherIdeas(content,session){
 if(!session.ideaPolicy)return;
 for(const b of [1,2]){
  const one=session.oneIdeaBodies?.includes(b);
  const p='body'+b+'_',depth=session.steps[p+'depth'];
  const block=content.querySelector('[data-field-box="'+p+'idea2"]');
  const optional=session.ideaPolicy.minimum?.[b-1]===1;
  if(block)block.hidden=!!one||!!(session.outlineOnly&&(optional||session.legacyLesson6&&b===2)&&!session.responses[p+'idea2']?.trim());
  const row=content.querySelector('[data-field-box="'+p+'a2"]')?.closest('tr');
  if(row)row.hidden=!!one;
  const title=content.querySelector('[data-history="section-'+p+'si2"] .section-title');
  if(title){
   const text=(one?'Độ sâu của Ý 1':'Cả chuỗi ý 2')+' · Thân bài '+b;
   if(title.textContent!==text)title.textContent=text;
  }
  const status=content.querySelector('[data-depth-status="'+b+'"]');
  if(status){
   const text=one?'Thân bài '+b+' đã đạt với 1 ý.':
     depth?.status==='pending'?'Đang kiểm tra độ sâu của Ý 1…':
     depth?.status==='revision'?'Ý 1 đã đạt. Học viên có thể bổ sung lập luận hoặc làm Ý 2.':'';
   if(status.textContent!==text)status.textContent=text;
   status.hidden=!text;
  }
 }
}
// Hai recap cùng cấu tạo bảng GV Lesson 9, chung hồ sơ và bộ gửi comment đã có.
export function teacherBodies(lesson,field,session){
 return (isPrepared(lesson)?'<section class="recap"><h3>Kế hoạch idea hai thân bài</h3>'+(isOpinion(lesson)?planFields(lesson).filter(k=>!k.startsWith('body')).map(field).join(''):field('chosenSolution'))+'</section>':'')+lesson.bodies.map(base=>{const {body:n,title,focus}=bodyConfig(lesson,session||{},base.body);return `<section class="recap handout-body" data-body-index="${n}"><p class="kicker red">Thân bài ${n}</p><h3>${esc(title)} · A → X → B</h3><p class="fine-print">${esc(focus)} Bôi đen để góp ý đoạn hoặc chọn Comment cả phần.</p><p class="fine-print" data-depth-status="${n}" hidden></p>${['idea1','idea2','topicSentence'].map(f=>field(bodyKey(n,f))).join('')}<div class="recap-scroll"><table class="recap-table"><thead><tr><th>Ý</th><th>Điểm đầu A</th><th>Cầu nối X</th><th>Điểm cuối B</th></tr></thead><tbody>${[1,2].map(i=>`<tr><th>Ý ${i}</th>${['a','x','b'].map(k=>`<td>${field(bodyKey(n,k+i))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;}).join('')+'<div id="recap-status"></div>';
}
