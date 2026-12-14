// Chỉ dành cho GV: cảnh báo key đi cùng câu qua lưu/tải lại; không chèn HTML nguồn.
const sorted=value=>Array.isArray(value)?value.map(sorted):value&&typeof value==='object'
  ?Object.fromEntries(Object.keys(value).sort().map(k=>[k,sorted(value[k])])):value;
const reviewedItem=(item,key)=>key.importReviews?.[item.itemVersionId]?.selectionReview?{...item,position:0}:item;
export const reviewContent=(item,key)=>JSON.stringify(sorted({item:reviewedItem(item,key),answer:key.items[item.itemVersionId]||null,
  reference:key.referenceAnswers?.[item.itemVersionId]||null}));
export function pendingImportReviews(definition,key){
  const reviews=key?.importReviews;
  if(!reviews)return [];
  return definition.blocks.flatMap(block=>block.items.filter(item=>{
    const review=reviews[item.itemVersionId];
    return review&&review.reviewedContent!==reviewContent(item,key);
  }).map(item=>({item,block})));
}
export const reviewJumpLabel=({item,block})=>'Đến câu '+item.position+(block.title?.trim()?' · '+block.title.trim():'');
function node(tag,text){const result=document.createElement(tag);result.textContent=text;return result;}
function reviewTitle(review,resolved){
  return (resolved?'Đã xác nhận · ':review.selectionReview?'CẦN KIỂM QUY TẮC · ':'CẦN KIỂM KEY · ')+review.sourceLabel;
}
function reviewMessage(review,resolved){
  if(review.selectionReview)return resolved?'Đã xác nhận quy tắc của câu hiện tại.':'Đối chiếu lời dặn và các lựa chọn bên dưới. Bạn có thể lưu nháp trước khi xác nhận.';
  return resolved?'Xác nhận chỉ có hiệu lực với nội dung và key đang lưu.':'Chưa xác minh đáp án. Bạn có thể lưu nháp trước khi xác nhận.';
}
export function syncImportReviewCard(card,review,{item,gradingKey,readonly=false}={}){
  const resolved=item&&review.reviewedContent===reviewContent(item,gradingKey);
  card.classList.toggle('error',!resolved);
  card.setAttribute('role',resolved?'status':'alert');
  const heading=card.querySelector('[data-key-review-heading]');
  if(heading)heading.textContent=reviewTitle(review,resolved);
  const explanation=card.querySelector('[data-key-review-explanation]');
  if(explanation)explanation.textContent=reviewMessage(review,resolved);
  const confirm=card.querySelector('[data-validation-field=importReview]');
  if(confirm)confirm.disabled=readonly||resolved||(item.graderType!=='none'&&!gradingKey.items[item.itemVersionId]);
}
export function importReviewCard(review,{item,gradingKey,onChange,readonly=false}={}){
  const resolved=item&&review.reviewedContent===reviewContent(item,gradingKey);
  const card=node('section','');card.className='notice '+(resolved?'':'error');card.dataset.keyReview=review.keyStatus;
  card.setAttribute('role',resolved?'status':'alert');
  const heading=node('strong',reviewTitle(review,resolved));heading.dataset.keyReviewHeading='';card.append(heading);
  for(const message of review.messages||[])card.append(node('p',message));
  const explanation=node('p',reviewMessage(review,resolved));explanation.dataset.keyReviewExplanation='';card.append(explanation);
  if(review.candidates?.length)card.append(node('p','Đáp án đề xuất, chưa dùng chấm: '+review.candidates.join(' · ')));
  const source=node('details','');source.open=Boolean(review.selectionReview&&!resolved);source.append(node('summary',review.selectionReview?'Xem câu gốc và lời dặn':'Đối chiếu câu gốc và key nguồn'),node('pre',review.sourceQuote||''));
  if(review.sourceKey)source.append(node('pre','KEY NGUỒN:\n'+review.sourceKey));
  for(const pre of source.querySelectorAll('pre')){pre.style.whiteSpace='pre-wrap';pre.style.overflowWrap='anywhere';}card.append(source);
  if(/^[A-Za-z0-9_-]{10,120}$/u.test(review.documentId||'')){const link=node('a','Mở Google Docs nguồn');
    link.href='https://docs.google.com/document/d/'+review.documentId+'/edit'+(review.tabId?'?tab='+encodeURIComponent(review.tabId):'');
    link.target='_blank';link.rel='noopener noreferrer';source.append(link);}
  if(item&&!readonly){
    if(review.keyStatus==='proposed'&&review.candidates.length){
      const choice=review.candidates[0],canChoice=item.graderType==='exact_option'&&review.candidates.length===1&&item.options.some(o=>o.id===choice);
      const referenceCount=item.interactionConfig?.responseCount||(item.interactionType==='short_text'?1:0);
      const canReference=item.graderType==='none'&&referenceCount===review.candidates.length&&review.candidates.every(s=>s.length<=300);
      if(canChoice||canReference){const apply=node('button','Dùng đáp án đề xuất sau khi đối chiếu');apply.type='button';apply.className='button';
        apply.onclick=()=>{if(canChoice)gradingKey.items[item.itemVersionId]={graderType:'exact_option',expectedOptionId:choice};
          else{gradingKey.referenceAnswers??={};gradingKey.referenceAnswers[item.itemVersionId]=[...review.candidates];}
          delete review.reviewedContent;onChange();};card.append(apply);}
    }
    const confirm=node('button',review.selectionReview?'Tôi đã kiểm tra quy tắc lựa chọn và cách chấm':'Tôi đã xử lý và xác nhận key / chế độ không chấm');confirm.type='button';confirm.className='button';
    confirm.dataset.validationField='importReview';
    confirm.disabled=resolved||(item.graderType!=='none'&&!gradingKey.items[item.itemVersionId]);
    confirm.onclick=()=>{review.reviewedContent=reviewContent(item,gradingKey);onChange();};card.append(confirm);
  }
  return card;
}
