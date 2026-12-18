// API giáo viên trả đáp án sau kiểm quyền; cập nhật nền chỉ thay câu có dữ liệu mới.
import {questionPresentation} from '/izone-ai-team-pages/progress-log/releases/71d3cc3f8b047c8e/progress-log/thuy-live/question-presentation.js';
import {questionReview} from '/izone-ai-team-pages/progress-log/releases/71d3cc3f8b047c8e/progress-log/thuy-live/question-review.js';
const node=(tag,text='',className='')=>{const e=document.createElement(tag);e.textContent=text;e.className=className;return e;};
import {createQuestionResponses} from '/izone-ai-team-pages/progress-log/releases/71d3cc3f8b047c8e/progress-log/thuy-live/question-responses.js';
const views=new WeakMap();

const toneLabels={bad:'Có học viên trả lời sai',good:'Tất cả câu trả lời đều đúng',empty:'Chưa có trả lời',
  survey:'Khảo sát đã có trả lời',partial:'Đúng một phần',pending:'Chưa đủ kết quả chấm',ungraded:'Không chấm điểm'};
export function questionTone(item,source,part){
  const count=item.counts,total=count.answered+(count.draftAnswered||0);
  if(!total)return 'empty';
  if(!item.objective)return (source.kind||part?.kind)==='survey'?'survey':'ungraded';
  const answers=item.answeredOnly||count;
  if(answers.incorrect)return 'bad';
  if(answers.partial)return 'partial';
  if(answers.pending||answers.correct!==total)return 'pending';
  return 'good';
}
function paintTree(view,blocks,items){
  const byId=new Map(items.map(item=>[item.itemVersionId,item]));
  const desired=[];
  for(const [i,part] of blocks.entries()){
    const members=part.items.filter(source=>byId.has(source.itemVersionId));
    if(!members.length)continue;
    let group=view.groups.get(part.blockId);
    if(!group){
      group=node('details');group.open=true;
      group.append(node('summary'),node('div','','results-branch'));
      view.groups.set(part.blockId,group);
    }
    const title='Phần '+(i+1)+' · '+part.title;
    if(group.firstChild.textContent!==title)group.firstChild.textContent=title;
    const branch=group.lastChild;
    for(const source of members){
      const row=view.rows.get(source.itemVersionId);
      const position=part.items.indexOf(source)+1;
      const tone=questionTone(row.item,source,part),label='Câu '+position;
      const extra=['partial','pending','ungraded'].includes(tone)?' · '+toneLabels[tone]:'';
      if(row.choose.dataset.tone!==tone||row.choose.dataset.position!==String(position)){
        row.choose.dataset.tone=tone;row.choose.dataset.position=String(position);
        row.choose.className='thuy-question-select results-question';
        row.choose.title=toneLabels[tone];
        row.choose.setAttribute('aria-label',label+' · '+toneLabels[tone]);
        row.choose.textContent=label;
        if(extra)row.choose.append(node('small',toneLabels[tone]));
      }
      if(row.choose.parentElement!==branch)branch.append(row.choose);
    }
    desired.push(group);
  }
  if(!view.legend){
    view.legend=node('div','','results-legend');
    for(const tone of ['bad','good','empty','survey']){
      const line=node('span'),chip=node('i');chip.dataset.tone=tone;chip.setAttribute('aria-hidden','true');
      line.append(chip,document.createTextNode(toneLabels[tone]));view.legend.append(line);
    }
  }
  desired.push(view.legend);
  return desired;
}

