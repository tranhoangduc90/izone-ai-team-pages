'use strict';
// Giao diện lấy từ DEMO đã duyệt. Đáp án, vị trí tên và bản mẫu không nằm ở đây:
// máy chủ chỉ gửi khi học viên được xem.
const $=s=>document.querySelector(s),root=$('#names'),pop=$('#pop'),remote=window.namesRemote;
const L='ABCDEFGH',codes=[0,1,2,3,4];
let S,people,questions,paragraphs,title,intro,textIds,answerIds,ids;
const steps=['Đọc tên','Tìm & highlight','Nén lời nói','Nén câu 9–13','So sánh & nối'];
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(a,t,c='secondary',attr='')=>`<button type="button" class="${c}" data-do="${a}" ${attr}>${t}</button>`;
const tab=(a,t,on)=>btn(a,t,'step-tab',`aria-pressed="${on}"`);
const chip=i=>`<span class="chip">${L[i]}</span>`;
const size=v=>{const t=v.normalize('NFC').replace(/\s/g,'');return /^(.)\1+$/u.test(t)?1:[...t].length};
const same=(a,b)=>String(a??'').normalize('NFC').trim().replace(/\s+/g,' ')===String(b??'').normalize('NFC').trim().replace(/\s+/g,' ');
let r,mode='work',selection,readingY=0,zoom=18,ready=false,busy=false;

// ----- Dữ liệu từ máy chủ -----
const speeches=()=>S.draft.speeches||[];
const speaker=i=>speeches()[i]?.person;
const tag=i=>people[speaker(i)];
const loc=i=>speeches()[i]?.p;
const label=i=>'đoạn '+L[loc(i)];
const speechIds=k=>speeches().flatMap((s,i)=>s.person===k?[i]:[]);
const statement=i=>{const s=speeches()[i];return paragraphs[s.p].slice(s.start,s.end)};
const left=k=>S.draft.missing[k];
const remaining=()=>S.draft.missing.findIndex(n=>n>0);
const current=()=>S.history[0]?.runNo===S.draft.runNo?S.history[0]:null;
function load(draft){
 r={step:draft.step,person:draft.ui.person??0,row:draft.ui.row??0,q:draft.ui.q??0,activeQ:draft.ui.q??0,
  texts:textIds.map(id=>draft.fields[id]||''),pairs:answerIds.map(id=>draft.fields[id]?L.indexOf(draft.fields[id]):null),
  flags:draft.flags.map(n=>questions.findIndex(q=>q.number===n)).filter(i=>i>=0),notes:draft.notes||'',ann:draft.annotations.map(a=>({...a}))};
 if(remaining()>=0){r.step=2;if(!left(r.person))r.person=remaining()}
 else if(!current()){if(r.step>3&&!cleared(false))r.step=3;else if(r.step>4&&!cleared(true))r.step=4}
 else r.step=Math.max(3,r.step);
 folded=false;readingY=0;mode=r.step===2?'passage':'work';last=JSON.stringify(snapshot());
}
function snapshot(){
 const fields={};
 r.texts.forEach((t,i)=>{if(t)fields[textIds[i]]=t});r.pairs.forEach((p,i)=>{if(p!=null)fields[answerIds[i]]=L[p]});
 return {fields,annotations:r.ann,notes:r.notes,flags:r.flags.map(i=>questions[i].number).sort((a,b)=>a-b),step:r.step,
  ui:{person:r.person,row:r.row,q:r.step===5?r.activeQ:r.q}};
}
let last='',saveState='',saveBad=false;
function save(){
 if(!ready||clashing)return;
 const next=snapshot(),text=JSON.stringify(next);
 if(text===last)return;
 last=text;
 if(remote.save(next))saved('Đang lưu…');else saved('Máy không giữ được nháp. Hãy giữ trang mở.',true);
}
function saved(text,bad=false){
 saveState=text;saveBad=bad;
 if($('#saved')){$('#saved').textContent=text;$('#saved').classList.toggle('bad',bad)}
 if($('#error'))$('#error').textContent=bad?text:'';
}
const words={
 DENIED:'Phiên đã hết hạn. Hãy tải lại trang và vào lại lớp.',WEB_UNAUTHORIZED:'Phiên đã hết hạn. Hãy tải lại trang và vào lại lớp.',STUDENT_ACCESS_DENIED:'Em không còn quyền ở lớp này. Hãy báo giảng viên.',
 LESSON_VERSION_CHANGED:'Phiên bản bài đã đổi. Giữ trang này và báo giảng viên để đối chiếu nháp.',LESSON_UNAVAILABLE:'Bài đang được bảo trì. Bài của em vẫn được giữ, hãy thử lại sau.',CLASS_NOT_OPEN:'Bài chưa mở cho lớp.',
 NO_CHANGE:'Hãy sửa câu trả lời trước khi gửi lại.',ROUND_LIMIT:'Em đã dùng hết 2 lượt kiểm tra. Em có thể sang bước tiếp theo.',RETRY_LIMIT:'Hệ thống chưa kiểm được. Em có thể sang bước tiếp theo.',
 ATTEMPTS_USED:'Em đã dùng hết lượt nộp của lần làm này.',CHECK_REQUIRED:'Hãy kiểm tra các bản nén trước khi nộp.',INCOMPLETE:'Bài còn mục chưa làm.',ANNOTATION_LIMIT:'Tối đa 300 dấu và ghi chú. Hãy bỏ bớt dấu không cần.',
 NOTES_TOO_LONG:'Ghi chú quá dài. Hãy rút ngắn để lưu.',TEXT_TOO_LONG:'Bản nén quá dài, tối đa 2.000 ký tự.'};
const explain=e=>words[e.message]||'Mất kết nối. Bài đang được giữ trên máy này, hãy thử lại.';
function trouble(e){
 if(e.message==='DRAFT_REVISION_CONFLICT'){conflict();return}
 saved(explain(e),true);
}
let clashing=false;
/** Phần học viên thật sự làm, không tính đang mở bước hay thẻ nào. */
const content=d=>JSON.stringify([Object.entries(d.fields).filter(([,v])=>v).sort(([a],[b])=>a<b?-1:1),d.annotations.map(a=>[a.paragraph,a.start,a.end,a.note]),d.notes||'',[...d.flags].sort((a,b)=>a-b)]);
let base='';
/** Chỉ hỏi khi hai nơi cùng đổi nội dung. Một nơi đổi thì lấy bản có nội dung mới. */
async function conflict(){
 if(clashing)return;clashing=true;
 const before=base,marks=JSON.stringify(S.draft.marks);
 try{await remote.reload()}catch(e){saved(explain(e),true);setTimeout(()=>{clashing=false;conflict()},5000);return}
 const mine=snapshot();
 if(content(mine)===before){load(S.draft);clashing=false;if(pop.open)pop.close();draw();saved('Đã lưu');report('Đã mở bản mới nhất từ tab hoặc thiết bị khác.');poll();return}
 if(content(S.draft)===before&&JSON.stringify(S.draft.marks)===marks){solveConflict(true);return}
 askConflict();
}
function askConflict(){
 clashing=true;
 remote.backup({ban:'tab này',draft:snapshot()});
 modal('Bài vừa được lưu ở nơi khác','<p>Một tab hoặc thiết bị khác đã lưu bài sau lần cuối của tab này. Em chọn bản muốn làm tiếp.</p><small>Bản ở tab này đã được cất trên máy để đối chiếu.</small>',
  btn('keepMine','Dùng bản ở tab này')+btn('takeServer','Dùng bản đã lưu','primary'));
}
async function solveConflict(mine){
 const draft=snapshot();
 try{
  if(mine)await remote.keep(draft);else{await remote.reload();load(S.draft)}
  clashing=false;if(mine)last=JSON.stringify(draft);
  if(remaining()>=0)r.step=2;
  // Không vẽ lại khi em đang gõ dở, để con trỏ không nhảy.
  if(!mine||!root.contains(document.activeElement)||!document.activeElement.matches('textarea'))draw();
  saved('Đã lưu');save();
 }catch(e){clashing=false;trouble(e)}
}
/** Khóa thao tác trong lúc chờ máy chủ, để bấm nhiều lần chỉ tính một. */
async function run(fn,fallback=trouble){
 if(busy)return;
 busy=true;root.setAttribute('aria-busy','true');
 try{return await fn()}catch(e){fallback(e)}finally{busy=false;root.removeAttribute('aria-busy')}
}

