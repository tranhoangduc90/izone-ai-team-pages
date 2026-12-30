// Nhận thao tác UI; gửi đúng API riêng và token trong header, không đặt trong URL.
// Retry một lần cùng requestId khi mất ACK. HTTP lỗi giữ mã để UI bảo toàn nháp.
import {bodyIndexOf} from '../shared/workflow.mjs?v=20261109-l15-discussion1';
export function createClient(base,fetcher=fetch){
 let token='';
 async function call(path,method='GET',body,etag){
  const b=bodyIndexOf(body?.field||body?.section);if(b!==null)body={...body,bodyIndex:b};
  const options={method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error'};
  let response,value;
  for(let attempt=0;attempt<2;attempt++){
   try{
    // Retry a failed conditional request without the header, including after an API rollback.
    const headers=etag&&attempt===0?{...options.headers,'If-None-Match':etag}:options.headers;
    response=await fetcher(base+path,{...options,headers,signal:AbortSignal.timeout(15000)});
    if(response.status===304)return {notModified:true};
    value=await response.json();break;
   }
   catch(error){
    // The depth chooser reads the saved state before offering a retry.
    if(attempt===1||/^body[12]_depth$/.test(body?.section)||body?.action==='useTwo')throw error;
   }
  }
  if(value==null)throw Object.assign(new Error('TECHNICAL_FAILURE'),{status:response.status});
  if(response.status===409&&path.endsWith('/continue-writing')&&value.code==='LESSON13_OUTLINE_NOT_CONFIRMED'){
   throw Object.assign(new Error(value.code),{status:409,outlineRejected:true,outlineLimit:value.details});
  }
  if(!response.ok||value.ok!==true)throw Object.assign(new Error(value.error||'TECHNICAL_FAILURE'),{status:response.status});
  const responseTag=response.headers?.get('ETag');
  return responseTag?{...value,etag:responseTag}:value;
 }
 return {setToken:value=>{token=value;},lesson:activity=>call('/lessons/'+encodeURIComponent(activity)),roster:(activity='lesson5')=>call('/roster?activity='+encodeURIComponent(activity)),open:body=>call('/sessions','POST',body),read:(ref,etag)=>call('/sessions/'+ref,'GET',undefined,etag),save:(ref,body)=>call('/sessions/'+ref+'/responses','PUT',body),check:(ref,body)=>call('/sessions/'+ref+'/checks','POST',body),attest:(ref,body)=>call('/sessions/'+ref+'/attest','POST',body),edit:(ref,body)=>call('/sessions/'+ref+'/edit','POST',body),thread:(ref,body)=>call('/sessions/'+ref+'/threads','POST',body),idea2:(ref,bodyIndex)=>call('/sessions/'+ref+'/idea2','POST',{bodyIndex}),handoff:(ref,body)=>call('/sessions/'+encodeURIComponent(ref)+'/continue-writing','POST',body),vocabulary:(ref,n,bodyIndex)=>call('/sessions/'+ref+'/vocabulary/'+n+'/retry','POST',{bodyIndex}),
  lesson5HandoutOffer:()=>call('/lesson5-handout-offer','GET'),
  transferLesson5Handout:(ref,body)=>call('/sessions/'+encodeURIComponent(ref)+'/lesson5-handout-transfer','POST',body),
   fashionTarget:()=>call('/fashion-target','GET'),
  fashionHandoutOffer:()=>call('/fashion-handout-offer','GET'),
  transferFashion:(ref,body)=>call('/sessions/'+encodeURIComponent(ref)+'/lesson9-transfer','POST',body),
  transferFashionHandout:(ref,body)=>call('/sessions/'+encodeURIComponent(ref)+'/lesson9-handout-transfer','POST',body),
  lesson7HandoutOffer:()=>call('/lesson7-handout-offer').then(result=>result.offer),
  transferLesson7:(ref,body)=>call('/sessions/'+encodeURIComponent(ref)+'/lesson7-transfer','POST',body).then(result=>result.transfer),
  docsProgress:()=>call('/docs-progress').then(result=>result.docs),
  practice:ref=>call('/sessions/'+ref+'/practice').then(result=>result.practice),
  savePractice:(ref,body)=>call('/sessions/'+ref+'/practice','POST',body).then(result=>result.practice)};
}
