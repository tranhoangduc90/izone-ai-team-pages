import {historyGroups,historyMembers,historyLabel,historyCellLabel} from '/izone-ai-team-pages/progress-log/releases/ca94f186af942dbc/progress-log/session-history.js';
const painters=new WeakMap();
function regroup(root,overview,options){
  const scroll=root.querySelector('.overview-table-scroll');
  const left=scroll?.scrollLeft,top=scroll?.scrollTop;
  const open=new Set([...root.querySelectorAll('.overview-mobile-list details[open]')].map(row=>row.dataset.owner));
  const focus=root.contains(document.activeElement)?document.activeElement:null;
  const position=focus?.closest('[data-history-target]')?.dataset.historyTarget;
  const index=position?[...focus.parentElement.querySelectorAll('button')].indexOf(focus):-1;
  renderCourseOverview(root,overview,options);
  const next=root.querySelector('.overview-table-scroll');
  if(scroll&&next){next.scrollLeft=left;next.scrollTop=top;}
  for(const row of root.querySelectorAll('.overview-mobile-list details'))row.open=open.has(row.dataset.owner);
  if(position)for(const host of root.querySelectorAll('[data-history-target]'))if(host.dataset.historyTarget===position){
    host.querySelectorAll('button')[index]?.focus({preventScroll:true});break;
  }
}
import {contentTitle,sessionHeading} from '/izone-ai-team-pages/progress-log/releases/ca94f186af942dbc/progress-log/session-presentation.js';
import {renderSessionReview} from '/izone-ai-team-pages/progress-log/releases/ca94f186af942dbc/progress-log/session-review.js';
import {commentPanel} from '/izone-ai-team-pages/progress-log/releases/ca94f186af942dbc/progress-log/session-comments.js';
// Nhận DTO đã kiểm quyền; tạo bảng lớp và thống kê câu bằng DOM an toàn.
// Không suy điểm danh từ ô trống; lỗi đọc được caller hiện ở vùng trạng thái.
const labels={complete:'Đã nộp đủ',incomplete:'Nộp thiếu',not_submitted:'Chưa nộp',
  no_assignment:'Chưa có phiếu',not_assigned:'Chưa được gán phiếu',test_pending:'Test · chưa có kết quả',
  test_result:'Đã có điểm Test',scheduled:'Buổi sắp tới',needs_review:'Cần đối chiếu'};
