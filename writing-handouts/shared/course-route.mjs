// Preserve the established personal, embedded, teacher and test entry points.
export function useVerifiedPractice(query){
  return !['assignment','documentId','from','embedded','ticket'].some(key=>query.has(key))
    &&query.get('mode')!=='teacher'&&query.get('class')!=='CODEXID261018'&&!query.get('class')?.startsWith('DEMO');
}
export function responseAction(version,active,status,opened){
  if(version!==active)return 'ignore';
  if(opened&&(status===401||status===403))return 'verify';
  return 'accept';
}
