import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const read = url => readFileSync(url,'utf8');
const binding = read(new URL('../term-tests/shared/first-frame-preview-recovery-v1-jr1-end80.mjs',import.meta.url));
const source = binding.slice(binding.indexOf('function verifiedTail('),binding.indexOf('export function bindListeningRecovery('));
const {verifiedTail}=await import('data:text/javascript,'+encodeURIComponent('export '+source));

for(const left of [0,1,50,80,81]) test('Native end evidence, remaining '+left+' ms',()=>{
  const from=10000-left;
  const audio={duration:10,played:{length:1,start:()=>from/1000,end:()=>10}};
  const event={type:'ended',currentTarget:audio};
  const current={positionMs:10000,rate:1,seeking:false,at:10000};
  const start={request:{positionMs:from},at:from};
  const accept=()=>verifiedTail(audio,event,current,start,10000);
  assert.equal(accept(),left>0 && left<=80);
  if(left<1 || left>80)return;
  for(const [obj,key,value] of [[audio,'error',{}],[audio,'duration',10.1],[event,'type','pause'],
      [event,'currentTarget',{}],[current,'rate',1.5],[current,'at',9999],[current,'seeking',true],
      [current,'positionMs',9999],[start,'at',NaN],[audio.played,'start',()=>(from+1)/1000],
      [audio.played,'end',()=>9.999],[audio,'played',null]]){
    const old=obj[key]; obj[key]=value;
    assert.equal(accept(),false,key); obj[key]=old;
  }
});
for(const name of ['term-test-1','term-test-2','mini-test-lesson-5','pretest-lesson-16']){
  test(name+' pins the listening recovery package',async()=>{
    const root=new URL('../term-tests/'+name+'-computer-based/',import.meta.url);
    const html=read(new URL('index.html',root));
    const tail=html.match(/bootstrap-[^"]*?-(preview-recovery-[\w-]+-end80)\.js/)[1];
    const {ASSETS,ASSET_HASHES}=await import(new URL('offline-assets-'+tail+'.mjs',root));
    assert.equal(read(new URL('index-'+tail+'.html',root)),html);
    const files=ASSETS.filter(s=>s.includes('-end80.'));
    assert.equal(files.length,name.startsWith('term')?7:8);
    for(const path of files){
      const text=read(new URL(path,root));
      assert.equal(createHash('sha256').update(text).digest('hex'),ASSET_HASHES[path]);
      if(path.includes('journey-')){
        assert.ok(text.includes('../k67-shared/listening-clock-sync-v1-end80.mjs'));
        assert.ok(text.includes('continuity-player-preview-recovery-v3-jr1-end80.mjs'));
        assert.ok(text.includes('return {...receipt,attemptToken}'));
        assert.ok(text.includes('offline-worker-'+tail+'.js'));
      }
    }
  });
}
