// Run against the packaged checkout after tools/build-progress-release.mjs.
// Only the current release is in scope. Never rewrite older packages.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const root=fileURLToPath(new URL('../progress-log/',import.meta.url));
const {version,assets}=JSON.parse(await readFile(join(root,'release.json'),'utf8'));
assert.match(version,/^[a-f0-9]{16}$/);
const prefix='/izone-ai-team-pages/progress-log/releases/'+version+'/';
const current=join(root,'releases',version);
const entries=['index','thuy','teacher','teacher-thuy','student','journey'];

async function list(folder,base=''){
  const files=[];
  for(const item of await readdir(folder,{withFileTypes:true})){
    const name=base+item.name;
    if(item.isDirectory()) files.push(...await list(join(folder,item.name),name+'/'));
    else {
      assert.ok(item.isFile(),name);
      files.push(name);
    }
  }
  return files;
}

test('manifest matches exactly the active package, including byte counts and hashes',async()=>{
  const files=await list(current);
  const paths=assets.map(asset=>{
    assert.ok(asset.path.startsWith(prefix),asset.path);
    return decodeURIComponent(asset.path.slice(prefix.length));
  });
  assert.deepEqual([...paths].sort(),files.sort());
  for(const [index,name] of paths.entries()){
    const data=await readFile(join(current,name));
    assert.equal(data.length,assets[index].bytes,name);
    assert.equal(createHash('sha256').update(data).digest('hex'),assets[index].sha256,name);
  }
});

for(const entry of entries) test(entry+' opens its own page in the current release',async()=>{
  const name=entry+'.html';
  const shell=await readFile(join(root,name),'utf8');
  const tags=shell.match(/<script\b[^>]*\bdata-progress-(?:entry|shell-redirect)=[^>]*>/g)??[];
  const expected=entry==='student'?['entry']:['entry','shell-redirect'];
  assert.equal(tags.length,expected.length);
  for(const kind of expected){
    const tag=tags.find(item=>item.includes('data-progress-'+kind+'="'+name+'"'));
    assert.ok(tag,kind);
    assert.deepEqual(tag.match(/\bdata-fallback="[^"]*"/g),['data-fallback="'+version+'"']);
  }
  const page=await readFile(join(current,'progress-log',name),'utf8');
  for(const script of ['release-runtime.js','release-updater.js']){
    assert.ok(page.includes('="'+prefix+'progress-log/'+script+'"'),script);
    assert.ok(assets.some(a=>a.path===prefix+'progress-log/'+script),script);
  }
});

for(const name of ['izone-favicon.svg','teacher-auth-state.js','teacher-entry.css']){
  test(name+' uses the shared source without a private fork',async()=>{
    const path='shared/'+name;
    const source=await readFile(join(root,'..',path),'utf8');
    assert.equal(await readFile(join(current,path),'utf8'),source.replaceAll('\r\n','\n'));
  });
}
