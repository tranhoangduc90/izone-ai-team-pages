// Question numbers stay as they appear in the source paper, including skipped passages.
export function assignedRanges(ids){
 const rows=[];
 for(const id of ids){
  const n=Number(id),last=rows.at(-1);
  if(!Number.isInteger(n)||n<1||n>40||last&&n<=last.end)throw Error('Invalid question order');
  if(last&&n===last.end+1)last.end=n;
  else rows.push({start:n,end:n});
 }
 const label=rows.map(r=>r.start===r.end?String(r.start):r.start+'–'+r.end).join(' và ');
 const skipped=rows.slice(1).map((r,i)=>'Sau câu '+rows[i].end+', em chuyển thẳng sang câu '+r.start+'.').join(' ');
 return {label,skipped};
}