function text(tag,value,className='') {
  const node=document.createElement(tag);node.textContent=String(value??'');node.className=className;return node;
}
function dateLabel(value) {
  if (!value) return 'Chưa xác nhận ngày';
  const [year,month,day]=value.split('-');
  const weekday=new Date(Date.UTC(Number(year),Number(month)-1,Number(day))).getUTCDay();
  return (weekday?'T'+(weekday+1):'CN')+' '+day+'/'+month+'/'+year;
}
function scheduleDateLabel(session) {
  return dateLabel(session.sessionDate)+(session.sessionStartTime?' · '+session.sessionStartTime.slice(0,5):'');
}
export function updateCourseOverviewSchedule(root,overview) {
  const saved=painters.get(root);
  if(saved&&saved.overview!==overview&&String(saved.overview.classId)===String(overview.classId)&&overview.portalSchedule){
    regroup(root,overview,saved.options);return;
  }
  const sessions=new Map(overview.sessions.map(session=>[String(session.sessionNumber),session]));
  for(const element of root.querySelectorAll('[data-schedule-key]')){
    const session=sessions.get(element.dataset.scheduleKey);
    if(!session)continue;
    const heading=element.dataset.historyHeading||sessionHeading(session,session.assignments?.[0]);
    const text=element.dataset.schedulePart==='time'?scheduleDateLabel(session):
      element.dataset.schedulePart==='combined'?heading+' · '+scheduleDateLabel(session):heading;
    if(element.textContent!==text)element.textContent=text;
  }
}
function scheduleLabel(tag,part,session,heading) {
  const node=text(tag,'');
  if(heading)node.dataset.historyHeading=heading;
  node.dataset.scheduleKey=String(session.sessionNumber);node.dataset.schedulePart=part;
  return node;
}
function cellButton(student,cell,onOpen,session={sessionNumber:cell.sessionNumber}) {
  const button=text('button',labels[cell.status]||'Chưa xác nhận','overview-cell '+cell.status);
  button.type='button';
  button.setAttribute('aria-label',student.name+' · '+sessionHeading(session,session.assignments?.[0])+' · '+button.textContent);
  button.addEventListener('click',()=>onOpen(student,cell));
  return button;
}
export function renderCourseOverview(root,overview,{filter='',onOpen,onComment,onJourney}) {
  root.classList.add('referenceRegion');
  painters.set(root,{overview,options:{filter,onOpen,onComment,onJourney}});
  const students=overview.students.filter(s=>!filter||s.cells.some(c=>c.status===filter));
  const withNotes=overview.portalSchedule?new Set(students.flatMap(student=>student.cells.filter(cell=>cell.sessionComment||cell.hasOwnDraft||cell.hasLocalDraft||cell.testResult||cell.submissionId).map(cell=>cell.sessionNumber))):null;
  const sessions=overview.portalSchedule?overview.sessions.filter(session=>session.erpSessionId||session.assignments?.length
    ||session.sessionKind==='test'||withNotes.has(session.sessionNumber)):overview.sessions;
  const groups=historyGroups(overview,sessions);
  const header=group=>group.slots.length>1||['review','stale'].includes(group.status)?historyLabel(group):'';
  const cellsFor=student=>new Map(student.cells.map(cell=>[cell.sessionNumber,cell]));
  function appendEntries(parent,group,student,cells,mobile){
    const members=historyMembers(group,cells);
    for(const entry of members){
      const {row:session,cell}=entry;if(!cells.has(session.sessionNumber))continue;
      const wrap=text('div','','history-entry');wrap.dataset.historyTarget=JSON.stringify([mobile,student.studentRef,session.sessionNumber]);
      if(members.length>1)wrap.append(text('small',historyCellLabel(entry),'history-subject'));
      const open=cellButton(student,cell,onOpen,session);
      if(members.length>1)open.setAttribute('aria-label',open.getAttribute('aria-label')+' · '+historyCellLabel(entry));
      wrap.append(open);
      const preview=commentPanel(cell.sessionComment,{compact:true});if(preview)wrap.append(preview);
      if(cell.hasOwnDraft||cell.hasLocalDraft)wrap.append(text('small','Nháp riêng','history-subject'));
      if(onComment&&!['review','cancelled','stale'].includes(group.status)){
        const button=text('button',preview?'Nhận xét':'Thêm nhận xét','mini-action');
        button.type='button';button.addEventListener('click',()=>onComment(student,cell));wrap.append(button);
      }
      parent.append(wrap);
    }
  }
  const table=document.createElement('table');table.className='overview-table';
  const head=document.createElement('thead'),headRow=document.createElement('tr');
  headRow.append(text('th','Học viên'));
  for (const group of groups) {
    const session=historyMembers(group)[0].row;
    const cell=text('th','');
    cell.append(scheduleLabel('span','heading',session,header(group)),scheduleLabel('small','time',session));headRow.append(cell);
  }
  head.append(headRow);table.append(head);
  const body=document.createElement('tbody');
  for (const student of students) {
    const row=document.createElement('tr');
    const name=text('th',student.name+(student.discriminator?' · '+student.discriminator:'')+(student.current?'':' · roster lịch sử'));
    if(onJourney){const button=text('button','Hành trình riêng ↗','mini-action');button.type='button';button.addEventListener('click',()=>onJourney(student));name.append(button);}row.append(name);
    const cells=cellsFor(student);
    for(const group of groups){
      const td=document.createElement('td');appendEntries(td,group,student,cells,false);row.append(td);
    }
    body.append(row);
  }
  table.append(body);
  const scroll=document.createElement('div');scroll.className='overview-table-scroll';scroll.tabIndex=0;scroll.append(table);
  const mobile=document.createElement('div');mobile.className='overview-mobile-list';
  for (const student of students) {
    const card=document.createElement('details');card.append(text('summary',student.name+(student.discriminator?' · '+student.discriminator:'')+' · '+student.completeCount+' phiếu hoàn tất'));
    if(onJourney){const button=text('button','Hành trình riêng ↗','mini-action');button.type='button';button.addEventListener('click',()=>onJourney(student));card.append(button);}
    const cells=cellsFor(student);card.dataset.owner=student.studentRef;
    for(const group of groups){
      const row=document.createElement('div');row.className='overview-mobile-session';
      row.append(scheduleLabel('b','combined',historyMembers(group,cells)[0].row,header(group)));
      appendEntries(row,group,student,cells,true);card.append(row);
    }
    mobile.append(card);
  }
  root.replaceChildren(...(students.length?[scroll,mobile]:[text('p','Chưa có học viên phù hợp bộ lọc.')]));
  updateCourseOverviewSchedule(root,overview);
}

