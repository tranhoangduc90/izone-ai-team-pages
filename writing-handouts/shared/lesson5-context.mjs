const key='izone:writing67:lesson5-entry';
const valid=entry=>/^hw-classroom-writing-lesson4-[1-9]\d{0,19}-[1-9]\d{0,19}$/.test(entry?.assignmentId||'')&&
  /^[\w-]{20,200}$/.test(entry?.documentId||'');

export function rememberLesson5Entry(entry){
  if(!valid(entry))throw Error('WRITING_ENTRY_REQUIRED');
  sessionStorage.setItem(key,JSON.stringify({assignmentId:entry.assignmentId,documentId:entry.documentId}));
}

export function lesson5Entry(query){
  if(query.get('from')!=='lesson4'||query.has('documentId'))return null;
  try{
    const entry=JSON.parse(sessionStorage.getItem(key));
    return valid(entry)&&entry.assignmentId===query.get('assignment')?entry:null;
  }catch{return null;}
}
