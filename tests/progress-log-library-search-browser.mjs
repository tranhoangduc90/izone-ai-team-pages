// Chromium, dùng giao diện thật với số liệu và tài khoản thử trên máy chủ cách ly.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname,sep} from 'node:path';
import {createRequire} from 'node:module';
import {homedir} from 'node:os';
const playwright=process.env.PLAYWRIGHT_PACKAGE||(process.platform==='win32'
  ? resolve(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json')
  : import.meta.url);
const {chromium}=createRequire(playwright)('playwright');
const root=resolve(process.env.PROGRESS_LOG_PAGES_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const id=n=>'aaaaaaaa-aaaa-4aaa-8aaa-'+String(n).padStart(12,'0');
async function fixture(t){
  const server=createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://fixture');
      if(url.pathname==='/host'){
        const teacher=await readFile(resolve(root,'progress-log/teacher-thuy.html'),'utf8');
        const style=(teacher.match(/<link[^>]+stylesheet[^>]*>/g)||[]).join('');
        res.setHeader('content-type','text/html;charset=UTF-8');
        res.end('<!doctype html><html lang="vi"><head><base href="/progress-log/">'+style+
          '<meta name="viewport" content="width=device-width,initial-scale=1"></head><body class="thuy-live thuy-teacher"><main id="host"></main></body></html>');return;
      }
      const path=resolve(root,'.'+url.pathname);
      if(!path.startsWith(root+sep))throw Error();
      res.setHeader('content-type',{'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}[extname(path)]||'text/plain');
      res.end(await readFile(path));
    }catch{res.writeHead(404);res.end();}
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>server.close());
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({channel:'chrome',headless:true});
  t.after(()=>browser.close());
  return {origin,browser};
}

test('Phân biệt tải, lỗi, quyền, kho rỗng, từ khóa và phân trang trong bốn kho',async t=>{
 const {browser,origin}=await fixture(t);
 const page=await browser.newPage(),errors=[];page.setDefaultTimeout(5500);
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/demo/thuy.html*',r=>r.fulfill({contentType:'text/html',body:'Bài mẫu'}));
 await page.goto(origin+'/host');
 await page.evaluate(async()=>{
   const {createFormLibrary}=await import('/progress-log/teacher-form-library.js');
   const entries=Array.from({length:26},(_,i)=>({id:'e'+i,title:i?'Phiếu '+i:'Đường   đến lớp',itemCount:2}));
   window.mode='delay';window.calls=[];
   const request=async path=>{
     calls.push(path);
     if(path.endsWith('scope=izone')){
       const current=mode;
       if(current==='deny')throw Object.assign(Error('Từ chối'),{status:403});
       if(current==='fail')throw Error('Mất mạng');
       if(current==='delay')await new Promise(resolve=>{window.release=resolve;});
       return {entries:current==='zero'?[]:entries,canBrowsePeerLibrary:true};
     }
     if(path.startsWith('/teacher/peer-library?')){
       const q=new URL(path,location.href).searchParams;
       const hit=!q.get('query')||q.get('query')==='duong den';
       return {teachers:[{id:'t',name:'Người thử'}],counts:{'56':0,'67':+hit,all:+hit},available:3,
         entries:hit?[{id:'e0',title:'Đường đến lớp',kind:'draft',status:'draft',courseCode:'67',
           updatedAt:'2026-11-15T00:00:00Z',teacher:{name:'Người thử'},itemCount:1}]:[],nextOffset:null};
     }
     if(path.includes('/form-drafts?scope=personal')){
       if(!path.includes('after=2'))return {drafts:[{id:'d',scope:'personal',title:'Viết',revision:1}],next:{after:'2'}};
       if(window.extraFailed!==true){window.extraFailed=true;throw Error('Chậm');}
       return {drafts:[{id:'e',scope:'personal',title:'Đường đến lớp',revision:2}]};
     }
     if(path.endsWith('/e0'))return {entry:entries[0]};
     if(path.endsWith('preview-grant'))return {grant:'demo'};
     return {entries:[]};
   };
   window.lib=createFormLibrary({host:document.getElementById('host'),request,getClassContext:()=>({courseCode:'67'})});
   window.first=lib.refresh();
 });
 const find=page.getByRole('searchbox'),txt=m=>page.getByText(m,{exact:true}).first().waitFor();
 const tab=pattern=>page.getByRole('tab',{name:pattern}),click=name=>page.getByRole('button',{name,exact:true}).click();
 await txt('Đang đọc kho…');assert.doesNotMatch(await page.locator('#host').innerText(),/Chưa có bài|0 bài/u);
 await find.fill('bài_sai');await page.evaluate(()=>{release();return first;});
 await txt('Không tìm thấy bài phù hợp.');await txt('0 / 26 bài tập');
 const before=await page.evaluate(()=>calls.length);await click('Xóa tìm kiếm');
 assert.equal(await find.evaluate(e=>e===document.activeElement),true);
 assert.equal(await page.evaluate(()=>calls.length),before);
 assert.equal(await page.locator('.thuy-library-name').count(),26);
 await find.fill('  duong  dEn  ');await txt('1 / 26 bài tập');
 await page.locator('.thuy-library-name').click();await page.locator('iframe').waitFor();await click('Đóng');
 await txt('1 / 26 bài tập');await find.press('Control+a');await find.press('Backspace');
 await txt('26 bài tập');await find.fill('Đường đến');await tab(/Kho cá nhân/).click();
 await txt('Không tìm thấy bài phù hợp.');await click('Tải thêm bản trong Kho cá nhân');
 await click('Thử tải thêm lần nữa');await txt('1 / 2 bài tập');
 await page.evaluate(()=>lib.setUsed([{assignment_id:'q',title:'Đường đến',class_name:'Lớp mẫu',session_number:3}]));
 await tab(/Phiếu đã giao/).click();await txt('1 / 1 bài tập');await find.fill('xxxxx');await click('Xóa tìm kiếm');await txt('Đường đến');
 await tab(/Kho giảng viên/).click();
 const owner=page.getByRole('combobox',{name:'Lọc theo giảng viên'});
 await owner.selectOption('t');await find.fill('xxxxx');await click('Xóa tìm kiếm');
 await txt('Đường đến lớp');assert.equal(await owner.inputValue(),'t');
 const last=await page.evaluate(()=>calls.at(-1));assert.match(last,/ownerId=t/u);assert.match(last,/courseCode=67/u);
 assert.doesNotMatch(last,/query=/u);
 await find.fill('   duong   den    ');await txt('Đường đến lớp');
 await tab(/Kho chung/).click();await find.fill('ghi nhớ');
 const load=mode=>page.evaluate(mode=>{window.mode=mode;return lib.refresh();},mode);
 await load('fail');await page.evaluate(()=>{mode='zero';});await click('Thử đọc lại kho');
 await txt('Chưa có bài chuẩn trong Kho chung.');assert.equal(await find.inputValue(),'ghi nhớ');
 await page.evaluate(()=>{mode='delay';window.old=lib.refresh();lib.clear();mode='zero';return lib.refresh();});
 await page.evaluate(()=>{release();return old;});
 await txt('Chưa có bài chuẩn trong Kho chung.');assert.equal(await find.inputValue(),'');
 await load('deny');await txt('Bạn chưa có quyền đọc kho. Hãy kiểm tra tài khoản đăng nhập.');
 assert.equal(await tab(/Kho giảng viên/).count(),0);assert.deepEqual(errors,[]);
});
