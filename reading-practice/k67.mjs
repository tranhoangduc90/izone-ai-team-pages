const node=(tag,text,box)=>{
 const el=document.createElement(tag);
 if(text!=null)el.textContent=text;
 if(box)box.append(el);
 return el;
};
const action=(box,text,fn)=>{
 const b=node('button',text,box);b.type='button';b.onclick=fn;return b;
};
export async function prepare67(send,live=()=>true,optional=false){
 const initial=await send({action:'inspect'});
 if(!live()||!initial.enabled)return initial;
 if(initial.optional&&!optional){
  const btn=action(document.body,'Luyện thêm · Tự chọn',async()=>{
   if(!live())return;
   btn.disabled=true;
   try{await prepare67(send,live,true);btn.remove()}catch{btn.textContent='Thử lại bài luyện thêm';btn.disabled=false}
  });
  btn.style.cssText='position:fixed;bottom:8px;left:8px;z-index:8;border-radius:18px;background:white;color:#0a4552;padding:7px 13px';
  const timer=setInterval(()=>{if(!live()||!btn.isConnected){btn.remove();clearInterval(timer)}},250);
  return initial;
 }
 if(['done','expired'].includes(initial.stage))return initial;
 const modal=node('dialog',null,document.body);
 modal.setAttribute('aria-label','Ôn trước bài chính');
 modal.style.cssText='width:min(720px,94vw);max-height:90dvh;padding:0;border:0;border-radius:16px;color:#1b2537;background:white';
 const shadow=modal.attachShadow?node('section',null,modal).attachShadow({mode:'open'}):modal;
 node('style',`
 :host{display:block;font:16px/1.6 system-ui;color:#1e2d42}
 header{position:sticky;top:0;z-index:1;background:#f6f7f9;color:#283c58;padding:12px 20px}
 section{padding:8px 20px 24px}
 button,input{max-width:100%;border:1px solid #9ca8ba;border-radius:9px;background:white;color:inherit;padding:10px 15px;min-height:44px;font:inherit;box-sizing:border-box;margin:5px 4px 5px 0}
 button{cursor:pointer} button.primary{color:white;background:#971b32;border-color:#971b32;font-weight:650}
 button:disabled{opacity:.55} input{display:block;width:100%}
 aside,details{padding:12px;background:#edf5f5;border-radius:9px;margin:10px 0}
 audio,svg{width:100%;display:block}h2{font-size:1.25rem;line-height:1.3}
 label{display:block;margin:16px 0}output{display:block;color:#9f1731} summary{cursor:pointer}
 .map{resize:vertical;overflow:auto;max-height:39dvh;background:white;position:sticky;top:48px}
 `,shadow);
 const bar=node('header','',shadow),main=node('section',null,shadow);
 let state=initial,due=0,busy=false,track,url,key,ended=false;
 const discard=()=>{track?.pause();if(url)URL.revokeObjectURL(url);track=null;key=null;url=null};
 modal.oncancel=e=>e.preventDefault();modal.showModal();
 return new Promise((resolve,reject)=>{
  function close(v,err){clearTimeout(autosave);clearInterval(timer);discard();modal.close();modal.remove();if(err)reject(err);else resolve(v)}
  function tick(){
   if(!live()||!modal.isConnected)return close(null,Error('Lượt đã đổi.'));
   if(!due)return;
   const left=Math.ceil(Math.max(0,due-Date.now())/1000);
   bar.textContent='Ôn trước bài · '+Math.min(state.index+1,state.count)+'/'+state.count+' · '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
   if(!left&&!busy){due=0;void submit('inspect')}
  }
  const timer=setInterval(tick,500);
  function showError(e){
   if(!live())return close(null,e);
   const out=node('output',e.message||'Mất kết nối. Tiến độ đã lưu vẫn còn.',main);
   out.setAttribute('role','alert');action(out,'Tải lại tiến độ',()=>submit('inspect'));out.scrollIntoView({block:'nearest'});
  }
  let autosave,pendingSave;
  function changed(){
   clearTimeout(autosave);
   autosave=setTimeout(()=>{
    if(busy||!live())return;
    const fields=[...main.querySelectorAll('input')].map(x=>x.value);
    if(!fields.length)return;
    pendingSave=Promise.resolve(pendingSave).then(async()=>{
     if(busy||!live())return;
     const next=await send({action:'draft',fields,rev:state.rev});
     if(!live())return;
     if(next.index!==state.index||next.stage!==state.stage){state=next;render()}else state.rev=next.rev;
    }).catch(showError);
   },500);
  }
  main.addEventListener('input',changed);
  async function submit(name,payload={}){
   clearTimeout(autosave);
   if(busy||!live())return;
   busy=true;main.inert=true;
   try{
    await pendingSave;
    if(!live())return;
    const next=await send({action:name,rev:state.rev,...payload});
    if(!live())return close(null,Error('Lượt đã đổi.'));
    if(!next.enabled)return close(next);
    if(name==='listen'&&next.index===state.index&&next.stage===state.stage)next.fields=[...main.querySelectorAll('input')].map(x=>x.value);
    state=next;render();
   }catch(e){showError(e)}finally{main.inert=false;busy=false}
  }
  async function play(clip,wrap){
   try{
    if(!track||key!==clip){
     discard();const res=await send({action:'audio',key:clip});
     if(!live()||!wrap.isConnected)return;
     url=URL.createObjectURL(new Blob([Uint8Array.from(atob(res.audio),c=>c.charCodeAt(0))],{type:'audio/wav'}));
     track=node('audio');key=clip;track.src=url;
     track.onerror=()=>showError(Error('Không tải được đoạn nghe. Hãy tải lại tiến độ.'));track.controls=!state.map;track.playbackRate=1;
     track.onended=()=>{
      if(!state.heard&&clip===state.clip&&!busy){
       const ranges=Array.from({length:track.played.length},(_,i)=>[track.played.start(i),track.played.end(i)]);
       submit('listen',{ranges});
      }
     };
    }
    wrap.append(track);await track.play();
   }catch(e){showError(e)}
  }
  function render(){
   const s=state;
   const oldPane=main.querySelector('.map');
   const zoom=oldPane?.firstChild?.style.width,left=oldPane?.scrollLeft,top=oldPane?.scrollTop;
   main.replaceChildren();modal.scrollTop=0;
   const title=t=>node('h2',t,main);
   const lead=(t,fn)=>{const b=action(main,t,fn);b.className='primary';return b};
   if(s.stage==='intro'){
    bar.textContent='Chuẩn bị · Tối đa 15 phút';
    title('Ôn trước khi làm bài');node('p',s.goal,main);node('aside','Bài chính · '+s.scope,main);
    node('p','Điểm ôn được ghi riêng. Đồng hồ ôn bắt đầu khi em bấm nút dưới đây.',main);
    lead('Bắt đầu ôn',()=>submit('start'));return;
   }
   if(['expired','done'].includes(s.stage)){
    due=0;discard();bar.textContent='Kết quả ôn';
    title(s.stage==='expired'?'Đã hết thời gian ôn':'Đã ôn xong');
    node('p','Tự đúng lần đầu '+s.first+' · Đã kiểm '+s.reviewed+'/'+s.count,main);node('aside',s.scope,main);
    lead('Tiếp tục',()=>close(s));return;
   }
   due=Date.now()+(s.mapLeft??s.left);tick();if(s.mapTimedOut)node('p','Đã hết 4 phút bản đồ. Tiếp tục phần vận dụng.',main);
   title(s.map?'Nghe và chọn vị trí':s.round===1?s.listening?'Nghe cụm từ':'Nhớ lại nghĩa':'Vận dụng trong tình huống mới');
   if(s.map){
    const pane=node('div',null,main);pane.className='map';
    const img=new DOMParser().parseFromString(s.map,'image/svg+xml').documentElement;
    if(img.localName!=='svg'||img.querySelector('script,foreignObject,image,use,a'))throw Error('Sơ đồ không hợp lệ.');
    pane.append(document.importNode(img,true));
    if(zoom){pane.firstChild.style.width=zoom;pane.scrollLeft=left;pane.scrollTop=top}
    action(main,'Phóng to / Thu nhỏ',()=>pane.firstChild.style.width=pane.firstChild.style.width==='165%'?'100%':'165%');
    node('p','Xem hình trong 30 giây. Nghe một lần, ghi A–I vào từng ô, rồi rà lại trước khi kiểm.',main);
   }
   if(s.card){
    node('strong',s.card[0],main);node('p',s.card[1],main);
    const detail=node('details',null,main);node('summary','Lật thẻ',detail);node('p',s.card.slice(2).join(' · '),detail);
   }
   if(s.listening){
    const wrap=node('div',null,main);
    if(s.clip!==key)discard();
    if(track&&!s.map)wrap.append(track);
    if(!s.map||!s.heard){
      const listen=action(wrap,'Nghe',()=>{if(s.map)listen.disabled=true;void play(s.clip,wrap).finally(()=>{if(s.map&&(!track?.currentSrc||track.paused))listen.disabled=false})});
     }
     if(s.clip==='0'&&s.warm){
      const warm=node('details',null,wrap);
      node('summary','Làm quen bản đồ · 45 giây',warm);
      node('p','Em đi thẳng lên phía hồ. Có một lối rẽ phải trước hồ và một lối sau hồ. Nghe và chỉ ra em rẽ ở đâu, dừng ở đâu.',warm);
      action(warm,'Nghe chỉ đường',()=>play('warm',wrap));
      const hint=node('details',null,warm);node('summary','So lại đường đi',hint);
      node('p','Rẽ phải ngay trước hồ, dừng ở khúc cua đầu tiên. Chú ý just before và first bend.',hint);
     }
    node('p',s.heard?'Đã nghe đủ.':'Nghe hết đoạn trước khi kiểm.',main);
    if(s.round===1&&!s.map&&s.typed===undefined){
     const t=node('input',null,main);t.value=s.fields?.[0]||'';t.placeholder='Gõ cụm em nghe được';t.setAttribute('aria-label',t.placeholder);
     const sendText=v=>submit('reveal',{typed:v});
     lead('Đối chiếu',()=>sendText(t.value)).disabled=!s.heard;
     action(main,'Chưa nghe ra',()=>sendText('')).disabled=!s.heard;return;
    }
    if(s.reveal)node('aside',(s.typed||'Chưa nghe ra')+' → '+s.reveal,main);
   }
   for(const p of s.intro)node('p',p,main);
   if(s.hint)node('aside',s.hint,main);
   if(s.transcript)for(const row of s.transcript)node('p',row.join(' · '),main);
   const fields=s.prompts.map((q,i)=>{
    const label=node('label',q,main);if(s.feedback||s.pending)return;
    const input=node('input',null,label);input.maxLength=150;input.value=s.fields?.[i]??s.draft??'';
    input.autocomplete='off';input.onfocus=()=>input.scrollIntoView({block:'nearest'});return input;
   });
   if(s.feedback){
    node('aside',(s.feedback.ok?'Đúng · ':'Cùng chữa · ')+s.feedback.answer+' — '+s.feedback.why,main);
    lead(s.feedback.ok?'Tiếp tục':'Đã hiểu, tiếp tục',()=>submit('next'));
   }else{
    const check=lead(s.pending?'Xem kết quả câu tiếp theo':'Kiểm tra',()=>{
     const empty=fields.find(x=>x&&!x.value.trim());
     if(empty){empty.focus();return}
     submit('check',s.pending?{}:s.batch?{values:fields.map(x=>x.value)}:{value:fields[0].value});
    });
    check.disabled=s.listening&&!s.heard;
    if(check.disabled)node('p','Hãy nghe hết đoạn để mở nút Kiểm tra.',main);
   }
  }
  render();
 });
}

