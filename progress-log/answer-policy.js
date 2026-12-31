// The version is opt-in. Never reinterpret old assignments.
const modes = ['hidden','immediate','teacher_release'];
export function policyFor(form, block, item) {
  const parent = form.answerReleasePolicy;
  const section = block.releasePolicy ?? 'inherit';
  const own = item.releasePolicy ?? 'inherit';
  if (!modes.includes(parent) || (section !== 'inherit' && !modes.includes(section)) ||
      (own !== 'inherit' && !modes.includes(own))) return 'hidden';
  if (own !== 'inherit') return own;
  if (section !== 'inherit') return section;
  return parent;
}

export function canReview(mode, submitted, opened) {
  return submitted === true && (mode === 'immediate' || (mode === 'teacher_release' && opened === true));
}

export const modeNames={hidden:'Luôn ẩn',teacher_release:'Giảng viên mở',immediate:'Sau khi nộp'};
export const graded = i=>i.maxScore>0 && i.graderType!=='none';
export function groups(form,block){
  const by={immediate:[],teacher_release:[],hidden:[]};
  for(const item of block.items.filter(graded)) by[policyFor(form,block,item)].push(item.displayNumber||item.position);
  return by;
}
export function breakdown(by,opened=false){
  const now=by.immediate.length,wait=by.teacher_release.length,n=by.hidden.length;
  if(!now&&!wait&&!n)return 'Không có câu tự chấm';
  return [opened?(now+wait)+' câu đã mở':now+' câu mở ngay',!opened&&wait+' câu chờ mở',n+' câu luôn ẩn'].filter(Boolean).join(' · ');
}
export function reviewPlan(form) {
  return form.blocks.map((block,i)=>{
    const by=groups(form,block);
    return (block.title||'Phần '+(i+1))+' — '+breakdown(by)+
      (by.immediate.length?'\nHiện ngay câu '+by.immediate.join(', '):'')+
      (by.hidden.length?'\nLuôn ẩn câu '+by.hidden.join(', '):'');
  }).join('\n\n');
}