// ----- Hộp thoại -----
function report(msg){if(!$('#message'))return;$('#message').textContent=msg;$('#message').hidden=!msg}
function modal(t,b,a=''){clearWait();
 pop.classList.remove('cards','compressionDialog');pop.style.removeProperty('--tabs');deck=null;
 pop.innerHTML=`<div class="pophead"><h2 id="popTitle">${t}</h2>${clashing?'':btn('close','×','quiet','aria-label="Đóng"')}</div><div class="popbody">${b}</div><div class="popfoot">${a||btn('close','Đóng')}</div>`;
 if(!pop.open)pop.showModal();
 $('.popbody').scrollTop=0;
}
let waitFor=null,deck=null;
function clearWait(){waitFor=null;pop.classList.remove('gradeWait');pop.removeAttribute('aria-describedby')}
pop.addEventListener('close',()=>{if(!pop.open){clearWait();if(r&&$('#checkStatus'))refresh()}});
pop.addEventListener('cancel',e=>{if(clashing)e.preventDefault()});
function wait(kind,heading,text,action=''){
 const fresh=waitFor!==kind;
 pop.classList.remove('cards','compressionDialog');pop.classList.add('gradeWait');pop.setAttribute('aria-describedby','gradeWaitText');deck=null;
 pop.innerHTML=btn('close','×','quiet','aria-label="Đóng"')+`<h2 tabindex="-1" id="popTitle">${heading}</h2><p role="status" id="gradeWaitText" class="reading-grade-wait">${text}</p>${action?`<div class="waitActions">${action}</div>`:''}`;
 if(!pop.open)pop.showModal();
 waitFor=kind;if(fresh)pop.querySelector('h2').focus({preventScroll:true});
}

// ----- Bước 2: tìm tên -----
function warning(k){modal('Còn thiếu '+left(k)+' lượt nhắc',`Em cần tìm thêm ${left(k)} lượt chỉ ${esc(people[k])} trước khi chuyển sang nhân vật khác. Kiểm tra cả họ, chức danh và đại từ.`,btn('search','Tìm tiếp','primary'))}
function changePerson(k){if(k!==r.person&&left(r.person)){if($('#person'))$('#person').value=r.person;warning(r.person);return}r.person=k;mode='passage';draw()}
function mark(){
 if(!selection||busy)return;
 const {p,start,end,person,tap}=selection,before=S.draft.marks.length;
 clearPick('Đang kiểm tra…');
 run(async()=>{
  await remote.write('mark',{p,start,end,person,...(tap?{tap:true}:{})});
  draw();
  if(S.draft.marks.length===before){modal('Đã highlight vị trí này','Mỗi lần xuất hiện chỉ tính một lần.');return}
  $('#pick').textContent=left(r.person)?'Đã ghi nhận. Còn '+left(r.person)+' lượt cần tìm.':'Đã tìm đủ. Em có thể tiếp tục.';
 },e=>{
  clearPick();
  if(e.message==='NAME_NOT_MATCHED')modal('Em tìm chưa đúng','Phần vừa chọn không chỉ '+esc(people[r.person])+'. Hãy chọn đúng tên, họ, chức danh hoặc đại từ chỉ nhân vật này.',btn('search','Tìm lại','primary'));
  else trouble(e);
 });
}
function listNames(){
 return `<div class="work-card"><p>Tô từng lần nhân vật được nhắc đến, kể cả họ, chức danh và đại từ chỉ người đó.</p>${people.map((name,i)=>`<div class="person ${r.person===i?'active':''}">${btn('person:'+i,chip(i)+'<strong>'+esc(name)+'</strong><small>'+(left(i)?'Thiếu '+left(i):'Đã đủ')+'</small>','name')}${S.draft.marks.map(m=>m.person===i?`<div class="markrow">${btn('jump:'+m.p,'Đoạn '+L[m.p]+' · '+esc(paragraphs[m.p].slice(m.start,m.end)),'quiet')}${btn('remove:'+m.ref,'Gỡ','quiet')}</div>`:'').join('')}</div>`).join('')}<aside>D gồm cả hai tác giả. Chọn từng tên hoặc tô cả cụm tên.</aside></div>`
}

