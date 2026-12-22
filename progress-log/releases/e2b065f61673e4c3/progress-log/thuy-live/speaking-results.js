import {node} from '/izone-ai-team-pages/progress-log/releases/e2b065f61673e4c3/progress-log/session-comments.js';

const views=new WeakMap();
const fold=value=>String(value).normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('vi').replaceAll('đ','d');
const collator=new Intl.Collator('vi',{sensitivity:'base',numeric:true});
const byName=(a,b)=>collator.compare(a.name,b.name)||a.studentRef.localeCompare(b.studentRef);
const fmt=n=>String(n).padStart(2,'0');

export function speakingScore(student,live){
  if(student.submissionId||live?.submissionId){
    if(!live?.submissionId||student.submissionId&&student.submissionId!==live.submissionId)return null;
    const graded=(live.gradingResult?.items||[]).filter(item=>item.maxScore>0&&
      Number.isFinite(item.scoreEarned)&&['correct','incorrect','partial'].includes(item.verdict));
    if(!graded.length)return null;
    return {earned:graded.reduce((n,x)=>n+x.scoreEarned,0),total:graded.reduce((n,x)=>n+x.maxScore,0),provisional:false};
  }
  const parts=(student.checkpointScores||[]).filter(part=>part.maxScore>0&&Number.isFinite(part.scoreEarned)&&
    student.checkpoints?.some(c=>c.blockId===part.blockId));
  return parts.length?{earned:parts.reduce((n,x)=>n+x.scoreEarned,0),
    total:parts.reduce((n,x)=>n+x.maxScore,0),provisional:true}:null;
}

export function speakingOrder(a,b,direction=1){
  const left=a.speakingStats,right=b.speakingStats;
  return Number(left?.count==null)-Number(right?.count==null)||
    direction*((left?.count||0)-(right?.count||0))||((left?.latest||0)-(right?.latest||0))||byName(a,b);
}
const btn=(text,style)=>{const el=node('button',text,style);el.type='button';return el;};