let clear=()=>{};
export function bindGloss(rows,live){
 clear();
 if(!rows?.length)return;
 const controller=new AbortController();
 const card=node('aside',null,document.body);
 card.setAttribute('role','status');card.hidden=true;
 card.style.cssText='position:fixed;z-index:9999;max-width:min(90vw,380px);background:#15364a;color:white;border-radius:10px;padding:12px;font:16px/1.5 system-ui;box-shadow:0 4px 16px #0002';
 function hide(){card.hidden=true}
 function inspect(e){
  if(card.contains(e.target))return;
  hide();
  if(!live())return;
  const sel=getSelection(),pos=e.type==='keyup'?null:document.caretPositionFromPoint?.(e.clientX,e.clientY);
  const r=e.type==='keyup'?(sel?.rangeCount?sel.getRangeAt(0):null):pos||document.caretRangeFromPoint?.(e.clientX,e.clientY);
  const start=(e.type==='keyup'?null:pos?.offsetNode)||r?.startContainer;
  if(!start||start.nodeType!==3)return;
  let p=start.parentElement?.closest('p,[data-paragraph],.passage-text,.paragraph-text,.passage-block');
  if(!p||p.closest('button,label,input,textarea,[contenteditable=true],dialog,.question'))return;
  const rng=document.createRange();rng.selectNodeContents(p);rng.setEnd(start,pos?.offset??r.startOffset);
  const point=rng.toString().length,t=p.textContent;
  const found=rows.filter(a=>{
   const i=t.indexOf(a.excerpt);
   return i>=0&&i===t.lastIndexOf(a.excerpt)&&point>=i+a.at&&point<i+a.at+a.word.length;
  });
  if(found.length!==1)return;
  card.replaceChildren();
  const a=found[0];node('strong',a.word+' · ',card);node('span',a.meaning,card);
  const close=action(card,'Đóng',hide);close.style.cssText='margin-left:10px;color:white;background:transparent;border:1px solid white;border-radius:6px;padding:5px';
  card.hidden=false;
  const y=rng.getBoundingClientRect().bottom;
  card.style.left=Math.max(6,Math.min(innerWidth-card.offsetWidth-8,e.clientX||8))+'px';
  card.style.top=(y+card.offsetHeight+12<innerHeight?y+6:Math.max(4,y-card.offsetHeight-36))+'px';
 }
 for(const name of ['click','keyup'])document.addEventListener(name,e=>{
  if(name==='click'||e.key==='Enter')inspect(e);else hide();
 },{signal:controller.signal});
 document.addEventListener('scroll',hide,{capture:true,signal:controller.signal});
 const id=setInterval(()=>{if(!live())dispose()},300);
 function dispose(){controller.abort();clearInterval(id);card.remove()}
 clear=dispose;
}
