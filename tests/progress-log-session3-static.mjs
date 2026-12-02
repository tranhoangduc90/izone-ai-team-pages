import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');
const app = read('progress-log/app.js');
const styles = read('progress-log/styles.css');
const teacher = read('progress-log/teacher.js');
const studentHtml = read('progress-log/index.html');
const teacherHtml = read('progress-log/teacher.html');

test('renderer có chuỗi lập luận với ô điền nằm giữa hai mắt xích', () => {
  assert.match(app, /reasoning_chain_completion/);
  assert.match(app, /beforeText/);
  assert.match(app, /afterText/);
  assert.match(styles, /\.reasoning-chain/);
  assert.match(styles, /\.reasoning-chain-input/);
});

test('ô Vấn đề khác vẫn chỉ hiện theo lựa chọn điều khiển và dọn câu trả lời không áp dụng', () => {
  assert.match(app, /conditional_other_text/);
  assert.match(app, /visibleWhenItemVersionId/);
  assert.match(app, /refreshConditionalQuestions/);
  assert.match(app, /delete state\.responses\[item\.itemVersionId\]/);
});

test('học viên và giảng viên dùng số câu hiển thị của bản gốc', () => {
  assert.match(app, /item\.displayNumber \|\| String\(item\.position\)/);
  assert.match(teacher, /item\.displayNumber\s*\|\|\s*item\.position/);
});

test('dashboard không tạo thẻ rỗng cho câu phụ đang không áp dụng', () => {
  assert.match(teacher, /conditional_other_text/);
  assert.match(teacher, /filter\(item =>/);
});

test('giao diện mới có responsive mobile và không thêm khối Việc tiếp theo', () => {
  assert.match(styles, /@media \(max-width: 640px\)/);
  assert.doesNotMatch(studentHtml, /VIỆC TIẾP THEO/i);
});

test('mỗi cửa vào dùng JavaScript và CSS cùng gói bất biến với manifest', () => {
  const {version,assets}=JSON.parse(read('progress-log/release.json'));
  assert.match(version,/^[a-f0-9]{16}$/);
  const release=`progress-log/releases/${version}/progress-log`;
  const prefix=`/izone-ai-team-pages/${release}`;
  for(const [entry,html,script] of [['index.html',studentHtml,'app.js'],['teacher.html',teacherHtml,'teacher.js']]){
    assert.ok(html.includes(`data-fallback="${version}"`));
    const immutable=read(`${release}/${entry}`);
    for(const asset of [script,'styles.css']){
      assert.ok(immutable.includes(`${prefix}/${asset}`));
      const listed=assets.find(row=>row.path===`${prefix}/${asset}`);
      assert.ok(listed,`${entry} phải dùng asset đã đăng ký`);
      const bytes=fs.readFileSync(path.join(root,release,asset));
      assert.equal(bytes.length,listed.bytes);
      assert.equal(createHash('sha256').update(bytes).digest('hex'),listed.sha256);
    }
  }
});
