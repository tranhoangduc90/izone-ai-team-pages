export function copiedPracticeLink(query,context){
  return query.get('from')==='lesson8'&&!query.has('documentId')&&!context&&
 query.get('workspace')==='k67'&&query.get('mode')==='student'&&
 /^hw-(?:k67-writing-lesson8-[1-9]\d{0,17}|classroom-writing-lesson8-[1-9]\d{0,19}-[1-9]\d{0,19})$/.test(query.get('assignment'));
}
