import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import {build} from '../tools/build-k67-draft-shell.mjs';

for(const route of ['term1','term2','mini']) test(route+' · giữ nháp đúng phiên bản khi mở lại',async()=>{
  const files=await build(route);
  const runtime=[...files.keys()].find(x=>x.startsWith('shared/app-'));
  const source=files.get(runtime);
  const manifest=[...files.keys()].find(x=>x.includes('/offline-assets-'));
  const {ASSET_HASHES:pins}=await import('data:text/javascript;base64,'+Buffer.from(files.get(manifest)).toString('base64'));
  for(const [file,body] of files){
    if(file===manifest||file.endsWith('/index.html'))continue;
    const relative=file.startsWith(manifest.split('/')[0]+'/')?file.split('/')[1]:'../'+file;
    assert.equal(pins[relative],createHash('sha256').update(body).digest('hex'));
  }
  const start=source.indexOf('function hasDraftFields(');
  const end=source.indexOf('function randomDelay(',start);
  assert(start>0&&end>start);
  for(const skill of ['reading','listening']){
    const field={dataset:{number:'1'},value:'',dispatchEvent(){}};
    const ctx={
      state:{drafts:{},draftRevisions:{},draftAckRevisions:{}},
      testConfig:{[skill]:{controls:[{number:1}]}},
      elements:{[skill+'Questions']:{querySelectorAll:()=>[field]}},
      Event:class{},updateAnswerCount(){},setSectionSaveStatus(){},saveSession(){}
    };
    runInNewContext(source.slice(start,end),ctx);
    const state=ctx.state;
    const reset=(d,rev=8,ack=3)=>{
      state.drafts[skill]=d;
      state.draftRevisions[skill]=rev;
      state.draftAckRevisions[skill]=ack;
    };
    for(const value of ['',0,'0','B']){
      reset({1:value});
      assert.equal(ctx.applySectionDraft(skill,{1:'A'},5),false);
      assert.equal(state.drafts[skill][1],value);
      assert.equal(state.draftRevisions[skill],8);
    }
    for(const missing of [{},{1:null},{1:undefined},{2:'A'}]){
      reset(missing);
      assert.equal(ctx.hasDraftFields(skill),false);
      assert.equal(ctx.applySectionDraft(skill,{1:'B'},5),true);
      assert.equal(state.draftRevisions[skill],5);
      assert.equal(field.value,'B');
    }
    reset({1:''});
    assert.equal(ctx.applySectionDraft(skill,{1:0},8),true);
    assert.equal(String(field.value),'0');
    assert.equal(ctx.applySectionDraft(skill,{},9),true);
    assert.equal(field.value,'');
    assert.equal(ctx.applySectionDraft(skill,{1:'C'},4,true),true);
    assert.equal(field.value,'C');
    assert.equal(state.draftRevisions[skill],9);
  }
});
