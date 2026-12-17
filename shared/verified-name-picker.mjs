// Unverified links must never load a roster. Only the server may supply the verified profile.
export function nameFields(mount) {
  const fields=document.createElement('div');
  fields.style.cssText='display:grid;gap:14px;margin:16px 0;min-width:0';
  function field(title,hint) {
    const label=document.createElement('label');
    label.textContent=title;
    label.style.cssText='display:grid;gap:6px;min-width:0';
    const select=document.createElement('select');
    select.disabled=true;
    select.style.cssText='width:100%;min-width:0;min-height:44px;font:inherit;padding:8px;color:inherit;opacity:1';
    select.add(new Option(hint,''));
    label.append(select);
    fields.append(label);
    return select;
  }
  const group=field('Lớp','Chọn lớp của bạn');
  const student=field('Học viên','Chọn tên của bạn');
  mount.prepend(fields);
  return (name,className)=>{
    if(!name||!className)throw Error('Chưa xác nhận được tên và lớp. Hãy thử lại.');
    group.replaceChildren(new Option(className,'verified'));
    student.replaceChildren(new Option(name,'verified'));
  };
}

export function startNamePicker(mount,host,status,action,prepare) {
  mount.replaceChildren(host,status,action);
  const display=nameFields(mount);
  host.hidden=true;
  status.textContent='Để bảo vệ thông tin lớp, hãy xác minh tài khoản được giao bài rồi kiểm tra tên của bạn.';
  action.textContent='Xác minh để hiện tên';
  action.onclick=prepare;
  return (name,className)=>{
    display(name,className);
    status.textContent='Kiểm tra đúng lớp và tên của bạn trước khi vào bài.';
  };
}
