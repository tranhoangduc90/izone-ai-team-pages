import assert from 'node:assert/strict';
import test from 'node:test';
import {outlineSections} from '../shared/body-outline-ui.mjs';

function outline(summary) {
 const state={activity:'lesson8',outlineOnly:true,responses:{},steps:{
  body1_topic:{status:'passed'},body2_topic:{status:'passed'},
 },...summary};
 return outlineSections(state,{field:()=>'',comments:()=>'',statusLabels:{passed:'Đạt'}});
}

test('Fashion shows completion when the server has accepted the comparison',()=>{
 assert.match(outline({completed:true,relation:'passed'}),/Cả hai thân đã đạt/);
});

test('Fashion distinguishes an opposite direction from unavailable evidence',()=>{
 const mismatch=outline({relation:'fashion_stance',fashionComparison:{chat:'negative',body:'positive'}});
 assert.match(mismatch,/chat, bạn chốt hướng tiêu cực\. Thân bài 2 đang theo hướng tích cực/);

 const unknownChat=outline({relation:'fashion_stance_unknown',fashionComparison:{chat:null,body:'positive'}});
 assert.match(unknownChat,/Chưa xác định được chiều trong chat/);
 const unknownBody=outline({relation:'fashion_stance_unknown',fashionComparison:{chat:'negative',body:null}});
 assert.match(unknownBody,/Chưa xác định được chiều của Thân bài 2/);

 const legacy=outline({relation:'fashion_stance'});
 assert.match(legacy,/Thân bài 2 đang khác lập trường/);
});

