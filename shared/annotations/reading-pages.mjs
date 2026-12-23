import {relative,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';

const here=path=>new URL(path,import.meta.url);
const paths=JSON.parse(readFileSync(here('reading-pages.json'),'utf8'));
const mode=process.argv[2]??'--check';
if(!['--check','--write'].includes(mode))throw Error('Expected --check or --write');
const bundle=fileURLToPath(here('reading.js'));
const version=createHash('sha256').update(readFileSync(bundle)).digest('hex').slice(0,16);
if(!paths.length||new Set(paths).size!==paths.length)throw Error('Empty or duplicate recipient');
const updates=[];
for(const path of paths){
 if(!/^reading-(?:practice|skills67)\/(?:[a-z0-9-]+\/)?index\.html$/.test(path))throw Error('Unexpected recipient '+path);
 const file=fileURLToPath(here('../../'+path));
 const src=relative(dirname(file),bundle).split(sep).join('/')+'?v='+version;
 const before=readFileSync(file,'utf8');
 const pattern=/(<script\b[^>]*?\bsrc=")((?:\.\.\/)*(?:(?:reading-practice\/)?annotations|shared\/annotations\/reading)\.js(?:\?[^"]*)?)"/gi;
 const tags=[...before.matchAll(pattern)];
 if(tags.length!==1)throw Error('Missing or duplicate Notes script in '+path);
 if(tags[0][2]!==src){
  if(mode!=='--write')throw Error('Stale Notes script in '+path);
  updates.push([file,before.replace(pattern,(_,prefix)=>prefix+src+'"')]);
 }
}
for(const [file,text] of updates)writeFileSync(file,text);
console.log(paths.length+' recipients, '+updates.length+' updated, '+version);
