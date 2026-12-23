import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

function open(withHelper=true) {
  const context={window:{},process:{env:{__STRYKER_ACTIVE_MUTANT__:process.env.__STRYKER_ACTIVE_MUTANT__}}};
  const load=file=>runInNewContext(readFileSync(new URL('../'+file,import.meta.url),'utf8'),context);
  if(withHelper)load('shared/reading/evidence-ranges.js');
  load('reading-skills67/tfng-renderer.js');
  return context.window;
}

const {readingEvidenceRanges:resolve}=open();
test('one literal match, original offsets, colour order, exact boundaries',()=>{
  const p=Object.freeze({id:'p',text:'🌿ab.c'});
  const hits=resolve([p],Object.freeze(['.c','ab','🌿']));
  assert.equal(hits.length,3);
  assert.ok(hits.every(hit=>hit.paragraph===p));
  assert.deepEqual(Array.from(hits,r=>[r.start,r.end,r.index]),[[0,2,2],[2,4,1],[4,6,0]]);
});
test('ambiguous, overlapping, empty and absent evidence does not select a position',()=>{
  const p={text:'aaaa xyz'};
  for(const quotes of [['aa'],['aaa'],['xy','yz'],['xyz','xyz'],[' ','',undefined,null,12,'z!']]){
    assert.equal(resolve([p],quotes).length,0);
  }
  assert.equal(resolve([p,{text:'xyz'}],['xyz']).length,0);
  assert.equal(resolve([p,{text:'Z'}],['xyz','Z']).length,2);
});

function render(paragraphs,ids,chunks,withHelper=true) {
  const target={id:'t',question:1,label:'Test'};
  return open(withHelper).ReadingTfngRenderer.explanation({
    lesson:12,paragraphs,questions:[{number:1,text:'Test'}],targets:[target]
  },{target,index:0,statusNames:{},state:{answers:{},feedback:{t:{raw:{source_paragraphs:ids}}}},
     attempt:{result:{grading:{question_explanations:[{number:1,chunks}]}}}});
}
test('use allowed paragraphs and prefer the authorised source quote, leaving explanations unchanged',()=>{
  const ps=[{id:'p',text:'a <b> x x'},{id:'q',text:'<b>'}];
  const chunks=[{sourceQuote:'… <b> ...',expectedEvidence:'a'}, {expectedEvidence:'x'}, {}, {expectedEvidence:'[BỐC HƠI]'}];
  const html=render(ps,['p'],chunks);
  assert.equal(html.split('<mark ').length,2);
  assert.ok(html.includes('a <mark class="tfng-color-0">&lt;b&gt;</mark> x x'));
  assert.ok(html.includes('explanation-active-paragraph'));
  assert.ok(!html.includes('<b>'));
  assert.ok(!render(ps,['p','q'],chunks).includes('<mark '));
  assert.ok(!render(ps,[],chunks).includes('<mark '));
  assert.ok(render(ps,['p'],[{expectedEvidence:'a'}]).includes('<mark class="tfng-color-0">a</mark>'));
  const fallback=render(ps,['p'],chunks,false);
  assert.equal(fallback,html.replace('<mark class="tfng-color-0">','').replace('</mark>',''));
});

test('distinct paragraphs have independent offsets, no guessed locations',()=>{
  const ps=[{id:'p',text:'xyz'}, {id:'q',text:'abc'}];
  assert.equal(resolve(ps,['xy','ab']).length,2);
  const html=render(ps,['p','q'],[null,{sourceQuote:'xy'}, {sourceQuote:'ab'}]);
  assert.ok(html.includes('<p><mark class="tfng-color-1">xy</mark>z</p>'));
  assert.ok(html.includes('<p><mark class="tfng-color-2">ab</mark>c</p>'));
  assert.ok(!render(ps,'p1',[{sourceQuote:'xy'}]).includes('<mark '));
  assert.ok(!render(ps,['p'],{}).includes('<mark '));
  assert.ok(!render(ps,['p'],[{sourceQuote:'x.z'}]).includes('<mark '));
  assert.ok(!render(ps,['p'],[{sourceQuote:'[BỐC HƠI]'}]).includes('<mark '));
  assert.ok(!render([{id:'p',text:'[BỐC HƠI]'}],['p'],[{expectedEvidence:'[BỐC HƠI]'}]).includes('<mark '));
});
test('historic answer and matching question only, including incomplete legacy results',()=>{
  const target={id:'t',question:1,label:'Test'};
  const content={lesson:12,paragraphs:[{id:'p',text:'abc'}],questions:[{number:2,text:'other'},{number:1,text:'correct'}],targets:[target]};
  const state={answers:{t:'draft'},feedback:{t:{reason:'unchanged'}}};
  const call=attempt=>open().ReadingTfngRenderer.explanation(content,{target,index:0,statusNames:{},state,attempt});
  for(const a of [undefined,{}, {snapshot:{}},{result:{}},{result:{grading:{}}}]){
    const html=call(a);
    assert.ok(html.includes('>draft</div>') && html.includes('>correct</p>'));
    assert.ok(!html.includes('<mark ') && !html.includes('explanation-active-paragraph'));
    assert.ok(html.includes('Vùng đối chiếu: </span>'));
    assert.ok(html.includes('<div class="tfng-compare"></div>'));
  }
  const result={grading:{question_explanations:[{number:2,answer:'other'},{number:1,answer:'right',chunks:[{sourceQuote:'abc'}]}]}};
  const html=call({result,snapshot:{answers:{t:'historical'}}});
  assert.ok(html.includes('>historical</div>') && html.includes('>right</strong>'));
  assert.ok(!html.includes('<mark ') && !html.includes('other'));
  assert.ok(call({result,snapshot:{answers:{t:''}}}).includes('>Chưa trả lời</div>'));
});

test('literal punctuation is not an ellipsis and missing fragments do not produce text',()=>{
  const ps=[{id:'p',text:'literal a.b and ab'}];
  const html=render(ps,['p'],[{sourceQuote:'a.b'}]);
  assert.ok(html.includes('<mark class="tfng-color-0">a.b</mark>'));
  const win=open();
  const target={id:'t',question:1};
  let seen;
  win.readingEvidenceRanges=(_,quotes)=>{seen=Array.from(quotes);return [];};
  win.ReadingTfngRenderer.explanation({paragraphs:ps,questions:[{number:1}],targets:[target]},{
    target,index:0,statusNames:{},state:{answers:{},feedback:{t:{}}},attempt:{result:{grading:{
      question_explanations:[{number:1,chunks:[{},null,{sourceQuote:'[BỐC HƠI]'}]}]
    }}}
  });
  assert.deepEqual(seen,['','','']);

});
