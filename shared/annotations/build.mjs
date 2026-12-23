import {planPages} from './reading-pages.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const url=path=>new URL(path,import.meta.url);
const read=file=>readFileSync(file,'utf8').replaceAll('\r\n','\n');
const source=read(url('annotations.js.in'));
const profiles=JSON.parse(read(url('profiles.json')));
const mode=process.argv[2]??'--check';
if(!['--check','--write'].includes(mode))throw Error('Expected --check or --write');
const writes=[];
for(const product of ['reading-practice','listening-practice']){
 const profile=profiles[product];
 const used=new Set();
 const output=source.replace(/@@([A-Z_]+)@@/g,(_,key)=>{
  if(typeof profile[key]!=='string')throw Error('Missing '+product+'/'+key);
  used.add(key);
  return profile[key];
 });
 if(output.includes('@@')||Object.keys(profile).some(k=>!used.has(k)))throw Error('Invalid template or unused option for '+product);
 const paths=['../../'+product+'/annotations.js'];

 const sha=createHash('sha256').update(output).digest('hex');
 if(product==='reading-practice'){
  paths.unshift('reading.js');
  writes.push(...planPages(mode,sha.slice(0,16)));
 }
 for(const path of paths){
  const file=url(path);
  if(mode==='--write')writes.push([file,output]);
  else if(read(file)!==output)throw Error('Stale annotations for '+product+' at '+path);
  console.log(product,path,sha);
 }
}
for(const [file,text] of writes)writeFileSync(file,text);
