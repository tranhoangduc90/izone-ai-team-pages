import {policyFor,modeNames,groups,breakdown,graded,reviewPlan} from '/izone-ai-team-pages/progress-log/releases/2183e7b01d85e3ff/progress-log/answer-policy.js';
const node=(tag,label)=>{const n=document.createElement(tag);if(label)n.textContent=label;return n;};
export function createPolicyControls(draft,readonly,changed,repaint){
  const form=draft.definition;
  const listeners=[];
  const refresh=()=>listeners.forEach(f=>f());
  const observe=f=>{listeners.push(f);f()};
  const update=(obj,key,value)=>{obj[key]=value;refresh();changed()};
  function buttons(host){
    if(form.answerPolicyVersion!==2){
      const old=node('p','Phiếu cũ · Giữ nguyên cách công bố đáp án khi lưu.');
      if(!readonly&&!['34','45'].includes(form.courseCode)){
        const migrate=node('button','Thiết lập ba cấp');migrate.className='button';migrate.type='button';
        migrate.onclick=()=>{
          const next={...form,answerPolicyVersion:2,answerReleasePolicy:form.answerReleasePolicy==='immediate'?'immediate':'teacher_release'};
          if(!confirm('Dùng thiết lập mới cho bản nháp này? Các phiếu đã giao giữ nguyên. Quy tắc ẩn mặc định cũ cho phép giảng viên mở được chuyển thành “Giảng viên mở”.\n\n'+reviewPlan(next)))return;
          Object.assign(form,next);changed();repaint();
        };
        old.append(' ',migrate);
      }
      host.append(old);return;
    }
    const group=node('section');group.className='pl-policy';
    const head=node('strong','Thời điểm xem đáp án');group.append(head);
    const options=node('div');options.className='pl-rule-options';
    for(const id of ['teacher_release','immediate','hidden']){
      const label=node('label'),input=node('input');input.type='radio';input.name='form-answer-timing';input.value=id;
      input.checked=form.answerReleasePolicy===id;input.disabled=readonly;
      input.onchange=()=>{if(input.checked)update(form,'answerReleasePolicy',id)};
      label.append(input,' '+modeNames[id]);options.append(label);
    }
    const note=node('p');note.className='help';note.setAttribute('aria-live','polite');
    const detail=node('details'),title=node('summary','Kiểm tra trước khi giao'),report=node('div');
    detail.append(title,report);
    observe(()=>{
      const immediate=form.blocks.flatMap(b=>groups(form,b).immediate);
      note.textContent='Điểm tự chấm hiện sau khi nộp phần. '+(immediate.length?'Mở ngay '+immediate.length+' câu ('+immediate.join(', ')+'). ':'')+'Thiết lập riêng của phần và câu được giữ khi đổi mặc định.'+
        (form.blocks.some(b=>groups(form,b).hidden.length)?' Câu luôn ẩn vẫn tính điểm. Học viên có thể suy ra đúng sai từ điểm tổng.':'');
      report.replaceChildren();
      for(const block of form.blocks){
        const line=node('p',block.title+' · '+breakdown(groups(form,block)));
        const exceptions=block.items.filter(i=>graded(i)&&i.releasePolicy&&i.releasePolicy!=='inherit');
        for(const i of exceptions){
          const link=node('button','Câu '+i.position+' · '+modeNames[i.releasePolicy]);link.type='button';link.className='button text-button';
          link.onclick=()=>{const target=document.querySelector('[data-policy-item="'+i.itemVersionId+'"]');if(target){target.open=true;target.querySelector('select')?.focus();target.scrollIntoView({block:'center'})}};
          line.append(' ',link);
        }
        report.append(line);
      }
    });
    group.append(options,note,detail);host.append(group);
  }
  function select(host,block,item){
    if(form.answerPolicyVersion!==2||item&&!graded(item))return;
    const obj=item||block,wrap=node(item?'details':'section'),label=node('label'),select=node('select');
    wrap.className='pl-policy pl-policy-small';
    const parent=!item||form.blocks.length===1?'phiếu':'phần';
    const caption=item?'Đáp án câu '+item.position:'Đáp án phần '+(form.blocks.indexOf(block)+1);
    const summary=node('summary');
    if(item){wrap.dataset.policyItem=item.itemVersionId;wrap.append(summary)}
    select.setAttribute('aria-label',caption);select.disabled=readonly;
    for(const [value,text] of Object.entries({inherit:'Theo '+parent,...modeNames}))select.add(new Option(text,value));
    select.value=obj.releasePolicy||'inherit';
    select.onchange=()=>update(obj,'releasePolicy',select.value);
    const note=node('span');note.className='help';
    observe(()=>{
      const own=select.value!=='inherit';
      const actual=policyFor(form,block,item||{});
      const source=own?'chỉnh riêng':item&&block.releasePolicy&&block.releasePolicy!=='inherit'?'theo phần '+block.title:'theo phiếu';
      summary.textContent='Xem đáp án · '+modeNames[actual]+' ('+source+')';
      note.textContent=item?'Chọn “Theo '+parent+'” để dùng lại mặc định.':modeNames[actual]+' · '+source+' · '+breakdown(groups(form,block));
    });
    label.append(caption,select);wrap.append(label,note);host.append(wrap);
  }
  return {buttons,select,refresh};
}

