const labels={new:'Chưa bắt đầu',draft:'Đang làm',sent:'Đã nộp',returned:'Đã trả'}

function element(tag,text){
  const node=document.createElement(tag)
  if(text!=null)node.textContent=text
  return node
}

function localLink(value){
  if(typeof value!=='string'||!value.trim())return
  try{
    const url=new URL(value,location.href)
    if(url.origin===location.origin&&['http:','https:'].includes(url.protocol)&&!url.username&&!url.password)return url.href
  }catch{/* A missing destination must not prevent opening other lessons. */}
}

function lessonLink(row){
  if(row.kind==='handout'||row.kind==='intro'||![1,2].includes(Number(row.lesson)))return localLink(row.url)
  if(!row.ref)return
  const url=new URL(location.href)
  url.searchParams.set('fastFood',row.ref)
  return url.href
}

function lessonName(row){
  if(row.kind==='handout')return 'Handout · '+row.title
  return row.lesson?'Lesson '+row.lesson+' · '+row.title:row.title
}

function entry(row,href,trial){
  const line=element('p')
  const name=lessonName(row)
  const detail=[row.group,row.trial?'':row.display,row.trial?'':row.studentHint,
    row.label||(row.run!=null?'Lượt '+row.run:''),trial?'':labels[row.status]].filter(Boolean).join(' · ')
  if(href){
    const a=element('a',trial?'Làm thử · '+name:name)
    a.href=href
    a.rel='noreferrer'
    if(detail)a.setAttribute('aria-label',a.textContent+' · '+detail)
    line.append(a)
  }else{
    line.append(element('strong',name),' · Chưa có liên kết mở bài')
  }
  if(detail)line.append(' · '+detail)
  return line
}

export async function list(api,root,current,otherCount){
  const rows=await api('/fast-food/list',{})
  if(!current()||!rows.length)return
  const section=element('section')
  section.className='card'
  section.style.overflowWrap='anywhere'
  section.append(element('h2','Fast Food · Homework Writing'))
  const lessons=rows.filter(row=>!row.trial)
  const trials=new Map()
  for(const row of rows){
    const href=localLink(row.trialUrl)
    if(href&&!trials.has(href))trials.set(href,row)
  }
  if(lessons.length){
    const summary=element('p')
    summary.setAttribute('role','status')
    const counts=Object.entries(labels).map(([key,label])=>[label,lessons.filter(row=>row.status===key).length])
    summary.textContent=[lessons.length+' bài',...counts.filter(([,n])=>n).map(([label,n])=>label+' '+n)].join(' · ')
    section.append(summary)
    for(const row of lessons)section.append(entry(row,lessonLink(row),false))
  }
  if(trials.size){
    section.append(element('h3','GV làm thử'),element('p','Bản thử lưu riêng. Các ý minh họa dùng để luyện tập và không ghi vào bài của học viên.'))
    for(const [href,row] of trials)section.append(entry(row,href,true))
  }else if(!lessons.length){
    section.append(element('p','Chưa có liên kết làm thử. Hãy làm mới danh sách.'))
  }
  document.title='Homework Writing · Fast Food'
  const heading=root.querySelector('.page-heading')
  if(!otherCount){
    const button=heading?.querySelector('button')
    if(button)section.append(button)
    for(const node of root.querySelectorAll('.page-heading,.teacher-controls,.queue-summary,#teacher-queue,.student-home-controls,.student-lessons'))node.remove()
  }else{
    const label=heading?.querySelector('h1')
    if(label)label.textContent='Các bài khác'
  }
  root.prepend(section)
}

// The lesson replaces its own header when the learner changes steps.
export function mountTrial(item,current){
  const root=document.getElementById('root')
  const context=window.fastFood
  if(!root||!current()||!context)return
  const trial=item.trial===true
  const target=trial&&localLink(item.returnUrl)
  const destination=target||localLink(context.back)
  const active=()=>current()&&window.fastFood===context&&root.isConnected
  let leaving=false
  function update(){
    if(!active()){observer.disconnect();return}
    const link=root.querySelector('header .choices a[href="./"]')
    if(!link)return
    const button=element('button',target?'← Quay lại bài học viên':'← Danh sách bài')
    button.type='button'
    button.className='link'
    const notice=element('span')
    notice.setAttribute('role','status')
    notice.dataset.catalogNotice=''
    notice.hidden=true
    button.disabled=!destination||leaving
    button.onclick=async()=>{
      if(!active()||leaving||!destination)return
      leaving=true
      button.disabled=true
      notice.hidden=true
      try{
        if(await context.beforeLeave()===true&&active()){
          location.assign(destination)
          return
        }
      }catch{/* Keep the current draft visible and let the user retry. */}
      leaving=false
      if(!active())return
      const retry=root.querySelector('[data-catalog-back]')
      const message=root.querySelector('[data-catalog-notice]')
      if(retry)retry.disabled=false
      if(message){
        message.textContent='Chưa thể rời bài. Hãy kiểm tra trạng thái lưu rồi thử lại.'
        message.hidden=false
      }
    }
    button.dataset.catalogBack=''
    link.replaceWith(button,notice)
    if(trial){
      const info=element('details')
      info.append(element('summary','Nguồn ý minh họa'),element('p',item.sourceLabel||'Các ý minh họa thuộc bản làm thử của GV. Bài làm của học viên được giữ riêng.'))
      root.querySelector('.strip')?.append(info)
    }
  }
  const observer=new MutationObserver(update)
  observer.observe(root,{childList:true})
  window.addEventListener('pagehide',()=>observer.disconnect(),{once:true})
  update()
}
