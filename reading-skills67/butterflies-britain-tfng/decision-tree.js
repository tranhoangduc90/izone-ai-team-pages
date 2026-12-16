// The pre-reading and the main exercise use this single decision tree.
(function(){
 'use strict';
 const pop=document.createElement('dialog');
 pop.id='pop';
 pop.setAttribute('aria-labelledby','butterflies-heading');
 document.body.append(pop);
 const $=s=>pop.querySelector(s),all=s=>[...pop.querySelectorAll(s)];
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const names=['TRUE','FALSE','NOT GIVEN'],[T,F,N]=names;
 let route;
 function btn(text,step,kind=''){
   return '<button type="button" class="'+kind+'" data-step="'+step+'">'+esc(text)+'</button>';
 }
 function modal(title,html){
   pop.innerHTML='<div class="box"><header><h2 id="butterflies-heading">'+esc(title)+'</h2>'+btn('Đóng','close')+'</header>'+html+'</div>';
   if(!pop.open)pop.showModal();
   pop.scrollTop=0;
 }
 function take(path){
   if(!/^(?:|0|1|10|11|100|101|110|111)$/.test(path))return;
   route.path=path==='110'?'11':path;
   const value=path==='0'||path==='100'?T:path==='101'?F:path==='111'?N:null;
   if(!route.locked)route.change({path:route.path,value,read:path==='110'});
   if(path==='110'){pop.close();route.read?.();return}
   paint();
 }
 pop.addEventListener('click',event=>{
   const button=event.target.closest('button[data-step]');
   if(!button)return;
   const step=button.dataset.step;
   if(step==='close')pop.close();
   else if(step==='back'){pop.close();route.back?.()}
   else take(step);
 });
 const routeCopy=['1. Em đã tìm được nội dung tương đương (cùng ý nghĩa) trong bài chưa?','2. Em đã tìm được nội dung cùng <strong>chức năng thông tin</strong> trong bài chưa?','Cùng chức năng · So lại nội dung','Chưa tìm thấy · Dò đến chốt']
const prompts=['Trích hoặc diễn đạt ý tương ứng…','Nội dung nào trong bài khớp với mảnh này?','Hai bên cùng nói về điều gì và khác nhau ở đâu?','Đề hỏi thông tin gì mà bài không cung cấp? Bài thực tế nói về điều gì?']
function paint(){
 let {title,fragment,need,path:p,stop,locked}=route
 const done=p==='0'||p.length===3
 let html='<div class="map"><div class="origin"><small>'+esc(title)+'　·　BẮT ĐẦU</small><div>'+esc(fragment)+'</div></div>'
 function fork(prefix,title,a,b,extra=''){
  let picked=p.length>prefix.length?p[prefix.length]:''
  function side(x,t){let active=x===picked;return '<button class="leaf '+(active?'picked':picked?'off':'')+'" aria-pressed="'+active+'" type="button" data-step="'+prefix+x+'">'+(active?'✓ ':'')+t+'</button>'}
  const svg=body=>'<svg aria-hidden="true" viewBox="0 0 1000 60" preserveAspectRatio="none">'+body+'</svg>'
  const path=(d,k)=>'<path class="'+k+'" vector-effect="non-scaling-stroke" d="'+d+'"/>'
  const start=prefix.endsWith('0')?240:760
  const lead=prefix?'M'+start+' 0 V14 Q'+start+' 26 '+(start===240?258:742)+' 26 H'+(start===240?482:518)+' Q500 26 500 38 V53':'M500 0 V53'
  const branch=(x,d)=>path(d,picked?(picked===x?'taken':'skip'):'rail')+(picked?'':path(d,'run'))
  const wires=branch('0','M500 0 V25 H258 Q240 25 240 39 V54')+branch('1','M500 0 V25 H742 Q760 25 760 39 V54')
  html+='<div class="lead">'+svg(path(lead,'taken'))+'</div><section class="node '+(picked?'past':'current')+'"><div>'+title+'</div>'+extra+'</section><div role="group" aria-label="Chọn một trong hai hướng" class="fork '+(picked?'to'+picked:'waitingChoice')+'">'+svg(wires)+(picked?'':'<span class="decision">Chọn 1 trong 2</span>')+side('0',a)+side('1',b)+'</div>'
 }
 fork('',routeCopy[0],'Đã tìm thấy đúng nội dung → TRUE','Chưa tìm thấy')
 if(p.startsWith('1'))fork('1',routeCopy[1],'Đã tìm thấy','Chưa tìm thấy','<aside><b>Điều em cần tìm</b> · '+esc(need)+'</aside>')
 if(p.startsWith('10'))fork('10',routeCopy[2],'Cùng nghĩa → TRUE','Lệch nghĩa → FALSE')
 if(p.startsWith('11'))fork('11',routeCopy[3],'Dò tiếp trong bài','Đến chốt vẫn không tìm thấy → NG','<aside>'+(stop?'Dò tới vùng câu tiếp theo. Từ khóa định vị · <b>'+esc(stop)+'</b>.':'Đây là câu cuối. Dò đến hết bài.')+' Nếu gặp thông tin cùng chức năng trước chốt, quay lại chọn “Đã tìm thấy”.</aside>')
 if(done){let v=p==='0'||p==='100'?T:p==='101'?F:N;html+='<div class="routeEnd"><b>'+v+'</b> · '+(locked?'Chỉ xem. Bài đã lưu được giữ nguyên.':prompts[names.indexOf(v)+1])+'</div>'}
 html+='</div><div class="routeBtns">'+(p?btn('← Quay lại',p.slice(0,-1)):'')+(p.length>1?btn('Từ đầu',''):'')+(done?btn('Về mảnh này','back','go'):'')+'</div>'
 modal('Phân biệt T/F/NG',html)
 let active=done?$('.routeEnd'):$('.node.current')
 active.tabIndex=-1;active.focus({preventScroll:true})
 if(pop.scrollHeight>pop.clientHeight+2&&p){
  const map=$('.map'),forks=all('.map .fork'),cut=forks.length-1
  if(cut>0){
   const past=[...map.children].slice(1,1+3*cut),trail=document.createElement('button')
   trail.className='trail';trail.type='button'
   const labels=['Chưa thấy ý tương đương']
   if(cut===2)labels.push(p[1]==='0'?'Đã thấy cùng chức năng':'Chưa thấy cùng chức năng')
   function fold(short){
    past.forEach(el=>el.hidden=short)
    map.classList.toggle('folded',short)
    trail.innerHTML=short?'<span>'+labels.join('　→　')+'</span><u>Xem các bước trước</u>':'↑ Thu gọn các bước trước'
    trail.setAttribute('aria-expanded',!short)
    trail.onclick=()=>{fold(!short);pop.scrollTop=0}
   }
   $('.origin').after(trail);fold(true)
  }
 }
 pop.scrollTop=pop.scrollHeight
}

 // Reflow the visible branch after rotating a phone or resizing a small window.
 let frame=0;
 function onTreeResize(){
   if(!pop.open)return;
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>{
     if(!pop.open||!route)return;
     const focus=pop.contains(document.activeElement)?document.activeElement.dataset.step:null;
     const expanded=$('.trail[aria-expanded="true"]');
     paint();
     if(expanded)$('.trail[aria-expanded="false"]')?.click();
     if(focus!=null)all('[data-step]').find(b=>b.dataset.step===focus&&b.offsetHeight)?.focus({preventScroll:true});
   });
 }
 window.addEventListener('resize',onTreeResize);
 window.ButterfliesTree={
   prompts,
   show(args){
     route={...args,path:args.path||''};
     paint();
   },
   close(){if(pop.open)pop.close()}
 };
}());
