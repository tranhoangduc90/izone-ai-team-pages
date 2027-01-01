'use strict'
function meaning(value){
 return value.normalize('NFC').replace(/\s+/gu,' ').replace(/[ .,!?;:…。！？]+(?=→|$)/gu,'').replace(/→ /gu,'→').trimStart()
}
function fingerprint(i){
 return JSON.stringify([i.targets[0].id,meaning(i.targets[0].text),i.stance,i.tags,i.steps?.map(meaning),i.chain?.map(meaning)])
}
const outcome=j=>j.answer.status==='D'?'Đạt':j.answer.status==='B'?'Cần bổ sung':'Cần xem lại'
globalThis.ffCompare={meaning,fingerprint,outcome}
