// Isolated browser regression. Only static modules are served, never a real class or API.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {serveDirectory} from './fixtures/static-ui-server.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');

test('Giao bài · bỏ dòng, sửa đích lỗi và chờ đối soát',{timeout:45000},async()=>{
 const server=await serveDirectory(fileURLToPath(new URL('../',import.meta.url)));
 const browser=await chromium.launch({channel:'chrome'});
 const page=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'});
 page.setDefaultTimeout(4000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.route('**/*',route=>{
   const req=route.request();
   if(req.method()!=='GET'||new URL(req.url()).origin!==server.origin)return route.abort();
   if(req.isNavigationRequest())return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="vi"><body class="thuy-live thuy-teacher"></body></html>'});
   return route.continue();
  });
  for(const mode of ['0','3','6','multi','lost','delayed']){
   await page.goto(server.origin+'/progress-log/teacher-thuy.html');
   for(const path of ['styles.css','thuy-live/styles.css','thuy-live/revisions.css'])await page.addStyleTag({url:path});
   await page.evaluate(async mode=>{
    const {createAssignmentDialog}=await import('./teacher-assignment-dialog.js');
    window.calls=[];
    const classes=Array.from({length:8},(_,i)=>({class_id:String(7000+i),class_name:'IC'+(7000+i),student_count:12,can_manage:true}));
    const request=async(path,opts)=>{
     if(path.includes('form-ai-review'))return {hash:'a'.repeat(64),required:false};
     if(path.includes('assignment-sessions')){
      const classId=new URL(path,location.href).searchParams.get('classId');
      if(classId==='7007')await new Promise(resolve=>{window.finishRead=resolve});
      return {availability:{classId,scheduleStatus:'ready',rosterStatus:'verified',rosterCount:12,rosterRevision:'v1',sessions:[{sessionNumber:1,status:'available',date:'2027-01-05',portalTarget:{id:'session-'+classId,startsAt:'2027-01-05T17:00:00+07:00'}}]}};
     }
     if(!path.endsWith('/assign'))throw Error(path);
     const {targets}=opts.body;
     window.calls.push(targets.map(t=>t.classId));
     if(mode==='lost')throw Error('Chưa nhận phản hồi');
     return {delivery:{results:targets.map((t,i)=>window.calls.length===1&&(mode==='multi'?[0,3,6]:[Number(mode)]).includes(i)
      ?{...t,ok:false,error:'CLASS_STATUS_UNAVAILABLE',message:'Chưa nhận bài'}
      :{...t,ok:true,delivery:{...t,rosterCount:12,formVersionId:'v1',publicToken:'22222222-2222-4222-8222-22222222'+t.classId}}).reverse()}};
    };
    window.reads=0;
    const readDelivered=async()=>{
      window.reads++;
      if(window.reads===2)throw Error('Không đọc được');
      return [...classes.slice(0,5).map(c=>({class_id:c.class_id,session_number:1,title:'Bài cũ'})),
        {class_id:'7005',session_number:2,title:'Buổi khác'}];
    };
    createAssignmentDialog({request,readDelivered,getClasses:()=>classes,getPreferredClass:()=>''}).open({source:'library',id:'fixture',title:'Bài thử',publication:{id:'trial',formVersionId:'v1',contentHash:'a'.repeat(64)}});
   },mode);
   const rows=page.locator('.thuy-assignment-target'),send=page.locator('.thuy-assignment-footer .primary');
   const add=()=>page.getByText('+ Thêm lớp nhận bài tập',{exact:true}).click();
   const choose=async(index,id)=>{
    const selects=rows.nth(index).locator('select');
    await selects.first().selectOption(String(7000+id));
    if(id!==7)await selects.last().selectOption('1');
   };
   const remove=i=>rows.nth(i).getByRole('button',{name:/Bỏ dòng/});
   await choose(0,0);await add();await choose(1,0);
   assert.equal(await rows.locator('select[aria-invalid=true]').count(),2);
   assert.ok(await send.isDisabled());
   await remove(1).click();
   assert.ok(await send.isEnabled());
   assert.equal(await rows.first().locator('select').last().inputValue(),'1');
   if(mode==='delayed'){
    await add();await choose(1,7);await remove(1).click();
    await page.evaluate(()=>window.finishRead());
    assert.equal(await rows.count(),1);assert.ok(await send.isEnabled());
    assert.deepEqual(await page.evaluate(()=>window.calls),[]);continue;
   }
   for(let i=1;i<7;i++){await add();await choose(i,i)}
   await send.click();
   const calls=()=>page.evaluate(()=>window.calls);
   assert.equal((await calls())[0].length,7);
   if(mode==='lost'){
    assert.ok(await send.isDisabled());assert.ok(await remove(0).isDisabled());
    assert.match(await send.innerText(),/đối soát/);
    const inspect=page.getByRole('button',{name:'Đọc lại phiếu đã giao'});
    const jump=page.getByRole('button',{name:/^Xem IC/});
    assert.equal(await rows.filter({hasText:'Cùng lớp và buổi'}).count(),5);
    assert.equal(await page.locator('.thuy-delivery-row').count(),0);
    for(const index of [5,6,5]){
      await jump.click();
      assert.ok(await rows.nth(index).evaluate(el=>el.contains(document.activeElement)));
    }
    await inspect.click();
    assert.ok(await jump.isHidden());
    assert.equal(await rows.filter({hasText:'Cùng lớp và buổi'}).count(),0);
    await inspect.click();
    assert.ok(await jump.isVisible());
    assert.equal(await page.evaluate(()=>window.reads),3);
    assert.ok(await send.isDisabled());
    assert.equal((await calls()).length,1);continue;
   }
   if(mode==='multi'){
    await remove(3).click();assert.equal(await rows.count(),6);
    assert.equal(await page.locator('.thuy-delivery-row').count(),4);
   }
   await send.click();
   assert.deepEqual((await calls())[1],mode==='multi'?['7000','7006']:[String(7000+Number(mode))]);
   assert.equal(await rows.getByRole('button',{name:/Bỏ dòng/}).count(),0);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await server.close()}
});
