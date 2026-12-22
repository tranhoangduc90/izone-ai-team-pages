// A calendar key is evidence for presentation only. Storage numbers stay on the original objects.
// Each caller supplies a single authorized class and (when filtering) one person's records.
const number=value=>Number.isInteger(value)&&value>0;
const keyOf=value=>String(value??'').trim();
function isHistorical(row){
  return Boolean(row.assignmentId||row.assignments?.length||row.sessionKind==='test'||row.submissionId
    ||row.testResult||row.sessionComment||row.hasOwnDraft||row.hasLocalDraft||row.attendanceStatus||row.teacherSessionFeedback
    ||row.portalSync||row.draftRevision||row.draft||['complete','incomplete','test_result','test_pending'].includes(row.status)
    ||['complete','incomplete'].includes(row.completeness));
}

export function historyGroups(view,sessions=view.sessions||[],studentRef=view.student?.studentRef){
  const calendar=view.portalSchedule,links=new Map(),slots=new Map(),unsafe=new Set(),groups=new Map();
  const owner=keyOf(view.classId??view.class?.classId),person=keyOf(studentRef);
  for(const link of calendar?.links||[]){
    if(links.has(link.storageSessionNumber))unsafe.add(link.storageSessionNumber);
    links.set(link.storageSessionNumber,link);
  }
  for(const entry of calendar?.entries||[]){
    const id=keyOf(entry.id);slots.set(id,slots.has(id)?null:entry);
  }
  for(const row of sessions){
    const saved=row.sessionNumber,link=links.get(saved),id=keyOf(row.erpSessionId),slot=slots.get(id);
    const sameOwner=keyOf(row.classId??owner)===owner&&keyOf(row.studentRef??person)===person;
    const conflict=link?.historyConflict||link?.reviewRequired||row.conflict||unsafe.has(saved);
    const status=calendar?.stale||row.scheduleStatus==='temporarily_unavailable'?'stale':
      slot?.status==='cancelled'||row.scheduleStatus==='cancelled'?'cancelled':
      !calendar&&!row.scheduleStatus?'legacy':
      !owner||!sameOwner||!id||!number(saved)||conflict||calendar?.ambiguous||!link||keyOf(link.id)!==id
        ||slot?.status!=='active'||!number(slot.sessionNumber)||slot.sessionNumber!==row.portalSessionNumber
        ||row.scheduleStatus!=='connected'?'review':'connected';
    const confirmed=status==='connected',display=confirmed?slot.sessionNumber:status==='legacy'?row.portalSessionNumber??saved:saved;
    const key=JSON.stringify([owner,person,confirmed?id:null,confirmed?null:groups.size]);
    if(!groups.has(key))groups.set(key,{key,display,status,slots:[],first:saved});
    const group=groups.get(key);
    group.slots.push({row,commentSlot:link?.commentSlot});group.first=Math.min(group.first,saved);
  }
  return [...groups.values()].sort((a,b)=>a.display-b.display||a.first-b.first);
}
export function historyLabel(group){
  return group.status==='cancelled'?'Buổi đã nghỉ':group.status==='stale'?'Lịch tạm thời · Mục '+group.first:
    group.status==='review'?'Cần đối chiếu · Mục '+group.first:'Buổi '+group.display;
}
export function historyMembers(group,cells){
  const all=group.slots.map(({row,commentSlot})=>({row,commentSlot,cell:cells?.get(row.sessionNumber)??row}));
  if(all.length<2)return all;
  const data=all.filter(({row,cell})=>isHistorical(row)||isHistorical(cell));
  // A single published sheet takes precedence over an empty plan slot. A draft or note never disappears.
  if(!data.length)return [all.find(x=>x.commentSlot==='saved')||all.find(x=>x.commentSlot==='preview')||all[0]];
  return data;
}
export function historyCellLabel(entry){
  const {row,cell}=entry;
  const title=row.assignments?.find(a=>a.assignmentId===cell.assignmentId)?.title||row.title;
  const kind=title||(row.sessionKind==='test'||cell.testResult?'Test':cell.hasOwnDraft||cell.hasLocalDraft?'Nháp nhận xét':
    cell.sessionComment?'Nhận xét':cell.assignmentId?'Phiếu':'Lịch sử');
  return kind+' · Mục '+row.sessionNumber;
}
export function historyCards(view,rows){
  const groups=historyGroups(view,rows),items=[];
  for(const group of groups){
    const members=historyMembers(group);
    group.items=members.map(({row})=>{
      const warning=['stale','review','cancelled'].includes(group.status);
      const item=members.length>1||warning?{...row,historyCaption:members.length>1?'Mục '+row.sessionNumber:historyLabel(group)}:row;
      items.push(item);return item;
    });
  }
  return {groups,items};
}
// Retain the existing card nodes and their handlers across polling. A group never owns a submit action.
export function arrangeHistory(root,groups,cards){
  const ordered=[];
  for(const group of groups){
    const children=group.items.map(row=>cards.get(row.sessionNumber));
    if(children.length===1){ordered.push(children[0]);continue;}
    let section=children[0].parentElement;
    if(!section||section===root||section.dataset.historyGroup!==group.key){
      section=document.createElement('section');section.className='journey-history-group';
      section.dataset.historyGroup=group.key;
      section.append(document.createElement('h3'));
    }
    const heading=historyLabel(group);
    if(section.firstChild.textContent!==heading)section.firstChild.textContent=heading;
    place(section,[section.firstChild,...children]);ordered.push(section);
  }
  place(root,ordered);
}
function place(host,children){
  for(const [i,element] of children.entries())if(host.children[i]!==element)host.insertBefore(element,host.children[i]||null);
  for(const extra of [...host.children].slice(children.length))extra.remove();
}
export function distinctWorksheets(rows){
  const seen=new Set();
  return rows.filter(row=>{
    const id=row.assignmentId??row.assignment?.assignmentId;
    if(!id)return true;
    if(seen.has(id))return false;
    seen.add(id);return true;
  });
}
