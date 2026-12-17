const el=id=>document.getElementById(id),api='https://ducizone.ddns.net/wetlands-reading-api/',library='https://ducizone.ddns.net/reading-practice-api/api/library/67-practice-reading_c19_t3_full_test';
const fields=[...el('readingView').querySelectorAll('input,select')],cls=el('cls'),who=el('who'),form=el('readingView'),msg=el('msg');
let store,uid,busy=false,revision=0;
async function get(url,options={}){
 const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(18000),...options});
 if(!r.ok)throw Error(String(r.status));return r.json()
}
function post(path,body,token){return get(api+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)})}
function update(){
 const answers=fields.map(f=>f.value);
 el('count').textContent=answers.filter(x=>x.trim()).length+'/13 đã nhập';
 try{localStorage.setItem(store,JSON.stringify({answers,uid}));el('save').textContent='Đã lưu nháp trên máy'}catch{el('save').textContent='Chỉ lưu trong phiên này'}
}
function reset(){
 uid=crypto.randomUUID();
 fields.forEach(f=>{f.value='';f.disabled=false;f.parentNode.className='question';f.nextElementSibling.textContent=''});
 el('score').textContent='';el('send').hidden=false;el('send').disabled=false;
}
async function load(){
 msg.textContent='Đang tải danh sách lớp…';
 try{
 const list=(await get(library)).classes;
 cls.replaceChildren(new Option('Chọn lớp',''),...list.map(c=>new Option(c.classCode,c.id)));
 cls.disabled=false;msg.textContent='';
 }catch{msg.textContent='Chưa tải được lớp. Hãy tải lại trang.'}
}
cls.onchange=async()=>{
 const rev=++revision;
 who.disabled=true;who.replaceChildren(new Option('Chọn tên của bạn',''));el('enter').disabled=true;msg.textContent='';
 if(!cls.value)return;
 try{msg.textContent='Đang tải danh sách…';const r=await get(library+'/classes/'+encodeURIComponent(cls.value));if(rev!==revision)return;
 who.append(...r.students.map(s=>new Option(s.name,s.id)));who.disabled=false;msg.textContent=r.students.length?'':'Lớp này chưa có học viên.'}
 catch{if(rev===revision)msg.textContent='Chưa tải được tên. Hãy chọn lại lớp.'}
};
who.onchange=()=>el('enter').disabled=!who.value;
el('enter').onclick=()=>{
 if(!who.value)return;reset();store='wetlands-v2-'+cls.value+'-'+who.value;
 try{const draft=JSON.parse(localStorage.getItem(store));if(draft){fields.forEach((f,i)=>f.value=draft.answers[i]);uid=draft.uid}}catch{}
 el('student').textContent=cls.selectedOptions[0].text+' · '+who.selectedOptions[0].text;
 el('entry').hidden=true;form.hidden=false;update();fields[0].focus()
};
el('change').onclick=()=>{if(!busy){form.hidden=true;el('entry').hidden=false;who.value='';el('enter').disabled=true;reset()}};
form.oninput=()=>{uid=crypto.randomUUID();update()};
form.onsubmit=async e=>{
 e.preventDefault();if(busy||el('send').hidden)return;
 let answers=fields.map(f=>f.value),blank=answers.filter(v=>!v.trim()).length;
 if(blank&&!confirm('Còn '+blank+' câu trống. Bạn muốn nộp bài ngay?'))return;
 busy=true;fields.forEach(f=>f.disabled=true);el('send').disabled=true;el('save').textContent='Đang nộp…';
 try{
 const {key,score}=await post('submit',{cid:cls.value,sid:who.value,uid,answers});
 fields.forEach((f,i)=>{let v=f.value.trim(),ok=v.toLowerCase()===key[i].toLowerCase();f.parentNode.className='question '+(ok?'good':'bad');f.nextElementSibling.textContent=ok?'✓ Đúng':(v?'✗ Sai':'Bỏ trống')+' · Đáp án đúng: '+key[i]});
 el('save').textContent='Đã gửi kết quả cho giảng viên';el('score').textContent=score+'/13 câu đúng';el('send').hidden=true;
 try{localStorage.removeItem(store)}catch{}
 }catch{fields.forEach(f=>f.disabled=false);el('send').disabled=false;el('save').textContent='Chưa xác nhận được bài nộp';el('score').textContent='Hãy kiểm tra mạng và nộp lại.'}
 finally{busy=false}
};
el('again').onclick=()=>{if(!busy&&confirm('Làm lại từ đầu? Kết quả đã nộp vẫn được giữ.')){reset();update();fields[0].focus()}};
async function teacher(token){
 el('entry').hidden=true;el('board').hidden=false;
 let data=[],last='',running=false;
 function render(){
 const list=data.filter(r=>!el('filter').value||r[1]===el('filter').value);
 el('total').textContent=new Set(list.map(r=>r[1]+'-'+r[2])).size+' học viên · '+list.length+' lượt nộp';
 const recent=[...new Map([...list].reverse().map(r=>[r[1]+'-'+r[2],JSON.parse(r[4])])).values()];
 el('stats').replaceChildren(...teacher.key.map((k,i)=>{let hit=recent.filter(a=>a[i].trim().toLowerCase()===k.toLowerCase()).length,node=document.createElement('div');node.textContent='Câu '+(14+i)+' · '+hit+'/'+recent.length+' · '+(recent.length?Math.round(hit*100/recent.length)+'%':'—');return node}));
 el('rows').replaceChildren(...list.map(([stamp,code,id,name,a,score])=>{
 const row=document.createElement('details'),s=document.createElement('summary');s.textContent=code+' · '+name+' · '+score+'/13 · '+(13-score-JSON.parse(a).filter(v=>!v.trim()).length)+' sai · '+JSON.parse(a).filter(v=>!v.trim()).length+' trống · '+new Date(stamp*1000).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});row.append(s);
 JSON.parse(a).forEach((v,i)=>{const cell=document.createElement('div'),ok=v.trim().toLowerCase()===teacher.key[i].toLowerCase();cell.className=ok?'right':'wrong';cell.textContent='Câu '+(i+14)+' · '+(v.trim()||'Bỏ trống')+(ok?' ✓':' ✗  →  '+teacher.key[i]);row.append(cell)});return row
 }));
 }
 async function refresh(){
 if(running)return;running=true;
 try{const result=await post('results',{},token);teacher.key=result.key;
 const sig=JSON.stringify(result.rows);if(sig!==last){last=sig;data=result.rows;let old=el('filter').value;el('filter').replaceChildren(new Option('Tất cả các lớp',''),...[...new Set(data.map(r=>r[1]))].sort().map(c=>new Option(c,c)));el('filter').value=old;const open=[...el('rows').querySelectorAll('details[open]')].map(x=>x.firstChild.textContent);render();for(const x of el('rows').children)x.open=open.includes(x.firstChild.textContent)}
 el('status').textContent='Cập nhật lúc '+new Date().toLocaleTimeString('vi-VN')
 }catch(e){el('status').textContent=e.message==='403'?'Link riêng không hợp lệ.':'Chưa tải được kết quả. Hãy thử lại.'}finally{running=false}
 }
 el('filter').onchange=render;el('refresh').onclick=refresh;await refresh();setInterval(()=>{if(!document.hidden)refresh()},15000)
}
if(location.hash.startsWith('#gv=')){const token=location.hash.slice(4);history.replaceState(null,'',location.pathname+'?gv');try{sessionStorage.setItem('wetlands-gv',token)}catch{}teacher(token)}
else if(location.search==='?gv')teacher(sessionStorage.getItem('wetlands-gv')||'');
else load();
