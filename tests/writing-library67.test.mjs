import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source = readFileSync(new URL('../writing-handouts/js/library67.js',import.meta.url),'utf8');
function node() {
  return {classList:{toggle(){}},dataset:{},children:[],append(...items){this.children.push(...items)},
    addEventListener(event,handler){this[event]=handler}};
}
for (const classRef of ['IC2363','IC2376','IC9999']) {
  test('Writing library actions stay scoped to '+classRef,async()=>{
    const opened=[], copied=[];
    const status={classList:{toggle(key,value){status[key]=value}}};
    const context = {
      URL, location:{href:'https://example.org/writing-handouts/library67.html?class=OLD&from=lesson8'},
      document:{createElement:node,getElementById:()=>status},
      window:{open:(url,target,features)=>{assert.equal(target,'_blank');assert.equal(features,'noopener');opened.push(url)}},
      navigator:{clipboard:{writeText:async url=>copied.push(url)}},
      boot:()=>{},createTeacherAuthState:node,createTeacherSessionClient:node
    };
    const {lessons,renderHandout}=runInNewContext(source.replace(/^import .*$/gm,'')
      .split('\nfunction render()')[0]+'\n;({lessons,renderHandout})',context);
    assert.ok(lessons.includes(4)&&lessons.includes(9));
    for(const number of lessons){
      const activity='lesson'+number;
      const item={number,activity,lesson:{title:activity},allowed:[{classRef,className:classRef}]};
      const body=renderHandout(item,classRef).children[1];
      const buttons=body.children.at(-1).children;
      assert.deepEqual(buttons.map(b=>b.textContent),['Xem handout','Sao chép link học viên','Xem dashboard']);
      assert.ok(buttons.every(b=>!b.disabled));
      if(number===9)assert.ok(body.children.some(n=>/không tự nhập ý.*Homework.*8/.test(n.textContent)));
      for(const b of buttons)await b.click();
      const base='https://example.org/writing-handouts/'+activity+'/';
      assert.equal(opened.shift(),base+'?class='+classRef);
      assert.equal(copied.shift(),base+'?class='+classRef);
      assert.equal(opened.shift(),base+(number===4?'dashboard':'teacher')+'.html?class='+classRef);
      const locked=renderHandout(item,'OTHER').children[1].children.at(-1).children;
      assert.deepEqual(locked.map(b=>b.disabled),[false,true,true]);
      const guidance=n=>/không tự nhập ý/.test(n.textContent);
      assert.equal(body.children.some(guidance),number===9);
      assert.equal(body.children[1].textContent,activity);
      assert.equal(body.children[2].textContent,'Lớp bạn có quyền xem: '+classRef);
      assert.equal(body.children.at(-1).className,'handout-actions');
      assert.deepEqual(buttons.map(b=>b.className),['button button-secondary','button button-primary','button button-quiet']);
      assert.equal(status.textContent,'Đã sao chép link “'+activity+'” cho lớp '+classRef+'.');
      const blocked=renderHandout(item,'OTHER').children[1];
      assert.equal(blocked.children[0].children[1].textContent,'Chưa mở cho OTHER');
      const prompt=renderHandout({...item,lesson:{...item.lesson,topic:'Question'}},classRef).children[1].children[2];
      assert.equal(prompt.textContent,'Question');
      assert.equal(prompt.lang,'en');
      assert.equal(blocked.children.some(guidance),false);
      locked[0].click();
      assert.equal(opened.shift(),base);
      for(const lesson of [null,item.lesson]){
        const failed=renderHandout({...item,lesson,failed:true},classRef).children[1];
        assert.equal(failed.children[0].children[1].textContent,'Chưa tải được dữ liệu');
        assert.equal(failed.children.length,3);
        assert.deepEqual(failed.children.at(-1).children.map(b=>b.disabled),[!lesson,true,true]);
      }
      const write=context.navigator.clipboard.writeText;
      context.navigator.clipboard.writeText=async()=>{throw Error('blocked')};
      await buttons[1].click();
      assert.equal(status.error,true);
      assert.match(status.textContent,/mở handout.*sao chép/);
      context.navigator.clipboard.writeText=write;
    }
  });
}
