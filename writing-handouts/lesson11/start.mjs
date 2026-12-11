const embedded=new URLSearchParams(location.search).get('embedded')==='traffic';
if(embedded){
  const bridge=window.frameElement?.trafficBridge;
  if(!bridge?.isCurrent()){
    document.getElementById('lesson-loading').textContent='Em hãy mở bài từ nút Writing trong Docs cá nhân.';
  }else{
    document.body.dataset.trafficEmbedded='true';
    globalThis.handout67WritingHandoff=bridge;
    await import('../shared/loader.mjs?v=20261211-traffic');
  }
}else{
  await import('../shared/loader.mjs?v=20261102-l13-v1&startup=20261026-v2&check=20261101-v1&poll=20261104-v1');
}