function createView(root,key){
  const panel=node('div','','speaking-results');
  const top=node('div','','speaking-top'),search=node('input');
  search.type='search';search.placeholder='Tìm học viên';search.setAttribute('aria-label',search.placeholder);
  top.append(node('h2','Kết quả của từng học viên'),search);
  const table=node('table','','speaking-table'),head=table.createTHead().insertRow(),body=table.createTBody();
  const labels=['Học viên','Điểm quiz','Số lần được gọi','Lần gọi gần nhất','Speaking'];
  for(const label of labels){const cell=node('th',label);cell.scope='col';head.append(cell);}
  const sort=btn('','speaking-sort');head.cells[2].replaceChildren(sort);
  const foot=node('p','Chỉ tính nhận xét đã lưu và còn hiển thị đến hết buổi đang xem.','speaking-note');
  panel.append(top,table,foot);root.replaceChildren(panel);
  const view={key,panel,options:null,order:1,ref:null,entry:null,rows:new Map()};
  const empty=node('tr','','speaking-empty');empty.insertCell().colSpan=5;
  empty.cells[0].textContent='Không tìm thấy học viên.';
  const close=()=>{
    const anchor=view.rows.get(view.ref);
    for(const dialog of view.entry?.querySelectorAll('dialog[open]')||[])dialog.close();
    view.entry?.remove();
    view.entry=null;view.ref=null;
    if(anchor){anchor.row.classList.remove('speaking-selected');anchor.toggle.textContent='Nhận xét';anchor.toggle.setAttribute('aria-expanded','false');}
  };
  function open(ref){
    const {dashboard,canEdit,mount}=view.options;
    const student=dashboard.students.find(s=>s.studentRef===ref);
    if(!student||!canEdit)return;
    const same=ref===view.ref;
    close();
    const {row,toggle}=view.rows.get(ref);
    if(same){toggle.focus({preventScroll:true});view.paint();return;}
    const entry=node('tr','','speaking-entry'),cell=entry.insertCell();
    cell.colSpan=5;view.ref=ref;view.entry=entry;
    row.classList.add('speaking-selected');row.after(entry);
    toggle.setAttribute('aria-expanded','true');toggle.textContent='Thu gọn';
    mount(cell,student);
    entry.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||event.defaultPrevented||entry.querySelector('dialog[open]'))return;
      event.preventDefault();close();toggle.focus({preventScroll:true});view.paint();
    });
    row.scrollIntoView({block:'start'});
  }
  function createRow(ref){
    const row=node('tr');row.dataset.student=ref;
    const name=btn('','speaking-name'),extra=node('small'),scoreCell=node('td'),count=node('td'),last=node('td');
    const action=node('td'),toggle=btn('Nhận xét','speaking-toggle'),stamp=node('small','','speaking-stamp');
    toggle.setAttribute('aria-expanded','false');
    toggle.addEventListener('click',()=>open(ref));
    name.addEventListener('click',()=>{
      const person=view.options.dashboard.students.find(s=>s.studentRef===ref);
      if(person){close();view.options.onOpen(person);}
    });
    action.append(toggle,stamp);
    const first=node('td');first.append(name,extra);
    row.append(first,scoreCell,count,last,action);
    return {row,toggle,name,extra,scoreCell,count,last,stamp};
  }
  view.paint=()=>{
    const {dashboard,liveByStudent,canEdit,hasDraft}=view.options;
    const query=fold(search.value.trim());
    const sorted=dashboard.students.filter(s=>fold(s.name).includes(query)).sort((a,b)=>speakingOrder(a,b,view.order));
    const ids=new Set(sorted.map(s=>s.studentRef));
    if(view.ref&&(!ids.has(view.ref)||!canEdit))close();
    const pinned=view.ref?view.rows.get(view.ref).row:null;
    // An autosave badge can make the student row taller even without a reorder.
    // Anchor the editor itself so the teacher keeps reading at the same position.
    const anchor=pinned?view.entry.getBoundingClientRect().top:null;
    const set=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
    const direction=view.order===1?'ascending':'descending';
    if(head.cells[2].getAttribute('aria-sort')!==direction){
      head.cells[2].setAttribute('aria-sort',direction);
      sort.textContent=labels[2]+(view.order===1?' ↑':' ↓');
    }
    if(sorted.length)empty.remove();else if(!empty.parentNode)body.append(empty);
    for(const [id,item] of view.rows)if(!ids.has(id)){item.row.remove();view.rows.delete(id);}
    const order=[];
    for(const s of sorted){
      const {studentRef:ref,speakingStats:stats}=s;
      if(!view.rows.has(ref))view.rows.set(ref,createRow(ref));
      const item=view.rows.get(ref);
      order.push(item.row);
      set(item.name,s.name);set(item.extra,s.discriminator||'');
      item.name.title='Xem bài của '+s.name;
      const score=speakingScore(s,liveByStudent.get(ref));
      const value=score?score.earned+' / '+score.total:'—';
      const badge=score?.provisional?'Tạm tính':'';
      if(item.scoreCell.textContent!==value+badge){
        item.scoreCell.textContent=value;
        if(badge)item.scoreCell.append(node('small',badge,'speaking-estimate'));
      }
      const unknown=!stats||stats.unavailable?'Chưa tải được lịch sử':'Chưa có dữ liệu';
      const text=stats?.count==null?unknown:stats.count+' lần';
      if(item.count.textContent!==text){
        if(stats?.count==null)item.count.textContent=text;
        else item.count.replaceChildren(node('strong',String(stats.count)),document.createTextNode(' lần'));
      }
      set(item.last,stats?.latest?'Buổi '+fmt(stats.latest):stats?.count==null?unknown:'—');
      item.toggle.hidden=!canEdit;
      const hasNote=s.sessionComment?s.sessionComment.visibility==='visible':!!s.teacherSessionFeedback?.noteText;
      set(item.stamp,canEdit&&hasDraft(s)?'Có nháp':hasNote?'Đã nhận xét':canEdit?'':'Chưa nhận xét');
    }
    // Reorder *other* rows around the mounted editor. Never detach a focused textarea.
    let cursor=body.firstElementChild;
    for(const row of order){
      if(row===pinned){
        while(cursor&&cursor!==pinned){
          const next=cursor.nextElementSibling;body.append(cursor);cursor=next;
        }
        cursor=view.entry.nextElementSibling;
      }else if(row!==cursor)body.insertBefore(row,cursor);
      else cursor=cursor.nextElementSibling;
    }
    if(pinned&&view.entry?.getBoundingClientRect().bottom>0&&anchor<window.innerHeight){
      const diff=view.entry.getBoundingClientRect().top-anchor;
      if(Math.abs(diff)>1)window.scrollBy(0,diff);
    }
  };
  search.addEventListener('input',view.paint);
  sort.addEventListener('click',()=>{view.order*=-1;view.paint();});
  return view;
}
export function renderSpeakingRoster(root,options){
  const {dashboard,reviewerKey}=options;
  const key=[reviewerKey,dashboard.classId,dashboard.assignmentId,dashboard.sessionNumber,dashboard.portalSessionId].join(':');
  let view=views.get(root);
  if(view?.key!==key||view.panel.parentElement!==root){
    view=createView(root,key);views.set(root,view);
  }
  view.options=options;view.paint();
}
