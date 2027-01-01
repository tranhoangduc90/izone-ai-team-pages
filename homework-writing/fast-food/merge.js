'use strict'
function recoveryParts(key){
 const parts=key.split('/')
 const [group,id]=parts
 if(parts.length!==2 || !['v','p','marks'].includes(group) || !id || Object.hasOwn(Object.prototype,id))throw new Error('Invalid recovery key')
 return parts
}
function recoveryKey(group,id){
 const key=group+'/'+id
 recoveryParts(key)
 return key
}
function combine(remote,local,keys){
 const out=structuredClone(remote)
 for(const key of keys){
  if(key==='layout'){
   for(const name of ['groups','v','p','marks','selected','seen','imports','removed'])out[name]=structuredClone(local[name])
  }else{
   const [group,id]=recoveryParts(key)
   if(Object.hasOwn(local[group],id))out[group][id]=structuredClone(local[group][id])
   else delete out[group][id]
  }
 }
 return out
}
function fieldShift(top,bottom,start,height){
 const upper=start+16,lower=start+height-24
 if(top<upper)return top-upper
 if(bottom>lower)return Math.min(bottom-lower,top-upper)
 return 0
}
if(typeof module!=='undefined')module.exports=Object.assign(combine,{recoveryParts,recoveryKey,fieldShift})

'use strict'
function draftNotice(unsafe,waiting,local){
 if(unsafe)return ['Chưa lưu được. Giữ trang này mở và thử lại.','Thử lại']
 if(waiting)return ['Chưa xác nhận được lần gửi. Không gửi lại.','Kiểm tra trạng thái']
 if(local)return ['Chỉ lưu trên trình duyệt này. Kết nối lại để đồng bộ.','Thử lại']
 return null
}
function mayConfirm(seq,current,pendingLocal){
 return seq===current&&!pendingLocal
}


function qaNotice(mode){
 if(mode==='google')return 'Xem trạng thái cập nhật Google Docs ở phần Kết quả chung.'
 if(mode==='simulation')return 'Chỉ nhập dữ liệu giả · Chấm và tiến độ Docs đều được mô phỏng.'
 return 'Chỉ nhập dữ liệu giả. Chưa xác định được chế độ cập nhật Google Docs.'
}
function canFinishSave(acknowledged,pending,sameRecord,latest,conflict,unwritten,frozen,revoked){
 return acknowledged && pending===0 && sameRecord && latest && !conflict && !unwritten && !frozen && !revoked
}
