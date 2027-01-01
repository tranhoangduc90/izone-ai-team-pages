(function(){
 const raw=typeof module!=='undefined'?require('./selective.js'):window.Selective
 const names={vi:'Diễn đạt đề bằng tiếng Việt',q:'Yêu cầu đề',focus:'Trọng tâm bàn luận',why:'Vấn đề sức khỏe',how:'Mức độ',premise:'Tiền đề',it:'Đối tượng của lệnh cấm',opinion:'Quan điểm',selected:'Ý đã chọn',only:'Tính duy nhất',solution:'Giải pháp'}
 const keyword=['fast food','health issues','only','ban','completely','solution','Lạc trọng tâm']
 const parts=['With an increasing number of people eating','fast food,','which if eaten too regularly can cause','health issues,','some people think that','the only solution is to','ban it','completely.','To what extent do you agree?']
 function label(k,s){
  if(names[k])return names[k]
  if(/^reason\d$/.test(k))return 'Giải thích · Phương án '+(+k.at(-1)+1)
  if(/^stance\d$/.test(k))return 'Quan điểm · Phương án '+(+k.at(-1)+1)
  for(const [i,g] of s.groups.c.entries()){
   if(g.nodes.includes(k))return 'Kịch bản '+(i+1)+' · Mắt xích '+(g.nodes.indexOf(k)+1)
   if(k.startsWith('against'+g.id))return 'Phản biện · Kịch bản '+(i+1)+' · '+(s.v[k.slice(7+g.id.length)]||'Kết quả cuối')
  }
  if(k.startsWith('edit'))return 'Ý đã chỉnh sửa'
  if(k.startsWith('place'))return 'Vị trí phát triển ý'
  if(k.endsWith('harm'))return 'Tác hại'
  if(s.groups.t.some(g=>g.id===k))return 'Đối tượng chịu ảnh hưởng'
  if(s.groups.a.some(g=>g.id===k))return 'Giải pháp thay thế'
  if(s.groups.a.some(g=>g.nodes.includes(k)))return 'Giải thích giải pháp'
  return 'Nội dung bài làm'
 }
 function list(d,s,L){
  const complete=x=>({...x,groups:{c:[],a:[],t:[],...x.groups}})
  d=complete(d);s=complete(s)
  const missing=new Set()
  for(const kind of ['c','a','t'])for(const g of s.groups[kind]){
   const now=d.groups[kind].find(t=>t.id===g.id)
   if(!now){missing.add(g.id);missing.add(g.id+'harm');missing.add('against'+g.id+'end')}
   for(const n of g.nodes||[])if(!now?.nodes.includes(n)){missing.add(n);missing.add('against'+g.id+n)}
  }
  const format=(x,f,k)=>{
   if(f==='selected')return x.selected.map(id=>x.v['edit'+id]||x.v[id]||x.v[x.groups.c.find(g=>g.id===id)?.nodes[0]]||'Ý đã chọn').join(' · ')
   const v=x[f]?.[k]
   if(f==='p')return (v||[]).map(i=>parts[i]).join(' ')
   if(f==='marks')return Object.entries(v||{}).map(([id,tags])=>'Từ '+(+id+1)+' · '+tags.map(i=>keyword[i]).join(', ')).join(' / ')
   return v==null?'':String(v)
  }
  return raw.list(d,s,L).filter(x=>!x.key.startsWith('v.')||!missing.has(x.key.slice(2))).map(x=>{
   const [f,k,id,,n]=x.key.split('.')
   if(f!=='groups')return {...x,label:f==='marks'?'Đánh dấu · Phương án '+(+k+1):label(k,s),before:format(d,f,k),after:format(s,f,k)}
   const g=s.groups[k].find(t=>t.id===id)
   if(!n)return {...x,label:({a:'Giải pháp',c:'Kịch bản',t:'Đối tượng và tác hại'})[k],after:[s.v[id],...(g.nodes||[]).map(t=>s.v[t]),s.v[id+'harm']].filter(Boolean).join(' → ')}
   const now=d.groups[k].find(t=>t.id===id)
   return {...x,label:'Thêm lại mắt xích',after:s.v[n]||'Mắt xích trống',positions:x.positions.map((p,i)=>({...p,label:i?'Sau “'+(d.v[now.nodes[i-1]]||'ý '+i)+'”':'Đầu chuỗi'}))}
  })
 }
 const api={list,apply:raw.apply}
 if(typeof module!=='undefined')module.exports=api
 else window.Fields=api
})()
