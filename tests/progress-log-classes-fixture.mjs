// Synthetic teacher workspace. Serve only from a temporary checkout on loopback.
if(!['127.0.0.1','localhost'].includes(location.hostname))throw Error('Loopback only');
const {createAssignmentDialog}=await import('../progress-log/teacher-assignment-dialog.js');
const template=new DOMParser().parseFromString(await (await fetch('../progress-log/teacher.html')).text(),'text/html');
for(const link of template.querySelectorAll('link[rel=stylesheet]')){
  link.href=new URL('../progress-log/'+link.getAttribute('href'),location.href);
  document.head.append(link);
}
document.body.classList.add('thuy-teacher');
const classes=['101','102','103'].map((class_id,i)=>({class_id,class_name:'IC'+(701+i),student_count:8}));
const entry={id:crypto.randomUUID(),source:'library',title:'Buổi luyện tập',definition:{blocks:[]},
  publication:{id:crypto.randomUUID(),formVersionId:crypto.randomUUID(),contentHash:'a'.repeat(64)}};
const history=[],records=[];
window.fixtureLog=history;
const dialog=createAssignmentDialog({
  getClasses:()=>classes,getPreferredClass:()=>classes[0].class_id,readDelivered:async()=>records.slice(),
  async request(path,options){
    if(path.startsWith('/teacher/form-ai-review?'))return {hash:entry.publication.contentHash,required:false};
    if(path.startsWith('/teacher/assignment-sessions?')){
      const classId=new URL(path,location.href).searchParams.get('classId');
      return {availability:{classId,scheduleStatus:'ready',rosterStatus:'verified',rosterCount:8,rosterRevision:'b'.repeat(64),
        sessions:[4,5].map(sessionNumber=>({sessionNumber,status:'available',date:'2027-01-0'+sessionNumber,
          portalTarget:{id:classId+sessionNumber,startsAt:'2027-01-0'+sessionNumber+' 09:00:00'}}))}};
    }
    if(path!=='/teacher/form-publications/'+entry.publication.id+'/assign')throw Error('Unexpected call');
    history.push(structuredClone(options.body));
    const results=[];
    for(const t of options.body.targets){
      if(location.search==='?b'&&t.classId==='103')continue;
      if(location.search==='?b'&&t.classId==='102'&&t.sessionNumber===4){
        results.push({...t,ok:false,error:'ERP_SESSION_REVIEW_REQUIRED',status:409,message:'Buổi trên Portal đã đổi. Hãy chọn lại buổi.'});
        continue;
      }
      const {classId,sessionNumber}=t;
      records.push({class_id:classId,session_number:sessionNumber,title:entry.title});
      results.push({...t,ok:true,delivery:{classId,sessionNumber,formVersionId:entry.publication.formVersionId,publicToken:crypto.randomUUID(),rosterCount:8}});
    }
    return {ok:true,delivery:{results}};
  }
});
const open=document.createElement('button');open.textContent='Giao bài tập';open.onclick=()=>dialog.open(entry);
document.body.append(open);open.click();
