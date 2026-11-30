# Hồi quy khi nộp Listening Substitute

Chạy từ checkout của repo Pages bằng Node 24.

```sh
node --test --test-reporter=tap tests/substitute-listening-recovery.test.mjs
```

Bộ kiểm chạy trực tiếp handler trong `enhance.js` của Substitute 1 và 2 cho cả K56 và K67. Mỗi đường có hai ca. Trước khi có sự kiện xác nhận lưu, nút Nộp không được dừng audio hoặc bộ canh phát. Sau xác nhận, đường tương thích dừng audio và lưu mốc; đường continuity giao việc dừng bộ phát cho bộ điều khiển Listening.

Để kiểm handler ở một SHA khác bằng bộ hiện tại, chạy từ worktree có Git và đặt `REGRESSION_BASE` bằng SHA đó. Ghi SHA của cả runner lẫn tài nguyên bị đọc, tên từng ca và số ca chạy. Lượt đối chiếu ngày 30/11/2026 dùng Pages `589866f8ea94619a4661f5b33b23dc8012300dc9`: runner trước sửa thiếu biến `continuity` ở cả bốn ca. Runner sau sửa đạt tám ca trên cùng tài nguyên. Khi đổi sự kiện sang `submit` trên bản sao Substitute 2 K67, cả hai ca của đường này báo tác động sớm và sáu ca của các đường khác vẫn đạt.

Phép kiểm này dùng các đối tượng giả cho player và watchdog. Với hợp đồng HTTP, chạy thêm `node --test tests/substitute-submit-ack.test.mjs` và kiểm tên ca cùng biến thể nguồn mà runner thực sự đọc. Với luồng từ trình duyệt tới kho lưu, cần biên nhận đúng lượt từ backend fixture. Với âm thanh vật lý hay cache đã tải trên thiết bị, dùng ca trên thiết bị tương ứng.