export function clearThuyAnalytics(root){views.get(root)?.responses.clear();}
export function refreshThuyResponses(root){views.get(root)?.responses.refresh();}
export function renderThuyAnalytics(root,analytics,{definition,readResponses,syncResponses,onDisplay}){
  let view=views.get(root);
  const tree=analytics.answerTree===true&&!!definition?.blocks?.length;
  const initial=!view||!view.header.isConnected||view.assignmentId!==analytics.assignmentId||view.tree!==tree||
    view.formVersionId!==analytics.formVersionId;
  if(initial){
    view?.responses.clear();
    const header=node('div','','thuy-analytics-heading'),summary=node('small'),workspace=node('div','','thuy-question-workspace');
    const navigation=node('div','','thuy-question-list'),detail=node('div','','thuy-question-detail');
    const review=node('div'),responses=createQuestionResponses();
    detail.append(review,responses.section);
    header.append(node('h2','Tổng quan lớp'),summary);workspace.append(navigation,detail);root.replaceChildren(header,workspace);
    if(tree)workspace.classList.add('results-tree');
    view={tree,formVersionId:analytics.formVersionId,header,summary,navigation,review,responses,assignmentId:analytics.assignmentId,rows:new Map(),groups:new Map(),selected:null};views.set(root,view);
  }
  const overviewVersion={};view.overviewVersion=overviewVersion;
  let changed=false;
  const liveParts=Array.isArray(analytics.parts);
  const liveDrafts=analytics.draftAnalytics===true;
  const summary=`${analytics.submittedCount}/${analytics.rosterCount} học viên ${liveParts?'đã nộp ít nhất một phần':'có bài nộp hiện hành'}`;
  if(view.summary.textContent!==summary){view.summary.textContent=summary;changed=true;}
  const blocks=definition?.blocks||[];
  const sourceItems=new Map(blocks.flatMap(part=>part.items.map(item=>[item.itemVersionId,{item,part}])));
  const partCounts=new Map(analytics.parts?.map(part=>[part.blockId,part]));
  const group=item=>!item.objective?3:item.counts.incorrect>0?0:item.counts.graded>0?1:2;
  const items=[...analytics.items].sort((a,b)=>tree||liveParts?a.position-b.position:
    group(a)-group(b)||(b.counts.incorrect||0)-(a.counts.incorrect||0)||a.position-b.position);
  const ids=new Set(items.map(item=>item.itemVersionId));
  for(const [id,row]of view.rows)if(!ids.has(id)){row.choose.remove();row.card.remove();view.rows.delete(id);}
  if(!ids.has(view.selected))view.selected=items[0]?.itemVersionId||null;
  view.choose=(id,open=false)=>{
    view.selected=id;root.dataset.selectedItem=id;
    const row=view.rows.get(id);
    if(row&&view.review.firstElementChild!==row.card)view.review.replaceChildren(row.card);
    view.responses.select({assignmentId:analytics.assignmentId,formVersionId:analytics.formVersionId,item:row?.item,read:readResponses,sync:syncResponses,onDisplay,open});
    for(const [key,value]of view.rows){
      const pressed=String(key===id);
      if(value.choose.getAttribute('aria-pressed')!==pressed)value.choose.setAttribute('aria-pressed',pressed);
    }
  };
  for(const [index,item]of items.entries()){
    const {item:source=item,part}=sourceItems.get(item.itemVersionId)||{};
    const display=questionPresentation(source),number=source.displayNumber||item.position;
    let row=view.rows.get(item.itemVersionId);
    if(!row){const select=node('button','','thuy-question-select');select.type='button';select.dataset.itemId=item.itemVersionId;
      select.addEventListener('click',()=>{
        view.choose(item.itemVersionId,true);
        if(tree&&innerWidth<=720)view.review.scrollIntoView({block:'start'});
      });row={choose:select,card:node('section','','thuy-question-card')};view.rows.set(item.itemVersionId,row);}
    row.item=item;
    const count=item.counts,wrong=count.incorrect||0,graded=count.graded||0;
    const label=`Câu ${number} · ${display.title}`;
    const state=!item.objective?'Không chấm điểm':wrong?`${wrong}/${graded} học viên đã chấm sai`:graded?'Chưa có học viên trả lời sai':'Chưa có kết quả chấm';
    const skills=(source.skillCodes||[]).map(skill=>({general:'Chung',listening:'Listening',reading:'Reading',writing:'Writing',speaking:'Speaking'})[skill]||skill).join(', ');
    const type=source.layoutType==='matching_heading_dropdown'?'Dropdown':source.interactionType==='single_choice'?'Trắc nghiệm':source.interactionType==='multi_choice_group'?'Chọn nhiều đáp án':source.interactionType==='number_score'?'Tự báo điểm':source.interactionType==='long_text'?'Trả lời mở':'Điền từ';
    const percent=graded?new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1}).format(wrong/graded*100)+'%':null;
    const metadata=[part?.title,skills,type].filter(Boolean).join(' · ');
    const draftLabel=liveDrafts?`${count.draftAnswered} đang làm · `:'';
    const submittedLabel=`${count.answered} đã trả lời`;
    const gradeLabel=item.objective?`${count.correct||0} đúng · ${wrong} sai${count.pending?` · ${count.pending} chờ chấm`:''}`:'Không chấm điểm';
    const primary=liveParts?draftLabel+submittedLabel:item.objective&&graded?wrong+'/'+graded+' sai':state;
    const secondary=liveParts?gradeLabel:item.objective&&percent?percent+' sai':'';
    const navLabel=JSON.stringify([label,metadata]);
    if(!tree&&row.navLabel!==navLabel){
      const copy=node('span','','thuy-question-copy'),stats=node('span','','thuy-question-stats');
      copy.append(node('span',label),node('small',metadata));
      row.primary=node('strong');row.secondary=node('small');
      stats.append(row.primary,row.secondary);row.choose.replaceChildren(copy,stats);row.navLabel=navLabel;
    }
    if(!tree&&row.primary.textContent!==primary){row.primary.textContent=primary;changed=true;}
    if(!tree&&row.secondary.textContent!==secondary){row.secondary.textContent=secondary;changed=true;}
    const fingerprint=JSON.stringify([item.correctAnswer,item.referenceAnswer,item.correctOptionIds,item.explanation,item.objective,source]);
    if(row.fingerprint!==fingerprint){
      const card=node('section','','thuy-question-card');
      const expectedIds=item.correctOptionIds||[];
      card.append(questionReview(source,{correctAnswer:item.correctAnswer??item.referenceAnswer,expectedIds,explanation:item.explanation,reference:!item.objective}));
      row.totals=node('p');
      card.append(row.totals);
      row.distribution=node('ul','','thuy-response-distribution-summary');
      row.distribution.hidden=true;
      card.append(row.distribution);
      row.card=card;row.fingerprint=fingerprint;
    }
    const answered=item.answeredOnly;
    const detailGrade=tree&&answered&&item.objective?
      [answered.correct+' đúng',answered.incorrect+' sai',answered.partial&&answered.partial+' đúng một phần',
        answered.pending&&answered.pending+' chờ chấm',count.unanswered&&count.unanswered+' bỏ trống'].filter(Boolean).join(' · '):gradeLabel;
    const totals=tree?[liveDrafts?draftLabel.trim().replace(/ ·$/u,''):'',submittedLabel,detailGrade].filter(Boolean).join(' · '):liveParts?draftLabel+`${submittedLabel} · ${count.submitted} đã nộp phần · ${gradeLabel}`:
      item.objective?`${wrong}/${graded} học viên đã chấm trả lời sai · ${percent||'Chưa có mẫu số'}`:
        `${count.answered}/${count.visible} đã trả lời · Không chấm đúng/sai`;
    if(row.totals.textContent!==totals){row.totals.textContent=totals;changed=true;}
    const distribution=liveDrafts?(source.options||item.options||[]).map(option=>{
      const choice=item.choices.find(choice=>choice.optionId===option.id);
      return `${option.label} · ${choice?.draftCount||0} đang làm · ${choice?.count||0} đã nộp`;
    }):[];
    const distributionKey=JSON.stringify(distribution);
    if(row.distributionKey!==distributionKey||row.distribution.childElementCount!==distribution.length){
      row.distribution.replaceChildren(...distribution.map(text=>node('li',text)));
      row.distribution.hidden=!distribution.length;
      row.distributionKey=distributionKey;changed=true;
    }
  }
  const desired=tree?paintTree(view,blocks,items):[];
  const groups=tree?[]:liveParts&&blocks.length?blocks.map(part=>({key:part.blockId,
    text:`${part.title} · ${partCounts.get(part.blockId)?.submittedCount||0}/${analytics.rosterCount} đã nộp phần${liveDrafts?` · ${partCounts.get(part.blockId)?.draftCount||0} đang làm`:''}`,
    members:items.filter(item=>sourceItems.get(item.itemVersionId)?.part===part)})):
    ['Thống kê theo câu hỏi','Chưa có học viên trả lời sai','Chưa có kết quả chấm','Không chấm điểm']
      .map((label,key)=>{
        const members=items.filter(item=>group(item)===key);
        return {key,text:label+' · '+members.length,members};
      });
  for(const {key,text,members} of groups){
    if(!members.length)continue;
    let heading=view.groups.get(key);if(!heading){heading=node('h3','','thuy-question-group');view.groups.set(key,heading);}
    if(heading.textContent!==text){heading.textContent=text;changed=true;}
    desired.push(heading,...members.map(item=>view.rows.get(item.itemVersionId).choose));
  }
  for(const child of [...view.navigation.children])if(!desired.includes(child))child.remove();
  for(const [index,child]of desired.entries())if(view.navigation.children[index]!==child)view.navigation.insertBefore(child,view.navigation.children[index]||null);
  if(view.selected)view.choose(view.selected);
  else {view.responses.clear();if(view.review.textContent!=='Chưa có câu hỏi để thống kê.')view.review.replaceChildren(node('p','Chưa có câu hỏi để thống kê.','muted'));}
  return {initial,changed,current:()=>views.get(root)?.overviewVersion===overviewVersion};
}
