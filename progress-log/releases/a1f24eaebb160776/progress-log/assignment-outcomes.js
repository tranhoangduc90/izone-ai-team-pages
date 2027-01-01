// Only named transaction rejections can unlock a target. No inference from a schedule read.
export const refreshErrors=new Set(['ERP_SESSION_NOT_CONFIRMED','ERP_SCHEDULE_UNAVAILABLE','ERP_SESSION_REVIEW_REQUIRED',
  'ASSIGNMENT_SESSION_CONFLICT','DRAFT_ROSTER_UNVERIFIED','DRAFT_ROSTER_CHANGED','CLASS_ACCESS_DENIED',
  'DRAFT_CLASS_ACCESS_DENIED','CLASS_STATUS_UNAVAILABLE','CLASS_NOT_ONGOING',
  'MAKEUP_NOT_ALLOWED','MAKEUP_EXPIRED','MAKEUP_ROSTER_UNVERIFIED',
  'ROSTER_SOURCE_UNAVAILABLE','ROSTER_READ_SUPERSEDED','ROSTER_SOURCE_INCOMPLETE','PROGRESS_ROSTER_IDENTITY_CONFLICT']);
const refusals=new Set([...refreshErrors,'LIBRARY_SOURCE_STALE','CATALOG_ARCHIVED','DRAFT_ANSWER_REQUIRED','DRAFT_IMPORT_REVIEW_REQUIRED']);
const same=(a,b)=>a?.classId===b.classId&&a.sessionNumber===b.sessionNumber;
export function outcomes(choices,results,version,validLink){
  const list=Array.isArray(results)?results:[];
  return choices.map(choice=>{
    const matches=list.filter(r=>same(r,choice));
    const [r]=matches,p=choice.portalTarget;
    if(matches.length!==1||!p?.id||!p.startsAt||r.portalTarget?.id!==p.id||r.portalTarget.startsAt!==p.startsAt)return null;
    if(r.ok===false){
      if(r.delivery!=null||!refusals.has(r.error)||list.some(x=>!choices.some(c=>same(x,c))))return null;
      return r;
    }
    const d=r.delivery;
    return r.ok===true&&!r.error&&same(d,choice)&&d.formVersionId&&(version===null||d.formVersionId===version)
      &&Number.isInteger(d.rosterCount)&&d.rosterCount>0&&validLink(d.publicToken)?r:null;
  });
}
