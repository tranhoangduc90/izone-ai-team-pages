/* Layout only: keep the original React nodes, event delegation, editors and save payload. */
(async function () {
  // This release serves one public Homework review.
  const base = new URL('./', document.currentScript.src);
  try {
    const style = document.createElement('link');
    style.rel = 'stylesheet'; style.href = new URL('layout.css', base).href;
    await new Promise((resolve, reject) => {style.onload=resolve;style.onerror=reject;document.head.append(style);});
    if (document.readyState === 'loading') await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, {once:true}));
    const root = document.getElementById('root');
    if (!root) return;
    const mark = (node, name, value='') => {if (node && node.getAttribute(name)!==value) node.setAttribute(name,value);};
    let ring=document.querySelector('body > .iz-writing-focus-ring');
    if(!ring){ring=document.createElement('div');ring.className='iz-writing-focus-ring';ring.setAttribute('aria-hidden','true');ring.hidden=true;document.body.append(ring);}
    // Viền nằm ngoài vùng cuộn/React: chỉ đọc focus và hình học, không chạm nội dung hoặc con trỏ.
    const syncFocus = () => {
      const editor=document.activeElement?.closest('.tiptap[contenteditable="true"]');
      let frame=editor&&root.contains(editor)?editor.closest('[data-writing-column]'):null;
      let kind=frame?'column':'',header=null;
      if(editor&&root.contains(editor)&&!frame){frame=editor.closest('[data-writing-comments]')?.querySelector(':scope > ul');if(frame)kind='comments';}
      if(editor&&root.contains(editor)&&!frame){
        frame=editor.closest('[data-writing-cell]');
        if(frame){const grid=frame.closest('[data-writing-trcc-grid]');const index=[...grid.children].indexOf(frame)-2;header=grid.children[index];kind='trcc';}
      }
      root.querySelectorAll('[data-writing-focus-surface]').forEach(node=>{if(node!==frame)node.removeAttribute('data-writing-focus-surface');});
      root.querySelectorAll('[data-writing-focus-header]').forEach(node=>{if(node!==header)node.removeAttribute('data-writing-focus-header');});
      if(!frame){ring.hidden=true;return;}
      mark(frame,'data-writing-focus-surface',kind);mark(header,'data-writing-focus-header');
      const bodyRect=frame.getBoundingClientRect(),headRect=header?.getBoundingClientRect()||bodyRect;
      const left=Math.min(bodyRect.left,headRect.left),top=Math.min(bodyRect.top,headRect.top);
      const width=Math.max(bodyRect.right,headRect.right)-left,height=Math.max(bodyRect.bottom,headRect.bottom)-top;
      if(width<=0||height<=0){ring.hidden=true;return;}
      for(const [key,value] of Object.entries({left,top,width,height})){const css=value+'px';if(ring.style[key]!==css)ring.style[key]=css;}
      ring.hidden=false;
    };
    let scheduled=false;
    const paint = () => {
      scheduled=false;
      const container=root.querySelector(':scope > section');
      const heading=[...root.querySelectorAll('h1')].find(x=>['Nhận xét TR và CC','Bài làm và Gợi ý chỉnh sửa'].includes(x.textContent.trim()));
      if (!container || !heading) {syncFocus();return;}
      document.documentElement.classList.add('iz-writing-layout');
      let brand=document.querySelector('body > .iz-writing-brand,body > .iz-layout-brand');
      if(document.querySelector('body > .iz-writing-brand')){
        document.querySelector('body > .iz-layout-brand')?.remove();
        brand=document.querySelector('body > .iz-writing-brand');
      }
      if (!brand) {
        brand=document.createElement('header');brand.className='iz-layout-brand';
        const logo=document.createElement('img');logo.src=new URL('../master170-20261024-r3/izone-logo-color.png',base).href;logo.alt='IZONE';
        const title=document.createElement('h1');title.textContent='Bài chấm Writing';brand.append(logo,title);document.body.prepend(brand);
      }
      mark(container,'data-writing-workspace');
      const help=[...container.querySelectorAll('button')].find(x=>x.textContent.trim()==='Hướng dẫn phím tắt');
      mark(help?.parentElement,'data-writing-help');
      const navigation=[...container.querySelectorAll(':scope > nav')].find(x=>x.querySelector('fieldset'));
      mark(navigation,'data-writing-navigation');
      const host=heading.closest('section');
      const screen=heading.textContent.trim()==='Nhận xét TR và CC'?'trcc':'sentences';
      const content=screen==='trcc'?heading.parentElement:host;
      mark(content,'data-writing-screen',screen);
      const outer=container.querySelector(':scope > section');mark(outer,'data-writing-host');
      if (screen==='trcc') {
        const grid=content.querySelector('section.grid-cols-2');mark(grid,'data-writing-trcc-grid');
        if(grid) [...grid.children].slice(2).forEach(cell=>{
          mark(cell,'data-writing-cell');
          const child=cell.firstElementChild;
          const readonly=child?.matches('.prose');
          const editor=readonly?cell:child;mark(editor,'data-writing-editor');
          const scroller=readonly?child:editor?.querySelector(':scope > .prose');mark(scroller,'data-writing-scroll');
        });
      } else {
        const top=content.firstElementChild;mark(top,'data-writing-sentence-top');
        const compare=content.querySelector('main.grid-cols-2');mark(compare,'data-writing-compare');
        mark(compare?.parentElement,'data-writing-compare-frame');
        if(compare) [...compare.children].forEach((cell,index)=>{
          mark(cell,'data-writing-scroll');mark(cell,'data-writing-column',index===0?'Bài làm':'Gợi ý chỉnh sửa');
        });
        const comments=[...content.children].find(x=>x!==top&&['Nhận xét','Giải thích'].includes(x.querySelector('h1')?.textContent.trim()));
        const commentsHeading=comments?.querySelector('h1');
        if(commentsHeading?.textContent.trim()==='Nhận xét')commentsHeading.textContent='Giải thích';
        mark(comments,'data-writing-comments');
        mark(comments?.querySelector(':scope > ul'),'data-writing-scroll');
      }
      syncFocus();
    };
    const schedule=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(paint);}};
    const observer=new MutationObserver(schedule);
    observer.observe(root,{subtree:true,childList:true});
    observer.observe(document.body,{childList:true});
    for(const event of ['focusin','focusout','scroll'])root.addEventListener(event,schedule,true);
    window.addEventListener('resize',schedule);
    window.visualViewport?.addEventListener('resize',schedule);
    window.visualViewport?.addEventListener('scroll',schedule);
    new ResizeObserver(schedule).observe(root);
    document.fonts?.ready.then(schedule);
    paint();
  } catch { /* Keep the original application usable if the optional layout cannot load. */ }
})();