// ----- Bước 3, 4: nén và kiểm -----
const setOf=q=>S.checks[q?'question':'speech'];
const roundOf=q=>setOf(q).round;
const running=q=>setOf(q).status==='running';
const good=c=>c.kind==='correct';
const settled=c=>c.kind==='correct'||c.kind==='pending';
function sameSet(q){const s=setOf(q);return s.round>0&&s.cells.every((c,i)=>same(c.value,r.texts[i+(q?5:0)]))}
const cleared=q=>!!current()||setOf(q).open||setOf(q).status==='done'&&sameSet(q)&&setOf(q).cells.every(settled);
const nextLabel=q=>q?'So sánh và nối →':'Nén câu 9–13 →';
const shortIndex=q=>codes.findIndex(i=>size(r.texts[i+(q?5:0)])<20);
function batchAction(q){
 if(shortIndex(q)>=0)return q?'Câu tiếp theo →':'Lời tiếp theo →';
 if(running(q))return 'Đang kiểm tra…';
 if(cleared(q))return nextLabel(q);
 if(sameSet(q))return 'Xem phần cần sửa';
 if(roundOf(q)===1)return 'Kiểm tra lại';
 return q?'Kiểm tra cả 5 câu':'Kiểm tra cả 5 lời'
}
function batchNext(q){
 const j=shortIndex(q);
 if(j>=0){
  const need=(q?[r.q+5]:speechIds(speaker(r.row))).find(i=>size(r.texts[i])<20);
  if(need!=null){setMode('work');report(counter(need));$('#text'+need).focus();return}
  if(q)r.q=j;else r.row=j;
  mode='work';draw();return
 }
 if(running(q))return waitCheck(q);
 if(cleared(q))return go(q?5:4);
 if(sameSet(q))return openBatch(q);
 runBatch(q)
}
function waitCheck(q){
 if(setOf(q).status==='late')wait('check:'+q,'Phản hồi đang chậm','Em cứ làm tiếp. Phản hồi sẽ có ở bước nén khi hệ thống kiểm xong.',btn('continueBatch:'+(q?1:0),nextLabel(q),'primary'));
 else wait('check:'+q,'Đang kiểm tra bản nén','Thường mất ít giây. Em có thể đóng hộp này và đọc lại bài.');
}
function runBatch(q){
 if(shortIndex(q)>=0)return;
 run(async()=>{
  wait('check:'+q,'Đang kiểm tra bản nén','Đang gửi bản nén…');
  await remote.check(q?'question':'speech');
  if(['running','late'].includes(setOf(q).status)){if(waitFor==='check:'+q)waitCheck(q);refresh();poll()}
  else if(waitFor==='check:'+q)openBatch(q);
 },e=>{if(waitFor)pop.close();refresh();if(e.message==='DRAFT_REVISION_CONFLICT')conflict();else report(explain(e))});
}
function batchLink(q){
 return '<div class="batchInfo"><small>'+(q?'Nén đủ câu 9–13':'Nén đủ 5 lời của các nhân vật A–D')+' rồi kiểm tra một lượt.</small>'+(roundOf(q)&&setOf(q).status==='done'?btn('openBatch','Xem phản hồi lượt '+roundOf(q),'quiet'):'')+'</div>'
}
const retryable=q=>setOf(q).canCheck||!sameSet(q);
function updateRetry(q){
 const retry=pop.querySelector('[data-do="checkAgain"]');
 if(!retry)return;
 const bad=shortIndex(q),still=sameSet(q),again=still&&setOf(q).cells.some(c=>c.kind==='pending')&&setOf(q).canCheck;
 retry.disabled=bad>=0||still&&!again;
 if($('#retryNote'))$('#retryNote').textContent=saveBad?saveState:(bad>=0?('Cần đủ 20 ký tự ở '+(q?'câu '+(9+bad):label(bad))+'.'):still?again?'Bấm Kiểm tra lại để hệ thống kiểm các ô đang chờ.':'Sửa bản nén chưa đạt rồi kiểm tra lại.':'Đã lưu nháp. Lượt sau chỉ kiểm lại ô em đã sửa.')
}
const badge={correct:['passed','Đạt'],partial:['partial','Còn thiếu ý'],incorrect:['needs','Cần sửa'],pending:['waiting','Chờ kiểm'],running:['waiting','Đang kiểm']};
function remark(c,repair){
 if(c.kind==='pending')return '<p>Hệ thống chưa kiểm được ô này. Ô này không bị tính là sai.</p>';
 if(c.kind==='running')return '<p>Đang kiểm tra…</p>';
 const x=c.coaching||{};
 return [x.good,x.issue,repair&&x.read,repair&&x.ask,!good(c)&&c.sample&&'Em hãy đối chiếu ý chính với bản nén mẫu bên dưới.'].filter(Boolean).map(t=>'<p>'+esc(t)+'</p>').join('')||'<p>Em đã nêu được ý chính.</p>';
}
function openBatch(q,k){
 const set=setOf(q),items=set.cells,n=set.round,offset=q?5:0;
 if(!items.length)return;
 const names=q?questions.map(x=>String(x.number)):people.map((_,i)=>L[i]);
 const of=j=>q?[j]:speechIds(j),pass=j=>of(j).every(i=>good(items[i])),waits=j=>!pass(j)&&of(j).every(i=>settled(items[i]));
 const score=items.filter(good).length,pend=items.filter(c=>c.kind==='pending').length,bad=5-score-pend,repair=!set.open&&bad>0;
 k=k??Math.max(0,names.findIndex((_,j)=>!pass(j)&&!waits(j)));
 const nav=names.map((name,j)=>btn('batchCard:'+j,name+(pass(j)?' ✓':waits(j)?' …':' !'),'rc-tab '+(pass(j)?'passed':waits(j)?'':'needs'),'aria-pressed="'+(k===j)+'" aria-label="'+(q?'Câu ':'Nhân vật ')+name+(pass(j)?' đạt':waits(j)?' chờ kiểm':' chưa đạt')+'"')).join('');
 const fixes=repair?of(k).filter(i=>!settled(items[i])):[];
 const parts=of(k).sort((a,b)=>Number(good(items[a]))-Number(good(items[b]))).map(i=>{
  const item=items[i],ix=offset+i,[tone,word]=badge[item.kind];
  const heading=q?'Câu '+names[k]:'Lời phát biểu · Đoạn '+L[loc(i)];
  const fix=good(item)?'':repair&&item.kind!=='pending'?'<label class="fixField">Sửa bản nén<textarea data-rewrite="'+ix+'" rows="2" maxlength="2000" aria-label="Sửa bản nén '+(q?'câu '+names[k]:label(i))+'">'+esc(r.texts[ix])+'</textarea><small>'+counter(ix)+'</small></label>':item.sample?'<div class="sample"><strong>Bản nén mẫu</strong><p>'+esc(item.sample)+'</p></div>':'';
  return '<section class="compressionPart"><header><strong>'+heading+'</strong><b class="'+tone+'">'+(item.kind==='incorrect'&&!repair?'Chưa đạt':word)+'</b></header><p lang="en" class="rc-stem">'+esc(q?questions[i].text:statement(i))+'</p><div class="self"><strong>Bản nén của em</strong><p>'+esc(item.value)+'</p></div><div class="rc-item '+(settled(item)&&!good(item)?'waiting':item.kind==='running'?'waiting':item.kind)+'"><strong>Nhận xét</strong>'+remark(item,repair)+'</div>'+fix+'</section>'
 }).join('');
 const rest=[bad&&bad+(q?' câu':' lời')+(repair?' cần sửa':' có mẫu'),pend&&pend+' ô chờ kiểm'].filter(Boolean).join(' · ')||'Đã hoàn thành';
 const caption=repair?'Em còn '+set.roundsLeft+' lượt kiểm tra.':score<5?'Em có thể chuyển bước ngay.':'Em có thể sang bước tiếp theo.';
 const content='<div class="rc-top"><b>'+score+'/5 '+(q?'câu':'lời')+' đạt</b><span>'+rest+'</span></div>'+'<div class="rc-caption">'+caption+'</div>'+'<nav class="rc-tabs">'+nav+'</nav><article class="rc-card">'+(q?'':'<h3>'+names[k]+' · '+esc(people[k])+(of(k).length>1?' · '+of(k).length+' lời':'')+'</h3>')+parts+'</article>';
 const action=repair?btn('checkAgain','Kiểm tra lại','primary'):(pend&&set.canCheck&&!current()?btn('checkAgain','Kiểm tra lại'):'')+btn('continueBatch',r.step===5?'Về bài làm':nextLabel(q),'primary');
 modal('Phản hồi nén '+(q?'câu hỏi':'lời phát biểu')+' · Lượt '+n,content,
 '<div class="rc-nav">'+btn('batchMove:-1','← Trước','secondary',k===0?'disabled':'')+'<strong>Thẻ '+(k+1)+'/'+names.length+'</strong>'+btn('batchMove:1','Tiếp →','secondary',k===names.length-1?'disabled':'')+'</div><div class="rc-actions">'+btn('close','Về bản nháp','quiet')+action+'</div>'+(repair?'<small id="retryNote" role="status"></small>':''));
 deck={batch:true,questions:q,q:k,fixes,position:0};
 pop.classList.add('cards','compressionDialog');pop.style.setProperty('--tabs',names.length);updateRetry(q);
 pop.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
 if(!q&&of(k).length>1&&fixes.length)focusSpeech(0);
}
function focusSpeech(position){
 deck.position=position;
 const field=pop.querySelector('[data-rewrite="'+deck.fixes[position]+'"]');
 field.focus({preventScroll:true});
 field.scrollIntoView({block:'center',behavior:'instant'});
 pop.querySelector('[data-do="batchMove:-1"]').disabled=!position&&!deck.q;
 pop.querySelector('.rc-nav strong').textContent='Thẻ '+L[deck.q]+' · Lời '+L[loc(deck.fixes[position])];
}
function saveRewrite(el){
 const ix=+el.dataset.rewrite,q=ix>=5;
 r.texts[ix]=el.value;save();
 el.nextElementSibling.textContent=counter(ix);
 const base=$('#text'+ix);if(base){base.value=el.value;base.parentElement.querySelector('.count').textContent=counter(ix)}
 refresh();updateRetry(q)
}
function compress(){
 if(r.step===3)return groupFields();
 const i=r.q;
 return '<div class="work-card">'+tabs()+'<div class="questionTitle"><h3>Câu '+(i+9)+'</h3><div class="actions questionFlag">'+btn('flag:'+i,'⚑','quiet','aria-label="Đánh dấu câu '+(i+9)+'" title="Đánh dấu câu '+(i+9)+'" aria-pressed="'+r.flags.includes(i)+'"')+'</div></div><div class="stem">'+esc(questions[i].text)+'</div>'+field(i+5)+batchLink(true)+'</div>'
}
function groupFields(){
 const k=speaker(r.row);
 return `<div class="work-card">${tabs()}<h3>${esc(people[k])}</h3>${speechIds(k).map(i=>field(i).replace('Nén cấp 1','Nén lời ở đoạn '+L[loc(i)]).replace('rows="4"','rows="3"')).join('')}${batchLink(false)}</div>`
}
function mini(q,i){const s=setOf(q),c=s.cells[i];if(s.status==='done'&&c&&same(c.value,r.texts[i+(q?5:0)]))return good(c)?' ✓':c.kind==='pending'?' …':' !';return size(r.texts[i+(q?5:0)])>=20?' •':''}
function tabs(){
 if(r.step!==4)return '<div class="actions tabs">'+people.map((name,k)=>{const f=speechIds(k).map(i=>mini(false,i)),flag=f.includes('')?'':f.includes(' !')?' !':f.includes(' •')?' •':f.includes(' …')?' …':' ✓';return tab('row:'+speechIds(k)[0],L[k]+flag,speaker(r.row)===k)}).join('')+'</div>';
 return '<div class="actions tabs">'+questions.map((_,i)=>tab('q:'+i,(i+9)+mini(true,i),i===r.q)).join('')+'</div>';
}
function field(i){
 return `<div class="field"><label for="text${i}">Nén cấp 1</label><textarea id="text${i}" data-text="${i}" rows="4" maxlength="2000" placeholder="Viết lại ý chính bằng lời của em…">${esc(r.texts[i])}</textarea><small class="count">${counter(i)}</small></div>`;
}
function counter(i){const n=size(r.texts[i]);return n>=20?`${n}/20 ký tự · Đã đủ`:`${n}/20 ký tự · Còn thiếu ${20-n} ký tự, không tính khoảng trắng`}

