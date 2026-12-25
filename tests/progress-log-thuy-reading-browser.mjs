import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {serveDirectory} from './fixtures/static-ui-server.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');

test('Thủy: đổi quyền phần khác giữ ô đang gõ, đổi quyền phần này khóa ngay',async()=>{
  const site=await serveDirectory(fileURLToPath(new URL('../',import.meta.url)));
  let browser;
  try {
    browser=await chromium.launch({channel:'chrome',headless:true});
    const page=await browser.newPage({viewport:{width:390,height:700}});
    await page.route('**/*',route=>new URL(route.request().url()).origin===site.origin?route.continue():route.abort());
    await page.route(site.origin+'/fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><main></main>'}));
    await page.goto(site.origin+'/fixture');
    const result=await page.evaluate(async()=>{
      const {renderThuyLearner}=await import('/progress-log/thuy-live/learner-view.js');
      const blocks=['A','B','C'].map(blockId=>({blockId,title:blockId,items:[{itemVersionId:blockId}]}));
      const state={assignment:{assignmentId:'assignment',class:{id:'class',name:'Demo'},sessionNumber:1,definition:{title:'Test',blocks}},
        attempt:{attemptToken:'first',identity:{studentRef:'student'}},responses:{},checkpointSubmissions:new Map(),thuyExpanded:new Set(['B'])};
      const elements={questionList:document.querySelector('main')};
      for(const name of ['checkpointLabel','checkpointTitle','checkpointInstructions','previousButton','nextButton','submitButton','progressBar'])
        elements[name]=document.createElement('div');
      const releases={};
      let changes=0;
      function buildQuestions([item]){
        const input=document.createElement('textarea'),key=item.itemVersionId;
        input.value=state.responses[key]||'';
        input.oninput=()=>{state.responses[key]=input.value;changes++;};
        return [input];
      }
      const render=(releaseOnly=true)=>renderThuyLearner({state,elements,blocks,buildQuestions,releaseOnly,canSubmit:true,releaseFor:b=>releases[b.blockId]||null});
      render(false);
      const current=()=>document.querySelector('[data-part="B"] textarea');
      const input=current();
      input.focus();input.value='line\n'.repeat(60);input.dispatchEvent(new Event('input',{bubbles:true}));
      input.setSelectionRange(4,13,'backward');input.scrollTop=120;
      const initial=input.scrollTop;
      const observations=[];
      for(const key of ['A','B','C']){
        releases[key]={status:key==='B'?'open':'closed',updatedAt:3};render();
        observations.push(current()===input&&document.activeElement===input&&input.selectionStart===4&&input.selectionEnd===13&&input.selectionDirection==='backward'&&initial>0&&input.scrollTop===initial);
      }
      releases.B={status:'closed'};render();
      const locked=current()!==input&&current().disabled&&current().value===input.value;
      releases.B={status:'open'};render();
      const reopened=current();
      state.responses={B:'restored'};render(false);
      const hydrated=current()!==reopened&&current().value==='restored';
      const prior=current();
      state.attempt={attemptToken:'next',identity:{studentRef:'other'}};
      state.responses={};render();
      return {observations,changes,locked,hydrated,isolated:prior!==current()&&current().value===''};
    });
    assert.deepEqual(result,{observations:[true,true,true],changes:1,locked:true,hydrated:true,isolated:true});
  }finally{await browser?.close();await site.close();}
});
