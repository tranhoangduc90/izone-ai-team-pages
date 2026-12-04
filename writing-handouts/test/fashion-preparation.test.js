import assert from 'node:assert/strict';
import test from 'node:test';
import {card} from '../lesson5/teacher-dashboard.mjs';
import {createFashionPreparation} from '../lesson5/teacher-fashion-preparation.mjs';

const field=(key)=>{
 const text={textContent:'',contains:node=>node===text};
 return {dataset:{preparationField:key},lastElementChild:text};
};
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('Lesson 9 shows saved Lesson 8 without treating the Handout as started', async t=>{
 const responses=[field('body1_idea1'),field('body2_idea2')];
 const status={textContent:''};
 const panel={querySelector:()=>status,querySelectorAll:()=>responses};
 let selection=null;
 const oldDocument=globalThis.document;
 globalThis.document={getSelection:()=>selection};
 t.after(()=>{globalThis.document=oldDocument;});
 let state={epoch:1,classRef:'IC1001',studentRef:'owner'};
 let row={studentRef:'owner',sessionRef:'outline',updatedAt:'v1',dashboard:{filled:2,totalFields:6}};
 let session={ref:'outline',activity:'lesson8',classRef:'IC1001',studentRef:'owner',
  steps:{body1_topic:{status:'passed'}},responses:{body1_idea1:'Một nguyên nhân',body2_idea2:'Một tác động'}};
 let reads=0;
 const prep=createFashionPreparation({panel,scope:()=>state,redraw:()=>{},request:async path=>{
  if(path.startsWith('/students?'))return {activity:'lesson8',classRef:state.classRef,students:row?[row]:[]};
  reads++;
  return {session};
 }});
 await prep.refresh();await tick();
 const label=prep.label('owner');
 const html=card({studentRef:'owner',displayName:'Học viên thử'}, {preparationLabel:label});
 assert.match(html,/data-state="not_started"/);
 assert.match(html,/Handout 9 chưa mở/);
 assert.match(html,/Lesson 8 · 2\/6 ô đã lưu/);
 assert.equal(panel.hidden,false);
 assert.equal(status.textContent,'2/6 ô đã lưu · 1/2 thân đã đạt từng phần');
 assert.equal(responses[0].lastElementChild.textContent,'Một nguyên nhân');
 for(let index=0;index<3;index++){await prep.refresh();await tick();}
 assert.equal(reads,1);
 selection={isCollapsed:false,anchorNode:responses[0].lastElementChild};
 row={...row,updatedAt:'v2'};
 session={...session,responses:{body1_idea1:'Nguyên nhân mới',body2_idea2:'Tác động mới'}};
 await prep.refresh();await tick();
 assert.equal(responses[0].lastElementChild.textContent,'Một nguyên nhân');
 assert.equal(responses[1].lastElementChild.textContent,'Tác động mới');
 selection=null;
 await prep.refresh();await tick();
 assert.equal(responses[0].lastElementChild.textContent,'Nguyên nhân mới');
 state={epoch:2,classRef:'IC1002',studentRef:'other'};
 row=null;
 prep.reset();
 await prep.refresh();await tick();
 assert.equal(panel.hidden,true);
 assert.equal(responses[0].lastElementChild.textContent,'');
});

test('Late or unauthorized Lesson 8 detail cannot cross learners or classes', async t=>{
 const status={textContent:''}, answer=field('body1_idea1');
 const panel={querySelector:()=>status,querySelectorAll:()=>[answer]};
 let state={epoch:1,classRef:'IC1001',studentRef:'first'}, resolver;
 const prep=createFashionPreparation({panel,scope:()=>state,redraw:()=>{},request:path=>{
  if(path.startsWith('/students?'))return Promise.resolve({activity:'lesson8',classRef:state.classRef,
   students:[{studentRef:state.studentRef,sessionRef:'old',updatedAt:'v1',dashboard:{filled:1}}]});
  return new Promise(resolve=>{resolver=resolve;});
 }});
 await prep.refresh();
 state={...state,studentRef:'second'};
 await prep.detail();
 resolver({session:{ref:'old',activity:'lesson8',classRef:'IC1001',studentRef:'first',responses:{body1_idea1:'Không được hiện'}}});
 await tick();
 assert.equal(panel.hidden,true);
 assert.equal(answer.lastElementChild.textContent,'');
 state={epoch:2,classRef:'IC1002',studentRef:'second'};
 prep.reset();
 await prep.refresh();
 resolver({session:{ref:'old',activity:'lesson8',classRef:'IC1001',studentRef:'second',responses:{body1_idea1:'Sai lớp'}}});
 await tick();
 assert.equal(panel.hidden,true);
 assert.equal(answer.lastElementChild.textContent,'');
});
