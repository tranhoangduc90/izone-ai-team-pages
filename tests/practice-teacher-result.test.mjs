import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTeacherResultScope,clearTeacherResult} from '../shared/practice-teacher-result.mjs';

for(const product of ['reading','listening']) {
  test(product+' invalidates only the relevant teacher events',()=>{
    const scope=createTeacherResultScope(product,()=>null);
    for(const key of ['izone:teacher-sso-login','izone:teacher-sso-logout',product+'-teacher-logout'])
      assert.equal(scope.changed(key),true);
    for(const key of [null,'','student', (product==='reading'?'listening':'reading')+'-teacher-logout'])
      assert.equal(scope.changed(key),false);
  });
  test(product+' checks the actual location and the last read, even after A-B-A',()=>{
    let selected='first';
    const scope=createTeacherResultScope(product,()=>selected);
    const old=scope.begin();
    assert.equal(old.submissionId,'first');assert.equal(old.current(),true);
    selected='second';assert.equal(old.current(),false);
    const second=scope.begin();assert.equal(second.current(),true);
    selected='first';const fresh=scope.begin();
    assert.equal(old.current(),false);assert.equal(second.current(),false);assert.equal(fresh.current(),true);
    const switched=scope.begin();assert.equal(fresh.current(),false);assert.equal(switched.current(),true);
    selected=null;assert.equal(scope.begin().submissionId,null);assert.equal(switched.current(),false);
  });
}
test('remove private content without collapsing the page during navigation',()=>{
  const placeholder={style:{},setAttribute(key,value){this[key]=value;}};
  const root={clientHeight:1451,ownerDocument:{
      defaultView:{getComputedStyle(node){
        if(node===root)return {paddingTop:'4px',paddingBottom:'36px'};
        assert.equal(node,root.banner);return {marginTop:'17px'};}},
      createElement(tag){assert.equal(tag,'div');return placeholder;}},
    querySelector(selector){assert.equal(selector,'.teacher-banner');return this.banner;},
    replaceChildren(...nodes){this.children=nodes;}};
  clearTeacherResult(root);assert.deepEqual(root.children,[]);
  root.banner=true;clearTeacherResult(root);
  assert.deepEqual(root.children,[placeholder]);
  assert.equal(placeholder.style.marginTop,'17px');
  assert.equal(placeholder.style.height,'1411px');
  assert.equal(placeholder.className,'pending-teacher-result');
  root.banner=null;root.firstElementChild=placeholder;
  clearTeacherResult(root);assert.deepEqual(root.children,[placeholder]);
  root.banner=true;
  root.clientHeight=0;clearTeacherResult(root);
  assert.equal(placeholder.style.height,'0px');
  assert.equal(placeholder['aria-busy'],'true');
  assert.equal(placeholder['aria-label'],'Đang mở kết quả');
});
