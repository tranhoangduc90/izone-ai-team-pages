// Lesson 9 can show already saved Homework 8 work through its own teacher-scoped reads.
const stages=['Nguyên nhân','Tác động'];
const fields=[['topicSentence','Thông điệp'],['idea1','Ý 1'],['idea2','Ý 2']];
export function fashionPreparationLabel(row){
 const filled=row?.dashboard?.filled;
 return row?.sessionRef&&Number.isInteger(filled)&&filled>0
  ? 'Lesson 8 · '+filled+'/'+(row.dashboard.totalFields||6)+' ô đã lưu' : '';
}

export function createFashionPreparation({panel,request,scope,redraw}){
 panel.hidden=true;
 panel.className='recap';
 panel.id='fashion-preparation';
 panel.innerHTML='<h3>Homework Writing Lesson 8 · Dàn ý chuẩn bị</h3><p class="fine-print" data-preparation-status></p>'+
  stages.map((stage,i)=>'<section class="handout-body"><h4>Thân '+(i+1)+' · '+stage+'</h4>'+
   fields.map(([field,label])=>'<div class="teacher-response-field" hidden data-preparation-field="body'+(i+1)+'_'+field+
    '"><strong>'+label+'</strong><pre></pre></div>').join('')+'</section>').join('');
 const status=panel.querySelector('[data-preparation-status]');
 const answers=[...panel.querySelectorAll('[data-preparation-field]')];
 let rows=new Map(),pendingSummary,pendingDetail,visibleRef,revision;
 const current=expected=>{
  const now=scope();
  return now.classRef===expected.classRef&&now.epoch===expected.epoch;
 };
 function statusText(text){if(status.textContent!==text)status.textContent=text;}
 function clearDetail(){
  pendingDetail=null;visibleRef=null;revision=null;panel.hidden=true;
  for(const answer of answers){answer.hidden=true;answer.lastElementChild.textContent='';}
 }
 function reset(){pendingSummary=null;rows.clear();clearDetail();}
 async function detail(force=false){
  const expected=scope(),row=rows.get(expected.studentRef),label=fashionPreparationLabel(row);
  if(!label){if(visibleRef)clearDetail();return;}
  if(visibleRef!==row.sessionRef){clearDetail();visibleRef=row.sessionRef;statusText('Đang tải nội dung đã lưu…');}
  panel.hidden=false;
  if((!force&&revision===row.updatedAt)||
     (pendingDetail?.ref===row.sessionRef&&pendingDetail?.updatedAt===row.updatedAt))return;
  const attempt={ref:row.sessionRef,updatedAt:row.updatedAt};pendingDetail=attempt;
  const valid=()=>pendingDetail===attempt&&current(expected)&&scope().studentRef===expected.studentRef&&
   rows.get(expected.studentRef)?.sessionRef===attempt.ref;
  try{
   const {session}=await request('/sessions/'+encodeURIComponent(attempt.ref));
   if(!valid())return;
   if(session?.activity!=='lesson8'||session.ref!==attempt.ref||session.studentRef!==expected.studentRef||
      session.classRef!==expected.classRef||!session.responses){clearDetail();return;}
   const passed=['body1_topic','body2_topic'].filter(key=>session.steps?.[key]?.status==='passed').length;
   revision=attempt.updatedAt;
   statusText(label.replace('Lesson 8 · ','')+' · '+passed+'/2 thân đã đạt từng phần');
   for(const answer of answers){
    const value=session.responses[answer.dataset.preparationField];
    const text=typeof value==='string'&&value.trim()?value:'',body=answer.lastElementChild;
    if(body.textContent!==text){
     const selection=document.getSelection();
     if(selection&&!selection.isCollapsed&&(body.contains(selection.anchorNode)||body.contains(selection.focusNode))){
      revision=null;continue; // Retry this revision after the reader releases the selection.
     }
     body.textContent=text;
    }
    answer.hidden=!text;
   }
  }catch(error){
   if(!valid())return;
   if([401,403,404].includes(error.status)){clearDetail();return;}
   statusText('Chưa đọc được cập nhật Lesson 8. Hãy bấm Cập nhật bài để thử lại.');
  }finally{if(pendingDetail===attempt)pendingDetail=null;}
 }
 async function refresh(force=false){
  if(pendingSummary)return;
  const expected=scope(),attempt={};pendingSummary=attempt;
  try{
   const value=await request('/students?class='+encodeURIComponent(expected.classRef)+'&activity=lesson8');
   if(pendingSummary!==attempt||!current(expected)||value.activity!=='lesson8'||value.classRef!==expected.classRef||
      !Array.isArray(value.students))return;
   rows=new Map(value.students.map(row=>[row.studentRef,row]));
   redraw();
   void detail(force);
  }catch(error){
   if(pendingSummary!==attempt||!current(expected)||![401,403,404].includes(error.status))return;
   reset();redraw();
  }finally{if(pendingSummary===attempt)pendingSummary=null;}
 }
 return {label:studentRef=>fashionPreparationLabel(rows.get(studentRef)),refresh,detail,reset,clearDetail};
}