// ----- Bước 5: so sánh và nối -----
function personOptions(selected){return people.map((name,k)=>`<option value="${L[k]}" ${selected===k?'selected':''}>${L[k]} · ${esc(name)}</option>`).join('')}
function evidence(i){
 return `<div class="evidence"><strong>Lời gốc · Đoạn ${L[loc(i)]}</strong><div class="sourceText">${esc(statement(i))}</div><strong>Bản nén của em</strong><div class="quote" data-quote="${i}">${esc(r.texts[i])}</div></div><div class="actions">${btn('showParagraph:'+loc(i),'Xem đoạn '+L[loc(i)])}${btn('edit:'+i,'Sửa bản nén','quiet')}</div>`
}
function questionMenu(){
 const q=r.activeQ;
 return btn('pickQ:'+(q-1),'←','secondary','aria-label="Câu trước" '+(!q?'disabled':''))+questions.map((_,j)=>tab('pickQ:'+j,(9+j)+(r.pairs[j]!=null?' ✓':'')+(r.flags.includes(j)?' ⚑':''),q===j)).join('')+btn('pickQ:'+(q+1),'→','secondary','aria-label="Câu tiếp" '+(q===4?'disabled':''))
}
function focusQuestion(q,focus=false){
 if(q<0||q>4)return;
 r.activeQ=q;setMode('work');
 document.querySelectorAll('.answerRow').forEach((el,j)=>el.hidden=j!==q);
 $('.questionSwitch').innerHTML=questionMenu();$('.choices').scrollTop=0;save();
 (focus?document.querySelectorAll('[data-answer]')[q]:$('.questionSwitch [aria-pressed=true]')).focus({preventScroll:!focus})
}
function compare(){
 return passage()+divider()+`<section class="pane" id="work"><div class="pane-header"><h2>Câu hỏi</h2><small>Có thể chọn cùng một nhân vật cho nhiều câu.</small></div><nav class="questionSwitch" aria-label="Chuyển câu hỏi">${questionMenu()}</nav><div class="pane-scroll choices">${questions.map(({text},q)=>`<article class="answerRow" id="qa${q}" ${q===r.activeQ?"":"hidden"}><div><b>${q+9}.</b> ${esc(text)}</div><div class="summaryText"><strong>Bản nén của em</strong>${esc(r.texts[q+5])}</div><div class="actions"><select data-answer="${q}" aria-label="Câu ${q+9}"><option value="">Chọn đáp án</option>${personOptions(r.pairs[q])}</select>${btn('edit:'+(q+5),'Sửa bản nén','quiet')}</div></article>`).join('')}</div></section>
 <section class="pane" id="speech"><div class="pane-header"><h2>Nhân vật</h2><small>Đối chiếu lời gốc với bản nén của em.</small></div><div class="pane-scroll">${people.map((name,k)=>`<article class="voice"><h3>${chip(k)} ${esc(name)}</h3>${speechIds(k).map(evidence).join('')}</article>`).join('')}</div></section>`
}
function allPicks(){document.querySelectorAll('[data-answer]').forEach(s=>s.onchange=()=>{r.pairs[+s.dataset.answer]=s.value?L.indexOf(s.value):null;$('.questionSwitch').innerHTML=questionMenu();save();report('');refresh()})}

// ----- Bài đọc, chọn chữ, highlight tự do -----
const tip='Bôi chọn hoặc chạm vào tên, họ, chức danh hay đại từ rồi bấm Highlight.';
function highlighted(p){
 const str=paragraphs[p],names=S.draft.marks.filter(m=>m.p===p),free=r.step===2?[]:r.ann.map((a,i)=>({...a,i})).filter(a=>a.paragraph===L[p]);
 const cuts=[...new Set([0,str.length,...[...names,...free].flatMap(m=>[m.start,m.end])])].sort((a,b)=>a-b);
 return cuts.slice(0,-1).map((at,i)=>{
  const end=cuts[i+1],m=names.find(x=>x.start<=at&&x.end>=end),a=free.find(x=>x.start<=at&&x.end>=end);
  let out=esc(str.slice(at,end));
  if(a)out=`<span class="ann ${a.note?'noted':''}" data-ann="${a.i}" ${a.start===at?`tabindex="0" role="button" aria-label="${a.note?'Mở ghi chú':'Mở đánh dấu'}: ${esc(str.slice(a.start,a.end))}"`:''}>${out}</span>`;
  return m?`<mark title="${esc(people[m.person])}" data-person="${m.person}">${out}</mark>`:out;
 }).join('');
}
function passage(){
 return `<section class="pane" id="passage"><div class="pane-header"><h2>Bài đọc</h2><div class="jump-group">${paragraphs.map((_,i)=>btn('jump:'+i,L[i],'jump',`aria-label="Đoạn ${L[i]}"`)).join('')}</div></div>
 ${r.step===2?`<div class="target"><strong class="current">Đang tìm · ${esc(people[r.person])}</strong><label for="person">Tìm tên</label><select id="person">${people.map((p,i)=>`<option value="${i}" ${i===r.person?'selected':''}>${L[i]} · ${esc(p)}</option>`).join('')}</select></div>`:''}
 <div class="pane-scroll" id="reader"><h2>${esc(title)}</h2><p class="intro">${esc(intro)}</p>
 ${paragraphs.map((_,p)=>`<article class="paragraph" id="para${p}"><h3>${L[p]}</h3><p lang="en" data-p="${p}">${highlighted(p)}</p></article>`).join('')}</div>
 ${r.step===2?`<div class="pickSlot"><div id="pick" class="pick" aria-live="polite">${tip}</div></div>`:''}</section>`;
}
function jump(p,fromStart=false){
 if(!$('#reader'))return;
 if(matchMedia('(max-width:800px)').matches)setMode('passage');
 const el=$('#para'+p),reader=$('#reader');
 const aim=!fromStart&&(r.step===3||r.step===5)?(el.querySelector(`mark[data-person="${speaker(r.row)}"]`)||el):el;
 reader.scrollTop+=aim.getBoundingClientRect().top-reader.getBoundingClientRect().top-(aim===el?12:70);
}
function selected(){
 const sel=getSelection();
 if(!sel.rangeCount||sel.isCollapsed)return null;
 const range=sel.getRangeAt(0),of=n=>(n.nodeType===1?n:n.parentElement)?.closest('[data-p]'),parent=of(range.startContainer);
 if(!parent)return null;
 if(!parent.contains(range.endContainer))return {split:true};
 const pre=document.createRange();pre.selectNodeContents(parent);pre.setEnd(range.startContainer,range.startOffset);
 const start=pre.toString().length;
 return {p:+parent.dataset.p,start,end:start+range.toString().length,range};
}
function floatPick(p,start,end){
 const pick=$('#pick'),reader=$('#reader'),el=$(`[data-p="${p}"]`);
 const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
 for(let t;t=walk.nextNode();){
  if(start>=t.length){start-=t.length;end-=t.length;continue}
  const range=document.createRange();
  range.setStart(t,start);range.setEnd(t,Math.min(end,t.length));
  const rect=range.getClientRects()[0],area=reader.getBoundingClientRect();
  if(!rect||rect.bottom<area.top||rect.top>area.bottom){clearPick();return}
  const x=Math.max(6,Math.min(rect.left,innerWidth-pick.offsetWidth-6));
  const above=rect.top-pick.offsetHeight-6;
  pick.style.left=x+'px';
  pick.style.top=Math.max(4,Math.min(above>area.top?above:rect.bottom+6,innerHeight-pick.offsetHeight-5))+'px';
  return;
 }
}
function clearPick(msg=tip){
 selection=null;getSelection().removeAllRanges();
 const pick=$('#pick');if(!pick)return;pick.classList.remove('floating');pick.parentElement.style.height='';pick.textContent=msg;
}
function choose(p,start,end,tap=false){
 const str=paragraphs[p];
 while(start<end&&!/[a-z]/i.test(str[start]))start++;
 while(end>start&&!/[a-z]/i.test(str[end-1]))end--;
 if(end<=start)return;
 while(start>0&&/[a-z]/i.test(str[start-1]))start--;
 while(end<str.length&&/[a-z]/i.test(str[end]))end++;
 // Chạm vào từ có gạch nối thì lấy cả từ.
 if(tap){while(str[start-1]==='-'&&/[a-z]/i.test(str[start-2]||'')){start--;while(start>0&&/[a-z]/i.test(str[start-1]))start--}while(str[end]==='-'&&/[a-z]/i.test(str[end+1]||'')){end++;while(end<str.length&&/[a-z]/i.test(str[end]))end++}}
 if(end-start>90){clearPick();modal('Em tìm chưa đúng','Hãy chọn từng cụm chỉ nhân vật.');return}
 selection={p,start,end,person:r.person,tap};report('');
 const pick=$('#pick');
 if(!pick.classList.contains('floating'))pick.parentElement.style.height=pick.offsetHeight+'px';
 pick.classList.add('floating');
 pick.innerHTML=`<span>${L[p]} · <strong>${esc(str.slice(start,end))}</strong> → ${L[r.person]}</span>${btn('mark','Highlight','primary')}${btn('cancelPick','Hủy','quiet')}`;
 floatPick(p,start,end);
}
function wordClick(e){
 const el=e.target.closest('[data-p]');if(!el||busy||!getSelection().isCollapsed)return;
 const pos=document.caretPositionFromPoint?.(e.clientX,e.clientY),fallback=document.caretRangeFromPoint?.(e.clientX,e.clientY);
 const node=pos?.offsetNode||fallback?.startContainer,offset=pos?.offset??fallback?.startOffset;
 if(!node||!el.contains(node)||node.nodeType!==3)return;
 const pre=document.createRange();pre.selectNodeContents(el);pre.setEnd(node,offset);
 let at=pre.toString().length,p=+el.dataset.p,str=paragraphs[p];
 if(!/[a-z]/i.test(str.charAt(at)))at--;
 if(at<0||!/[a-z]/i.test(str.charAt(at)))return;
 for(const name of people.flatMap(x=>x.split(' and '))){
  const s=str.indexOf(name);
  if(s>=0&&at>=s&&at<s+name.length){choose(p,s,s+name.length);return}
 }
 choose(p,at,at+1,true);
}
// Tô và ghi chú riêng chỉ có từ bước 3, để không lẫn với bước tìm tên.
let picked=null;
const bar=document.createElement('div');
bar.className='annBar';bar.hidden=true;bar.setAttribute('role','group');bar.setAttribute('aria-label','Đánh dấu đoạn đã chọn');
bar.innerHTML=btn('annAdd','Tô sáng')+btn('annNote','Ghi chú');document.body.append(bar);
bar.addEventListener('pointerdown',e=>e.preventDefault());
function placeBar(){
 const s=r&&r.step>2&&!pop.open&&ready?selected():null;
 if(!s||s.split||!$('#reader')?.contains(s.range.commonAncestorContainer)){picked=null;bar.hidden=true;return}
 const str=paragraphs[s.p];let {start,end}=s;
 while(start<end&&/\s/.test(str[start]))start++;while(end>start&&/\s/.test(str[end-1]))end--;
 if(end<=start){bar.hidden=true;return}
 picked={paragraph:L[s.p],start,end};bar.hidden=false;
 const b=s.range.getBoundingClientRect(),w=bar.offsetWidth,h=bar.offsetHeight;
 bar.style.left=Math.max(8,Math.min(innerWidth-w-8,(b.left+b.right-w)/2))+'px';
 bar.style.top=(b.bottom+h+16<innerHeight?b.bottom+8:Math.max(8,b.top-h-8))+'px';
}
function repaint(id){const p=L.indexOf(id),el=$(`[data-p="${p}"]`);if(el)el.innerHTML=highlighted(p)}
function addAnn(note){
 const t=picked;getSelection().removeAllRanges();picked=null;bar.hidden=true;
 if(!t)return;
 const old=r.ann.findIndex(a=>a.paragraph===t.paragraph&&a.start===t.start&&a.end===t.end);
 if(old<0&&r.ann.some(a=>a.paragraph===t.paragraph&&a.start<t.end&&a.end>t.start)){modal('Vùng chọn trùng với đánh dấu','<p>Bấm vào phần đã tô để mở hoặc sửa ghi chú. Em cũng có thể chọn một vùng chữ khác.</p>');return}
 if(old<0&&r.ann.length>=300){modal('Đã đủ 300 đánh dấu','<p>Hãy bỏ bớt dấu không cần trước khi thêm.</p>');return}
 if(note){editAnn(old>=0?old:-1,t);return}
 if(old<0){r.ann.push({...t,note:''});save();repaint(t.paragraph)}
}
let editing=null;
function editAnn(i,fresh){
 editing=i>=0?{i}:{fresh};const a=i>=0?r.ann[i]:{...fresh,note:''};
 modal('Ghi chú bài đọc',`<blockquote class="annQuote" lang="en">${esc(paragraphs[L.indexOf(a.paragraph)].slice(a.start,a.end))}</blockquote><label for="annNote">Ghi chú</label><textarea id="annNote" rows="4" maxlength="500">${esc(a.note)}</textarea>`,(i>=0?btn('annRemove','Bỏ đánh dấu','quiet'):btn('close','Hủy'))+btn('annSave','Lưu ghi chú','primary'));
 $('#annNote').focus();
}