export function renderQuestionAnalytics(root,analytics,{onStudent}) {
  root.classList.add('referenceRegion');
  const cards=[...analytics.items].sort((a,b)=>(b.counts.incorrect||0)-(a.counts.incorrect||0)).map(item=>{
    const card=document.createElement('details');card.className='analytics-question';
    const summary=text('summary','Câu '+item.position+'. '+item.prompt);
    const counts=item.counts;
    summary.append(text('small',item.objective
      ?counts.incorrect+'/'+counts.graded+' học viên đã chấm chọn sai · '+counts.pending+' chờ chấm · '+counts.manual+' cần chấm/kiểm tra'
      :counts.answered+'/'+counts.visible+' đã trả lời · chưa chấm đúng/sai'));
    card.append(summary,text('p','Phạm vi: '+counts.roster+' trong roster; '+counts.submitted+' nộp cuối; '
      +counts.hidden+' không hiện câu; '+counts.unanswered+' để trống.','muted'));
    if (!item.objective&&item.choices.length) card.append(text('p','Các lựa chọn dưới đây là lời tự khai của học viên, không phải kết luận lỗi.','muted'));
    for (const choice of item.choices.filter(c=>c.count)) {
      card.append(text('p',choice.label+' · '+choice.count+' học viên chọn'+(item.objective?' · '+choice.incorrect+' chọn sai':'')));
    }
    for (const student of item.students) {
      const button=text('button',student.name+(student.discriminator?' · '+student.discriminator:'')+' · '+({correct:'Đúng',incorrect:'Sai',pending:'Chờ chấm',manual_review:'Cần kiểm tra',ungraded:'Chưa chấm đúng/sai'}[student.verdict]||student.verdict),'button text-button');
      button.type='button';button.addEventListener('click',()=>onStudent(student));card.append(button);
    }
    return card;
  });
  const scores=new Map();
  for(const item of analytics.items) for(const student of item.students) {
    if(!scores.has(student.studentRef)) scores.set(student.studentRef,{...student,correct:0,incorrect:0,ungraded:0});
    const total=scores.get(student.studentRef);
    if(item.objective&&['correct','incorrect'].includes(student.verdict))total[student.verdict]++;
    else total.ungraded++;
  }
  const correct=analytics.items.reduce((n,i)=>n+(i.objective?i.counts.correct:0),0),incorrect=analytics.items.reduce((n,i)=>n+(i.objective?i.counts.incorrect:0),0);
  const summary=document.createElement('div');summary.className='basicAnalyticsSummary';
  for(const [label,value] of [['Bài nộp hiện hành',analytics.submittedCount],['Câu trả lời đúng',correct],['Câu trả lời sai',incorrect]]){
    const card=document.createElement('article');card.append(text('small',label),text('strong',value));summary.append(card);
  }
  const people=document.createElement('section');people.className='basicStudentScores';people.append(text('h3','Đúng và sai của từng học viên'));
  const table=document.createElement('table'),head=document.createElement('tr');for(const label of ['Học viên','Đúng','Sai','Chưa chấm / không áp dụng'])head.append(text('th',label));
  const thead=document.createElement('thead');thead.append(head);table.append(thead);const tbody=document.createElement('tbody');
  for(const person of scores.values()){
    const row=document.createElement('tr'),name=document.createElement('td'),button=text('button',person.name+(person.discriminator?' · '+person.discriminator:''),'button text-button');
    button.type='button';button.addEventListener('click',()=>onStudent(person));name.append(button);row.append(name);
    for(const value of [person.correct,person.incorrect,person.ungraded])row.append(text('td',value));tbody.append(row);
  }
  table.append(tbody);people.append(table);
  root.replaceChildren(summary,people,text('h3','Câu có nhiều học viên sai nhất'),text('p','Xếp theo số câu trả lời sai đã chấm; câu mở và điểm tự khai không tính đúng/sai.','muted'),...cards);
}

export function renderSessionDetail(root,detail,options={}) {
  renderSessionReview(root,detail,options);
}
