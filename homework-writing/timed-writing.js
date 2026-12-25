import {tabCopy} from './timer-tab.mjs?v=1';
export function practiceTimer({card,timer,request,markDirty,node,btn,code,scope}){
 const note=node('p','Tự luyện riêng · '+timer.minutes+' phút'+(timer.minutes===30?' gồm 5 phút lập dàn ý':'')+'. Nháp được lưu riêng. Không chấm, không nộp, không trừ lượt được giao.');
 const status=node('p','',{role:'status'});
 const box=node('section','',{className:'timed-writing'});
 card.append(note,box);
 if(timer.ends){show(timer);return}
 const start=btn('Bắt đầu tự luyện · '+timer.minutes+' phút',async()=>{
  start.disabled=true;
  status.textContent='Đang kiểm tra giờ bắt đầu…';
  try{show(await request('begin'))}
  catch(e){start.disabled=false;status.textContent=e.status?e.message:'Chưa xác nhận giờ bắt đầu. Hãy mở lại để kiểm tra, đồng hồ có thể đã chạy.'}
 });
 box.append(node('p','Đồng hồ chạy liên tục từ khi bấm bắt đầu, kể cả khi đóng trang. Hết giờ, bạn có thể xem lại nháp.'),start,status);
 function show(initial){
  let saved=initial,anchor=performance.now(),sending=false,blocked=false,pending;
  const watch=node('strong','',{role:'timer'}),bar=node('div','',{className:'timer-bar'});
  const count=node('span','');
  const outline=node('textarea','',{value:saved.outline,id:'private-plan',maxLength:16000,rows:4});
  const essay=node('textarea','',{value:saved.essay,id:'private-essay',maxLength:16000,rows:10});
  const planLabel=node('label','Dàn ý',{htmlFor:outline.id});
  const save=btn('Lưu nháp',persist);
  const compare=node('a','Xem bản đã lưu ở tab mới',{href:'?workspace=k67&cta='+encodeURIComponent(code),target:'_blank',rel:'noopener',hidden:true});
  const now=()=>saved.now+performance.now()-anchor;
  const frozen=()=>saved.planEnds&&now()>=saved.planEnds;
  const unsavedPlan=()=>frozen()&&outline.value!==saved.outline;
  const writable=()=>essay.value!==saved.essay||(!frozen()&&outline.value!==saved.outline);
  const changed=()=>outline.value!==saved.outline||essay.value!==saved.essay;
  const question=node('p',saved.question);
  bar.append(watch,count);
  status.textContent='Đã mở nháp tự luyện.';
  box.replaceChildren(bar,question);
  if(saved.table){
   const wrap=node('div','',{className:'course-table'}),table=node('table','');
   for(const [i,values] of saved.table.entries()){
    const row=node('tr','');
    for(const value of values)row.append(node(i?'td':'th',String(value)));
    table.append(row);
   }
   wrap.append(table);box.append(wrap);
  }
  box.append(planLabel,outline,node('label','Bài viết',{htmlFor:essay.id}),essay,status,save,compare);
  let local;
  const alert=node('p','',{role:'status'});
  box.prepend(alert);
  try{
   if(scope){
    local=tabCopy(scope,sessionStorage);
    const prior=local.read();
    if(prior&&(prior.essay!==saved.essay||prior.outline!==saved.outline)){
     const recover=node('section','',{className:'timed-writing'});
     recover.append(node('strong','Có bản chưa lưu trong tab này'),
      node('p','Hai ô bên dưới là bản giữ tạm. Hãy sao chép phần cần giữ vào bài đang làm trước khi đóng tab. Bản máy chủ nằm phía dưới.'),
      node('label','Dàn ý chưa lưu',{htmlFor:'old-plan'}),node('textarea','',{id:'old-plan',readOnly:true,value:prior.outline,rows:3}),
      node('label','Bài viết chưa lưu',{htmlFor:'old-essay'}),node('textarea','',{id:'old-essay',readOnly:true,value:prior.essay,rows:5}));
     bar.after(recover);
     if(!prior.essay&&!prior.outline)recover.prepend(node('p','Cả hai ô đã được xoá ở bản tạm.'));
    }else local.clear();
   }
  }catch{alert.textContent='Tab này không giữ được bản tạm. Hãy sao chép phần chưa lưu trước khi tải lại.'}
  function remember(){
   try{
    if(changed())local?.remember(essay.value,outline.value);
    else local?.clear();
   }catch{alert.textContent='Không giữ được bản tạm. Hãy sao chép phần chưa lưu trước khi tải lại.'}
  }
  function tick(){
   const t=now(),left=Math.max(0,Math.ceil((saved.ends-t)/1000));
   watch.textContent=left?'Còn '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'Hết giờ · Chỉ xem';
   essay.readOnly=!left;
   outline.readOnly=!left||Boolean(saved.planEnds&&t>=saved.planEnds);
   if(saved.planEnds)planLabel.textContent=unsavedPlan()?'Dàn ý đã khóa · Phần chưa lưu chỉ còn trong tab này':outline.readOnly?'Dàn ý · Đã hết 5 phút, chỉ xem':'Dàn ý · Chỉ sửa trong 5 phút đầu';
   save.disabled=sending||blocked||!left;
   if(!left&&!sending&&!blocked)status.textContent=changed()?'Hết giờ. Phần chưa lưu chỉ còn trong tab này. Hãy sao chép trước khi rời trang.':'Hết giờ. Đã giữ nháp, không gửi chấm.';
  }
  function words(){count.textContent=(essay.value.match(/\S+/g)||[]).length+' từ · tối thiểu '+(saved.table?150:250)}
  function input(){
   markDirty(changed());remember();words();clearTimeout(pending);
   if(!blocked){status.textContent='Đang chờ lưu…';pending=setTimeout(persist,600)}
  }
  async function persist(){
   if(sending||blocked||now()>=saved.ends)return;
   if(!writable()){if(!unsavedPlan())status.textContent='Không có thay đổi cần lưu.';return;}
   const data={revision:saved.revision,outline:frozen()?saved.outline:outline.value,essay:essay.value};
   sending=true;tick();status.textContent='Đang lưu…';
   try{
    let value;
    try{value=await request('autosave',data)}
    catch(error){
     const found=await request('status');
     if(found.revision===data.revision+1&&found.essay===data.essay&&found.outline===data.outline)value=found;
     else if(found.revision===data.revision&&found.essay===saved.essay&&found.outline===saved.outline){
      saved=found;anchor=performance.now();
      if(found.planEnds&&found.now>=found.planEnds&&data.outline!==found.outline){
       status.textContent='Dàn ý đã khóa. Thay đổi cuối chưa lưu. Hãy sao chép phần đó. Bài viết vẫn có thể lưu.';
       compare.hidden=false;if(writable())pending=setTimeout(persist,100);return;
      }
      status.textContent='Chưa lưu. Kiểm tra kết nối rồi bấm Lưu nháp.';return;
     }else throw error;
    }
    saved=value;anchor=performance.now();markDirty(changed());remember();
    status.textContent=changed()?'Đang chờ lưu phần mới…':'Đã lưu nháp riêng.';
    if(unsavedPlan())status.textContent='Bài viết đã lưu. Phần dàn ý chưa lưu chỉ còn ở tab này.';
    if(writable())pending=setTimeout(persist,300);
   }catch(e){
    blocked=true;compare.hidden=false;status.after(compare);
    status.textContent='Chưa xác nhận bản lưu. Giữ phần đang viết và mở bản đã lưu ở tab mới để so sánh.';
   }finally{sending=false;tick()}
  }
  essay.oninput=outline.oninput=input;
  words();tick();
  const interval=setInterval(()=>{if(!box.isConnected)clearInterval(interval);else tick()},500);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&box.isConnected)void persist()});
 }
}
