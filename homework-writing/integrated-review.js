import {mountEditor,closeMenu,closeReviewDialog,dialog} from './review-format.js';
import {isConfirmedKeep,languageCards} from './language-cards.js?v=20261210-student-keep-badge';
import {feedbackTextHtml,normalizeRichFeedbackSymbols,overallFeedback} from './feedback-format.js?v=20261208-feedback-notation';
import {highlightHtml} from './text-highlights.js';

const blue='#d8eefc';
const byField=(ranges,field)=>(ranges||[]).map(mark=>mark[field]).filter(Boolean);
const asMarked=(value,ranges)=>'<p>'+highlightHtml(value,ranges)+'</p>';
const sorted=value=>Array.isArray(value)?value.map(sorted):value&&typeof value==='object'
  ? Object.fromEntries(Object.keys(value).sort().map(key=>[key,sorted(value[key])])) : value;
export const equalReview=(a,b)=>JSON.stringify(sorted(a))===JSON.stringify(sorted(b));

export function mountIntegratedReview(root,{result,taskOne=false,editable=false,storageKey,showStudentKeepBadge=false,guideStudent=false,practiceFeedback=false,revisionTarget,onDirty=()=>{}}){
  const overall=root?.querySelector('[data-feedback-panel="overall"]');
  const sentences=root?.querySelector('[data-feedback-panel="sentences"]');
  if(!overall||!sentences)return;
  const canonical=languageCards(result);
  const sources=new Map(canonical.map(card=>[card.id,card]));
  const defaults=canonical.map(card=>({id:card.id,sourceId:card.id}));
  let overlay=structuredClone(result.richReview||{version:1});
  let trccText,changed=!!result.richReview;
  const handles=[],cardEditors=[];
  const cardList=()=>overlay.cards??defaults;
  const cleanLanguage=guideStudent&&!editable&&result.languageOutcome==='no_sentence_changes'&&
    (!practiceFeedback||(!result.languageCards?.length&&!result.teacherComments?.some(note=>note.anchor)&&
      !Object.keys(result.teacherHighlights??{}).some(key=>key.startsWith('card:'))&&
      cardList().every(card=>card.explanation==null&&sources.has(card.sourceId)&&isConfirmedKeep(result,sources.get(card.sourceId),card))));
  const count=root.querySelector('[data-feedback-tab="sentences"] .tab-count');
  const teacherActions=editable?root.querySelector('[data-integrated-review-actions]'):null;
  const change=()=>{changed=true;onDirty();};
  const mounts=(element,content,label,onUpdate,extras={})=>mountEditor(element,{content,label,editable,onUpdate,...extras});
  let index=0;
  if(storageKey)try{index=Number(sessionStorage.getItem(storageKey))||0;}catch{}
  root.classList.add('integrated-review');
  const headingText=taskOne?'Nhận xét TA và CC':'Nhận xét TR và CC';
  overall.innerHTML='<div class="integrated-editor-shell integrated-trcc">'+
    (teacherActions?'<header class="integrated-action-row" data-review-action-row><h3>'+headingText+'</h3></header>':'<h3>'+headingText+'</h3>')+
    '<div data-rich-trcc></div></div>';
  function placeActions(){
    if(!teacherActions)return;
    const panel=sentences.hidden?overall:sentences;
    const target=panel.querySelector('[data-review-action-row]')||panel;
    if(teacherActions.parentNode!==target)target.append(teacherActions);
  }
  if(!editable&&overlay.original){
    const original=document.createElement('details');original.className='integrated-original';
    original.innerHTML='<summary>Bài viết dùng khi nhận xét</summary><div data-rich-original></div>';
    overall.prepend(original);
    handles.push(mounts(original.querySelector('[data-rich-original]'),overlay.original,'Bài viết'));
  }
  handles.push(mounts(overall.querySelector('[data-rich-trcc]'),
    normalizeRichFeedbackSymbols(overlay.trcc)??feedbackTextHtml(result.trcc,result.teacherHighlights?.trcc?.ranges).replace('<p>Bản mô phỏng theo rubric Fast Food Lesson 3.</p>',''),
    'Nhận xét về mặt nội dung',editor=>{overlay.trcc=editor.getHTML();trccText=editor.getText();change();}));
  if(taskOne)handles.push(styleTaskOneNotes(overall.querySelector('[data-rich-trcc]')));
  if(practiceFeedback&&!editable){
    const general=normalizeRichFeedbackSymbols(overlay.feedback)??feedbackTextHtml(
      overallFeedback(result.feedback),result.teacherHighlights?.feedback?.ranges);
    if(general&&general!=='<p></p>'){
      const section=document.createElement('section');
      section.className='integrated-editor-shell integrated-general';
      section.innerHTML='<h3>Nhận xét chung</h3><div data-rich-feedback></div>';
      overall.append(section);
      handles.push(mounts(section.querySelector('[data-rich-feedback]'),general,'Nhận xét chung'));
    }
  }
  function appendNextStep(panel,label,action){
    const group=document.createElement('div');
    group.className='review-next-step';
    const button=document.createElement('button');
    button.type='button';button.className='primary';
    const arrow=document.createElement('span');
    arrow.setAttribute('aria-hidden','true');arrow.textContent='→';
    button.append(label,arrow);button.addEventListener('click',action);
    group.append(button);panel.append(group);
  }
  function goToRevision(){
    const card=cardList()[index];
    const original=!sentences.hidden&&sources.get(card?.sourceId)?.original_text?.trim();
    locateRevision(revisionTarget,original);
  }
  if(revisionTarget)root.querySelector('[data-go-to-revision], .mobile-jump[href="#essay"]')?.addEventListener('click',event=>{
    event.preventDefault();
    goToRevision();
  });
  if(guideStudent&&!cleanLanguage&&cardList().length){
    appendNextStep(overall,'Chuyển sang Sửa từng câu',()=>{
      root.querySelector('[data-feedback-tab="sentences"]').click();
      sentences.focus({preventScroll:true});
      sentences.firstElementChild?.scrollIntoView({block:'nearest'});
    });
  }
  function renderCard(focus=false){
    closeMenu();cardEditors.splice(0).forEach(editor=>editor.destroy());
    const list=cardList();
    if(cleanLanguage){
      count?.remove();
      sentences.innerHTML='<section class="integrated-editor-shell"><h3>Chúc mừng em!</h3>'+
        '<div class="ProseMirror clean-language-summary"><p><strong>Phần diễn đạt của em rất ổn. Em không cần sửa câu nào.</strong></p>'+
        '<p>Hãy xem nhận xét của GV về cách trả lời đề và mạch ý '+(practiceFeedback?'của toàn bài.':'trong phần mở bài.')+'</p></div></section>';
      appendNextStep(sentences.querySelector('.clean-language-summary'),taskOne?'Xem nhận xét TA/CC':'Xem nhận xét TR/CC',()=>{
        root.querySelector('[data-feedback-tab="overall"]').click();
        const heading=overall.querySelector('h3');
        heading.tabIndex=-1;
        heading.focus({preventScroll:true});
        heading.scrollIntoView({block:'nearest'});
      });
      return;
    }
    if(count)count.textContent=list.length;
    if(!list.length){sentences.innerHTML='<p class="empty-inline">Không còn thẻ nhận xét từng câu trong bản này.</p>';placeActions();return;}
    index=Math.min(list.length-1,Math.max(0,index));
    if(storageKey)try{sessionStorage.setItem(storageKey,String(index));}catch{}
    const card=list[index],source=sources.get(card.sourceId);
    if(!source){sentences.innerHTML='<p role="alert">Chưa đọc được câu nguồn.</p>';placeActions();return;}
    const baseline={
      original:asMarked(source.original_text,byField(source.highlights,'original')),
      revised:asMarked(source.revised_text,result.teacherHighlights?.['card:'+source.id+':revised']?.ranges||byField(source.revisedHighlights,'revised')),
      explanation:feedbackTextHtml(source.explanation,result.teacherHighlights?.['card:'+source.id+':explanation']?.ranges)
    };
    const showKeepBadge=(teacherActions||(!editable&&showStudentKeepBadge))&&isConfirmedKeep(result,source,card);
    const position=index+1;
    const pager=`<nav class="integrated-pager" tabindex="-1" aria-label="Chuyển thẻ nhận xét · Thẻ ${position} trên ${list.length}"><button type="button" data-prev-card>‹ Trước</button><span class="integrated-card-position" aria-hidden="true">${position}/${list.length}</span><button type="button" data-next-card>Tiếp ›</button></nav>`;
    sentences.innerHTML=(editable?'<div class="integrated-sentence-actions"><div class="sentence-highlight-actions"><button type="button" data-add-mark>Thêm Highlight</button><button type="button" data-remove-mark>Xoá Highlight</button></div>'+pager+
        '<div class="sentence-card-actions"><button class="danger" type="button" data-delete-card>Xoá bài</button><button type="button" data-clone-card>Tạo bản sao</button></div></div>':'')+
      '<div class="integrated-pair"><section><h4>Bài làm</h4><div data-rich-source></div></section><section><h4>Gợi ý chỉnh sửa</h4><div data-rich-revision></div></section></div>'+
      '<section class="integrated-explanation">'+
      (teacherActions?'<header class="integrated-action-row" data-review-action-row><h4>Giải thích</h4></header>':'<h4>'+(editable?'Giải thích':'Nhận xét')+'</h4>')+
      '<div class="integrated-editor-shell"><div data-rich-explanation></div></div></section>'+
      (editable?'':pager);
    if(revisionTarget&&!editable){
      const jump=document.createElement('button');
      jump.type='button';jump.className='quiet';jump.textContent='Tìm câu này trong bản sửa';
      jump.addEventListener('click',goToRevision);
      sentences.querySelector('[data-rich-source]').after(jump);
    }
    placeActions();
    const update=(field,editor)=>{
      if(!overlay.cards)overlay.cards=structuredClone(defaults);
      overlay.cards[index][field]=editor.getHTML();change();
    };
    let activePair;
    function mountPair(selector,field,label){
      const editor=mounts(sentences.querySelector(selector),card[field]??baseline[field],label,editor=>update(field,editor),
        {rich:false,onFocus:editor=>{activePair=editor;}});
      cardEditors.push(editor);activePair=editor;
      return editor;
    }
    for(const [selector,field,label] of [['[data-rich-source]','original','Bài làm'],['[data-rich-revision]','revised','Gợi ý chỉnh sửa']]){
      if(field==='revised'&&showKeepBadge){
        const badge=document.createElement(editable?'button':'span');
        badge.className='sentence-keep-badge';
        badge.textContent='Không cần chỉnh sửa';
        sentences.querySelector(selector).before(badge);
        if(editable){
          badge.type='button';
          badge.setAttribute('aria-description','Mở ô gợi ý để chỉnh sửa câu.');
          badge.onclick=()=>{
            badge.remove();
            mountPair(selector,field,label).commands.focus();
          };
        }
      }else mountPair(selector,field,label);
    }
    cardEditors.push(mounts(sentences.querySelector('[data-rich-explanation]'),normalizeRichFeedbackSymbols(card.explanation)??baseline.explanation,
      editable?'Giải thích':'Nhận xét',editor=>update('explanation',editor)));
    if(teacherActions){
      const heading=sentences.querySelector('.integrated-explanation h4');
      const formatting=sentences.querySelector('.integrated-explanation [role="toolbar"]');
      if(formatting)heading.after(formatting);
    }
    const previous=sentences.querySelector('[data-prev-card]'),next=sentences.querySelector('[data-next-card]');
    previous.setAttribute('aria-label','Trước');next.setAttribute('aria-label','Tiếp');
    previous.onclick=()=>{if(index){index--;renderCard(true);}else root.querySelector('[data-feedback-tab="overall"]').click();};
    next.disabled=index===list.length-1;next.onclick=()=>{index++;renderCard(true);};
    if(editable){
      for(const [selector,remove] of [['[data-add-mark]',false],['[data-remove-mark]',true]]){
        const button=sentences.querySelector(selector);
        button.onmousedown=e=>e.preventDefault();
        button.onclick=()=>{
          const chain=activePair.chain().focus();
          if(activePair.state.selection.empty){
            if(!activePair.isActive('highlight')){
              document.querySelector('#review-status').textContent='Chọn cụm từ trong Bài làm hoặc Gợi ý chỉnh sửa để tô sáng.';
              return;
            }
            chain.extendMarkRange('highlight');
          }
          if(remove)chain.unsetHighlight().run();else chain.setHighlight({color:blue}).run();
        };
      }
      sentences.querySelector('[data-clone-card]').onclick=()=>{
        if(list.length>=150)return;
        overlay.cards??=structuredClone(defaults);
        overlay.cards.splice(index+1,0,{...structuredClone(overlay.cards[index]),id:crypto.randomUUID()});
        index++;change();renderCard(true);
      };
      sentences.querySelector('[data-delete-card]').onclick=()=>dialog('Xoá thẻ nhận xét này?',
        '<p>Thẻ sẽ được gỡ khỏi bản đang duyệt. Bài học viên đã nộp vẫn được lưu.</p>',()=>()=>{
          overlay.cards??=structuredClone(defaults);overlay.cards.splice(index,1);change();renderCard(true);
        },'Xoá thẻ');
    }
    if(focus)sentences.querySelector('.integrated-pager').focus({preventScroll:true});
  }
  renderCard();
  const onKeys=event=>{
    if(!event.altKey||!['ArrowLeft','ArrowRight'].includes(event.key)||sentences.hidden)return;
    const action=sentences.querySelector(event.key==='ArrowLeft'?'[data-prev-card]':'[data-next-card]');
    if(action&&!action.disabled){event.preventDefault();action.click();}
  };
  root.addEventListener('keydown',onKeys);
  let active=true;
  const observer=new MutationObserver(()=>{if(!root.isConnected)destroy();});
  observer.observe(document.getElementById('app'),{childList:true,subtree:true});
  function destroy(){
    if(!active)return;active=false;observer.disconnect();root.removeEventListener('keydown',onKeys);
    if(editable){closeMenu();closeReviewDialog();}
    handles.concat(cardEditors).forEach(editor=>editor.destroy());
  }
  return {
    placeActions,
    collect(){return {richReview:changed?structuredClone(overlay):undefined,trccText};},
    commit(sent,saved){
      if(equalReview(overlay,sent.richReview)){overlay=structuredClone(saved.richReview||{version:1});changed=!!saved.richReview;}
    },
    destroy
  };
}


