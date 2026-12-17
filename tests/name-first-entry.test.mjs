import test from 'node:test';
import assert from 'node:assert/strict';
import {confirmClassroomHomework} from '../shared/classroom-homework-entry.mjs';
import {mountPracticeGoogle} from '../shared/classroom-practice-entry.mjs';

class Element {
  children=[];style={};isConnected=true;
  setAttribute(){}
  replaceChildren(...nodes){this.children=nodes;}
  append(node){this.children.push(node);}
  add(node){this.append(node);}
  prepend(node){this.children.unshift(node);}
}
for(const kind of ['practice','homework'])test(kind+' requires a picker, intentional verification and confirmation',async t=>{
  let callback,accepted,wrong=true;
  const calls=[],mount=new Element();
  const google={initialize:options=>{callback=options.callback;},renderButton(){}};
  globalThis.window={google:{accounts:{id:google}}};
  globalThis.document={createElement:()=>new Element(),querySelector:()=>null};
  globalThis.Option=class{constructor(label){this.label=label;}};
  t.after(()=>{delete globalThis.window;delete globalThis.document;delete globalThis.Option;});
  const request=async path=>{
    calls.push(path);
    if(!path.endsWith('login'))return {googleClientId:'test'};
    const identity={ownerId:'a',courseId:'c',name:'Học viên mẫu',className:'Lớp A',classCode:'Lớp A',
      classroomHomework:!wrong,entryMode:'classroom',bindingId:wrong?'other':'bound',documentId:'fixture'};
    return {token:'fixture',identity,lesson:{code:'lesson'},preparation:{canBegin:false}};
  };
  if(kind==='practice')mountPracticeGoogle({mount,binding:'bound',lesson:'lesson',request,accept:r=>{accepted=r;}});
  else void confirmClassroomHomework({mount,entry:{documentId:'fixture'},request}).then(r=>{accepted=r;});
  const [fields,,,button]=mount.children;
  const student=fields.children[1].children[0];
  assert.equal(student.children[0].label,'Chọn tên của bạn');
  assert.equal(student.disabled,true);
  assert.deepEqual(calls,[]);
  await button.onclick();
  const stale=callback;
  await callback({credential:'invalid'});
  assert.equal(accepted,undefined);
  assert.equal(student.children[0].label,'Chọn tên của bạn');
  wrong=false;
  await button.onclick();
  await stale({credential:'late'});
  assert.equal(student.children[0].label,'Chọn tên của bạn');
  await callback({credential:'valid'});
  assert.equal(student.children[0].label,'Học viên mẫu');
  assert.equal(accepted,undefined);
  await button.onclick();
  assert.equal(accepted.identity.ownerId,'a');
});
