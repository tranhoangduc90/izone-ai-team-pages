// The iframe contains the same two writing panes and style sheets as Term Test 1 K67.
// Homework keeps the credentials and only exposes operations for this particular attempt.
export async function openExam({root,name,subject=false,resume,active,request,finish}){
  const frame=document.createElement('iframe');
  frame.title=subject?'Subject Choices · Lượt 1':'Writing thực chiến 02 · Lượt 1';
  frame.setAttribute('style','position:fixed;inset:0;z-index:1000;width:100%;height:100dvh;border:0;background:white');
  frame.src=new URL('./index.html?v=subject-1',import.meta.url);
  const ready=new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Màn thi tải lâu. Hãy thử mở lại.')),18000);
    frame.onload=()=>{clearTimeout(timeout);resolve(frame.contentWindow);};
    frame.onerror=()=>{clearTimeout(timeout);reject(Error('Chưa tải được màn thi.'));};
  });
  root.append(frame);
  try{
    const view=await ready;
    if(!active()||!frame.isConnected){frame.remove();return;}
    if(typeof view.openWritingTask!=='function')throw Error('Chưa tải đủ màn thi. Em thử lại.');
    view.openWritingTask({name,subject,resume,request,finish:async()=>{
      if(!active())return;
      try{await finish();}
      catch{
        const url=new URL(location.href);
        url.searchParams.set('q51View','result');
        root.innerHTML='<section class="card"><h1>Đã nhận bài lượt 1</h1><p>Em còn lượt 2 bắt buộc. Đang chờ kết quả chấm lượt 1.</p><a class="primary">Xem kết quả và làm tiếp</a></section>';
        root.querySelector('a').href=url.href;
      }
    }});
  }catch(error){frame.remove();throw error;}
}
