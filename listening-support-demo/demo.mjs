import {coverage} from './coverage.mjs';
import {mountPreparation} from './preparation.mjs?v=4&retry=2712a';
import * as ui from '../listening-practice/authored-ui.js';
import {study} from './study.mjs?v=4';

const $=id=>document.getElementById(id),app=$('app'),audio=$('listening-audio');
const key='izone:public-listening:15:v2';
let state={},resetting=false,stopStudy,toast;
try{state=JSON.parse(localStorage.getItem(key))||{}}catch{}
function notify(message){
 $('toast').textContent=message;$('toast').hidden=false;
 clearTimeout(toast);toast=setTimeout(()=>$('toast').hidden=true,4200);
}
function save(){
 if(resetting)return;
 try{localStorage.setItem(key,JSON.stringify(state))}
 catch{notify('Trình duyệt không cho lưu. Bạn vẫn có thể làm tiếp trong tab này.')}
}
$('reset').onclick=()=>{
 if(!confirm('Xóa tiến độ demo trên trình duyệt này và học lại từ đầu?'))return;
 resetting=true;audio.pause();stopStudy?.();
 try{localStorage.removeItem(key)}catch{}
 location.reload();
};
const hero=(k,t,p)=>'<section class="hero"><div><span class="kicker">'+k+'</span><h1>'+t+'</h1><p class="hero-copy">'+p+'</p></div><span class="lesson-index" aria-hidden="true">15</span></section>';
const identityBar=()=>'<div class="identity-bar"><strong>Bản trải nghiệm · Cần hỗ trợ</strong><span>Chỉ lưu trên trình duyệt này</span></div>';
const clock=ms=>[Math.floor(Math.ceil(ms/1000)/60),Math.ceil(ms/1000)%60].map(x=>String(x).padStart(2,'0')).join(':');
const m=state.main??={answers:{},flags:{},time:0,review:120,notes:''};
const num=n=>Array.from({length:10},(_,i)=>n+i);
const pairs=[
 ['Which TWO points do the students agree on about the lecture?', ['It helped them see the scale of risks to the oceans.','It offered a simple solution to every problem.','It drew attention to issues that may matter more later.','It dealt entirely with one country.','It repeated their previous assignment.']],
 ['Which TWO features of the research did they find impressive?', ['The team could work from home.','The experts had very different specialisms.','The talk included a lot of statistics.','It used new technology to study marine life.','All the researchers were already famous.']]
];
const resources=['Article about lionfish','Documentary about microplastics','Podcast about ocean pollution','Book about coastal ecosystems','Article about metal toxicity','Podcast about floating cities'];
const views=['Useful despite a challenging start','Too old to be useful now','Focused on benefits and missed the drawbacks','Too technical to understand','Made claims without enough explanation','Said things everyone already knew','Too short to cover the subject','Gave contradictory figures'];
const notes=[
 'Industry needs metal to make # and provide transport.',
 'Rubber is used in waterproof footwear and surgical #.',
 'The Pará rubber tree originally grew in #.',
 'As well as rainfall and altitude, the right # is essential.',
 'Workers collect latex in a small #.',
 'The trees share ancestors grown from very few #.',
 'Some growers switch to palm oil because it is more #.',
 'Synthetic rubber can be used to make # parts.',
 'Natural rubber is essential for the tyres of # during take-off.',
 'Dandelions adapt easily and do not need rich #.'
];
const abc='ABCDEFGH',esc=ui.esc;
const a=m.answers;
const flag=n=>'<button type="button" aria-label="Đánh dấu câu '+n+'" data-flag="'+n+'" aria-pressed="'+!!m.flags[n]+'">⚑</button>';
function part3(){
 return pairs.map(([title,list],i)=>{
 const n=21+2*i;
 return '<article id="q'+n+'"><h3>Questions '+n+'–'+(n+1)+' '+flag(n)+'</h3>Choose TWO letters, A–E.<p><b>'+title+'</b></p>'+list.map((s,j)=>'<label><input type="checkbox" data-pair="'+n+'" value="'+abc[j]+'" '+([a[n],a[n+1]].includes(abc[j])?'checked':'')+'> <b>'+abc[j]+'</b> '+s+'</label>').join('')+'</article>';
 }).join('')+'<article><h3>Questions 25–30</h3>What opinion do the students share about each resource? Choose the correct letter, A–H.<div class="views">'+views.map((v,i)=>'<div><b>'+abc[i]+'</b> '+v+'</div>').join('')+'</div>'+resources.map((s,i)=>{
 const n=i+25;
 return '<div id="q'+n+'" class="rowQ">'+flag(n)+'<label for="ans'+n+'"><b>'+n+'</b> '+s+'</label><select id="ans'+n+'" data-n="'+n+'"><option value="">—</option>'+views.map((_,j)=>'<option '+(a[n]===abc[j]?'selected':'')+'>'+abc[j]+'</option>').join('')+'</select></div>';
 }).join('')+'</article>';
}
function part4(){
 return '<article><h3>Questions 31–40</h3>Complete the notes below. Write <b>ONE WORD ONLY</b> for each answer.'+notes.map((s,i)=>{
 const n=31+i;
 return ({0:'<h3>Rubber in industry</h3>',2:'<h3>Growing and collecting natural rubber</h3>',5:'<h3>Threats to production</h3>',7:'<h3>Other sources and uses</h3>'}[i]||'')+'<p id="q'+n+'">'+flag(n)+' <b>'+n+'</b> '+s.replace('#',()=>'<input autocomplete="off" aria-label="Câu '+n+'" data-n="'+n+'" value="'+esc(a[n]||'')+'">')+'</p>';
 }).join('')+'</article>';
}
let part=3,active=false,interval,remaining,check;
function show(p){
 if(p===4&&m.time<30)return;
 part=p;
 $('sheet').innerHTML='<h2>Part '+p+' · '+(p===3?'Marine biodiversity':'Sources of rubber')+'</h2>'+(p===3?part3():part4());
 $('sheet').scrollTop=0;
 sync();
}
function sync(){
 const reading=m.time<30;
 $('p4').disabled=reading;
 $('p3').ariaPressed=String(part===3);$('p4').ariaPressed=String(part===4);
 $('timer').textContent=reading?'Đọc đề Part 3 · '+clock((30-m.time)*1000):m.ended?'Soát bài · '+clock(m.review*1000):'Đang nghe · '+clock(m.time*1000);
 $('navQ').innerHTML=num(part===3?21:31).map(n=>'<button data-go="'+n+'" class="'+(a[n]?'filled':'')+'">'+n+(m.flags[n]?' ⚑':'')+'</button>').join('');
 $('count').textContent=Object.values(a).filter(x=>x.trim()).length+'/20';
}
function pause(){
 if(!active)return;
 active=false;audio.pause();clearInterval(interval);save();entry();
}
async function run(){
 active=true;
 app.innerHTML='<div class="desk"><div class="tools"><button id="p3">Part 3</button><button id="p4">Part 4</button><b id="timer"></b><button id="font">A+</button><button id="pause">Tạm dừng</button></div><div id="sheet"></div><div id="navQ"></div><div class="tools"><b id="count"></b><label>Âm lượng <input type="range" min="0" max="1" step=".05" id="vol" value="'+audio.volume+'"></label><button id="submit" class="button">Nộp bài</button></div></div>';
 $('p3').onclick=()=>show(3);$('p4').onclick=()=>show(4);
 $('pause').onclick=pause;$('font').onclick=()=>$('sheet').classList.toggle('big');
 $('vol').oninput=e=>audio.volume=Number(e.target.value);
 $('submit').onclick=()=>{if(confirm('Nộp bài mô phỏng với '+$('count').textContent+' câu đã trả lời?'))finish()};
 $('navQ').onclick=e=>{let n=Number(e.target.dataset.go);if(n)$('q'+([22,24].includes(n)?n-1:n)).scrollIntoView({block:'center'})};
 $('sheet').onclick=e=>{const n=e.target.dataset.flag;if(n){m.flags[n]=!m.flags[n];e.target.ariaPressed=String(m.flags[n]);sync();save()}};
 $('sheet').oninput=e=>{
 const el=e.target,n=Number(el.dataset.pair);
 if(n){
 const values=[...app.querySelectorAll('[data-pair="'+n+'"]:checked')].map(x=>x.value);
 if(values.length>2){el.checked=false;notify('Bỏ một lựa chọn trước khi chọn phương án khác.');return}
 [a[n]='',a[n+1]='']=values;
 }else if(el.dataset.n)a[el.dataset.n]=el.value;
 sync();save();
 };
 show(m.time>=414.235?4:3);
 if(!m.ended){
 if(!audio.src)audio.src='../listening-practice/audio-assets/c21-t1-parts34-182d415359c2d0ca.mp3';
 audio.currentTime=m.time;
 audio.ontimeupdate=()=>{
 if(!active||m.ended)return;
 const before=m.time;m.time=audio.currentTime;
 if(before<414.235&&m.time>=414.235)show(4);
 if(Math.floor(before)!==Math.floor(m.time)){sync();save()}
 };
 audio.onended=()=>{m.ended=true;review()};
 audio.onerror=()=>{pause();notify('Không tải được bài nghe. Hãy kiểm tra mạng rồi thử lại.')};
 try{await audio.play()}catch{if(active){pause();notify('Hãy nhấn bắt đầu để mở lại audio.')}}
 }else review();
}
function review(){
 if(!active)return;
 remaining=Date.now()+m.review*1000;
 interval=setInterval(()=>{m.review=Math.max(0,(remaining-Date.now())/1000);sync();save();if(!m.review)finish()},500);
}
function finish(){
 active=false;clearInterval(interval);audio.pause();m.submitted=true;save();result();
}
function result(){
 const rows=[...num(21),...num(31)].map(n=>{
 const v=(a[n]||'').trim().toLowerCase();
 const ok=n<25?!!v&&check[n<23?0:1].includes(v):check[n-23].includes(v);
 return {n,ok,v};
 });
 const total=xs=>xs.filter(x=>x.ok).length;
 app.innerHTML=hero('KẾT QUẢ MÔ PHỎNG',total(rows)+'/20 câu đúng','Part 3 · '+total(rows.slice(0,10))+'/10 &nbsp; Part 4 · '+total(rows.slice(10))+'/10')+identityBar()+'<section class="desk"><h2>Đối chiếu bài làm</h2><p>Hai câu trong mỗi cặp đầu được tính theo cặp, không xét thứ tự.</p><audio controls src="../listening-practice/audio-assets/c21-t1-parts34-182d415359c2d0ca.mp3"></audio>'+rows.map(({n,ok,v})=>'<p><b>'+n+' '+(ok?'✓ Đúng':'✗ Chưa đúng')+'</b> · '+esc(v||'Bỏ trống')+' · Gợi ý đúng '+check[n<25?(n<23?0:1):n-23].join(' / ')+'</p>').join('')+'</section>';
 window.scrollTo(0,0);
}
function entry(){
 if(m.submitted)return result();
 app.innerHTML=hero('HOMEWORK CHÍNH · ĐỀ MÔ PHỎNG','Cambridge IELTS 21 · Test 1','Part 3 và Part 4 · 20 câu')+identityBar()+'<section class="desk"><h2>'+(m.time?'Tiếp tục bài nghe':'Sẵn sàng nghe?')+'</h2><p>Bạn có 30 giây đọc trước Part 3. Audio tự chuyển sang Part 4, sau đó bạn có 2 phút soát bài.</p><p>Bản trải nghiệm dùng audio gốc với câu hỏi mô phỏng. Bạn có thể tạm dừng và quay lại trên trình duyệt này.</p><button class="button" id="start">'+(m.time?'Tiếp tục':'Bắt đầu làm bài')+'</button></section>';
 $('start').onclick=run;window.scrollTo(0,0);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('pagehide',pause);
async function init(){
 const response=await fetch('./practice.json');
 if(!response.ok)throw Error();
 const pack=await response.json();check=pack.simulation;
 const listen=coverage(state,pack.edges[4],save);
 const step=study(pack,state,listen);
 stopStudy=mountPreparation({listen,app,hero,identityBar,footer:()=>'',ui,clock,notify,ready:entry,
 request:async input=>{const value=step(input);save();return structuredClone(value)},
 clip:async(id,backup,signal)=>{
 const r=await fetch('./audio/'+id+'.wav',{signal,cache:backup?'reload':'default'});
 if(!r.ok)throw Error('Không tải được âm thanh.');
 return r.arrayBuffer();
 }});
}
init().catch(()=>{app.innerHTML='<p>Chưa mở được bài. <a href="./">Tải lại trang</a></p>'});
