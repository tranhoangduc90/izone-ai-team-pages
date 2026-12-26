import {node} from '/izone-ai-team-pages/progress-log/releases/b60ce2b6023106e2/progress-log/session-comments.js';
import {speakingPhrases} from '/izone-ai-team-pages/progress-log/releases/b60ce2b6023106e2/progress-log/speaking-phrases.js';

const number=n=>String(n).padStart(2,'0');
const date=day=>day?.split('-').reverse().join('/')||'';
function button(text,style='mini-action'){
  const el=node('button',text,style);
  el.type='button';
  return el;
}
function paragraphs(note) {
  if(!note.speaking)return [node('p',note.noteText)];
  return [['strengths','Điểm mạnh'],['improvements','Cần cải thiện']].flatMap(([key,label])=>{
    if(!note.speaking[key])return [];
    const p=node('p');
    p.append(node('strong',label),node('br'),document.createTextNode(note.speaking[key]));
    return [p];
  });
}

// One menu, inside the editor (including when the editor is in a native dialog).
// The popover top layer keeps it outside overflow clips. Tab order follows its trigger.
function suggestions(root,changed) {
  const menu=node('div','','speaking-suggestions');
  const popover=typeof menu.showPopover==='function';
  menu.setAttribute('role','group');
  if(popover)menu.popover='auto';
  let opener;
  function clear(){
    opener?.setAttribute('aria-expanded','false');
    opener=null;
    window.removeEventListener('resize',position);
    document.removeEventListener('scroll',position,true);
    document.removeEventListener('pointerdown',outside,true);
  }
  function close(){
    if(popover&&menu.matches(':popover-open'))menu.hidePopover();
    clear();
    menu.remove();
  }
  function outside(e){
    if(!root.isConnected||!menu.contains(e.target)&&!opener?.contains(e.target))close();
  }
  function position(){
    if(!opener?.isConnected){close();return;}
    const rect=opener.getBoundingClientRect();
    const width=document.documentElement.clientWidth,height=window.innerHeight;
    if(rect.bottom<0||rect.top>height){close();return;}
    const below=height-rect.bottom-12,above=rect.top-12;
    const up=below<Math.min(menu.scrollHeight+2,270)&&above>below;
    menu.style.maxHeight=Math.max(80,Math.floor(up?above:below))+'px';
    menu.style.left=Math.max(6,Math.min(rect.left,width-menu.offsetWidth-8))+'px';
    menu.style.top=Math.max(6,up?rect.top-menu.offsetHeight-5:rect.bottom+5)+'px';
  }
  if(popover)menu.addEventListener('toggle',()=>{
    if(!menu.matches(':popover-open'))clear();
  });
  root.addEventListener('keydown',e=>{
    if(!opener)return;
    if(e.key==='Escape'){
      e.preventDefault();e.stopPropagation();const anchor=opener;close();anchor.focus({preventScroll:true});
    }else if(['ArrowUp','ArrowDown'].includes(e.key)&&menu.contains(e.target)){
      e.preventDefault();
      const rows=[...menu.children],index=rows.indexOf(e.target);
      rows[(index+(e.key==='ArrowUp'?-1:1)+rows.length)%rows.length].focus();
    }
  });
  menu.addEventListener('focusout',e=>{
    if(!menu.contains(e.relatedTarget)&&e.relatedTarget!==opener)close();
  });
  return function choices(area,index,label){
    const group=node('div','','speaking-choices');
    for(const {label:title,pairs} of speakingPhrases){
      const open=button(title,'speaking-choice');
      open.setAttribute('aria-expanded','false');
      open.setAttribute('aria-label',title+' · '+label);
      open.addEventListener('click',()=>{
        if(opener===open){close();return;}
        close();opener=open;
        open.setAttribute('aria-expanded','true');
        menu.setAttribute('aria-label',title+' · '+label);
        menu.replaceChildren(...pairs.map(pair=>{
          const [name,sentence]=pair[index],row=button(name,'speaking-suggestion');
          row.title=sentence;
          row.addEventListener('click',()=>{
            if(area.disabled||area.readOnly)return;
            area.value+=(area.value&&!/\s$/u.test(area.value)?' ':'')+sentence;
            close();changed();
            area.focus({preventScroll:true});area.setSelectionRange(area.value.length,area.value.length);
          });
          return row;
        }));
        open.after(menu);
        if(popover)menu.showPopover();
        position();
        menu.firstChild.focus({preventScroll:true});
        window.addEventListener('resize',position);
        document.addEventListener('scroll',position,true);
        document.addEventListener('pointerdown',outside,true);
      });
      group.append(open);
    }
    return group;
  };
}

