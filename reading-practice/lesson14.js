const el=(tag,txt='',cls='')=>Object.assign(document.createElement(tag),{textContent:txt,className:cls});
function button(txt,fn,secondary=false){
 const b=el('button',txt,secondary?'button outline':'button');b.type='button';b.onclick=fn;return b;
}
const ids=['v0','v1','v2','v3','v4','v5','p0','p1','p2','p3'];
function rich(line){
 const p=el('p');line.split(/\*\*?/).forEach((s,i)=>p.append(i%2?el('strong',s):s));return p;
}
export function show14({app,data,assigned,request,active,save,go,back}){
 const root=el('section','','materials-pre-entry materials-intro prep14');
 const title=el('h1','Reading thực chiến · Buổi 14'),clock=el('strong'),body=el('div'),msg=el('p'),actions=el('div','','materials-pre-actions');
 msg.setAttribute('role','status');
 root.append(title,clock,body,msg,actions);app.replaceChildren(root);
 let page='intro',d={},busy=false,timer,debounce,offset=Date.now()-data.now;
 const live=()=>root.isConnected&&active();
 function mount(value){
  if(!live())return;
  data=value;save(value);offset=Date.now()-data.now;
 }
 const left=()=>data.until-Date.now()+offset;
 function tick(){
  if(!live()||data.done){clearInterval(timer);return}
  if(!data.until)return;
  const sec=Math.max(0,Math.ceil(left()/1000));
  clock.textContent='Thời gian ôn còn '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
  if(!sec&&!busy){clearInterval(timer);refresh()}
 }
 async function refresh(){
  if(!live()||busy)return;
  busy=true;body.inert=actions.inert=true;msg.textContent='Đang đối chiếu tiến độ…';
  try{
   const value=await request('/pre-homework');
   if(!live())return;
   uncertain=false;
   if(!value.lesson14){location.reload();return}
   if(!Number.isInteger(value.rev)||value.rev<data.rev||value.version!==data.version){location.reload();return}
   mount(value);busy=false;body.inert=actions.inert=false;resume();
  }catch{if(live()){busy=false;msg.replaceChildren('Chưa đọc được tiến độ. ',button('Thử lại',refresh))}}
 }
 let queue=Promise.resolve(),uncertain=false;
 function send(action,fields={},after){
  clearTimeout(debounce);
  if(!live()||uncertain||busy)return;
  if(after){busy=true;body.inert=actions.inert=true}
  const op=crypto.randomUUID();
  queue=queue.then(async()=>{
   if(!live()||uncertain)return;
   try{
    const value=await request('/pre-homework/'+action,{version:data.version,op,rev:data.rev,...fields});
    if(!live())return;
    if(!value.lesson14||!Number.isInteger(value.rev)||value.rev<data.rev||value.version!==data.version)throw Error('PRE_CHANGED');
    mount(value);
    if(after){busy=false;body.inert=actions.inert=false}
    if(value.done){draw('summary');return}
    if(after)after();else msg.textContent='Đã lưu nháp ôn.';
   }catch{
    if(!live())return;
    uncertain=true;busy=false;clearInterval(timer);body.inert=actions.inert=true;
    const local={...d},prior=data.rev;
    msg.replaceChildren('Chưa xác nhận lưu. Giữ trang này để đối chiếu. ',button('Kiểm tra tiến độ',async()=>{
     if(busy)return;
     await refresh();
     if(!live()||body.inert)return;
     uncertain=false;
     if(data.rev===prior&&local.page===page&&!data.done){draw(page,local);msg.textContent='Chưa ghi nhận thay đổi. Em kiểm tra lại trước khi tiếp tục.'}
    }));
   }
  });
 }
 function resume(){
  clearInterval(timer);timer=setInterval(tick,1000);
  if(data.done)return draw('summary');
  if(!data.until)return draw('intro');
  const draft=data.draft||{};
  draw(draft.page||'cards',draft);
 }
 function move(next,card=0){
  const state={page:next,card};
  send('draft',state,()=>draw(next,state));
 }
 function draw(next,state={}){
  clearTimeout(debounce);body.replaceChildren();msg.replaceChildren();actions.replaceChildren();
  if(page!==next&&root.getBoundingClientRect().top<0)root.scrollIntoView({block:'start'});
  actions.toggleAttribute('data-k67-transfer',next==='summary'||(next==='intro'&&(!data.until||data.done)));
  page=next;d={page,card:0,answer:'',evidence:[],missing:'',...state};
  const n=Object.keys(data.outcome).length;
  title.textContent='Reading thực chiến · Buổi 14';clock.textContent='';
  if(page==='intro'){
   body.append(el('h2','1 · Ôn trước khi đọc'),el('p','6 cụm từ và 4 câu đọc ngắn. Dự kiến 10–12 phút. Thời hạn 15 phút vẫn tiếp tục khi em đóng trang.'),el('h2','2 · Bài chính'),el('p',assigned?assigned+'. Chạm vào một số từ trong bài đọc để xem nghĩa. Đồng hồ chỉ chạy khi em bấm Bắt đầu bài chính.':'40 câu · 60 phút. Rê chuột hoặc chạm cụm gạch chấm để xem nghĩa. Chỉ bắt đầu tính giờ bài chính khi em bấm Bắt đầu.'));
   actions.append(button(data.done?'Xem tổng kết':data.until?'Tiếp tục ôn':'Bắt đầu ôn',()=>data.until?resume():send('start',{},resume)));
   if(back)actions.append(button('Quay lại lần làm hiện tại',back,true));
   if(data.until&&!data.done){clearInterval(timer);timer=setInterval(tick,1000);tick()}
   return;
  }
  if(page==='summary'){
   clearInterval(timer);body.append(el('h2',data.expired?'Đã hết 15 phút ôn':'Em đã hoàn thành phần ôn'));
   for(const [label,items] of [['Từ vựng',ids.slice(0,6)],['Đọc ngắn',ids.slice(6)]]){
    body.append(el('h3',label));
    for(const [kind,text] of [['first','Tự đúng'],['guided','Đúng sau gợi ý'],['reviewed','Đã xem chữa'],[undefined,'Chưa xong']])
     body.append(el('div',text+' · '+items.filter(x=>data.outcome[x]===kind).length));
   }
   const reviews=el('details');reviews.append(el('summary','Xem lại câu đã chữa'));
   for(const [id,sol] of Object.entries(data.solved)){
    const info=el('details');info.append(el('summary',data.items[id].prompt),el('p',sol.answer+' · '+sol.explanation));reviews.append(info)
   }
   if(reviews.children.length>1)body.append(reviews);
   body.append(el('p','Điểm ôn được tách riêng. Bài chính chưa bắt đầu.'));
   actions.append(button('Vào màn chuẩn bị',go));return;
  }
  tick();
  if(page==='cards'){
   const k=d.card;body.append(el('h2','Thẻ '+(k+1)+'/6 · Đoán nghĩa phần in đậm'));
   let side=0;const card=el('div','','r14card');card.append(rich(data.cards[k][0]));body.append(card);
   actions.append(button('Lật thẻ',()=>{side=1-side;card.replaceChildren(rich(data.cards[k][side]))},true));
   if(k)actions.append(button('Thẻ trước',()=>move('cards',k-1),true));
   actions.append(button(k<5?'Thẻ sau':'Kiểm tra nghĩa',()=>move(k<5?'cards':'v0',k<5?k+1:0)));return;
  }
  if(page==='guide'){
   body.append(el('h2','Giữ chi tiết quyết định đáp án'),...data.guide.map(rich));
   actions.append(button('Luyện đọc',()=>move('p0')));return;
  }
  const item=data.items[page],reading=page.startsWith('p'),solution=data.solved[page],done=data.outcome[page];
  const group=el('div','','r14group'),form=el('section'),passage=el('section');
  body.append(group);
  if(reading){group.append(passage);passage.append(el('h3','The Saturday Bike School'),el('p','Chọn câu làm dẫn chứng bên dưới.'))}
  group.append(form);
  form.append(el('h2',(reading?'Đọc ngắn · ':'Kiểm tra nghĩa · ')+(Number(page[1])+1)+(reading?'/4':'/6')));
  for(const id of ids.slice(6))if(id!==page&&data.outcome[id]){
   const info=el('details');info.append(el('summary','Câu '+(+id[1]+1)+' · Đã xong'),el('p',data.items[id].prompt),el('p',data.solved[id].explanation));form.append(info);
  }
  if(item.instruction)form.append(el('p',item.instruction));
  form.append(el('strong',item.prompt));
  const extra=el('div'),reason=el('p'),feedback=el('p',data.feedback[page]||'');
  const check=button(reading?'Xong':'Kiểm tra',()=>send('answer',{item:page,answer:d.answer,evidence:d.evidence,missing:d.missing},()=>draw(page,data.draft)));
  const update=()=>{
   const missing=page==='p1'&&d.answer==='NOT GIVEN';extra.hidden=!missing;
   if(!missing){d.missing='';extra.querySelectorAll('input').forEach(x=>x.checked=false)}
   reason.textContent=!d.answer.trim()?'Em cần trả lời câu này.':reading&&!d.evidence.length?'Em cần chọn câu dẫn chứng trong bài đọc.':missing&&!d.missing?'Chọn thông tin còn thiếu.':'';
   check.disabled=!!reason.textContent;
  };
  function edit(){update();clearTimeout(debounce);debounce=setTimeout(()=>send('draft',{...d}),450)}
  function choice(parent,label,field,val){
   const line=el('label'),input=el('input');input.type=field==='evidence'?'checkbox':'radio';input.name=field;
   input.checked=field==='evidence'?d.evidence.includes(val):d[field]===val;
   input.onchange=()=>{
    if(field==='evidence')d.evidence=input.checked?[...d.evidence,val]:d.evidence.filter(x=>x!==val);
    else d[field]=val;
    edit();
   };
   line.append(input,el('span',label));parent.append(line);
  }
  if(reading)for(const [key,s] of Object.entries(data.sentences))choice(passage,key+' · '+s,'evidence',key);
  if(item.options.length)item.options.forEach((s,i)=>choice(form,reading?s:String.fromCharCode(65+i)+'. '+s,'answer',/^(TRUE|FALSE|YES|NO|NOT GIVEN)$/.test(s)?s:String.fromCharCode(65+i)));
  else{
   const input=el('input');input.maxLength=150;input.value=d.answer;input.placeholder='Nhập một từ';input.setAttribute('aria-label','Nhập một từ');
   input.oninput=()=>{d.answer=input.value;edit()};form.append(input);
  }
  if(item.missing){extra.append(el('b','Điều gì còn thiếu?'));item.missing.forEach((s,i)=>choice(extra,s,'missing',String.fromCharCode(65+i)))}
  form.append(extra,reason,feedback);update();
  if(solution){
   group.querySelectorAll('input').forEach(x=>x.disabled=true);reason.textContent='';feedback.textContent='';
   form.append(el('h3',done?'Đã xong':'Đọc lời chữa'),el('p',solution.answer+' · '+solution.explanation));
   if(!done)actions.append(button('Em đã đọc lời giải',()=>send('ack',{item:page},()=>draw(page,data.draft))));
   else actions.append(button('Tiếp theo',()=>move(n===6?'guide':ids[n])));
  }else{
   if(data.errors?.[page]===2){
    const retry=reading?'Sửa phần chưa đúng theo gợi ý rồi bấm Xong.':'Chọn lại nghĩa rồi bấm Kiểm tra.';
    form.append(el('p','Em đã thử sai 2 lần. '+retry+' Nếu vẫn chưa đúng, em sẽ được xem lời giải.','retry-note'));
   }
   actions.append(check);
  }
 }
 draw('intro');
}

