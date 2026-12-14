import test from 'node:test';
import assert from 'node:assert/strict';
import {distinctWorksheets,historyGroups,historyLabel,historyMembers,historyCards} from '../progress-log/session-history.js';
import {applyCalendarToJourney} from '../progress-log/portal-calendar.js';

const pairs=[[2,100],[3,99],[4,98],[5,97],[8,95],[9,94],[10,93],[11,92],[13,91],[26,90],[31,89]];
function fixture(){
 const rows=[...Array.from({length:31},(_,i)=>i+1),96,...pairs.map(pair=>pair[1])];
 const sessions=rows.map(sessionNumber=>{
   const master=pairs.find(pair=>pair[1]===sessionNumber)?.[0]||sessionNumber;
   const n=master===7?6:master===96?7:master;
   const assigned=master===sessionNumber&&[2,3,4,5,6,8,9,10,11].includes(master);
   return {sessionNumber,erpSessionId:String(4000+n),sessionDate:n===7?'2026-10-08':'2026-10-05',
      scheduleStatus:'connected',portalSessionNumber:n,assignmentId:assigned?'form-'+master:null};
 });
 const links=sessions.map(s=>({storageSessionNumber:s.sessionNumber,id:s.erpSessionId,
   ...(s.sessionNumber===6?{historyConflict:true}:{}),...(s.sessionNumber>=89?{commentSlot:'preview'}:{})}));
 const entries=[...new Map(sessions.map(s=>[s.erpSessionId,{id:s.erpSessionId,sessionNumber:s.portalSessionNumber,status:'active',date:s.sessionDate}])).values()];
 return {classId:'c1',student:{studentRef:'p'},sessions,portalSchedule:{links,entries,stale:false,version:'v1'}};
}
test('43 dòng lịch sử, 11 cặp đã xác minh, một buổi học bù riêng và một đích mâu thuẫn',()=>{
 const view=fixture(),before=JSON.stringify(view),groups=historyGroups(view);
 assert.equal(groups.length,32);
 assert.equal(groups.filter(g=>g.slots.length===2).length,11);
 for(const [n,alt] of pairs){
   const group=groups.find(g=>g.display===n);
   assert.deepEqual(group.slots.map(x=>x.row.sessionNumber),[n,alt]);
   if(group.slots[0].row.assignmentId)assert.equal(historyMembers(group)[0].row.sessionNumber,n);
 }
 assert.equal(historyMembers(groups.find(g=>g.display===7))[0].row.sessionNumber,96);
 assert.equal(groups.filter(g=>g.status==='review').length,1);
 assert.match(historyLabel(groups.find(g=>g.status==='review')),/đối chiếu/iu);
 assert.equal(JSON.stringify(view),before);
});
test('Không lẫn lớp hoặc người, không suy lịch khi mất mã, nguồn lỗi, trùng mã nguồn hoặc đã nghỉ',()=>{
 for(const change of [
   (v,x)=>{x.classId='other';},(v,x)=>{x.studentRef='other';},(v,x)=>{delete x.erpSessionId;},
   (v,x)=>{x.scheduleStatus='needs_review';},(v,x)=>{x.scheduleStatus='cancelled';},
   (v,x)=>{v.portalSchedule.links.find(l=>l.storageSessionNumber===100).reviewRequired=true;},
   v=>{v.portalSchedule.entries.push({...v.portalSchedule.entries.find(s=>s.sessionNumber===2)});},
   v=>{v.portalSchedule.stale=true;},v=>{v.portalSchedule.ambiguous=true;}
 ]){
  const v=fixture();change(v,v.sessions.find(s=>s.sessionNumber===100));
  assert.ok(!historyGroups(v).some(g=>g.slots.some(s=>s.row.sessionNumber===2)&&g.slots.length>1));
 }
 const moved=fixture(),cal=structuredClone(moved.portalSchedule);
 cal.version='v2';const slot=cal.entries.find(x=>x.sessionNumber===2);
 slot.startsAt='2026-11-14 19:00:00';slot.date='2026-11-14';slot.sessionNumber=35;
 const next=applyCalendarToJourney(moved,cal);
 assert.equal(historyGroups(next).filter(g=>g.display===35).length,1);
 assert.equal(next.sessions[1].sessionNumber,2);
 assert.equal(next.sessions[1].sessionDate,slot.date);assert.equal(next.sessions[1].sessionStartTime,'19:00:00');
 assert.equal(historyGroups({...next,sessions:[...next.sessions].reverse()}).length,32);
});
test('Một buổi có nhiều phiếu, điểm Test, nháp, nhận xét và lịch sử không có phiếu',()=>{
 const v=fixture(),extra=v.sessions.find(x=>x.sessionNumber===100);
 const second=()=>historyCards(v,v.sessions).items.find(x=>x.sessionNumber===100);
 assert.equal(second(),undefined);
 for(const [name,value] of Object.entries({hasOwnDraft:true,hasLocalDraft:true,submissionId:'receipt',assignmentId:'other',testResult:{},sessionComment:{visibility:'visible'},sessionKind:'test',teacherSessionFeedback:'Giữ'})){
   extra[name]=value;assert.ok(second(),name);delete extra[name];
 }
 const duplicate={assignmentId:'same'};assert.equal(distinctWorksheets([duplicate,duplicate,{assignmentId:'another'}]).length,2);
 assert.equal(historyCards(v,v.sessions).items.some(x=>x.sessionNumber===96),true);
});