// ----- Điều hướng -----
function places(){return S.draft.speeches?5:0}
function progress(){return places()+r.texts.filter(t=>size(t)>=20).length+r.pairs.filter(x=>x!==null).length}
function actionLabel(){
 if(r.step===2)return remaining()<0?'Nén lời nói →':left(r.person)?'Kiểm tra vị trí':'Nhân vật tiếp theo →';
 if(r.step===3||r.step===4)return batchAction(r.step===4);
 return 'Nộp bài để chấm'
}
function advance(){
 if(r.step===2){if(left(r.person))return warning(r.person);if(remaining()>=0)return changePerson(remaining());return go(3)}
 if(r.step===3||r.step===4)return batchNext(r.step===4);
 const q=r.pairs.indexOf(null);if(q>=0){setMode('work');report('Hãy chọn đáp án câu '+(9+q)+'.');focusQuestion(q,true);return}confirmSend()
}
function back(){if(r.step===5){r.q=4;go(4);return}
 if(r.step===4&&r.q>0){r.q--;draw();return}
 if(r.step===3&&r.row>=2){r.row=r.row===2?0:r.row-1;draw();return}
 if(r.step>2)go(r.step-1)}
function missing(step){
 if(step===2&&remaining()>=0)return 'Còn thiếu lượt nhắc của '+people[remaining()]+'.';
 if(step===3||step===4){
  const q=step===4,i=shortIndex(q);
  if(i>=0)return `${q?'Câu '+(i+9):tag(i)} còn thiếu ${20-size(r.texts[i+(q?5:0)])} ký tự, không tính khoảng trắng.`;
  if(!cleared(q))return q?'Hãy kiểm tra cả 5 câu hỏi.':'Hãy hoàn thành và kiểm tra cả 5 lời.';
 }
 if(step===5&&r.pairs.includes(null))return `Chưa chọn nhân vật cho câu ${9+r.pairs.indexOf(null)}.`;
 return '';
}
function go(step){if(step<2)step=2;
 for(let n=2;n<step;n++)if(missing(n)){report(missing(n));return}
 if(step===5&&r.step!==5)r.activeQ=Math.max(0,r.pairs.indexOf(null));
 if(step===3&&r.step!==3)r.row=Math.max(0,shortIndex(false));
 r.step=step;mode=step===2?'passage':'work';draw();
}

