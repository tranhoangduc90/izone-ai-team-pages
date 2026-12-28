const id=x=>typeof x==='string' && x.trim().length>0;
const hex=x=>id(x)&&/^[a-f0-9]{64}$/.test(x);
const band=x=>typeof x==='number' && x>=0 && x<=9 && Number.isInteger(2*x);
const clear=v=>Array.isArray(v)&&v.length===0;
export function matches(s,p){
  const a=s?.reviewAccess,w=s?.sections?.writing,r=s?.writingReview,c=p?.candidate;
  if(a?.enabled!==true || !hex(a.accountKey)||!hex(a.imageSha)||
     ![s.classId,s.studentId,s.id,a.examId].every(id)||!/^mock-test-k56-[a-z0-9]{1,32}$/.test(a.examId)||
     s.phase!=='complete'||w?.result?.status!=='review_required'||r?.reason!=='short_high'||
     r.additional!==null||!clear(r.criteria)||p?.status!=='review_required'||
     p.additional?.reason!==null||!clear(p.additional.criteria)||
     p.examId!==a.examId||p.imageSha!==a.imageSha||p.attemptId!==s.id||
     p.studentId!==s.studentId||p.classId!==s.classId||!id(p.essay)||
     typeof w.answers?.essay!=='string'||p.essay!==w.answers.essay.trim()||
     p.wordCount!==p.essay.split(/\s+/u).length||!hex(p.snapshot)||!id(p.receipt)||
     !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(p.receipt)||
     !band(c?.band)||!Array.isArray(c.criteria)||c.criteria.length!==4)return false;
  let total=0;
  for(const [i,row] of c.criteria.entries()){
    if(row?.code!==['TA','CC','LR','GRA'][i]||!band(row.band)||!id(row.feedback))return false;
    total+=row.band;
  }
  return c.band===Math.floor(total/2)/2 && c.criteria.some(row=>row.band>=6);
}
