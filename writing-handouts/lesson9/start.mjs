const query=new URLSearchParams(location.search);
const protectedEntry=query.get('from')==='lesson8'||query.get('mode')==='student'&&query.get('workspace')==='k67'&&
 /^hw-k67-writing-lesson9-[1-9]\d{0,17}$/.test(query.get('assignment')||'');
if(protectedEntry){
 const accessStyle=document.createElement('link');
 accessStyle.id='lesson-access-style';
 accessStyle.rel='stylesheet';
 accessStyle.href=new URL('../../homework-writing/workspace.css',import.meta.url).href;
 document.head.append(accessStyle);
 document.getElementById('lesson-access').hidden=false;
 document.getElementById('lesson-loading').hidden=true;
 void import('../lesson4/start.mjs?v=20261204-private-handout9');
}else{
 void import('../shared/loader.mjs?v=20261102-l13-v1&startup=20261026-v2&check=20261101-v1&poll=20261104-v1');
}
