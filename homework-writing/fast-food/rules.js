'use strict'
const rules={
 canSave:(key,data,rev)=>data.key===key && data.rev===rev,
 canSubmit:(status,missing)=>['draft','returned'].includes(status)&&missing===0,
 importable:(value,removed,ids,id)=>!value&&!removed&&!ids.includes(id),
 matchJob:(a,x)=>a.ticket===x.ticket && a.owner===x.owner && a.lesson===x.lesson && a.attempt===x.attempt,
 accept:(id,rev,out)=>out.revision===rev && out.results.length===1 && out.results[0].id===id,
 within:(used,added,limit)=>used+added<=limit,
 slot:(fields,step)=>fields[step-1],
 matches:(a,b)=>a.length===b.length&&a.every(x=>b.includes(x)),
 current:(item,source)=>item?.source===source,
}
globalThis.rules=rules
