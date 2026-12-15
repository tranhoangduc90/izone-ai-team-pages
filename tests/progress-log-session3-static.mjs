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
  const prefix='/izone-ai-team-pages/progress-log/releases/'+version+'/';
  function checked(url){
    assert.ok(url.startsWith(prefix), url);
    const file=url.slice(prefix.length);
    assert.match(file,/^(?:[\w-]+\/)+[\w.-]+\.(?:html|js|css)$/u);
    const rows=assets.filter(row=>row.path===url);
    assert.equal(rows.length,1,url);
    const bytes=fs.readFileSync(path.join(root,'progress-log/releases',version,file));
    assert.equal(bytes.length,rows[0].bytes,url);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),rows[0].sha256,url);
    const bundle=file.match(/^progress-log\/entry-([a-f0-9]{16})\.css$/u);
    if(bundle)assert.equal(bundle[1],rows[0].sha256.slice(0,16),url);
    return bytes.toString();
  }
  const core=checked(prefix+'progress-log/styles.css');
  assert.equal(core,styles);
  const keywords=checked(prefix+'progress-log/thuy-live/keyword-selection.css');
  const combined=core.replace("@import url('./thuy-live/keyword-selection.css');",keywords+'\n').trimEnd();
  assert.ok(combined.includes(keywords.trimEnd()));
  for(const [entry,script] of [
    ['index','app'],['thuy','app'],['teacher','teacher'],['teacher-thuy','teacher'],
    ['journey','journey'],['student','student-portal']
  ]){
    const file='progress-log/'+entry+'.html';
    assert.ok(read(file).includes('data-fallback="'+version+'"'),file);
    const html=checked(prefix+file);
    const scripts=[...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/giu)].map(m=>m[1]);
    assert.ok(scripts.includes(prefix+'progress-log/'+script+'.js'),entry);
    scripts.forEach(checked);
    const sheets=[...html.matchAll(/<link\b(?=[^>]*\brel=["']stylesheet["'])[^>]*\bhref=["']([^"']+)["']/giu)].map(m=>m[1]);
    const css=sheets.map(checked);
    assert.ok(css.some(text=>text===core||text.includes(combined)),entry+' thiếu CSS dùng chung');
  }
});