export function gloss14(app,entries,open,close){
 const groups=new Map();
 for(const e of entries){
  let target;
  if(e.kind==='text')target=app.querySelector('[data-paragraph="p'+e.loc.replace('.','_')+'"] p');
  else if(e.kind==='choice'){
   const letter=e.loc.at(-1),n=e.loc.slice(0,-1);
   if(n==='31')target=app.querySelector('[data-group="p3_g2"] .cbt-option-bank div:nth-of-type('+(letter.charCodeAt(0)-64)+') span');
   else target=app.querySelector('#q-'+n+' .cbt-choice input[value="'+letter+'"]')?.closest('label')?.querySelector('span:last-child');
  }else{
   const n=e.loc.slice(1);
   target=app.querySelector('#stem-'+n)||app.querySelector('#q-'+n)?.closest('p');
  }
  if(!target||target.dataset.r14Ready)continue;
  if(!groups.has(target))groups.set(target,[]);
  groups.get(target).push(e);
 }
 for(const [container,terms] of groups){
  const walker=document.createTreeWalker(container,NodeFilter.SHOW_TEXT);
  const nodes=[];
  for(let n=walker.nextNode();n;n=walker.nextNode())if(!n.parentElement.closest('button,select,input,[data-answer-slot],[hidden]'))nodes.push(n);
  const seen=new Set();
  for(const node of nodes){
   const matches=[];
   for(const term of terms){
    if(seen.has(term))continue;
    const start=term.kind==='text'?term.start:node.data.indexOf(term.en);
    if(start<0||node.data.slice(start,start+term.en.length)!==term.en)continue;
    matches.push({start,term});seen.add(term);
   }
   if(!matches.length)continue;
   let offset=0;const fragment=document.createDocumentFragment();
   for(const {start,term} of matches.sort((a,b)=>a.start-b.start)){
    if(start<offset)continue;
    const mark=el('span',term.en,'r14gloss');
    mark.tabIndex=0;mark.dataset.deepSeaGloss='';mark.dataset.meaning=term.vi;
    mark.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!e.buttons)open(mark)});
    mark.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')close()});
    mark.addEventListener('blur',close);
    mark.addEventListener('focus',()=>open(mark));
    mark.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')close()});
    mark.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(window.getSelection()?.isCollapsed)open(mark)});
    mark.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();open(mark)}});
    fragment.append(node.data.slice(offset,start),mark);offset=start+term.en.length;
   }
   fragment.append(node.data.slice(offset));node.replaceWith(fragment);
  }
  container.dataset.r14Ready='1';
 }
}
