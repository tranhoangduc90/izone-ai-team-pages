// Dữ liệu giả: kiểm danh sách mặc định và giữ lớp chưa có phiếu cho bộ soạn.
import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
import {resolveTeacherAssignment} from '../progress-log/teacher-entry-context.js';
const source=await readFile(new URL('../progress-log/teacher.js',import.meta.url),'utf8');
test('Giao diện chuẩn: Hành trình mặc định hiện lớp có Progress Log, có thể đọc lớp được cấp khác',async()=>{
 const showAll={checked:false},elements={overviewClassSelect:{value:''},teacherClassSelect:{},teacherName:{},teacherAccessView:{},teacherWorkspace:{}};
 const state={authGeneration:1,authenticated:true},selected=new Map(),requests=[];let editorClasses,loaded=0,overviews=0;
 const classes=[{class_id:'1294',class_name:'IC2305'},{class_id:'1200',class_name:'IC2264'},{class_id:'1000',class_name:'Lớp đã dạy'}];
 const warning={setAttribute(){},replaceChildren(...args){this.content=args;}};
 const classPortal={hidden:false,contains:node=>node===warning};
 const context={classPortal,config:{},beginScreen(){},state,elements,window:{},THUY_UI:false,resolveTeacherAssignment,URLSearchParams,
  editorRequest:undefined,editorWorkspace:undefined,async loadOverviewViews(){overviews++;},
  editorModule:async()=>({}),editorHost:{},editorStatus:{},thuyLayout:null,restoreEditor:null,location:{href:'https://example.test/progress-log/teacher.html'},document:{getElementById(){return showAll;},createElement(tag){return tag==='div'?warning:{addEventListener(){}};}},setNotice(){},renderLibrary(){},refreshAssignmentSelect(){},
  switchPanel(panel){classPortal.hidden=panel!=='classes';context.showClassReadWarning();},
  formEditor:{setWorkspace(value){editorClasses=value.classes;}},loadCourseOverview(){loaded++;},
  fillSelect(element,rows){selected.set(element,rows);element.value=rows[0]?.class_id || '';},
  apiRequest:async path=>{requests.push(path);return {reviewer:{name:'Giảng viên giả',email:'fixture@example.test'},classes,assignments:[{class_id:'1294',session_number:8}]};}};
 vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf('function prepareEditor('),source.indexOf('async function updateClassLabels(')),context);
 vm.runInContext(source.slice(source.indexOf('function withRosterUpdateCapability('),source.indexOf('async function publishReflection(')),context);
 await context.loadWorkspace();assert.deepEqual(selected.get(elements.overviewClassSelect).map(c=>c.class_name),['IC2305']);
 assert.equal(overviews,1);
 assert.equal(editorClasses,undefined);
 assert.equal(warning.hidden,true);
 assert.deepEqual(requests,['/teacher/options?view=entry']);
 await Promise.all([context.prepareEditor(),context.prepareEditor()]);
 assert.deepEqual(requests,['/teacher/options?view=entry','/teacher/options?includeOrigins=1']);
 assert.equal(editorClasses.length,3);assert.equal(selected.get(elements.teacherClassSelect).length,3);
 showAll.checked=true;showAll.onchange();assert.equal(selected.get(elements.overviewClassSelect).length,3);assert.equal(loaded,1);
 showAll.checked=false;showAll.onchange();assert.equal(selected.get(elements.overviewClassSelect).length,1);
 // Mở lại danh sách trước khi mô phỏng mất mạng. Cảnh báo chỉ hiện trên màn lớp.
 context.switchPanel('classes');assert.equal(classPortal.hidden,false);
 const previous=state.classes,request=context.apiRequest;
 context.apiRequest=async()=>{throw Error('Tạm mất liên lạc');};
 await assert.rejects(context.loadWorkspace(),/Tạm mất liên lạc/);
 assert.equal(overviews,2);
 assert.equal(warning.hidden,false);
 assert.equal(warning.content.at(-1).textContent,'Thử lại');
 assert.equal(state.classes,previous);
 assert.equal(selected.get(elements.overviewClassSelect).length,1);
 context.apiRequest=request;
 await context.loadWorkspace();
 assert.equal(overviews,3);assert.equal(context.editorWorkspace.readProblem,null);
 context.switchPanel('classes');assert.equal(warning.hidden,true);assert.deepEqual(warning.content,[]);
 assert.equal(selected.get(elements.overviewClassSelect).length,1);
});
