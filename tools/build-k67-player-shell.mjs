// Produce one reviewable Pages overlay. Never edit an existing release or directory.
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {basename, dirname, resolve, relative, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {playerScripts} from '../term-tests/k67-shared/optional-player-v1.mjs';

const [term,target,...extra] = process.argv.slice(2);
assert(['1','2'].includes(term) && target && !extra.length, 'Expected 1 or 2 followed by a new output directory');
const root=fileURLToPath(new URL('../',import.meta.url));
const dir='term-tests/term-test-'+term+'-computer-based';
const file=(name,ext)=>name+'-preview-recovery-v3-jr1.'+ext;
const boot='term-tests/term-test-2-computer-based/'+file('bootstrap-term'+term+'-k67','js');
const journey='term-tests/mini-test-lesson-5-computer-based/'+file('journey-term'+term+'-k67','mjs');
const worker=dir+'/'+file('offline-worker','js');
const manifest=dir+'/'+file('offline-assets','mjs');
const entry=dir+'/'+file('index','html');
const index=dir+'/index.html';
const next=p=>p.replace(/(\.[a-z]+)$/,'-player1$1');
const read=p=>readFile(join(root,p),'utf8');
const hash=b=>createHash('sha256').update(b).digest('hex');
const patch=(text,from,to,count)=>{
  assert.equal(text.split(basename(from)).length-1,count,from);
  return text.replaceAll(basename(from),basename(to));
};
const out=new Map();
const source=await read(manifest);
const list=JSON.parse(source.match(/export const ASSETS=(\[[\s\S]*?\]);/)[1]);
const pins=JSON.parse(source.match(/export const ASSET_HASHES=(\{[\s\S]*?\});/)[1]);
assert.deepEqual(list,Object.keys(pins));
assert.equal(hash(JSON.stringify(pins)),source.match(/ASSET_BUILD_ID="([0-9a-f]+)"/)[1]);
for(const [name,expected] of Object.entries(pins)){
  const path=resolve(root,dir,name);
  assert(path.startsWith(root));
  assert.equal(hash(await readFile(path)),expected,name);
}
for(const [spec,expected] of playerScripts){
  const name=spec.split('?')[0];
  assert(!list.includes(name),'Optional script already handled by main worker');
  assert.equal(hash(await readFile(join(root,dir,name))),expected,name);
}
const original=await read(entry);
const html=patch(original,boot,next(boot),1);
const current=await read(index);
assert(current===original || current===html,'Unrelated changes to index');
out.set(index,html);
out.set(next(entry),html);
out.set(next(boot),patch(await read(boot),journey,next(journey),3));
out.set(next(journey),patch(await read(journey),worker,next(worker),1));
const base=patch(patch(await read(worker),manifest,next(manifest),1),entry,next(entry),1);
const optional=await read('term-tests/k67-shared/optional-player-v1.mjs');
out.set(next(worker),base+'\n'+optional+'\ninstallOptionalPlayer(self);\n');
for(const [path,body] of out) {
  if(path===index)continue;
  const name=relative(dir,path).replaceAll('\\','/');
  assert(!Object.hasOwn(pins,name));
  pins[name]=hash(body);
}
const sorted=Object.fromEntries(Object.keys(pins).sort().map(k=>[k,pins[k]]));
const id=hash(JSON.stringify(sorted));
out.set(next(manifest),'// Additive player recovery. Retain the previous verified shell.\n'+
 'export const ASSETS='+JSON.stringify(Object.keys(sorted),null,2)+';\n'+
 'export const ASSET_HASHES='+JSON.stringify(sorted,null,2)+';\n'+
 'export const ASSET_BUILD_ID="'+id+'";\n');
for(const [path,body] of out) {
  if(path===index)continue;
  try { assert.equal(await read(path),body,'Do not replace a versioned file: '+path); }
  catch(error){ if(error.code!=='ENOENT')throw error; }
}
await mkdir(target);
for(const [path,body] of out){
  await mkdir(join(target,dirname(path)),{recursive:true});
  await writeFile(join(target,path),body,{flag:'wx'});
}
console.log('Term',term,'files',out.size,'pins',Object.keys(sorted).length,'build',id);
