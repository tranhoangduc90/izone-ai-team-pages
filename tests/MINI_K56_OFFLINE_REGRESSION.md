# Hồi quy bộ nhớ đệm Mini K56 CBT

Chạy trong checkout Pages bằng Node 24.

```sh
node --test --test-reporter=tap tests/mini-k56-browser-batch.test.mjs
```

Ca hiện hành đọc `term-tests/mini-test-k56-computer-based/index.html`, theo bootstrap tới worker được cấu hình rồi mở manifest của worker đó. So hash toàn bộ tài nguyên, gồm cả tài nguyên dùng chung ở thư mục sản phẩm khác. Chạy với cây nguồn đầy đủ, nhất là phông chữ và các bundle mà manifest dẫn tới.

Ở mốc Pages `542a53127487dba78a0d4625cb4e7137668b2598`, manifest hiện hành khớp 241 tài nguyên. `offline-assets-mini-browser-cloud-v1.mjs` là bản trước. 203 tài nguyên của bản trước khớp tại `15cc81c8f09eedc28a4ff201cbcaf9a09068f873`. Khi đọc bản cũ, lấy cả manifest lẫn tài nguyên từ SHA này. Nếu ghép v1 với main tại mốc rà, tệp `shared/teacher-single-sign-on.js` lệch hash vì thuộc phiên bản khác.

Bộ kiểm này xác nhận quan hệ giữa entry, worker và tệp. Ca mở gói offline, cập nhật từ cache ấm và đọc biên nhận cần lượt trình duyệt có worker.
