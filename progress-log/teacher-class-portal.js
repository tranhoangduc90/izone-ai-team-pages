const node=(tag,text='',className='')=>{const e=document.createElement(tag);e.textContent=text;e.className=className;return e;};
const normalize=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLocaleLowerCase('vi');

// Chỉ dựng danh sách đã được máy chủ cấp quyền; trạng thái lớp không suy từ số phiếu hoặc mapping.
export function renderTeacherClassPortal(root,{classes,assignments,onOpen,pending=false}) {
  root.replaceChildren();
  root.append(node('h1','Quản lý lớp'));
  const tools=node('div','','thuy-class-list-tools'),filters=node('nav');filters.setAttribute('aria-label','Nhóm lớp');
  const input=node('input');input.type='search';input.placeholder='Tìm lớp';input.setAttribute('aria-label','Tìm lớp');
  const list=node('div','','thuy-class-grid'),status=node('p','','muted');status.setAttribute('role','status');
  const ongoing=classes.filter(c=>c.class_status==='on_going'),completed=classes.filter(c=>c.class_status==='completed');
  let group=ongoing.length?'on_going':'all';
  let touched=false;
  const cardsByClass=new Map();
  const refresh=()=>{
    pending=false;
    for(const button of filters.children){
      const kind=button.dataset.group;
      if(kind==='all')continue;
      const count=classes.filter(row=>row.class_status===kind).length;
      button.textContent=(kind==='on_going'?'Đang học':'Lịch sử')+' ('+count+')';
      if(kind==='on_going'&&!touched&&!root.contains(document.activeElement)&&!input.value)group=count?'on_going':'all';
    }
    // Late status data can bring classes into the current filter, including a typed search.
    paint();
  };
  const groups=[['on_going','Đang học',ongoing.length],['completed','Lịch sử',completed.length],['all','Tất cả',classes.length]];
  function paint(){
    for(const button of filters.children)button.setAttribute('aria-pressed',String(button.dataset.group===group));
    const visible=classes.filter(c=>(group==='all'||c.class_status===group)&&normalize(c.class_name).includes(normalize(input.value)));
    const cards=visible.map(c=>{
      const found=cardsByClass.get(c.class_id);
      if(found){found.updateLabel();return found;}
      const card=node('button','','thuy-class-card');card.type='button';
      const label=node('span','','muted');
      card.updateLabel=()=>{
        const status={on_going:'Đang học',completed:'Đã kết thúc',pending:'Chưa bắt đầu',cancelled:'Đã hủy'}[c.class_status]||'Chưa có trạng thái lớp';
        const text=status+(pending?' · Chưa xác minh lại':'')+(c.can_manage===false?' · Chỉ đọc':'');
        if(label.textContent!==text)label.textContent=text;
      };
      card.updateLabel();
      card.append(node('b',c.class_name),label);
      const forms=assignments.filter(a=>String(a.class_id)===String(c.class_id));
      card.append(node('small',forms.length?forms.length+' phiếu · Mở lớp →':'Chưa giao bài · Mở lớp →'));
      cardsByClass.set(c.class_id,card);
      card.addEventListener('click',()=>onOpen(String(c.class_id)));return card;
    });
    const next=new Set(cards);
    for(const card of Array.from(list.children))if(!next.has(card))card.remove();
    for(const [index,card] of cards.entries()){
      if(list.children[index]!==card)list.insertBefore(card,list.children[index]||null);
    }
    status.textContent=visible.length?`Đang hiển thị ${visible.length}/${classes.length} lớp được cấp quyền.`:
      classes.length?'Không có lớp phù hợp bộ lọc.':'Tài khoản chưa được cấp lớp nào.';
  }
  for(const [value,label,count]of groups){const button=node('button',`${label} (${count})`,'button');button.type='button';button.dataset.group=value;button.addEventListener('click',()=>{touched=true;group=value;paint();});filters.append(button);}
  input.addEventListener('input',()=>{touched=true;paint();});tools.append(filters,input);root.append(tools,list,status);paint();
  return refresh;
}