// ----- Nộp, chữa bài, lịch sử -----
function answers(pairs){return `<div class="answers">${questions.map((_,q)=>`<span>${q+9}<b>${pairs[q]==null?'–':L[pairs[q]]}</b></span>`).join('')}</div>`}
function review(){
 const blocked=[2,3,4,5].map(missing).find(Boolean);
 if(blocked){report(blocked);return}
 modal('Rà soát trước khi nộp',`${answers(r.pairs)}<p>Chọn một dòng để xem lại trước khi nộp.</p>`+
 questions.map((_,q)=>btn('row:'+q,'Câu '+(q+9)+' · '+L[r.pairs[q]]+' · '+esc(people[r.pairs[q]])+(r.flags.includes(q)?' ⚑':'')+'<small>'+esc(r.texts[q+5])+'</small>','reviewline')).join(''),btn('close','Quay lại')+(current()?'':btn('submit','Nộp bài để chấm','primary')));
}
function draftChanged(){const s=current();return r.pairs.some((x,i)=>(x==null?'':L[x])!==s.answers[i].chosen)||r.texts.some((x,i)=>!same(x,s.cells[i].value))}
const attemptName=a=>'Lượt '+a.no+(a.runNo>1?' · Lần làm '+a.runNo:'');
/** Cập nhật phần chữ quanh bài mà không vẽ lại ô đang gõ. */
function refresh(){
 if(!$('#checkStatus'))return;
 const next=$('.syncFoot [data-do="next"]');next.textContent=actionLabel();next.hidden=false;
 if($('.tabs'))$('.tabs').outerHTML=tabs();
 if($('.batchInfo'))$('.batchInfo').outerHTML=batchLink(r.step===4);
 const s=current(),host=$('#checkStatus');
 if(!s){host.innerHTML='';return}
 const wrong=5-s.score,canFix=!s.final&&wrong>0;
 host.innerHTML=`<div role="status"><b>Lượt ${s.no} đã chấm</b><span>${s.score}/5 đúng${wrong?' · '+wrong+(s.final?' chưa đúng · Đã hoàn thành':' cần sửa'):' · Đã hoàn thành'}</span></div>`+btn('feedback',canFix?'Xem phần cần sửa':'Xem kết quả','primary');
 if(r.step===5){next.hidden=!canFix||!draftChanged();next.textContent='Nộp bản sửa'}
}
function confirmSend(fromCard=false){
 const repair=!!current();
 if(current()?.final)return report('Em đã hoàn thành lần làm này. Muốn làm lại từ đầu, mở Công cụ.');
 if(repair&&!draftChanged())return report('Hãy sửa nháp trước khi nộp lại.');
 for(const n of [2,3,4])if(missing(n)&&(!fromCard||n===2)){if(n===4)r.q=Math.max(0,shortIndex(true));if(n===3)r.row=Math.max(0,shortIndex(false));go(n);report(missing(n));return}
 if(missing(5)){if(r.step!==5)go(5);report(missing(5));setMode('work');focusQuestion(r.pairs.indexOf(null),true);return}
 if(repair){
  const s=current(),wrong=codes.filter(j=>!s.answers[j].correct);
  const left=wrong.filter(j=>L[r.pairs[j]]===s.answers[j].chosen);
  const cells=s.cells.flatMap((c,j)=>['incorrect','partial'].includes(c.kind)?[j]:[]);
  const unchanged=cells.filter(j=>same(r.texts[j],s.cells[j].value));
  const summary='<p>Em đã thay đổi '+(wrong.length-left.length)+'/'+wrong.length+' câu cần sửa. '+
   (left.length?'Câu '+left.map(j=>j+9).join(', ')+' vẫn giữ nguyên.':'')+'</p>'+
   left.map(j=>btn('unchanged:'+j,'Xem câu '+(j+9))).join('')+
   (cells.length?'<p>Bản nén đã thay đổi '+(cells.length-unchanged.length)+'/'+cells.length+'. '+
    (unchanged.length?'Còn nguyên: '+unchanged.map(j=>j<5?'lời '+label(j):'câu '+(j+4)).join(', ')+'.':'')+'</p>':'');
  return modal('Đây là lượt nộp cuối cùng',summary+'<p>Sau khi nộp, em vẫn có thể chỉnh bản nháp. Em không thể nộp thêm trong lần làm này. Chỉnh nháp không thay đổi điểm đã chấm.</p>',
   btn(fromCard?'returnCard':'close','Quay lại')+btn('confirmSend',left.length||unchanged.length?'Vẫn nộp bài':'Xác nhận nộp','primary'));
 }
 modal('Nộp bài để chấm?','<p>Hệ thống sẽ lưu nội dung hiện tại thành một lượt riêng.</p><p>Nếu còn câu sai, em được sửa và nộp thêm một lượt.</p>',btn('close','Quay lại')+btn('confirmSend','Xác nhận nộp','primary'))
}
function submit(){
 run(async()=>{
  wait('submit','Đang chấm bài','Đang gửi bài…');
  await remote.submit();
  r.step=5;draw(true);poll();
  if(waitFor==='submit')showCards(0,true);
 },e=>{if(waitFor)pop.close();if(e.message==='DRAFT_REVISION_CONFLICT')conflict();else report(explain(e))});
}
const docsText={none:'',queued:'Trạng thái bài đang chờ cập nhật vào Homework trên Google Docs.',verified:'Đã cập nhật trạng thái bài vào Homework trên Google Docs.',review:'Bài đã lưu. Chưa cập nhật được vào Google Docs, giảng viên sẽ kiểm tra.'};
function history(){
 modal('Lịch sử nộp bài','<div data-attempt-list>'+(S.history.map((s,j)=>btn('view:'+j,attemptName(s)+' · '+new Date(s.at).toLocaleString('vi-VN')+'<small>'+s.score+'/5 đáp án'+(s.score<5?' · '+(5-s.score)+' câu chưa đúng':'')+'</small>','reviewline')).join('')||'Chưa có bài đã nộp.')+'</div>'+(docsText[S.docs]?`<p class="docsLine">${docsText[S.docs]}</p>`:''))
}
function editableText(k,heading){return `<label class="fixField">${heading}<textarea data-fix="${k}" rows="2" maxlength="2000">${esc(r.texts[k])}</textarea></label>`}
function verdictLine(c){
 const [tone,word]=badge[c.kind];
 return `<p class="cellNote"><b class="${tone}">${c.kind==='incorrect'?'Chưa đạt':word}</b>${c.manual?' · Giáo viên nhận xét · '+esc(c.coaching?.issue||c.coaching?.good||''):c.coaching?.issue?' · '+esc(c.coaching.issue):''}</p>`+(c.sample?'<p class="sample"><strong>Bản nén mẫu</strong><br>'+esc(c.sample)+'</p>':'');
}
function showCards(j,editingNow=false,q,archived=false){
 const s=S.history[j];if(!s)return;
 const cards=s.answers,sp=S.historySpeeches,errors=5-s.score,canEdit=!archived&&j===0&&s===current()&&!s.final&&errors>0;
 const edit=editingNow&&canEdit;
 q=q??Math.max(0,cards.findIndex(c=>!c.correct));
 const c=cards[q],chosen=L.indexOf(c.chosen),first=k=>sp.findIndex(x=>x.person===k);
 const now=edit&&r.pairs[q]!=null?r.pairs[q]:chosen,moved=now!==chosen,active=!moved&&c.correct?c.speech:first(now);
 const okCells=s.cells.filter(good).length,waits=s.cells.filter(x=>x.kind==='running').length,pend=s.cells.filter(x=>x.kind==='pending').length;
 const statusLabel=item=>item.correct?'Đúng':canEdit?'Cần sửa':'Chưa đúng';
 const nav=cards.map((item,k)=>btn('card:'+k,`${k+9} ${item.correct?'✓':'!'}`,'rc-tab '+(item.correct?'passed':'needs'),`aria-pressed="${q===k}" aria-label="Câu ${k+9} · ${statusLabel(item)}"`)).join('');
 const fix=edit&&(!c.correct||moved)?`<div class="fixbox"><label for="chooseLink">Nối câu ${q+9} với nhân vật</label>
 <select id="chooseLink">${r.pairs[q]==null?'<option value="">Chọn đáp án</option>':''}${personOptions(r.pairs[q])}</select><small>Chỉ thay đổi câu này. Điểm cập nhật sau khi nộp.</small></div>`:'';
 const text=i=>paragraphs[sp[i].p].slice(sp[i].start,sp[i].end);
 const content=`<div class="rc-top"><b>${s.score}/5 đáp án đúng</b><span>${errors?errors+(canEdit?' thẻ cần sửa':' thẻ chưa đúng'):'Cả 5 thẻ đều đúng'}</span></div>
 <div class="rc-caption" id="cellSummary">Bản nén đạt ${okCells}/10${waits?' · đang kiểm '+waits+' ô':''}${pend?' · '+pend+' ô chờ kiểm':''}</div>
 <nav class="rc-tabs">${nav}</nav><article class="rc-card">
 <header><h3>Câu ${q+9}</h3><b class="${c.correct?'passed':'needs'}">${statusLabel(c)}${edit?' · lượt đã nộp':''}</b></header>
 <p class="rc-stem" lang="en">${esc(questions[q].text)}</p>
 <div class="rc-item ${c.correct?'correct':'incorrect'}"><strong>Em đã chọn ${c.chosen} · ${esc(people[chosen])}</strong>
 <p class="submitted">${c.correct?'Đúng người':'Chưa đúng người'}</p>
 ${c.answer?`<p class="sample"><strong>Đáp án đúng · ${c.answer} · ${esc(people[L.indexOf(c.answer)])}</strong><br>Đoạn ${L[sp[c.speech].p]} · ${esc(c.reason)}</p>`:`<p class="rc-help">${esc(c.prompt)}</p>`}</div>
 ${fix}
 <h4>Nhân vật · ${L[now]} · ${esc(people[now])}</h4>
 ${edit?editableText(q+5,'Bản nén câu '+(q+9)):'<div class="self"><strong>Bản nén câu '+(q+9)+'</strong><p>'+esc(s.cells[q+5].value)+'</p></div>'}${verdictLine(s.cells[q+5])}
 ${sp.flatMap((x,i)=>x.person===now?[i]:[]).map(t=>'<details '+(t===active?'open':'')+'><summary>Lời gốc · Đoạn '+L[sp[t].p]+'</summary><p lang="en" class="sourceText">'+esc(text(t))+'</p>'+(edit?editableText(t,'Bản nén lời ở đoạn '+L[sp[t].p]):'<div class="self"><strong>Bản nén của em</strong><p>'+esc(s.cells[t].value)+'</p></div>')+verdictLine(s.cells[t])+'<details><summary>Đọc lại đoạn '+L[sp[t].p]+'</summary><p class="original" lang="en">'+esc(paragraphs[sp[t].p])+'</p></details></details>').join('')}
 ${s.notes?`<details><summary>Ghi chú khi nộp</summary><p>${esc(s.notes)}</p></details>`:''}</article>`;
 const action=edit?btn('regrade','Nộp bản sửa','primary'):btn('close',archived?'Đóng':s.final?'Đóng kết quả':'Về bản nháp','primary');
 modal(`${attemptName(s)} · ${edit?'Xem phần cần sửa':s.final?'Đã hoàn thành':s.no>1?'Kết quả sau khi sửa':'Phản hồi bài làm'}`,content,
 `<div class="rc-nav">${btn('card:'+(q-1),'← Trước','secondary',q===0?'disabled':'')}<strong>Thẻ ${q+1}/5</strong>${btn('card:'+(q+1),'Tiếp →','secondary',q===4?'disabled':'')}</div>
 <div class="rc-actions">${btn('history','Lịch sử','quiet')}${edit?btn('close','Về bản nháp','quiet'):''}${action}</div>${edit?'<small id="repairState" role="status"></small>':''}`);
 pop.classList.add('cards');deck={j,editing:edit,q,archived};
 if(edit){
  repairNote();
  if($('#chooseLink'))$('#chooseLink').onchange=e=>{
   r.pairs[q]=e.target.value?L.indexOf(e.target.value):null;save();syncDraft();showCards(j,true,q);
   $('#chooseLink')?.focus({preventScroll:true});
  };
 }
}
function repairNote(){
 const bad=r.texts.findIndex(x=>size(x)<20),button=$('[data-do="regrade"]');if(!button)return;
 $('#repairState').textContent=saveBad?saveState:bad>=0?`Còn thiếu ký tự ở ${bad<5?'lời '+label(bad):'câu '+(bad+4)}.`:draftChanged()?'Đã lưu nháp sửa.':'Chỉnh câu trả lời để nộp lại.';
 button.disabled=bad>=0||r.pairs.includes(null)||!draftChanged();
}
function syncDraft(){
 if(r.step!==5||!$('.questionSwitch'))return;
 $('.questionSwitch').innerHTML=questionMenu();
 document.querySelectorAll('[data-answer]').forEach((el,q)=>{el.value=L[r.pairs[q]]||'';el.closest('.answerRow').querySelector('.summaryText').lastChild.textContent=r.texts[q+5]});
 document.querySelectorAll('[data-quote]').forEach(el=>el.textContent=r.texts[+el.dataset.quote]);
 refresh()
}
let swipe;
pop.addEventListener('touchstart',e=>{swipe=e.target.closest('textarea,select,button')?null:e.touches[0]},{passive:true});
pop.addEventListener('touchend',e=>{
 if(!swipe||!pop.classList.contains('cards'))return;
 const dx=e.changedTouches[0].clientX-swipe.clientX,dy=e.changedTouches[0].clientY-swipe.clientY;
 if(Math.abs(dx)>65&&Math.abs(dx)>2*Math.abs(dy))moveCard(dx<0?1:-1);
 swipe=null;
});
function moveCard(delta){
 if(!deck)return;const q=deck.q+delta;
 if(deck.batch){
  const next=deck.position+delta;
  if(!deck.questions&&deck.fixes.length>1&&next>=0&&next<deck.fixes.length)return focusSpeech(next);
  if(q>=0&&q<(deck.questions?5:people.length))openBatch(deck.questions,q);return}
 if(q>=0&&q<5)showCards(deck.j,deck.editing,q,deck.archived);
}
pop.addEventListener('keydown',e=>{
 if(!pop.classList.contains('cards')||e.target.closest('textarea,select'))return;
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();moveCard(e.key==='ArrowLeft'?-1:1)}
});

