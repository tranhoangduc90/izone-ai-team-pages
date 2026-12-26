/* Server receipts are the only source of completed exercises. No example or answer key in Pages. */
(function(){
 'use strict';
 const frameURL=new URL('prepare.html?v=20261216-butterflies1',document.currentScript.src).href;
 const app=document.getElementById('app');
 const host=document.createElement('section');
 host.id='pre';
 host.hidden=true;
 host.setAttribute('aria-label','Pre-homework Butterflies');
 app.after(host);
 let lesson,api,load,pre,progress,identity,port,frame,onMain,returnTo;
 let pending,chain=Promise.resolve(),timer,blocked=false,errorLine,focusReturn;
 const element=(name,text='',css='')=>{
   const node=document.createElement(name);
   if(css)node.className=css;
   if(text)node.textContent=text;
   return node;
 };
 function button(label,fn,kind=''){
   const node=element('button',label,kind);
   node.type='button';
   node.addEventListener('click',fn);
   return node;
 }
 const key=()=>['reading67-butterflies',identity.ownerId,identity.courseId,lesson.code,pre.version,progress.runNo].join(':');
 function local(value){
   try{
     if(value===null)localStorage.removeItem(key());
     else if(value)localStorage.setItem(key(),JSON.stringify(value));
     else return JSON.parse(localStorage.getItem(key())||'null');
   }catch{}
 }
 function tell(text,error=false){
   if(!errorLine?.isConnected)return;
   errorLine.textContent=text;
   errorLine.classList.toggle('bf-error',error);
   errorLine.setAttribute('role',error?'alert':'status');
 }
 function setRecovery(text,conflict){
   tell(text,true);
   if(errorLine?.isConnected){
     errorLine.append(' ',button(conflict?'Tải lại':'Thử lại',()=>{
       if(conflict)return location.reload();
       blocked=false;
       if(pending)flush().then(()=>{if(!blocked&&frame)showPractice()});
       else if(frame)showPractice();
       else showEntry();
     }));
   }
 }
 function writeBackup(){
   if(!pending)return;
   local({revision:progress.revision,state:pending,requestId:null});
 }
 async function save(action,index,state,requestId=crypto.randomUUID()){
   const input={action,index,state,requestId,runNo:progress.runNo,revision:progress.revision};
   local(input);
   tell('Đang lưu…');
   try{
     const ack=await api(input);
     if(ack.runNo!==input.runNo||ack.revision!==input.revision+1)throw Object.assign(Error(),{status:409});
     progress=ack;
     if(!pending)local(null);else writeBackup();
     tell('Đã lưu');
     return ack;
   }catch(error){
     const conflict=[401,403,409,423].includes(error.status);
     blocked=true;
     if(!conflict)pending=pending||state;
     const text=conflict?'Tiến độ đã thay đổi hoặc phiên đã hết hạn. Hãy tải lại để đối chiếu.':'Chưa lưu được. Giữ trang này và thử lại.';
     setRecovery(text,conflict);
     throw Error(text);
   }
 }
 function serial(fn){
   const next=chain.then(fn);
   chain=next.catch(()=>{});
   return next;
 }
 function stage(state){
   if(blocked)return;
   pending=state;
   writeBackup();
   clearTimeout(timer);
   timer=setTimeout(flush,320);
 }
 function flush(){
   clearTimeout(timer);
   if(!pending||blocked)return chain;
   const snapshot=pending;pending=null;
   return serial(async()=>{
     if(blocked)return;
     if(JSON.stringify(progress.state)===JSON.stringify(snapshot)){if(!pending)local(null);return}
     await save('save',undefined,snapshot);
   }).catch(()=>{});
 }
 function clearFrame(){
   port?.close();
   port=null;
   frame=null;
 }
 function display(){
   if(host.hidden){
     focusReturn=document.activeElement;
     const left=document.getElementById('scroll-passage'),right=document.getElementById('scroll-questions');
     returnTo={left:left?.scrollTop||0,right:right?.scrollTop||0,top:scrollY};
   }
   host.hidden=false;app.hidden=true;
   document.body.classList.add('bf-pre-open');
   host.scrollTop=0;
 }
 function close(){
   clearFrame();
   host.replaceChildren();host.hidden=true;app.hidden=false;
   document.body.classList.remove('bf-pre-open');
   if(returnTo)requestAnimationFrame(()=>{
     const l=document.getElementById('scroll-passage'),r=document.getElementById('scroll-questions');
     if(l)l.scrollTop=returnTo.left;
     if(r)r.scrollTop=returnTo.right;
     window.scrollTo({top:returnTo.top,behavior:'instant'});
     focusReturn?.focus({preventScroll:true});
     if(onMain==null)window.dispatchEvent(new Event('butterflies:return'));
   });
 }
 async function enter(state){
   if(blocked)return;
   await flush();
   if(blocked)return;
   try{
     if(!progress.entered){
       if(!progress.ready)return showEntry();
       await serial(()=>save('enter',undefined,state||progress.state));
     }
     if(onMain){
       const response=await load();
       if(!response.content||response.identity.ownerId!==identity.ownerId||
          response.identity.courseId!==identity.courseId||response.butterflies?.stage!=='main')
         throw Error('Access changed');
       apply(response);
       const resolve=onMain;
       onMain=null;
       close();resolve(response);
     }else close();
   }catch{
     if(!blocked)setRecovery('Chưa mở được bài chính. Tiến độ đã được giữ lại.',true);
   }
 }
 function showEntry(){
   clearFrame();display();
   const panel=element('section','','materials-pre-entry materials-intro');
   const actions=element('div','','actions'),ready=progress.ready;
   panel.innerHTML='<h1>Chuẩn bị trước khi làm Butterflies in Britain</h1><div class="materials-intro-steps"><section class="materials-intro-step"><h2>Bước 1 · Pre-homework</h2><p>Ôn 6 nhóm từ, xem cách đối chiếu ba mảnh rồi làm 4 câu về câu lạc bộ phim.</p></section><section class="materials-intro-step"><h2>Bước 2 · Homework chính</h2><p>Đọc 9 đoạn, đối chiếu từng mảnh và kết luận 6 câu. Chạm vào một số từ trong bài đọc để xem nghĩa.</p>'+
     (ready||progress.entered?'':'<p>Hoàn thành Bước 1 để mở bài chính.</p>')+'</section></div>';
   panel.append(element('p','Từ vựng '+progress.quiz+'/6　 ·　 Bài luyện '+progress.mini+'/4','materials-intro-reminder'));
   actions.append(button(ready?'Ôn lại Pre-homework':progress.state?'Tiếp tục Pre-homework':'Bắt đầu Pre-homework',()=>showPractice(ready?'vocab':undefined),'go'));
   if(ready||progress.entered)actions.append(button('Vào Homework chính',()=>enter(),'go'));
   errorLine=element('span','','bf-network');
   actions.append(errorLine);panel.append(actions);host.replaceChildren(panel);
   panel.querySelector('h1').tabIndex=-1;
   panel.querySelector('h1').focus({preventScroll:true});
 }
 async function message(channel,data){
   if(port!==channel||!data)return;
   if(data.kind==='state'){stage(data.state);return}
   if(data.kind==='enter')return enter(data.state);
   if(data.kind==='route'){
     const {fragment,title,need,stop,path,index}=data;
     window.ButterfliesTree.show({fragment,title,need,stop,path,
       change:event=>channel.postMessage({kind:'route',index,...event}),
       back:()=>frame?.focus(),read:()=>frame?.focus()});
     return;
   }
   if(data.kind!=='check'||!['quick','example','mini'].includes(data.action))return;
   pending=null;clearTimeout(timer);
   try{
     const value=await serial(()=>{
       if(blocked)throw Error('Hãy kiểm tra thông báo lưu ở đầu trang.');
       return save(data.action,data.index,data.state);
     });
     channel.postMessage({id:data.id,progress:value});
   }catch(error){channel.postMessage({id:data.id,error:error.message})}
 }
 window.addEventListener('message',event=>{
   if(!frame||event.source!==frame.contentWindow||event.origin!=='null'||
      event.data?.kind!=='butterflies-ready'||port)return;
   const channel=new MessageChannel();
   const localPort=port=channel.port1;
   localPort.onmessage=({data})=>message(localPort,data);
   const initial={...progress,state:pending||progress.state};
   frame.contentWindow.postMessage({kind:'butterflies-start',entry:frame.dataset.entry||null,pre,progress:initial},'*',[channel.port2]);
 });
 function showPractice(entry){
   clearFrame();display();
   const bar=element('div','','preBar');
   errorLine=element('span','','bf-network');
   bar.append(element('strong','Pre-homework · Butterflies'),errorLine,button('Đóng',async()=>{
     await flush();
     if(!blocked){if(onMain)showEntry();else close()}
   }));
   frame=element('iframe');
   frame.id='lessonFrame';frame.title='Luyện True, False, Not Given';
   frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';
   frame.dataset.entry=entry||'';
   frame.src=frameURL;
   host.replaceChildren(bar,frame);
 }
 function apply(response){
   lesson=response.content||{code:response.butterflies.code};
   identity=response.identity;pre=response.butterflies.pre;progress=response.butterflies.progress;
 }
 window.addEventListener('pagehide',()=>{if(pending)writeBackup()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)void flush()});
 window.ButterfliesPreparation={
   async resolve(response,post,getLesson){
     api=post;load=getLesson;
     if(!response.butterflies?.pre)return response;
     apply(response);
     const backup=local();
     if(backup?.state&&backup.revision===progress.revision){
       if(backup.requestId){
         try{
           const restored=await post(backup);
           progress=restored;
           local(null);
         }catch{pending=backup.state}
       }else pending=backup.state;
     }else if(backup?.state&&backup.revision!==progress.revision){
       try{localStorage.setItem(key()+':conflict',JSON.stringify(backup));local(null)}catch{}
     }
     if(response.butterflies.stage!=='pre')return response;
     return new Promise(resolve=>{
       onMain=resolve;
       showEntry();
       if(pending)stage(pending);
       if(backup&&backup.revision!==progress.revision&&!backup.requestId)
         tell('Có bản cũ chưa gửi trên thiết bị. Đang mở tiến độ mới nhất đã lưu.',true);
     });
   },
   async review(entry){
     if(!pre||!progress?.entered)return;
     try{await window.ReadingServerClient.flush()}catch{return false}
     showPractice(entry);
     return true;
   },
   get isOpen(){return !host.hidden},
   stop(){clearFrame();host.replaceChildren();host.hidden=true;document.body.classList.remove('bf-pre-open');app.hidden=false}
 };
}());
