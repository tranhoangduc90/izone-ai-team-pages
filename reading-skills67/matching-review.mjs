// Bên ngoài trang học. Nội dung người học chỉ được hiển thị dưới dạng văn bản.
export async function showReview(root,request){
 const d=root.ownerDocument;
 const el=(tag,text='',style='')=>{
  const e=d.createElement(tag);e.textContent=text;e.style.cssText=style;return e;
 };
 const host=el('section','','color:#142850;background:white;border:1px solid #cddbf1;border-radius:12px;padding:16px;margin:14px 0;overflow-wrap:anywhere;text-align:left');
 const status=el('p','','margin:8px 0;font-size:16px');status.setAttribute('role','status');status.tabIndex=-1;
 const names={correct:'Đạt',partial:'Đúng một phần',incorrect:'Chưa đạt'};
 const field='font:inherit;font-size:16px;max-width:100%;min-height:44px;border:1px solid #7993b5;border-radius:7px;padding:8px;background:white;color:#142850;';
 const button=(text,fn)=>{const b=el('button',text,field+'cursor:pointer');b.type='button';b.onclick=fn;return b};
 function draw(items,msg=''){
  const list=items.filter(x=>!x.kind),past=items.filter(x=>x.kind);
  host.replaceChildren(el('h2','Phân xử bản nén','font-size:20px;margin:0'),status);
  status.textContent=msg||('Còn '+list.length+' ô chờ kiểm. Điểm nối và bài viết của học viên được giữ nguyên.');
  const label=x=>'Bài '+x.run+' · '+(x.key.includes('speech')?'Lời ở đoạn '+x.key.at(-1):'Câu '+x.key.split('.q').at(-1))+' · Lượt '+x.round+(x.retry?' · Kiểm lại '+x.retry:'')+(x.group==='submit'?' · Khi nộp':'');
  for(const [i,x] of list.entries()){
   const row=el('details','','border-top:1px solid #d9e2ef;padding:12px 0');row.open=i===0;
   const summary=el('summary',label(x),'font-weight:650;cursor:pointer;padding:7px 0;');
   row.append(summary,el('p',x.original),el('strong','Bản nén của học viên'),el('p',x.value,'padding:12px;background:#eef4fc;white-space:pre-wrap'),el('strong','Các ý cần đối chiếu'));
   const ideas=el('ul');for(const item of x.criteria)ideas.append(el('li',item));row.append(ideas);
   const form=el('form','','display:grid;gap:10px;max-width:100%');
   const select=el('select','',field),note=el('textarea','',field+'width:100%;resize:vertical;min-height:76px;box-sizing:border-box');
   select.required=true;select.setAttribute('aria-label','Kết luận cho '+label(x));
   note.required=true;note.minLength=3;note.maxLength=240;note.setAttribute('aria-label','Nhận xét cho học viên');
   note.placeholder='Viết nhận xét ngắn cho học viên. Không viết hộ đáp án.';
   for(const [value,title] of Object.entries({'':'Chọn kết luận',...names})){const option=el('option',title);option.value=value;select.append(option)}
   const save=el('button','Lưu kết luận',field+'background:#142850;color:white;cursor:pointer;justify-self:start');
   const result=el('span');result.setAttribute('role','status');
   form.append(select,note,el('small','Sau khi lưu, kết luận này sẽ được khóa.'),save,result);
   let ticket;
   form.onsubmit=async e=>{
    e.preventDefault();if(save.disabled)return;
    if(note.value.trim().length<3){note.focus();result.textContent='Nhập ít nhất 3 ký tự.';return}
    ticket??={request:crypto.randomUUID(),key:x.key,check:x.check,token:x.token,kind:select.value,note:note.value.trim()};
    save.disabled=note.disabled=select.disabled=true;result.textContent='Đang lưu…';
    try{
     const reply=await request(ticket);
     if(!reply.items.some(r=>r.check===x.check&&r.key===x.key&&r.kind===ticket.kind&&r.note===ticket.note))throw Error();
     draw(reply.items,'Đã lưu '+label(x)+'. Còn '+reply.items.filter(z=>!z.kind).length+' ô chờ. Tải lại để cập nhật lịch sử bên dưới.');
     status.focus();
    }catch(err){
     result.textContent=err.status===409?'Ô đã thay đổi. Tải lại để xem kết luận mới.':err.status===403?'Bạn không còn quyền phân xử.':'Chưa xác nhận được kết quả. Kiểm tra kết nối rồi thử lại.';
     if(![403,409].includes(err.status)){save.disabled=false;save.textContent='Kiểm tra và lưu lại'}
    }
   };
   row.append(form);host.append(row);
  }
  if(past.length){
   const log=el('details');log.append(el('summary','Đã phân xử ('+past.length+')','cursor:pointer;font-weight:600;padding:8px 0'));
   for(const x of past)log.append(el('strong',label(x)+' · '+names[x.kind]),el('p',x.value),el('p',x.note));
   host.append(log);
  }
  host.append(button('Cập nhật lịch sử',()=>d.defaultView.location.reload()));
 }
 try{const reply=await request();if(!reply.items?.length)return;draw(reply.items)}
 catch(e){if([401,403,404].includes(e.status))return;host.append(el('p','Chưa tải được bản nén cần kiểm.'),button('Tải lại',()=>d.defaultView.location.reload()))}
 const heading=root.querySelector('.syncHead small,.keyTitle');
 if(heading)heading.textContent=heading.textContent.replace('Chỉ xem','Bài làm chỉ đọc · Được phân xử bản nén');
 const anchor=root.querySelector('h1,.keyTitle');if(anchor)anchor.after(host);else root.prepend(host);
}