// ----- Theo dõi việc đang chạy ở máy chủ -----
const active=()=>Object.values(S.checks).some(c=>['running','late'].includes(c.status))||S.history.some(a=>a.compression==='running');
let polling=false;
async function poll(){
 if(polling)return;polling=true;
 try{
  for(let n=0;active();n++){
   await new Promise(done=>setTimeout(done,document.hidden?5000:n<20?1200:4000));
   const before={speech:setOf(false).status,question:setOf(true).status};
   let x;try{x=await remote.progress()}catch(e){if(e.status>=400&&e.status<500&&e.status!==429)return trouble(e);continue}
   for(const k of ['checks','submissions','history','docs'])S[k]=x[k];
   for(const q of [false,true]){
    const was=before[q?'question':'speech'],now=setOf(q).status;
    if(waitFor==='check:'+q&&now==='late')waitCheck(q);
    if(['running','late'].includes(was)&&now==='done'){
     if(waitFor==='check:'+q)openBatch(q);
     else if(!pop.open&&r.step===(q?4:3))report('Đã có phản hồi bản nén. Bấm “Xem phản hồi” để xem.');
    }
   }
   if(deck&&!deck.batch&&!pop.querySelector('textarea:focus,select:focus')&&S.history[deck.j]?.compression==='done'&&$('#cellSummary')?.textContent.includes('đang kiểm'))showCards(deck.j,deck.editing,deck.q,deck.archived);
   refresh();
  }
 }finally{polling=false}
}

