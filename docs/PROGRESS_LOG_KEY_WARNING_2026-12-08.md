# Progress Log · Cảnh báo thiếu key tại thao tác và xác nhận ngay sau sửa

Đức chọn sửa hai lỗi này làm pilot thật của GOAL áp dụng insight ngày08/12/2026, chat `01a22bfe-4256-7930-8354-73f02e622732`. Căn cứ nghiệp vụ PC001/PC002: lý do chặn và đường sửa cần hiển nhiên, lựa chọn vừa đủ. Đây là thay đổi UI, không đổi quy tắc key, quyền, điểm hoặc dữ liệu đã lưu.

## Hành vi và nguyên nhân

- Thư viện trước đây ghi lỗi Giao bài vào status chung ở đầu panel. Khi dòng đang thao tác nằm thấp trong danh sách, thông báo tồn tại nhưng ở ngoài viewport. Nay mỗi dòng có vùng thông báo cạnh hành động và một đường sửa tới câu cần xử lý. Khi lỗi phát sinh, vùng này được cuộn vào nhìn thấy ngay; không dùng cuộn mượt để tránh thông báo xuất hiện chậm trong lúc người dùng đang chờ kết quả.
- Nút xác nhận key trước đây chỉ tính disabled khi dựng thẻ. Chọn key cập nhật dữ liệu và lịch autosave nhưng không dựng lại thẻ. Nay editor gọi `syncImportReviewCard` khi nội dung đổi, cập nhật trạng thái/nhãn/nút tại chỗ, không dựng lại trường đang nhập. Xác nhận cũ vẫn mất hiệu lực khi key hoặc nội dung đổi.

## Nguồn và bộ kiểm

Owner: `progress-log/teacher-form-library.js`, `teacher-form-editor.js`, `docs-import-review.js`. Hai entry GV dùng cùng renderer; batch import dùng thẻ readonly hoặc callbacks hiện hành. Không đổi phiên đăng nhập hay API backend. Luật hiệu lực xác nhận vẫn từ `reviewContent` và `pendingImportReviews`.

`tests/progress-log-the17-19-browser.mjs` bổ sung hai ca có dữ liệu giả: thư viện33nháp và phiếu30câu, câu24 thiếu key; radio key bật xác nhận trước autosave và sửa lại làm mất hiệu lực. Bộ kiểm đo vùng nhìn, đúng focus/câu, giữ30câu và không mở giao khi thiếu điều kiện. Hai nút phải nằm trọn viewport; riêng viền hộp thông báo có dung sai1CSSpx cho số đo phân số.

- Base `ab2d4798fdec453c3a353cd1f994a43f5a59d4e5`: cùng hai ca thất bại đúng lý do thiếu thông báo cạnh dòng và nút xác nhận còn khóa.
- Candidate:20/20 ca qua toàn bộ the17-19, Docs import và draft timings;9/9 ca Node về nội dung/key/phiếu được giữ từ lượt cùng phần nguồn tương ứng.
- Release controls/update:2/2 ca.
- Gói `db55e125e3f606ae`:113asset,1.719.109byte; cùng hai ca qua trên HTML/CSS/module của gói, fake API cách ly.

Lệnh gốc: `node --test --test-concurrency=1 --test-reporter=tap tests/progress-log-the17-19-browser.mjs tests/progress-log-docs-import-browser.mjs tests/progress-log-draft-timing-browser.mjs`; lọc hai ca bằng `--test-name-pattern='thiếu key câu 24 sau cuộn|chọn key câu 24 bật'`. Dùng `PROGRESS_LOG_TEST_ROOT` để trỏ base/candidate, và thêm `PROGRESS_LOG_RELEASE_PREFIX` khi phục vụ gói bất biến.

Đường dữ liệu thử không gửi tới production; test chặn mạng ngoài loopback, không gọi AI. Lượt đầu lọc nhầm tên không chạy ca native, đã giữ riêng và không tính đạt. Một lượt đo bắt chuyển động cuộn mượt; bản cuối dùng cuộn tức thời rồi chạy lại bộ liên quan. Đây chưa phải bằng chứng giáo viên thật đã nhận biết hoặc lượt ghi Portal.

## Phát hành và quay lui

Đóng gói qua `node tools/build-progress-release.mjs`, giữ toàn bộ gói cũ. Phát đúng source cùng manifest và fallback sáu entry. Sau Pages build cần đọc manifest công khai, byte/hash tài nguyên và `/mapping-api/api/learning/frontend-release` xác nhận đúng phiên bản. Không báo production đạt chỉ từ merge.

Rollback bằng commit hoàn tác riêng gói sửa trên main mới nhất hoặc quay fallback theo quy trình release đã có; giữ package trước `4e5fbe832399bef2`, bài/nháp/key/phiên không bị migration. Bản đồ source thêm đường editor.markDirty → syncImportReviewCard và hai ca mới; bản đồ vận hành chỉ cập nhật sau readback.
