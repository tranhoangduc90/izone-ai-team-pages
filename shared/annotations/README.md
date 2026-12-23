# Highlight và Notes của Practice và Reading Homework

Chỉ sửa annotations.js.in và profiles.json. Các phần @@...@@ là lựa chọn khi dựng. Reading bỏ qua lựa chọn nhận định và có thể cuộn tới ghi chú. Listening chỉ xử lý chữ của vùng hiện tại, kể cả khi có vùng con. Không đổi cách xử lý của bridge, quyền, lượt và giới hạn nháp.

Từ gốc Pages chạy node shared/annotations/build.mjs --write rồi --check. Đọc diff của cả hai annotations.js. Giữ nguyên đường dẫn đã có, kể cả nơi Homework dùng trực tiếp. Kiểm tests/practice-notes-browser.mjs và tests/reading-annotations-ready-browser.mjs trên fixture trước khi phát. Khi thay bản thực thi phải kiểm bên gọi ngoài Practice, cache và phiên đang học. Không dùng cấu hình này cho bài thi.

Dùng shared/annotations/reading.js cho bên nhận Reading mới. Đường reading-practice/annotations.js còn phục vụ liên kết cũ. Hai đường là đầu ra của cùng một nguồn và phải trùng từng byte. Không sửa trực tiếp hai tệp này. Giới hạn, quyền, chủ nháp và việc ghi được xác định tại từng bridge. Không nạp cả hai trên cùng trang.

Với trang dùng bridge Reading, khai đường dẫn trong reading-pages.json và đặt một script defer trỏ tới shared/annotations/reading.js. Chạy build.mjs --write từ thư mục này để cập nhật phiên bản theo hash, sau đó --check. Không đăng ký trang có bộ ghi chú riêng, ví dụ Green Roofs /next/.

The Desolenator dùng hai đầu ra. Trang thường dùng reading.js. Khung the-desolenator/next giữ URL annotations.js và kế thừa cấu hình Reading. Khi chỉ đọc, khung vẫn vẽ dấu cũ, không biến dấu thành nút, không cho sửa hoặc xóa. Chạy thêm node --test tests/reading-annotation-pages.test.mjs, kiểm cả hai chế độ và đổi người. Không đăng ký khung này trong reading-pages.json. Khi nội dung đổi, bộ sinh cập nhật phiên bản ngay trong HTML của khung. Giữ cả hai bản đã phát để lùi theo trang.

Bộ sinh cũng viết generated.json để bộ dò phân biệt đầu ra đã sinh với bản sao. Giữ tệp này cùng thay đổi nguồn. Không tự sửa dấu băm. Kiểm --check và các bên nhận trước khi phát vì ghi lại danh sách không chứng minh đã giữ đúng hành vi.