// ----- Khung trang -----
function divider(){return '<div class="splitter" role="separator" aria-label="Điều chỉnh độ rộng hai cột" aria-orientation="vertical" tabindex="0"></div>'}
function setMode(m){
 mode=m;$('#study').dataset.pane=m;
 document.querySelectorAll('[data-do^="mode:"]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.do==='mode:'+m));
}
function draw(keep=false){
 if($('#reader'))readingY=$('#reader').scrollTop;
 const y=keep?$('.choices')?.scrollTop:0;
 const speechY=keep?$('#speech .pane-scroll')?.scrollTop:0;
 selection=null;picked=null;bar.hidden=true;save();
 const n=r.step;
 root.innerHTML=`<div class="desk"><header class="syncHead"><img src="logo.png" alt="IZONE"><strong>${esc(title)}</strong><small>${esc(remote.name)}</small>${btn('home','Đổi học viên','quiet')}${btn('more','Công cụ','secondary')}</header>
 ${n!==5?`<nav class="mobile-nav">${tab('mode:passage','Bài đọc',mode==='passage')}${tab('mode:work',n===2?'Nhân vật':'Làm bài',mode==='work')}</nav>`:`<nav class="mobile-nav">${tab('mode:passage','Bài đọc',mode==='passage')}${tab('mode:work','So sánh & nối',mode==='work')}</nav>`}
 <div class="study stage${n}${n===4&&folded?' folded':''}" id="study" data-pane="${mode}">${n===5?compare():passage()+divider()+`<section id="work" class="pane"><div class="pane-header"><h2>${steps[n-1]}</h2>${n===4?btn('fold',folded?'Hiện bài đọc':'Thu bài đọc','quiet fold'):'<small>Matching Names</small>'}</div><div class="pane-scroll">${n<3?listNames():compress()}</div></section>`}</div>
 <div id="message" role="alert" hidden></div><div id="error"></div>
 <footer class="syncFoot ${current()?'withAttempt':''}"><strong id="progress">${progress()}/20 mục${n===5?' · '+r.pairs.filter(x=>x!=null).length+'/5 đã nối':''}</strong><small id="saved" role="status"></small><div id="checkStatus"></div>${btn('history','Lịch sử','quiet wideOnly')}${n===5&&!current()?btn('review','Rà soát','quiet'):''}${n>2?btn('back','← Trước'):''}${btn('next',actionLabel(),'primary')}</footer></div>`;
 $('#study').style.setProperty('--reading-size',zoom+'px');
 saved(saveState||'Đã lưu',saveBad);bindDivider();
 $('#reader').scrollTop=readingY;
 if(n===3&&!matchMedia('(max-width:800px)').matches)jump(loc(r.row));
 if(n===2){
  $('#reader').onclick=wordClick;
  $('#reader').onscroll=()=>{if(selection)floatPick(selection.p,selection.start,selection.end)};
  $('#person').onchange=e=>changePerson(+e.target.value);
 }else $('#reader').onscroll=()=>{if(!bar.hidden)placeBar()};
 if(n===5&&y)$('.choices').scrollTop=y;
 if(n===5&&speechY)$('#speech .pane-scroll').scrollTop=speechY;
 if(n===2&&$('#work').clientHeight){
  const on=$('.person.active'),pane=$('#work .pane-scroll');
  if(on.getBoundingClientRect().bottom>pane.getBoundingClientRect().bottom)pane.scrollTop+=on.getBoundingClientRect().top-pane.getBoundingClientRect().top-10;
 }
 if(n===5)allPicks();refresh();
}
let width=50,folded=false;
function bindDivider(){
 const el=$('.splitter'),study=$('#study');
 function set(x){
  width=Math.min(66,Math.max(34,x));el.setAttribute('aria-valuenow',Math.round(width));
  study.style.setProperty('--reading-width',width+'fr');study.style.setProperty('--working-width',(100-width)+'fr');
 }
 set(width);
 el.onpointerdown=e=>el.setPointerCapture(e.pointerId);
 el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))set((e.clientX-study.getBoundingClientRect().left)*100/study.clientWidth)};
 el.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();set(width+(e.key==='ArrowLeft'?-3:3))}};
}
let draggingName=null;
document.addEventListener('pointerdown',e=>{
 if($('#pick')&&e.target.closest('#reader')&&!pop.open){
  if(selection)clearPick();
  draggingName=e.pointerId;
 }
});
function updateSelection(){
 if(!ready||pop.open||draggingName!==null)return;
 if($('#pick')){
  const s=selected();
  if(s?.split)clearPick('Chọn trong một đoạn duy nhất.');
  else if(s&&!busy)choose(s.p,s.start,s.end);
 }else placeBar();
}
document.addEventListener('pointerup',e=>{
 if(e.pointerId!==draggingName)return;
 draggingName=null;
 if(!getSelection().isCollapsed)updateSelection();
});
document.addEventListener('pointercancel',e=>{if(e.pointerId===draggingName)draggingName=null});
document.addEventListener('selectionchange',updateSelection);
document.addEventListener('keydown',e=>{const a=e.target.closest?.('[data-ann]');if(a&&['Enter',' '].includes(e.key)){e.preventDefault();editAnn(+a.dataset.ann)}});
pop.addEventListener('focusin',e=>{
 if(deck?.batch&&!deck.questions&&deck.fixes.length>1&&e.target.matches('[data-rewrite]')){
  const pos=deck.fixes.indexOf(+e.target.dataset.rewrite);
  if(pos>=0&&pos!==deck.position)focusSpeech(pos);
 }
});
document.addEventListener('input',e=>{
 const el=e.target;if(!ready)return;
 if(el.dataset.rewrite!=null){saveRewrite(el);return}
 if(el.dataset.fix!=null){r.texts[+el.dataset.fix]=el.value;save();syncDraft();repairNote();return}
 if(el.id==='notes'){r.notes=el.value;save()}
 if(el.dataset.text==null)return;
 const i=+el.dataset.text,n=size(el.value);
 if(pop.open){
  el.parentElement.querySelector('.count').textContent=n>=20?`✓ ${n} ký tự`:`Còn thiếu ${20-n} ký tự, không tính khoảng trắng`;
  $('[data-do="accept"]').disabled=n<20;return;
 }
 r.texts[i]=el.value;save();report('');
 el.parentElement.querySelector('.count').textContent=counter(i);
 $('#progress').textContent=progress()+'/20 mục';
 refresh();
});
document.addEventListener('click',e=>{
 const note=e.target.closest('[data-ann]');
 if(note&&!e.target.closest('[data-do]')&&getSelection().isCollapsed){editAnn(+note.dataset.ann);return}
 const el=e.target.closest('[data-do]');if(!el||!ready&&!clashing)return;
 if(selection&&$('#pick')&&!el.closest('#pick'))clearPick();
 const [a,b]=el.dataset.do.split(':'),i=+b,on=deck;
 const noteText=$('#annNote')?.value,textEl=pop.open?pop.querySelector('[data-text]'):null;
 if(pop.open&&!['accept','zoom','batchMove'].includes(a))pop.close();
 switch(a){
 case 'keepMine':solveConflict(true);break;
 case 'takeServer':solveConflict(false);break;
 case 'home':run(async()=>{await remote.flush();ready=false;await remote.leave()},e=>{ready=true;trouble(e)});break;
 case 'more':modal('Công cụ',`<div class="actions">${btn('zoom:-2','A−')}<span id="sz">${zoom}px</span>${btn('zoom:2','A+')}${btn('history','Lịch sử')}${btn('reset','Làm lại')}</div><div class="field"><label for="notes">Ghi chú riêng · tự lưu</label><textarea id="notes" rows="5" maxlength="16000">${esc(r.notes)}</textarea></div>${docsText[S.docs]?`<p class="docsLine">${docsText[S.docs]}</p>`:''}`);break;
 case 'reset':modal('Làm lại từ đầu?','<p>Em sẽ bắt đầu lại từ bước tìm tên với bài trống. Các lượt đã nộp vẫn được giữ trong Lịch sử.</p>',btn('close','Bỏ qua')+btn('fresh','Làm lại','primary'));break;
 case 'fresh':run(async()=>{await remote.write('reset',{});load(S.draft);draw();saved('Đã lưu')});break;
 case 'zoom':zoom=Math.max(16,Math.min(26,zoom+i));$('#sz').textContent=zoom+'px';$('#study').style.setProperty('--reading-size',zoom+'px');break;
 case 'history':history();break;
 case 'view':showCards(i,false,undefined,true);break;
 case 'review':review();break;
 case 'feedback':showCards(0,true);break;
 case 'card':showCards(on.j,on.editing,i,on.archived);break;
 case 'regrade':if(draftChanged()){back5=on.q;confirmSend(true)}break;
 case 'unchanged':showCards(0,true,i);$('#chooseLink')?.focus();break;
 case 'returnCard':showCards(0,true,back5);break;
 case 'confirmSend':submit();break;
 case 'mode':setMode(b);if(r.step===3&&b==='passage')jump(loc(r.row));break;
 case 'next':advance();break;
 case 'back':back();break;
 case 'jump':jump(i);break;
 case 'showParagraph':jump(i,true);break;
 case 'person':changePerson(i);break;
 case 'search':setMode('passage');break;
 case 'openBatch':openBatch(r.step===4);break;
 case 'batchMove':moveCard(i);break;
 case 'batchCard':openBatch(on.questions,i);break;
 case 'checkAgain':runBatch(on.questions);break;
 case 'continueBatch':if(r.step<5)go((b===undefined?on.questions:i)?5:4);break;
 case 'mark':mark();break;
 case 'cancelPick':clearPick();break;
 case 'remove':{const m=S.draft.marks.find(x=>x.ref===i);if(!m||busy)break;if(left(r.person)&&r.person!==m.person){warning(r.person);break}r.person=m.person;run(async()=>{await remote.write('unmark',{ref:i});draw()});break}
 case 'pickQ':report('');focusQuestion(i);break;
 case 'row':if(r.step===5){setMode('work');focusQuestion(i,true);break}r.row=i;mode='work';draw();break;
 case 'q':r.q=i;draw();break;
 case 'fold':folded=$('#study').classList.toggle('folded');el.textContent=folded?'Hiện bài đọc':'Thu bài đọc';break;
 case 'flag':r.flags=r.flags.includes(i)?r.flags.filter(x=>x!==i):[...r.flags,i];el.setAttribute('aria-pressed',String(r.flags.includes(i)));save();break;
 case 'edit':{
  const heading=i<5?`${esc(tag(i))} · Đoạn ${L[loc(i)]}`:`Câu ${i+4}`;
  modal(heading,`<p class="original" lang="en">${i<5?highlighted(loc(i)):esc(questions[i-5].text)}</p>`+field(i),btn('close','Hủy')+btn('accept','Lưu bản nén','primary'));break;
 }
 case 'accept':{
  if(!textEl||size(textEl.value)<20)return;
  const k=+textEl.dataset.text;r.texts[k]=textEl.value;pop.close();save();
  if(!current()&&!cleared(k>=5)){if(k<5)r.row=k;else r.q=k-5;go(k<5?3:4);report('Bản nén vừa sửa cần kiểm tra lại.');break}
  draw(true);if(k<5?r.pairs.includes(speaker(k)):r.pairs[k-5]!=null)report('Đã sửa bản nén. Cặp nối vẫn được giữ, em hãy kiểm tra lại.');break;
 }
 case 'submit':confirmSend();break;
 case 'annAdd':addAnn(false);break;
 case 'annNote':addAnn(true);break;
 case 'annSave':{const v=(noteText||'').trim();let id;if(editing.fresh){r.ann.push({...editing.fresh,note:v});id=editing.fresh.paragraph}else{r.ann[editing.i].note=v;id=r.ann[editing.i].paragraph}save();repaint(id);break}
 case 'annRemove':{const [gone]=r.ann.splice(editing.i,1);save();repaint(gone.paragraph);document.querySelectorAll('[data-p]').forEach(x=>x.innerHTML=highlighted(+x.dataset.p));break}
 }
});
let back5=0;
addEventListener('resize',()=>{if(!bar.hidden)placeBar()});

(async()=>{
 try{
  const {state,local,fits,copy}=await remote.open({
   state(s){S={...S,...s};base=content(S.draft)},
   saved(e){if(e)trouble(e);else if(!remote.unsaved)saved('Đã lưu');if(deck?.editing)repairNote();if(deck?.batch)updateRetry(deck.questions)}
  });
  S=state;base=content(S.draft);({title,intro,people}=S.lesson);questions=S.lesson.questions;paragraphs=S.lesson.paragraphs.map(p=>p.text);
  textIds=[...S.lesson.groups.speech,...S.lesson.groups.question];answerIds=S.lesson.answerIds;
  if(S.teacher){window.namesTeacher(S,{root,remote,esc});return}
  load(S.draft);
  if(local){
   const server=last;load({...S.draft,...local});
   if(last===server||content(snapshot())===base)remote.drop();
   else if(fits)remote.resume(copy);
   else{clashing=true;ready=true;draw();askConflict();return}
  }
  ready=true;draw();poll();
 }catch(e){root.innerHTML='<p class="opening" role="alert"></p>';root.firstChild.textContent=words[e.message]||'Chưa mở được bài. Hãy kiểm tra mạng rồi tải lại trang.'}
})();
