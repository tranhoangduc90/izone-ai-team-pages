// Chỉ dùng hồ sơ giả và mô-đun thật. Chạy trong trình duyệt ở origin cục bộ.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const {chromium}=(process.env.QA_PLAYWRIGHT_PATH ? createRequire(import.meta.url)(process.env.QA_PLAYWRIGHT_PATH)
 : createRequire('C:/Users/ADMIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json')('playwright'));
const root=fileURLToPath(new URL('../',import.meta.url)),uid=n=>`b0000000-0000-4000-8000-${String(n).padStart(12,'0')}`;

test('Progress Log · cây câu hỏi, lượt gọi, nhận xét hai phần và danh sách lớp',{timeout:180000},async()=>{
 const server=createServer(async(req,res)=>{try{const file=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!file.startsWith(resolve(root)+sep))throw Error('Denied');res.setHeader('content-type',{'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.woff2':'font/woff2'}[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.writeHead(404);res.end();}});
 await new Promise(done=>server.listen(0,'127.0.0.1',done));const origin=`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({...(process.env.QA_CHROMIUM_PATH ?
   {executablePath:process.env.QA_CHROMIUM_PATH,args:['--disable-dev-shm-usage','--no-zygote']} : {channel:'chrome'}),headless:true}),ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:1000}}),page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
 try{
   await page.route(origin+'/check',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="vi"><meta charset="utf-8"><link rel="stylesheet" href="/progress-log/speaking-results.css"><body class="thuy-teacher thuy-live"><main></main></body></html>'}));
   await page.goto(origin+'/check');
   const L=selector=>page.locator(selector);
   const observations=await page.evaluate(async()=>{
     const load=file=>import('/progress-log/'+file+'.js');
     const {renderTeacherClassPortal}=await load('teacher-class-portal');
     const {renderThuyAnalytics,questionTone}=await load('thuy-live/question-analytics');
     const {renderSpeakingRoster,speakingScore}=await load('thuy-live/speaking-results');
     const {commentEditor}=await load('teacher-session-comments');
     const {speakingPhrases}=await load('speaking-phrases');
     const card=()=>document.querySelector('main').appendChild(document.createElement('div'));
     const catalog=card(),classes=[{class_id:'9101',class_name:'IC9101',class_status:'on_going'}, {class_id:'9102',class_name:'IC9102',can_manage:false}];
     const refresh=renderTeacherClassPortal(catalog,{classes,assignments:[],onOpen(){},pending:true});
     const search=catalog.querySelector('input');search.focus();search.value='ic9102';search.dispatchEvent(new Event('input'));
     classes[1].class_status='on_going';refresh();
     const filtered=[catalog.querySelector('.thuy-class-card')?.innerText,document.activeElement===search,search.value];
     const root=card(),branches=[10,90],items=[];
     const blocks=branches.map((n,i)=>({blockId:'block'+i,title:i?'Speaking':'Reading',items:Array.from({length:n},(_,j)=>{
       const position=items.length+1,itemVersionId='item'+position,objective=position!==10;
       const answers=position<=10?12:0,wrong=+(position===3),partial=+(position===4),pending=+(position===5);
       const correct=answers-wrong-partial-pending;
       items.push({position,itemVersionId,objective,counts:{answered:answers,submitted:answers,incorrect:wrong,graded:answers,correct,unanswered:0},
        answeredOnly:{correct,incorrect:wrong,partial,pending},choices:[],studentResults:[]});
       return {position,itemVersionId,kind:objective?'quiz':'survey',prompt:'Nội dung câu '+position+' '+('văn bản dài '.repeat(7)),
        interactionType:'short_text',skillCodes:[i?'speaking':'reading']};
     })}));
     const analytics={assignmentId:'abc',formVersionId:'def',answerTree:true,items,rosterCount:17,submittedCount:12,parts:[]};
     window.tree=()=>renderThuyAnalytics(root,analytics,{definition:{blocks},
       readResponses:async()=>({assignmentId:'abc',formVersionId:'def',students:[]}),syncResponses:async()=>{}});
     window.tree();
     const sample=items[0];
     const mixed=questionTone({...sample,counts:{answered:12,draftAnswered:1}},blocks[0].items[0]);
     const score=speakingScore({checkpoints:[{blockId:'b'}],checkpointScores:[{blockId:'b',scoreEarned:0,maxScore:9}]});
     const final=speakingScore({submissionId:'one'},{submissionId:'one',gradingResult:{items:[{scoreEarned:6,maxScore:9,verdict:'partial'}]}});
     const students=[['c','Chưa làm',null,null],['a','Đỗ Ánh',2,2],['b','Đỗ Ánh',2,1],['d','Đã làm',0,null]].map(([studentRef,name,count,latest])=>({studentRef,name,speakingStats:{count,latest}}));
     const list=card();
     const dashboard={assignmentId:'one',classId:'9102',sessionNumber:3,students};
     window.writes=[];
     window.paint=(move=false,canEdit=true)=>{
       if(move)students[1].speakingStats.count=1;
       renderSpeakingRoster(list,{reviewerKey:'teacher@example.test',canEdit,dashboard,liveByStudent:new Map(),hasDraft:student=>window.badge&&student.studentRef==='a',onOpen(){},
        mount:(cell,student)=>{
          const target={classId:dashboard.classId,studentRef:student.studentRef,sessionNumber:3};
          const request=async(path,opts={})=>{
            if(opts.method){window.writes.push(opts.body);throw Error('unexpected write');}
            return {...target,speakingEnabled:true,previous:{displaySessionNumber:2,sessionNumber:2,revision:3,quote:'Chú ý âm cuối.',noteText:'Chú ý âm cuối.',digest:'d'}};
          };
          const editor=commentEditor({target,reviewerKey:'teacher@example.test',studentName:student.name,comment:null,compact:true,
            allowSpeaking:true,request,current:()=>cell.isConnected,host:cell});
          cell.append(editor.element);
        }});
     };
     window.paint();
     return {score,final,mixed,bank:speakingPhrases,filtered};
   });
   assert.equal(observations.mixed,'pending');
   assert.deepEqual(observations.score,{earned:0,total:9,provisional:true});
   assert.deepEqual(observations.final,{earned:6,total:9,provisional:false});
   const cells=L('.results-question');
   assert.equal(await cells.count(),100);
   const tone=i=>cells.nth(i-1).getAttribute('data-tone');
   assert.deepEqual(await Promise.all([1,2,3,4,5,10,11].map(tone)),['good','good','bad','partial','pending','survey','empty']);
   assert.equal(await cells.nth(10).innerText(),'Câu 1');
   await cells.nth(2).click();
   assert.match(await L('.thuy-question-card').innerText(),/11 đúng · 1 sai/);
   assert.doesNotMatch(await L('.results-branch').first().innerText(),/văn bản dài|11 đúng/);
   await L('.results-tree details summary').last().click();
   await page.evaluate(()=>{for(let i=0;i<3;i++)window.tree()});
   assert.equal(await L('.results-tree details').last().evaluate(el=>el.open),false);
   assert.equal(await cells.nth(2).getAttribute('aria-pressed'),'true');
   const order=()=>L('.speaking-table tr[data-student]').evaluateAll(rows=>rows.map(row=>row.dataset.student).join(''));
   assert.equal(await order(),'dbac');
   await L('.speaking-sort').click();assert.equal(await order(),'badc');
   await L('.speaking-sort').click();
   const query=L('.speaking-top input');await query.fill('do anh');assert.equal(await order(),'ba');await query.fill('');
   await L('[data-student="a"] .speaking-toggle').click();
   const choice=L('.speaking-choice'),list=L('.speaking-suggestion'),fields=L('.speaking-current textarea:visible'),button=L('.speaking-save');
   await choice.first().waitFor();assert.equal(await fields.count(),2);
   await fields.first().fill('   ');assert.equal(await button.isEnabled(),false);
   for(const k of [0,1]){
     for(const [i,family] of observations.bank.entries()){
       for(const [j,pair] of family.pairs.entries()){
          await fields.nth(k).fill('Tự gõ');
          await choice.nth(k*5+i).click();
          assert.equal(await list.count(),5);
          const [label,text]=pair[1-k];
          assert.equal(await list.nth(j).innerText(),label);
          await list.nth(j).click();
          assert.equal(await fields.nth(k).inputValue(),'Tự gõ '+text);
          assert.equal(await list.count(),0);
       }
     }
   }
   assert.deepEqual(observations.bank[0].pairs[1][0],['Từ loại','Em dùng sai dạng từ và sai vị trí từ loại trong câu.']);
   await fields.last().fill('');await fields.first().fill('a'.repeat(990));assert.equal(await button.isEnabled(),true);
   await fields.first().fill('a'.repeat(991));assert.equal(await button.isEnabled(),false);
   await fields.first().fill('Giữ nguyên khi đổi thứ tự');await fields.first().focus();
   assert.ok(await page.evaluate(()=>{
     const focus=document.activeElement,pos=focus.selectionStart;
     document.body.style.paddingBottom='1200px';
     focus.scrollIntoView({block:'center'});
     const top=focus.getBoundingClientRect().top;
     window.badge=true;
     for(let i=0;i<3;i++)window.paint();window.paint(true);
     if(Math.abs(focus.getBoundingClientRect().top-top)>2)return false;
     return focus===document.activeElement&&focus.selectionStart===pos&&focus.value==='Giữ nguyên khi đổi thứ tự';
   }));
   assert.equal(await order(),'dabc');
   await choice.first().click();await page.keyboard.press('Escape');
   assert.equal(await list.count(),0);assert.ok(await choice.first().evaluate(e=>document.activeElement===e));
   await page.keyboard.press('Tab');assert.ok(await choice.nth(1).evaluate(e=>document.activeElement===e));
   await page.keyboard.press('Escape');assert.equal(await L('.speaking-entry').count(),0);
   await page.evaluate(()=>window.paint(false,false));assert.equal(await L('.speaking-toggle:visible').count(),0);
   assert.deepEqual(await page.evaluate(()=>window.writes),[]);assert.deepEqual(errors,[]);
   assert.match(observations.filtered[0]||'',/Chỉ đọc/);
   assert.match(observations.filtered[0],/Chưa giao bài/);
   assert.deepEqual(observations.filtered.slice(1),[true,'ic9102']);
 }finally{await browser.close();server.closeAllConnections();server.close();}
});
