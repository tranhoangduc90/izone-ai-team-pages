// Practice resultTable from reading-practice/app.js · 1dd14957. Only sample data, no classroom session.

const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const KEY={},answers={},rows=[],entries={};
const attempt={id:'sample',status:'submitted',answers,result:{rows}};
const data={key:KEY,explanations:{entries}};
const resultCache=new Map([[attempt.id,data]]);
const total=()=>rows.length;
function add(number,answer,picked){
 KEY[number]=[answer];answers[number]=picked;
 rows.push({number,state:picked===answer?'correct':'incorrect'});
}
function mount(){
 const app=document.querySelector('#app');
 app.innerHTML=resultTable(attempt);
 app.addEventListener('click',event=>{
  const trigger=event.target.closest('[data-action="explanation-toggle"]');
  if(trigger)openDetail(+trigger.dataset.question,trigger);
 });
}
function resultTable(a) {
    const data=resultCache.get(a.id)?.explanations;
    return `<section class="card section answer-explanations" data-attempt-id="${escape(a.id)}" aria-labelledby="explanations-title"><div class="section-heading"><h2 id="explanations-title">Đáp án và giải thích</h2><span class="pill">${total()} câu</span></div><div class="table-wrap detail-table-wrap"><table class="result-table detail-table"><thead><tr><th scope="col">Câu</th><th scope="col">Bài làm</th><th scope="col">Đáp án đúng</th><th scope="col">Kết quả</th><th scope="col">Giải thích</th></tr></thead><tbody>${Object.keys(KEY).map(n=>{
      const row=a.result.rows.find(r=>r.number===+n),correct=row.state==='correct',blank=row.state==='blank';
      const state=correct?'correct':blank?'blank':'incorrect';
      const answers=resultCache.get(a.id).key[n];const key=n>=21&&n<=23?answers[0].toUpperCase():answers.join(' / ');
      return `<tr class="detail-row detail-row-${state}" data-result-question="${n}"><td>${String(n).padStart(2,'0')}.</td><td data-label="Bài làm">${escape(a.answers[n]||'—')}</td><td data-label="Đáp án đúng">${key}</td><td class="${correct?'mark-good':blank?'muted':'mark-bad'}"><span class="detail-result-cell result-${state}"><span class="detail-result-icon" aria-hidden="true">${correct?'✓':blank?'–':'✕'}</span>${correct?'Đúng':blank?'Bỏ trống':'Sai'}</span></td><td><button type="button" class="explanation-button" data-action="explanation-toggle" data-question="${n}" aria-haspopup="dialog">Xem giải thích</button></td></tr>`;
    }).join('')}</tbody></table></div>${data?.source?.url?`<div class="explanation-source"><a href="${escape(data.source.url)}" target="_blank" rel="noopener noreferrer">Tài liệu giải thích ↗</a></div>`:''}</section>`;
  }

