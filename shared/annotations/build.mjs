import {planPages,planDesolenator,planPractice} from './reading-pages.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const url=path=>new URL(path,import.meta.url);
const read=file=>readFileSync(file,'utf8').replaceAll('\r\n','\n');
const source=read(url('annotations.js.in'));
const profiles=JSON.parse(read(url('profiles.json')));
const mode=process.argv[2]??'--check';
if(!['--check','--write'].includes(mode))throw Error('Expected --check or --write');
const writes=[];
const digest=text=>createHash('sha256').update(text).digest('hex');
const pins={};
for(const input of ['annotations.js.in','profiles.json','build.mjs','reading-pages.mjs','reading-pages.json']){
 pins['shared/annotations/'+input]=digest(read(url(input)));
}
for(const product of ['reading-practice','listening-practice','reading-skills67/the-desolenator/next']){
 const native=product==='reading-skills67/the-desolenator/next';
 const profile=profiles[native?'reading-practice':product];
 // The native frame still renders saved marks while read-only.
 const permissions={
  EDIT_OPEN:native?'    if (bridge.writable()) {\n':'',
  INDENT:native?'  ':'',
  EDIT_CLOSE:native?'    }\n':'',
  READ_ONLY:native?'    textarea.readOnly = !bridge.writable();\n':'',
  DISABLE_DELETE:native?'    remove.disabled = !bridge.writable();\n':'',
  LOCK_EXIT:native?'':'return;'
 };
 const used=new Set();
 const output=source.replace(/@@([A-Z_]+)@@/g,(_,key)=>{
  if(Object.hasOwn(permissions,key))return permissions[key];
  if(typeof profile[key]!=='string')throw Error('Missing '+product+'/'+key);
  used.add(key);
  return profile[key];
 });
 if(output.includes('@@')||Object.keys(profile).some(k=>!used.has(k)))throw Error('Invalid template or unused option for '+product);
 const paths=['../../'+product+'/annotations.js'];

 const sha=digest(output);
 if(product==='reading-practice'){
  paths.unshift('reading.js');
  writes.push(...planPages(mode,sha.slice(0,16)));
 }
 if(native)writes.push(...planDesolenator(mode,sha));
 else writes.push(...planPractice(mode,product,sha));
 for(const path of paths){
  const file=url(path);
  pins[path.startsWith('../../')?path.slice(6):'shared/annotations/'+path]=sha;
  if(mode==='--write')writes.push([file,output]);
  else if(read(file)!==output)throw Error('Stale annotations for '+product+' at '+path);
  console.log(product,path,sha);
 }
}
const manifest=url('generated.json');
const inventory=JSON.stringify(pins,null,2)+'\n';
if(mode==='--write')writes.push([manifest,inventory]);
else if(read(manifest)!==inventory)throw Error('Stale Notes inventory');
for(const [file,text] of writes)writeFileSync(file,text);
