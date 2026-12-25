const embedded=new URLSearchParams(location.search).get('embedded')==='traffic';
if(embedded){
  const bridge=window.frameElement?.trafficBridge;
  if(!bridge?.isCurrent()){
    document.getElementById('lesson-loading').textContent='Em hãy mở bài từ nút Writing trong Docs cá nhân.';
  }else{
    document.body.dataset.trafficEmbedded='true';
    globalThis.handout67WritingHandoff=bridge;
    // This iframe is as tall as the entire worksheet. Center modal dialogs
    // in the part of the worksheet actually visible to the parent page.
    const host=window.parent,frame=window.frameElement;
    const track=()=>{
      const box=frame.getBoundingClientRect(),screen=host.visualViewport;
      const top=screen?.offsetTop||0,bottom=top+(screen?.height||host.innerHeight);
      const visibleStart=Math.max(0,top-box.top);
      const visibleEnd=Math.min(box.height,bottom-box.top);
      if(visibleEnd<=visibleStart)return;
      const style=document.documentElement.style;
      style.setProperty('--traffic-inset-top',visibleStart+'px');
      style.setProperty('--traffic-inset-bottom',Math.max(0,box.height-visibleEnd)+'px');
      style.setProperty('--traffic-visible-height',(visibleEnd-visibleStart)+'px');
    };
    const targets=[host,host.visualViewport,window].filter(Boolean);
    function bind(add){
      for(const target of targets)for(const type of ['scroll','resize'])
        target[add?'addEventListener':'removeEventListener'](type,track,{passive:true});
    }
    bind(true);track();
    window.addEventListener('pagehide',()=>bind(false));
    window.addEventListener('pageshow',()=>{bind(true);track();});
    await import('../shared/loader.mjs?position=2&young=13&v=20261211-traffic&ideas=20261215-ideas');
  }
}else{
  await import('../shared/loader.mjs?young=13&v=20261102-l13-v1&startup=20261026-v2&check=20261101-v1&poll=20261104-v1&ideas=20261215-ideas');
}
