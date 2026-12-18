const assignment = {
  id:'fashion-demo', title:'Lesson 9 · Chạy theo mốt thời trang',
  question:'Nowadays in many countries, people are following the latest fashion, hairstyles and so on.\nWhy are they so influenced by fashion? Is this a positive or a negative development?',
  experience:'lesson9-fashion-writing-v1'
};
// Synthetic response for the assigned introduction, first body paragraph and conclusion.
const sentences = [
  ['In many countries, people follows the latest trends in clothing and hairstyles.', 'follows','follow','Chủ ngữ “people” là số nhiều nên động từ ở dạng nguyên mẫu.'],
  ['I believe this is largely because of social media, and I see it as a negative development.','','','Câu này trả lời cả hai vế của đề và nêu rõ quan điểm.'],
  ['One major reason is that young people are exposed with fashion content every day.','exposed with','exposed to','Dùng cấu trúc “be exposed to something” khi nói về việc thường xuyên tiếp xúc với một nội dung.'],
  ['For example, a student may see the same jacket in several short videos on her way to school.','','','Ví dụ cụ thể hóa việc một xu hướng xuất hiện lặp lại trong thời gian ngắn.'],
  ['Each creator presents it as a must-have item for this season.','','','“It” thay cho chiếc áo ở câu trước nên người đọc dễ theo dõi.'],
  ['After seeing it repeatedly, she may think that everyone already have one.','have','has','“Everyone” đi với động từ số ít.'],
  ['She might worry about looking out of place if she wears her old coat.','','','Ý này giải thích vì sao việc nhìn thấy một món đồ lại tạo áp lực mua hàng.'],
  ['As a result, she may spend money for a new jacket even though her old one is still warm.','spend money for','spend money on','Dùng “spend money on” trước món đồ được mua.'],
  ['This pressure can make students to buy things they do not need.','make students to buy','make students buy','Sau “make + người” dùng động từ nguyên mẫu không có “to”.'],
  ['In conclusion, social media makes new styles seem more common than they really are.','','','Câu kết đã tóm tắt đúng cơ chế tác động của mạng xã hội.'],
  ['I consider this trend harmful because it encourages unnecessary spending.','','','Lập trường nhất quán với mở bài và có lý do rõ ràng.']
];
const items = sentences.map(([original_text,from,to,explanation],i) => {
  const start=original_text.indexOf(from);
  return {item:i+1,original_text,explanation,decision:from?'FIX':'KEEP',issues:[],
    revised_text:from?original_text.replace(from,to):original_text,
    highlights:from?[{original:{start,end:start+from.length},revised:{start,end:start+to.length},reason:explanation}]:[]};
});
const text = items.map((s,i)=>(i===0?'':[2,9].includes(i)?'\n\n':' ')+s.original_text).join('');
const initial = {items,feedback:'',trcc:[
  'Điểm sáng của bài làm',
  'Em trả lời cả hai câu hỏi ngay ở mở bài. Ví dụ chiếc áo khoác giúp người đọc thấy rõ vì sao một học sinh lại muốn mua đồ mới dù áo cũ vẫn dùng tốt.',
  'Task Response · Trả lời yêu cầu đề bài',
  'Chuỗi lập luận (A → X → B) của em khá rõ. Một kiểu áo xuất hiện liên tục trên mạng → người xem tưởng ai cũng có và sợ mình lạc lõng → người xem mua theo.',
  'Điểm cần làm rõ',
  'Ở câu “Each creator presents it as a must-have item”, em có thể nói rõ hơn vì sao học sinh tin những người này. Chẳng hạn, các video đến từ nhiều bạn cùng tuổi nên em ấy tưởng đây là lựa chọn phổ biến trong nhóm bạn của mình.',
  'Coherence and Cohesion · Mạch bài',
  'Câu cuối thân bài chuyển sang chuyện chi tiêu. Để đoạn này tập trung vào nguyên nhân, em có thể chốt bằng “This fear of standing out explains why even students who like their own clothes may copy a trend.”',
  'Khi sửa bài, em hãy kiểm tra lại động từ sau “people” và “everyone” ở thẻ nhận xét từng câu.'
].join('\n\n')};
const key='tour:fashion:teacher:v1';

export {assignment, initial, text, key};
