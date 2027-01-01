const endpoint='/fast-food/'
const link=ref=>{
  const url=new URL(location.href)
  url.searchParams.set('fastFood',ref)
  return url.href
}
export {list} from './catalog.js?v=20270101ff1'
import {mountTrial} from './catalog.js?v=20270101ff1'
export async function open(api,ref,current){
  const item=await api(endpoint+'open',{ref})
  if(!current())return
  const back=new URL(location.href)
  back.searchParams.delete('fastFood')
  if(back.searchParams.has('documentId'))back.searchParams.set('view','assignments')
  const logout=document.getElementById('logout')
  window.fastFood={...item,targets:async()=>{
    if(!current())throw Object.assign(Error('Phiên đã đổi.'),{status:403})
    const rows=await api('/chain',{op:'targets',ref})
    if(!current())throw Object.assign(Error('Phiên đã đổi.'),{status:403})
    return rows
  },back:back.href,logout:async()=>{
    await logout.onclick()
    if(!current())location.replace(location.href)
    else throw Error('logout')
  },request:async q=>{
    if(!current())return new Response(null,{status:403})
    try{
      const result=await api(endpoint+'action',{ref,q})
      if(!current())return new Response(null,{status:403})
      return new Response(JSON.stringify(result))
    }catch(e){return new Response(JSON.stringify({error:e.message,code:e.code}),{status:e.stale||!current()?403:e.status||503})}
  }}
  document.title=item.title+' · Homework Writing'
  document.querySelectorAll('link[rel=stylesheet]').forEach(node=>node.disabled=true)
  document.body.className=''
  document.body.innerHTML='<div id="root" role="main">Đang mở bài…</div><dialog id="modal"></dialog><div id="toast" role="status"></div><div hidden><div id="account"></div><main id="app"></main><div id="notice"></div></div>'
  for(const name of ['style','recovery']){
    const css=document.createElement('link')
    css.rel='stylesheet'
    css.href=new URL(name+'.css?v=20270101ff1',import.meta.url)
    document.head.append(css)
  }
  for(const name of ['rules','compare','merge','selective','present','recovery-ui','entry','app']){
    if(!current())return
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script')
      script.src=new URL(name+'.js?v=20270101ff1',import.meta.url)
      script.onload=resolve
      script.onerror=reject
      document.head.append(script)
    }).catch(()=>{document.getElementById('root').textContent='Chưa tải được bài. Hãy tải lại trang.';throw Error('load')})
  }
  mountTrial(item,current)
}
