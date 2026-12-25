import {relative,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';

const here=path=>new URL(path,import.meta.url);
const paths=JSON.parse(readFileSync(here('reading-pages.json'),'utf8'));
const bundle=fileURLToPath(here('reading.js'));
export function planPages(mode,version){
if(!paths.length||new Set(paths).size!==paths.length)throw Error('Empty or duplicate recipient');
const updates=[];
for(const path of paths){
 if(!/^reading-(?:practice|skills67)\/(?:[a-z0-9-]+\/)?index\.html$/.test(path))throw Error('Unexpected recipient '+path);
 const file=fileURLToPath(here('../../'+path));
 const src=relative(dirname(file),bundle).split(sep).join('/')+'?v='+version;
 updates.push(...planScript(file,path,src,mode));
}
return updates;
}

export function planDesolenator(mode,sha){
 const path='reading-skills67/the-desolenator/next/index.html';
 // Preserve the approved URL while the original bytes are unchanged.
 const previous='e823fe438260a09976915f3d7bca8ad41cfa3cd5ac605a1d5e2d233c970d0688';
 const version=sha===previous?'k67-learner-v2-issue1223':sha.slice(0,16);
 return planScript(fileURLToPath(here('../../'+path)),path,'annotations.js?v='+version,mode);
}

// Giữ URL đã phát khi nội dung chưa đổi, kể cả khi quay lui.
export function planPractice(mode,product,sha){
 const reading=product==='reading-practice';
 const previous=reading?'aaf7440648ad1bb0c33badb4477f7998f07f14003389a0c5d21f282ff5703df4':'0eb3da399374197811faa28a9f059968624e6d058c619d1f19ebe52dbffb3d32';
 const initial=reading?'20261029-assessment-notes1-annotations20261116':'20261210-annotation-limit';
 const version=sha===previous?initial:sha.slice(0,16);
 const pages=reading?['teacher.html']:['index.html','teacher.html'];
 return pages.flatMap(page=>{
  const path=product+'/'+page;
  return planScript(fileURLToPath(here('../../'+path)),path,'annotations.js?v='+version,mode);
 });
}

function planScript(file,path,src,mode){
 const before=readFileSync(file,'utf8');
 const pattern=/(<script\b[^>]*?\bsrc=")((?:\.\.\/)*(?:(?:reading-practice\/)?annotations|shared\/annotations\/reading)\.js(?:\?[^"]*)?)"/gi;
 const tags=[...before.matchAll(pattern)];
 if(tags.length!==1)throw Error('Missing or duplicate Notes script in '+path);
 if(tags[0][2]!==src){
  if(mode!=='--write')throw Error('Stale Notes script in '+path);
  return [[file,before.replace(pattern,(_,prefix)=>prefix+src+'"')]];
 }
 return [];
}