// Measure the first word with the same wrapping as the live textarea.
// A collapsed caret alone does not scroll an already focused editor in Chrome.
function revealSentence(field,at){
    if(!field.clientHeight||field.scrollHeight<=field.clientHeight)return;
    const sample=field.cloneNode(false);
    sample.removeAttribute('id');
    sample.removeAttribute('name');
    sample.setAttribute('aria-hidden','true');
    sample.tabIndex=-1;
    const style=getComputedStyle(field);
    const padding=parseFloat(style.paddingLeft)+parseFloat(style.paddingRight);
    sample.style.cssText='position:absolute!important;visibility:hidden!important;pointer-events:none;overflow:hidden!important;box-sizing:content-box!important;min-height:0!important;height:0!important;max-height:none!important;max-width:none!important;width:'+(field.clientWidth-padding)+'px!important';
    const word=field.value.slice(at).match(/^\S+/)?.[0]||'x';
    sample.value=field.value.slice(0,at)+word;
    field.after(sample);
    try{
        const line=parseFloat(style.lineHeight)||parseFloat(style.fontSize)*1.5;
        field.scrollTop=Math.max(0,sample.scrollHeight-parseFloat(style.paddingBottom)-line-field.clientHeight*0.22);
    }finally{sample.remove();}
}

export function locateRevision(revisionTarget,original,{onlyTarget=false}={}){
    document.querySelector('[data-revision-location]')?.remove();
    const fields=onlyTarget?[revisionTarget]:[...document.querySelectorAll('textarea.writing-area')].filter(field=>!field.readOnly&&!field.disabled);
    if(!fields.length)fields.push(revisionTarget);
    const matches=original?fields.filter(field=>field.value.includes(original)):[];
    const field=matches[0];
    if(matches.length===1&&field.value.indexOf(original)===field.value.lastIndexOf(original)){
      const at=field.value.indexOf(original);
      field.focus({preventScroll:true});
      // A caret instead of a selection avoids replacing an entire sentence on the next keystroke.
      field.setSelectionRange(at,at);
        requestAnimationFrame(()=>{
          if(document.activeElement===field&&field.selectionStart===at&&field.selectionEnd===at)revealSentence(field,at);
        });
      field.scrollIntoView({block:'center',behavior:'instant'});
      return;
    }
    revisionTarget.focus({preventScroll:true});
    revisionTarget.scrollIntoView({block:'center',behavior:'instant'});
    if(original){
      let note=document.querySelector('[data-revision-location]');
      if(!note){
        note=document.createElement('p');note.dataset.revisionLocation='';
        note.setAttribute('role','status');revisionTarget.before(note);
      }
      note.textContent=matches.length?'Câu này xuất hiện nhiều lần. Em hãy đối chiếu với bài gốc.':'Câu này đã thay đổi. Em hãy đối chiếu với bài gốc.';
    }
}

