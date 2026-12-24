import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../homework-writing/app.js',import.meta.url),'utf8');
const functionCode=src.slice(src.indexOf('function setupPublicationHistory('),src.indexOf('function reviewDirty('));
function fixture(role){
  const select={},pending=[],closed=[];
  let html='';
  const target={isConnected:true,querySelectorAll:()=>[],
    set innerHTML(v){html=v;},set textContent(v){html=v;}};
  const context={generation:1,api:path=>new Promise((resolve,reject)=>pending.push({path,resolve,reject})),
    practice01Writing:()=>false,resultHtml:r=>r.text,setupFeedbackTabs(){},integratedTeacherExperience:()=>true,
    integratedPublishedFeedback:()=>true,subjectId:()=>false,lesson3Experience:()=>false,
    mountIntegratedReview:(_,o)=>({destroy(){closed.push(o.result.text);}})};
  vm.runInNewContext(functionCode,context);
  context.setupPublicationHistory({querySelector:q=>q==='#publication-history'?select:target},{assignment:{id:'sample'}},role,'submission',1);
  return {pending,closed,target,context,html:()=>html,choose(id){select.value=id;return select.onchange();}};
}
for(const role of ['teacher','student']){
  test(role+' clears old snapshot while loading and ignores late results',async()=>{
    const f=fixture(role);
    const open=f.choose('b');
    assert.equal(f.pending[0].path,'/'+role+'/submissions/submission/publications/b');
    f.pending[0].resolve({publication_version:2,result:{text:'previous'}});await open;
    assert.match(f.html(),/previous/);
    const stale=f.choose('a');
    assert.equal(f.html(),'Đang tải bản nhận xét…');
    assert.deepEqual(f.closed,['previous']);
    const active=f.choose('c');
    f.pending[2].resolve({publication_version:3,result:{text:'current'}});await active;
    f.pending[1].resolve({publication_version:1,result:{text:'obsolete'}});await stale;
    assert.equal(f.html(),'<h3>Bản đã trả 3</h3>current');
    const denied=f.choose('a');
    f.pending[3].reject(Error('denied'));await denied;
    assert.equal(f.html(),'denied');
    assert.deepEqual(f.closed,['previous','current']);
    await f.choose('');assert.equal(f.html(),'');assert.equal(f.pending.length,4);
  });
  for(const mode of ['detached','generation','reset','another'])for(const fail of [true,false]){
    test(role+' ignores obsolete '+mode+' '+(fail?'error':'success'),async()=>{
      const f=fixture(role),old=f.choose('b');
      if(mode==='detached')f.target.isConnected=false;
      if(mode==='generation')f.context.generation++;
      if(mode==='reset')await f.choose('');
      let fresh;
      if(mode==='another')fresh=f.choose('c');
      const before=f.html();
      if(fail)f.pending[0].reject(Error('stale'));else f.pending[0].resolve({publication_version:2,result:{text:'old'}});
      await old;assert.equal(f.html(),before);
      if(fresh){f.pending[1].reject(Error('current'));await fresh;assert.equal(f.html(),'current');}
    });
  }
}
