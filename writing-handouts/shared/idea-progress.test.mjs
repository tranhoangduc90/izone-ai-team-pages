import test from 'node:test';
import assert from 'node:assert/strict';
import {depthChoice,supplementalField} from './idea-progress.mjs';
import {syncTeacherIdeas} from './multi-body-teacher.mjs';

const passed={status:'passed'},draft={status:'draft'};
const policy={minimum:[1,2],depth:[1]};
test('Đọc một ý khi tạm ngừng, giữ đường làm Ý 2 và tắt riêng lượt Check mới',()=>{
 const view={bodyIndex:1,ideaPolicy:policy,depthPaused:true,steps:{si1:passed,si2:draft},responses:{a2:'nháp'}};
 const html=depthChoice(view);
 assert.match(html,/Tiếp tục làm ý 2/);
 assert.doesNotMatch(html,/data-depth=/);
 assert.match(depthChoice({...view,oneIdeaBodies:[1]}),/Quay lại làm Ý 2/);
 assert.match(depthChoice({...view,depthPaused:false}),/vẫn được giữ trong nháp/);
 assert.equal(supplementalField({...view,steps:{body1_si1:passed,body1_si2:draft}},'body2_idea2'),false);
});
test('Màn giáo viên theo đúng bản một ý, quay lại hai ý mà vẫn giữ ô và nhận xét',()=>{
 const block={},row={},status={},title={},data={
  '[data-field-box="body1_idea2"]':block,'[data-field-box="body1_a2"]':{closest:()=>row},
  '[data-depth-status="1"]':status,'[data-history="section-body1_si2"] .section-title':title
 };
 const content={querySelector:k=>data[k]};
 const session={steps:{body1_depth:passed},ideaPolicy:policy,oneIdeaBodies:[1],responses:{body1_idea2:'giữ nháp'}};
 syncTeacherIdeas(content,session);
 assert.equal(block.hidden,true);assert.equal(row.hidden,true);
 assert.match(status.textContent,/đã đạt với 1 ý/);assert.match(title.textContent,/Độ sâu/);
 syncTeacherIdeas(content,{...session,oneIdeaBodies:[]});
 assert.equal(block.hidden,false);assert.equal(row.hidden,false);assert.equal(status.hidden,true);
 assert.ok(session.responses.body1_idea2);
});