// Presentation only. No marks or nodes are added to the saved review.
let nextNoteScope=0;
function styleTaskOneNotes(container){
  // ProseMirror owns every paragraph. Style their positions from outside its document.
  const scope=++nextNoteScope;
  container.dataset.taccScope=String(scope);
  const style=document.createElement('style');
  document.head.append(style);
  let previous='';
  const sections=new Set(['Mở bài','Tổng quan','Thân bài','Đối chiếu với dàn ý']);
  const label=/^(Điểm làm tốt|Lỗi cần sửa|Cơ hội nâng band|Phiếu chuẩn bị|Tổng quan|Thân bài [12]) · /u;
  const ranges=[];
  const registry=globalThis.CSS?.highlights;
  const name='izone-tacc-label';
  const highlights=registry && (registry.get(name) || new Highlight());
  function clear(){
    for(const range of ranges) highlights.delete(range);
    ranges.length=0;
  }
  function paint(){
    clear();
    const titles=[];
    const blocks=container.querySelectorAll('.ProseMirror > *');
    for(const [index,p] of blocks.entries()){
      if(p.tagName!=='P')continue;
      const text=p.textContent.trimEnd();
      if(sections.has(text))titles.push(':nth-child('+(index+1)+')');
      const match=label.exec(text);
      if(!match||!highlights)continue;
      const walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);
      const range=document.createRange();
      range.setStart(p,0);
      let remaining=match[1].length;
      for(let node=walker.nextNode();node;node=walker.nextNode()){
        if(remaining<=node.length){
          range.setEnd(node,remaining);
          highlights.add(range);
          ranges.push(range);
          break;
        }
        remaining-=node.length;
      }
    }
    const positions=titles.join(',');
    if(positions===previous)return;
    previous=positions;
    const selector=`.integrated-review [data-tacc-scope="${scope}"] .ProseMirror > p:is(${positions})`;
    style.textContent=positions?`${selector}{
  font-size:1.16em;
  font-weight:750;
  line-height:1.35;
  color:#152e4b;
  border-inline-start:3px solid #bc1534;
  padding-inline-start:.55em;
  margin:1.3em 0 .55em;
}
${selector}:first-child{margin-top:0}
`:'';
  }
  if(highlights)registry.set(name,highlights);
  paint();
  const observer=new MutationObserver(paint);
  observer.observe(container,{childList:true,subtree:true,characterData:true});
  return {destroy(){
    observer.disconnect();
    style.remove();
    delete container.dataset.taccScope;
    clear();
    if(highlights?.size===0)registry.delete(name);
  }};
}
