import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,copyFileSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'reading-pages-'));
 t.after(()=>rmSync(root,{force:true,recursive:true}));
 const dir=join(root,'shared','annotations');
 mkdirSync(dir,{recursive:true});
 const script=join(dir,'build.mjs');
 copyFileSync(new URL('../shared/annotations/build.mjs',import.meta.url),script);
 writeFileSync(join(dir,'profiles.json'),JSON.stringify({'reading-practice':{},'listening-practice':{}}));
 mkdirSync(join(root,'listening-practice'));
 copyFileSync(new URL('../shared/annotations/reading-pages.mjs',import.meta.url),join(dir,'reading-pages.mjs'));
 const paths=['reading-practice/index.html','reading-skills67/test/index.html'];
 const config=list=>writeFileSync(join(dir,'reading-pages.json'),JSON.stringify(list));
 config(paths);
 const source=value=>writeFileSync(join(dir,'annotations.js.in'),value);
 source('abc');
 const pages=paths.map(p=>join(root,p));
 const native=join(root,'reading-skills67/the-desolenator/next');
 mkdirSync(native,{recursive:true});
 const tag='<script defer src="annotations.js?v=old"></script>';
 writeFileSync(join(native,'index.html'),tag);
 for(const p of pages){mkdirSync(join(p,'..'),{recursive:true});writeFileSync(p,tag);}
 const practice=['reading-practice/teacher.html','listening-practice/index.html','listening-practice/teacher.html'].map(p=>join(root,p));
 for(const p of practice)writeFileSync(p,tag);
 const read=()=>pages.map(p=>readFileSync(p,'utf8'));
 const run=(mode,status,reason)=>{
  const result=spawnSync(process.execPath,[script,mode],{encoding:'utf8'});
  assert.equal(result.status,status,result.stderr);
  if(reason)assert.match(result.stderr,reason);
 };
 const bundles=()=>[join(dir,'reading.js'),...['reading-practice','listening-practice'].map(p=>join(root,p,'annotations.js'))].map(p=>readFileSync(p,'utf8'));
 return {practice,native,dir,bundles,paths,pages,config,source,tag,read,run};
}
test('Reading Notes changes all version tags without disturbing markup',t=>{
 const {run,read,source}=fixture(t);
 run('--check',1,/Stale Notes/);
 run('--write',0);
 run('--check',0);
 const current=read();
 assert.deepEqual(current,['../','../../'].map(prefix=>'<script defer src="'+prefix+'shared/annotations/reading.js?v=ba7816bf8f01cfea"></script>'));
 source('abcd');
 run('--check',1,/Stale Notes/);
 run('--write',0);
 assert.ok(read().every((s,i)=>s!==current[i]));
 run('--check',0);
});
test('Reject invalid inputs before rewriting any page',t=>{
 const {run,config,paths,pages,tag,read,bundles,source}=fixture(t);
 run('--write',0);
 const initial=read()[0];
 source('changed');
 run('--bad',1,/Expected/);
 for(const list of [[],[paths[0],paths[0]],[paths[0],'../index.html']]){
  config(list);
  run('--write',1,list.length===2&&list[1]==='../index.html'?/Unexpected recipient/:/Empty or duplicate/);
  assert.equal(read()[0],initial);
 }
 config(paths);
 for(const bad of ['',tag+tag]){
  writeFileSync(pages[1],bad);
  run('--write',1,/Missing or duplicate/);
  assert.deepEqual(read(),[initial,bad]);
  assert.deepEqual(bundles(),['abc','abc','abc']);
 }
});

test('Check reports a stale shared bundle without rewriting it',t=>{
 const {run,dir,bundles}=fixture(t);
 run('--write',0);
 writeFileSync(join(dir,'reading.js'),'manual change');
 run('--check',1,/Stale annotations for reading-practice at reading\.js/);
 assert.deepEqual(bundles(),['manual change','abc','abc']);
 run('--write',0);
 assert.deepEqual(bundles(),['abc','abc','abc']);
});

test('Native frame follows shared changes without replacing the classic URL',t=>{
 const {run,native,read,source,tag}=fixture(t);
 const page=join(native,'index.html'),js=join(native,'annotations.js');
 run('--write',0);
 assert.equal(readFileSync(page,'utf8'),tag.replace('old','ba7816bf8f01cfea'));
 assert.equal(readFileSync(js,'utf8'),'abc');
 writeFileSync(js,'manual');
 run('--check',1,/Stale annotations for reading-skills67/);
 run('--write',0);
 const initial=read();
 source('abcd');
 writeFileSync(page,tag+tag);
 run('--write',1,/duplicate Notes script/);
 assert.deepEqual(read(),initial);
 assert.equal(readFileSync(js,'utf8'),'abc');
 writeFileSync(page,tag);
 run('--write',0);
 run('--check',0);
 assert.equal(readFileSync(js,'utf8'),'abcd');
 assert.equal(readFileSync(page,'utf8'),tag.replace('old','88d4266fd4e6338d'));
});

test('Practice follows the local generated file and rejects a broken teacher tag before writes',t=>{
 const {run,source,practice,tag,bundles}=fixture(t);
 const read=()=>practice.map(p=>readFileSync(p,'utf8'));
 run('--write',0);
 assert.deepEqual(read(),practice.map(()=>tag.replace('old','ba7816bf8f01cfea')));
 source('abcd');
 writeFileSync(practice[2],tag+tag);
 const before=read();
 run('--write',1,/duplicate Notes script/);
 assert.deepEqual(read(),before);
 assert.deepEqual(bundles(),['abc','abc','abc']);
 writeFileSync(practice[2],tag);
 run('--write',0);
 assert.deepEqual(read(),practice.map(()=>tag.replace('old','88d4266fd4e6338d')));
 writeFileSync(practice[1],tag);
 run('--check',1,/Stale Notes script in listening-practice/);
 run('--write',0);
 run('--check',0);
});

test('Only the native profile keeps locked marks visible but inactive',()=>{
 const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
 for(const product of ['reading-practice','listening-practice','reading-skills67/the-desolenator/next']){
  const script=read(product+'/annotations.js');
  const native=product.endsWith('/next');
  assert.equal(script.includes('textarea.readOnly = !bridge.writable();'),native);
  assert.equal(script.includes('remove.disabled = !bridge.writable();'),native);
  assert.equal(/if \(bridge\.writable\(\)\) \{\s*mark\.title/.test(script),native);
  assert.equal(/function installTools\(\) \{\s*syncStorageScope\(\);\s*if\(!bridge\.writable\(\)\)\{hideActionToolbar\(\);closeNotePanel\(\);return;\}/.test(script),!native);
 }
});
