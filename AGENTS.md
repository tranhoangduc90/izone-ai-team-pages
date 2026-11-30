# AGENTS.md — izone-ai-team-pages (Frontend Pages)

**Favicon chung — Đức yêu cầu 05/11/2026:** mọi web trong Pages dùng đúng biểu tượng logo của Progress Log tại `shared/izone-favicon.svg`, gồm trang học viên, giảng viên, bài mới và demo. Khai báo một `<link rel="icon" type="image/svg+xml">` với đường dẫn tương đối đúng theo URL và `<base>`; không dùng `data:,` hoặc icon chữ tự vẽ. Giữ các gói release bất biến; cập nhật qua gói mới. Xem [hướng dẫn và cách kiểm](docs/IZONE_FAVICON.md).

## 1. Phạm vi

**Bảo toàn giao diện khi sửa hoặc tạo sản phẩm:** đọc [mốc master #170 và cách kiểm consumer](docs/MASTER170_INTERFACE_MEMORY.md). Kế thừa theme/adapter và bản sửa đã phát; không phục hồi Nunito/palette/DOM cũ từ skill/demo khi sản phẩm đã chuyển. Web mới trong phạm vi mặc định dùng master; lesson mới dùng engine/giao diện hiện hành. Giữ ngoại lệ toàn bộ Test, Progress Log và mọi handout Writing SW cùng nguồn dùng chung liên quan. Kiểm đúng màn/popup/trạng thái và consumer chịu tác động, kể cả nhóm loại trừ; báo rõ phần chưa kiểm. Đây là hướng dẫn chất lượng, không thêm cổng công cụ, Git hoặc phát hành.

**Đăng nhập giảng viên bắt buộc dùng chung:** với mọi sản phẩm IZONE có GV đăng nhập, đọc và kế thừa [chuẩn phiên chung](docs/TEACHER_SHARED_LOGIN.md). Google một lần trên cùng trình duyệt, nhớ 90 ngày không hoạt động/trần 365 ngày, mở thẳng URL bài có quyền và đăng xuất chung. Dùng thư viện/adapter hiện hành, kiểm origin thực tế (Term 67 có cổng 18869), quyền riêng và Google thật qua các sản phẩm; không dựng đăng nhập riêng từng lesson hoặc suy có phiên là có mọi quyền. Quy tắc này không mở thêm lớp hoặc thêm cổng công cụ/quyền phát hành.

Frontend HTML tĩnh + JS thuần xuất bản bằng GitHub Pages. Không dùng framework. Không phải
nguồn sự thật cho attempt, deadline, điểm hay quyền truy cập — backend giữ trạng thái nghiệp vụ.

- `term-tests/`: Term Test 1/2, Mini Test Buổi 5, Webtest 34, dashboard giáo viên (teacher,
  teacher-k56), landing.
- `progress-log/`: phiếu điểm danh + dashboard giảng viên (student `index.html` + `teacher.html`).
- `writing-handouts/`: web app luyện Writing Task 1/2 (package + manifest riêng, dùng
  `writing-api` ngoài snapshot — không gọi `backend-term-test`).
- `ai-gateway-dashboard/`: dashboard vận hành có Google Auth.
- Root pages `check-now*.html`, `vocab*.html`: chấm Reading/Listening/Vocab qua webhook n8n.
- `tests/`: test frontend mọi route (`.mjs`/`.cjs`, `node --test`).

Khi task chạm API backend của Term Test/learning, backend nằm ở `../backend-term-test/` — đọc
`../backend-term-test/AGENTS.md` và `../ARCHITECTURE.md` trước khi kết luận contract.

## Preset Progress Log hiện hành

Với `progress-log/`, đọc [preset chuẩn Thủy](docs/progress-log-thuy-preset.md) trước sửa/render/phát hành. Nguồn chuẩn là demo `progress-log/thuy-review/` đã được Đức chỉnh và duyệt từng luồng, cùng lựa chọn trong preset. Không thay bằng editor/khung cũ hoặc chỉ copy màu/font. Số câu phải là nhãn riêng; nhóm câu con giữ ID/payload. Kiểm hình thức và hành vi riêng, không dùng số test thay bằng chứng giống demo. Hồ sơ master đầy đủ tại `E:/Codex-Data/design-presets/progress-log-thuy-20261020/` trên máy Đức.

## 2. Quy tắc route term-tests

- Mọi sửa đổi hoặc bài Term/Mini K56/K67 mới phải đọc [hợp đồng nộp/phục hồi và checklist tạo bài](docs/TERM_MINI_SUBMISSION_2026-10-23.md). Dùng `shared/section-submission.mjs` qua adapter đúng khóa, giữ storage/identity/generation, Writing, controller K56 v2 và owner/hold K67. Giữ hồi quy nộp, pending storage, cache và bài cũ trong cả hai manifest; thêm cấu hình bài mới vào ca kiểm phù hợp và allowlist API. Không dùng HTTP 200 đơn thuần làm xác nhận đã lưu hoặc copy handler trước bản sửa. Bài/nháp/điểm cũ phải còn nguyên sau thay đổi; mock không chứng minh Portal/thiết bị thật đã đạt.

- Trọng tâm 03–45: `webtest-34/` + `34-shared/` là prototype demo tĩnh (LOCAL_DEMO_ONLY);
  `progress-log/` là frontend learning platform. Khối 56/67 (term-test-1/2, mini-test,
  answer-sheet, teacher) là tham chiếu — không thêm tính năng mới khi chưa được yêu cầu.
- Route computer-based nạp asset bằng đường dẫn tương đối. `shared/` (app.js, config.js,
  attempt-review.js) là module dùng chung — **không fork** khi tạo route mới.
- `term-test-2-computer-based/` là bộ nạp chuẩn: `term-test-1-computer-based/` và
  `mini-test-lesson-5-computer-based/` tái dùng `shared/config.js` + bootstrap/audio-loader của
  nó, chỉ thay `test-config.js`.
- `term-test-1-k56-computer-based/` dùng `k56-shared/` (config + app.js riêng, API demo
  `mapping-api-demo`), **không** dùng `shared/`. `teacher-k56/` dùng `k56-shared/config.js`
  nhưng vẫn dùng chung `shared/attempt-review.js`.
- `test-config.js` chỉ khai báo control/range, **không bao giờ** chứa answer key hoặc dữ liệu
  riêng tư. Content demo (`webtest-34/content.js`, `34-test-content.js`, K56 content) là mẫu
  giả lập — câu/đáp án thật do máy chủ cấp theo phiên.
- Nếu Webtest 34 nhận definition đúng HTTP nhưng Listening hoặc các phần sau bị lệch
  field, đọc `../docs/WEBTEST34_CONTENT_DRIFT.md`. Đối chiếu block/position từ API
  với canonical 96/9 trước khi sửa `learning-key-map.js`; không thêm fallback position
  để che một assignment database cũ.
- Answer-sheet, K56, Mini Test, Webtest 34 và Writing là biến thể độc lập. Không đổi hành vi của
  chúng khi sửa route khác nếu chưa truy vấn impact graph (`get_impact_radius`,
  `get_affected_flows`) và test tương ứng.

## 3. Bảo mật frontend

- Không chứa token, credential, API key, đáp án hoặc dữ liệu định danh học viên trong HTML/JS.
- Google ID token chỉ trong bộ nhớ tab; token phiếu nằm sau `#` (fragment), không trong query.
- Trang gọi n8n (check-now/vocab) chỉ biết URL webhook; credential Google Docs/Lark nằm trong n8n.
- CSP hiện có trong từng `index.html` — giữ nguyên khi thêm tài nguyên.

## 4. Kiểm thử cục bộ

```bash
cd izone-ai-team-pages
node --test tests/term-test-reliability.mjs   # và các test .mjs/.cjs khác trong tests/
```

Test trong `writing-handouts/` chạy riêng bằng package của nó:

```bash
cd writing-handouts
npm test
npm run check
```

- Không ghi "pass" nếu chưa chạy trong lượt hiện tại.
- QA browser/live (desktop, mobile hẹp, reload, lỗi mạng, hết giờ, double-submit) chỉ được báo
  là đạt khi thực sự chạy; test tĩnh không thay thế acceptance.
- Docs-only thay đổi: kiểm tra Markdown, đường dẫn và lệnh trong tài liệu, không cần test ứng dụng.

### Đọc kết quả kiểm khi review

Với thay đổi có trạng thái dễ nhầm hoặc đi qua API, ghi tại PR/Plan đang dùng: **hành vi và vai · ca thực sự chạy · commit/hash · môi trường và fixture · đích đã đọc · phần chưa kiểm**. Bắt đầu bằng lệnh native ở mục trên. Khi lọc ca Node, mở tên từng test và trạng thái của nó. Node có thể trả mã 0 và báo một tệp đạt dù tên đưa vào không khớp test nào. Dòng cấp tệp, skip và kết quả của commit khác được ghi là chưa kiểm cho ca cần chứng minh.

Ví dụ trong Writing, chạy từ gốc repo:

```bash
node --test --test-reporter=tap writing-handouts/lesson5-thu/lesson7-transfer.test.mjs
```

Đọc hai ca có tên `Lesson 7 has no early link, then offers one button under the prompt` và `confirmed, current server state shows a text-only completion notice`. Với thay đổi nút chuyển Lesson 6 → Lesson 7, thêm lần thao tác trên trình duyệt khi phù hợp với phạm vi. Nếu fixture thay entry/API, ghi phần thay và đích đã đọc lại. Khi cần xác nhận bản Pages đang phục vụ, so tài nguyên thật với commit phát hành tương ứng. Native test, browser fixture và Pages mỗi nguồn trả lời một câu hỏi riêng.

Việc nhỏ dùng sửa và đọc lại đúng đích. Hướng dẫn này mang tính tư vấn, dùng với luồng công cụ và quyền hiện hành.

## 5. Git

`izone-ai-team-pages/` là Git checkout lồng — đây là nơi duy nhất được commit/push khi người dùng
yêu cầu rõ. Kiểm tra `git status` trước; chỉ stage file thuộc phạm vi yêu cầu; giữ WIP không liên
quan. Không commit từ thư mục gốc snapshot.

## 6. Sau khi sửa

1. Xem diff chỉ trong file được phép.
2. Chạy test phù hợp (mục 4).
3. Gọi `build_or_update_graph_tool` ở root snapshot để cập nhật graph.
4. Báo cáo ngắn: file đã sửa, test đã chạy, kết quả, phần chưa xác minh.