// The original textarea is the canonical plain-text fallback used by the
// existing revision, conflict and interrupted-operation workflow.
export function speakingForm({section,input,studentName,displaySessionNumber,target,request,active,
    actions,save,send,more,menu,count,hint,status,resolve,comparison,historyBox}){
  const left=node('div','','speaking-card speaking-previous'),right=node('div','','speaking-card speaking-current');
  const legacy=node('div','','speaking-legacy'),check=node('div','','speaking-check');
  const controls=node('div','','speaking-controls');
  const fields={},state={};
  const sync=()=>{
    const {strengths,improvements}=payload();
    input.value=[strengths&&'Điểm mạnh\n'+strengths,improvements&&'Cần cải thiện\n'+improvements].filter(Boolean).join('\n\n');
  };
  const changed=()=>{sync();input.dispatchEvent(new Event('input'));};
  const choices=suggestions(section,changed);
  const heading=node('div','','speaking-heading');
  heading.append(node('h3','Nhận xét buổi '+number(displaySessionNumber)+' · '+studentName),more,menu);
  more.textContent=''; // CSS draws three dots even when the font lacks the menu glyph.
  menu.prepend(save);
  save.className='mini-action';send.textContent='Lưu nhận xét';send.classList.add('speaking-save');
  input.hidden=true;input.tabIndex=-1;
  right.append(heading,legacy);
  for(const [key,title,column] of [['strengths','Điểm mạnh',1],['improvements','Cần cải thiện',0]]){
    const label=node('label',title,'speaking-field'),area=fields[key]=node('textarea');
    area.rows=2;area.id='speaking-'+crypto.randomUUID();label.htmlFor=area.id;
    area.placeholder='Gõ nhận xét hoặc chọn nhãn ở trên';
    area.addEventListener('input',changed);
    right.append(label,choices(area,column,title),area);
  }
  const publish=node('span','Khi lưu, học viên sẽ thấy nhận xét trên Hành trình','speaking-publish');
  actions.replaceChildren(publish,send);
  controls.append(count,hint);
  right.append(check,input,controls,actions,status,resolve,comparison,historyBox);
  section.classList.add('speaking-editor');
  for(const child of Array.from(section.children)){
    if(child.tagName==='DETAILS')right.prepend(child);else child.remove();
  }
  section.append(left,right);
  function payload(trim=true){
    const value=key=>trim?fields[key].value.trim():fields[key].value;
    return {strengths:value('strengths'),improvements:value('improvements'),
      ...(state.review?{review:{...state.review}}:{})};
  }
  function requireReview(){
    state.stale=true;
    const reset=button('Xem lại góp ý');
    reset.addEventListener('click',async()=>{
      if(!active())return;
      reset.disabled=true;
      try{
        const data=await request('/teacher/session-comments/editor?'+new URLSearchParams(target));
        if(!active())return;
        if(data.previousUnavailable||!data.speakingEnabled||data.studentRef!==target.studentRef||
           data.sessionNumber!==target.sessionNumber||String(data.classId)!==String(target.classId))throw Error();
        showPrevious(data,null);
        changed();
        status.textContent='Đã tải lại góp ý. Kiểm tra nội dung trước khi tích xác nhận.';
      }catch{reset.disabled=false;reset.textContent='Thử tải lại góp ý';}
    });
    check.replaceChildren(node('p','Góp ý dùng để đối chiếu đã thay đổi hoặc bị ẩn. Hãy xem lại trước khi lưu.'),reset);
  }
  function showPrevious(data,savedReview){
    const previous=data.previous;
    state.stale=false;state.review=null;
    left.replaceChildren(node('h3','Nhận xét gần nhất'+(previous?' · Buổi '+number(previous.displaySessionNumber):'')));
    check.replaceChildren();
    if(data.previousUnavailable){
      left.append(node('p','Chưa tải được lịch sử nhận xét. Phần đối chiếu chưa được xác minh.'));
    }else if(!previous)left.append(node('p','Chưa có nhận xét Speaking trước buổi này.','muted'));
    else{
      if(previous.sessionDate)left.append(node('small',date(previous.sessionDate)));
      left.append(...paragraphs(previous));
      if(data.hasMore){
        const moreNotes=node('details'),summary=node('summary','Xem thêm các buổi trước'),entries=node('div');
        moreNotes.append(summary,entries);left.append(moreNotes);
        let loading=false,loaded=false;
        moreNotes.addEventListener('toggle',async()=>{
          if(!moreNotes.open||loading||loaded)return;
          loading=true;entries.textContent='Đang tải…';
          try{
            const response=await request('/teacher/session-comments/previous?'+new URLSearchParams(target));
            if(!active()||!moreNotes.isConnected)return;
            if(response.previous[0]?.digest!==previous.digest){entries.textContent='Lịch sử vừa thay đổi.';requireReview();changed();return;}
            entries.replaceChildren(...response.previous.slice(1).map(note=>{
              const host=node('div','','speaking-prior');
              host.append(node('strong',['Buổi '+number(note.displaySessionNumber),date(note.sessionDate)].filter(Boolean).join(' · ')),...paragraphs(note));
              return host;
            }));
            loaded=true;
          }catch{entries.textContent='Chưa tải được. Thu gọn và mở lại để thử lại.';}
          finally{loading=false;}
        });
      }
    }
    if(savedReview&&savedReview.digest!==previous?.digest||data.previousUnavailable){
      if(savedReview)state.review=savedReview;
      requireReview();return;
    }
    if(previous?.quote){
      const {sessionNumber,revision,digest}=previous;
      state.review={sessionNumber,revision,digest,fixed:savedReview?.fixed??null};
      const box=node('input'),label=node('label','','speaking-review');
      box.type='checkbox';box.checked=state.review.fixed===true;
      box.addEventListener('change',()=>{state.review.fixed=box.checked||null;changed();});
      label.append(box,node('strong','Đã khắc phục góp ý buổi '+number(previous.displaySessionNumber)),node('span',previous.quote));
      check.append(label);
    }
  }
  function restore(data,note){
    const values=note?.speaking;
    fields.strengths.value=values?.strengths??'';
    fields.improvements.value=values?.improvements??'';
    state.unclassified=note?.unclassified||(!values&&note?.noteText)||'';
    legacy.replaceChildren();
    if(state.unclassified){
      const original=state.unclassified;
      legacy.append(node('strong','Nhận xét cũ chưa tách hai phần'),node('p',original));
      for(const [key,title] of [['strengths','Đưa vào Điểm mạnh'],['improvements','Đưa vào Cần cải thiện']]){
        const place=button(title);
        place.addEventListener('click',()=>{
          fields[key].value=[fields[key].value,original].filter(Boolean).join('\n');
          state.unclassified='';legacy.replaceChildren();changed();fields[key].focus();
        });
        legacy.append(place);
      }
    }
    showPrevious(data,note?.review||values?.review);
    sync();
  }
  function controlsState(ready,busy,editing,conflict){
    const length=[...input.value.trim()].length;
    const invalid=!length||length>1000||state.stale||state.unclassified;
    save.disabled=send.disabled=Boolean(!ready||busy||!editing||conflict||invalid);
    for(const area of Object.values(fields)){area.readOnly=!editing;area.disabled=!ready;}
    for(const el of right.querySelectorAll('.speaking-choice,.speaking-check input,.speaking-legacy button')){
      el.disabled=!ready||!editing;
    }
    count.classList.toggle('speaking-limit',length>1000);
    if(length>1000)count.textContent+=' · Vượt giới hạn, hãy rút ngắn trước khi lưu.';
    if(!editing&&ready)hint.textContent='Đã lưu · Chọn Chỉnh sửa trong menu ⋮ để sửa.';
    if(state.unclassified)hint.textContent='Chọn ô cho đoạn cũ, sau đó sửa hoặc chia lại trước khi lưu.';
  }
  return {payload,restore,controlsState,requireReview,
    unclassified:()=>state.unclassified,focus:()=>fields.strengths.focus({preventScroll:true})};
}