import {examples,passage} from './data.js';
const labels={T:'TRUE',F:'FALSE',N:'NOT GIVEN'};
const picks=['TRUE','TRUE','FALSE','TRUE','FALSE','NOT GIVEN'];
examples.forEach(([,pattern],i)=>add(i+1,labels[pattern.includes('F')?'F':pattern.includes('N')?'N':'T'],picks[i]));
// Locators refer to literal spans of the original passage, in prompt order.
const anchors=[
 [0,'in Britain','around two thirds of butterfly species','have declined','over the past 40 years'],
 [1,'Butterflies','prefer outdoor conditions','neither too hot nor too cold'],
 [2,'the average spring temperature has increased by roughly 0.5°C','over the past 20 years'],
 [3,'millions of records','every year','130 species of butterflies in Great Britain'],
 [4,'species with more flexible lifecycles','more likely','an earlier emergence'],
 [6,'The beautiful High Brown Fritillary','often described as Britain’s most endangered butterfly']
];
const mark=(s,i)=>'<mark class="g'+i+'">'+escape(s)+'<sup>'+(i+1)+'</sup></mark>';
function evidence(i){
 const [at,...terms]=anchors[i],text=passage[at];
 const spans=terms.map((term,j)=>({pos:text.indexOf(term),term,j:Math.min(2,j)})).sort((a,b)=>a.pos-b.pos);
 let html='',p=0;
 for(const {pos,term,j} of spans){
  if(pos<p)throw Error('Evidence mismatch '+i);
  html+=escape(text.slice(p,pos))+mark(term,j);
  p=pos+term.length;
 }
 const start=text.lastIndexOf('. ',spans[0].pos),end=text.indexOf('. ',p);
 return {at,full:html+escape(text.slice(p)),short:html.slice(start===-1?0:start+2)+escape(text.slice(p,end===-1?undefined:end+1))};
}
const dialog=document.querySelector('#explanation-dialog');
dialog.id='term-detail';
const drawer=document.createElement('dialog');
drawer.id='term-source';
drawer.setAttribute('aria-label','Bài đọc · Butterflies in Britain');
document.body.append(drawer);
for(const el of [dialog,drawer]){
 el.addEventListener('click',e=>{
  const r=el.getBoundingClientRect();
  if(e.target.closest('[data-close]')||e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)el.close();
 });
}
const closeButton='<button data-close aria-label="Đóng">×</button>';
function showSource({at,full}){
 drawer.innerHTML=' <header><h2>Bài đọc · Butterflies in Britain</h2>'+closeButton+'</header><div lang="en">'+passage.map((p,j)=>j===at?'<p class="anchor">'+full+'</p>':'<p>'+escape(p)+'</p>').join('')+'</div>';
 drawer.showModal();
 const target=drawer.querySelector('.anchor');
 drawer.scrollTop=target.offsetTop-drawer.querySelector('header').offsetHeight-18;
}
// Term Test 1 · Reading. Dialog, answer strip, comparison, analysis, passage sheet.
function openDetail(n){
 const i=n-1,[chunks,pattern,,,needs,quotes,why]=examples[i],source=evidence(i),ok=rows[i].state==='correct';
 dialog.innerHTML=`<header><h2 id="explanation-dialog-title">Câu ${n} · True / False / Not Given</h2>${closeButton}</header>
 <div class="term-body">
 <div class="verdict"><span>Đáp án đúng <strong>${KEY[n][0]}</strong></span><span>Bài làm <strong>${answers[n]}</strong></span><span class="${ok?'right':'wrong'}">${ok?'✓ Đúng':'× Sai'}</span></div>
 <h3>Đối chiếu đề và bài đọc</h3>
 <p class="legend">Cùng màu và số chỉ các ý tương ứng.</p>
 <div class="compare"><section><h4>Nội dung đề bài</h4><p lang="en">${chunks.map((c,j)=>pattern[j]==='N'?escape(c):mark(c,j)).join(' ')}</p></section>
 <section><h4>Dẫn chứng trong bài đọc</h4><p lang="en">${source.short}</p><button data-source>Xem trong bài đọc</button></section></div>
 <div class="explain"><h3>Giải thích chi tiết</h3><p>${escape(why)}</p>
 ${needs.map((q,j)=>`<p><strong>${j+1}. ${escape(q)} · ${labels[pattern[j]]}</strong><br>${escape(quotes[j])}</p>`).join('')}</div></div>
 <footer><span>Câu ${n}/${total()}</span><div><button data-prev ${i?'':'disabled'}>← Câu trước</button><button data-next ${n===total()?'disabled':''}>Câu sau →</button></div></footer>`;
 dialog.querySelector('[data-source]').onclick=()=>showSource(source);
 dialog.querySelector('[data-prev]').onclick=()=>openDetail(n-1);
 dialog.querySelector('[data-next]').onclick=()=>openDetail(n+1);
 if(!dialog.open)dialog.showModal();
 dialog.querySelector('[data-close]').focus({preventScroll:true});
}
mount();
