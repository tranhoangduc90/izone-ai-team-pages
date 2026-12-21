<a id="de-xuat"></a>

# AI Hub · Từ luật có test đến bằng chứng đủ để duyệt

Minh, có một ca Đức muốn cùng xem trước. AI Hub đã có quy tắc chỉ ghi điểm vào ô trống. Nếu sau lần đọc cuối cùng có người nhập điểm vào Portal, bằng chứng nào cho mình biết điểm đó vẫn được giữ?

Trong thử nghiệm trên một hệ thống IZONE khác, bản bị cài lỗi cho **đúng điểm cuối nhưng ghi thừa một lần**. Người xem điểm sẽ không thấy sai. Khi đếm yêu cầu ở phía nhận, lỗi mới hiện rõ. Đây là lý do Đức đề xuất nối công việc trong [MR về tri thức cho agent](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/103) với ba phép kiểm dưới đây.

## Ba việc đề nghị Minh cho ý kiến

| Ưu tiên | Có thể làm trong AI Hub | Căn cứ để quyết |
|---|---|---|
| 1 · Luật | Báo mọi dòng khai báo mà bộ kiểm chưa hiểu. | Bản hiện tại bỏ qua 16 trong 127 dòng, kể cả một quy tắc tính điểm vừa sửa. [Xem luật](#luat). |
| 2 · Portal | Cho thấy test nào thực sự chạy và đếm tác động tại nơi nhận. | Nhóm 16 ca cần PostgreSQL có thể bị bỏ qua. Cần phân biệt hợp đồng ERP và hành vi phía Hub. [Xem ca ghi](#portal). |
| 3 · Trải nghiệm | Thử hai vai, hai tab và phản hồi về muộn trên một luồng thi. | Có thể có đúng dữ liệu nhưng học viên mất chỗ làm, hoặc giảng viên phải xử lý cùng sự cố hai lần. [Xem ảnh](#anh). |

> **Đề nghị khởi đầu** · Thử trên bộ kiểm tài liệu và một luồng sửa điểm Writing. Hai phần này có sẵn dữ liệu để đối chứng và có thể review riêng. Chỉ mở rộng sau khi nhìn thấy lỗi mà cách kiểm cũ bỏ lọt.

## Phạm vi trao đổi

Đức tổng hợp thay đổi từ 14:15 ngày 18/12 đến 14:15 ngày 21/12/2026, giờ Việt Nam. Đối chiếu [develop tại thời điểm rà](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4) với bản của Minh. Các kết quả từ hệ thống IZONE khác có ghi rõ nguồn và giới hạn. Các đề xuất dưới đây chưa được triển khai trong AI Hub.



**Đọc theo mục** · [Luật và test](#luat) · [Chấm Writing](#writing) · [Ghi Portal](#portal) · [Kiểm thử CI](#ci) · [Quy chuẩn UI](#giao-dien) · [16 cặp ảnh](#anh) · [3 kịch bản](#kich-ban) · [Hiệu năng](#tai) · [Đánh giá skill](#skill) · [Review nhóm](#team) · [Ghép sớm](#ghep) · [Tự động hóa](#tu-dong) · [Lộ trình](#thu-nghiem) · [Nguồn](#nguon)

<a id="luat"></a>

## Có những dòng luật máy chưa đọc được

Ở [bộ kiểm tài liệu dòng 144](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/scripts/docs-check.mjs#L144), phần nhận diện mã luật chỉ chấp nhận chữ hoa, số, dấu gạch ngang và gạch chéo. Vì vậy, một dòng có thể hoàn toàn dễ hiểu với người viết nhưng không đi tới bước kiểm liên kết test.

| Đếm trực tiếp trên hai tệp nghiệp vụ | Khi gộp MR của Minh | Develop 21/12 |
|---|---:|---:|
| Dòng mở đầu bằng mã BR hoặc FR in đậm | 120 | 127 |
| Khớp mẫu nhận diện trong bộ kiểm | 105 | 111 |
| Không khớp mẫu | **15** | **16** |
| Dòng ghi rõ “chưa có test” | 38 | 37 |
| Trong đó, dòng khớp mẫu nhận diện | 36 | 35 |

Đơn vị là **dòng khai báo**. Một dòng có thể mô tả nhiều mã. Đây là phép đếm tĩnh tái lập từ văn bản và mẫu nhận diện, không phải kết quả chạy toàn bộ CI hay tỷ lệ nghiệp vụ đã có test.

### Ba ví dụ có tác động trực tiếp

- [Hai lượt tạm cùng nộp](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/nghiep-vu/term-test.md#L21) có mã kết thúc bằng chữ thường. Dòng này ghi chưa có test. Cần phân biệt hai lượt cạnh tranh với việc gửi lại cùng một yêu cầu.
- [Giải thích điểm Writing](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/nghiep-vu/term-test.md#L60) cũng có hậu tố chữ thường. Test giao diện đã tồn tại nhưng bộ kiểm không nhận ra dòng luật.
- [Thời hạn khiếu nại](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/nghiep-vu/term-test.md#L109) có chú thích trong tên. Đây là dòng thứ hai ghi chưa có test nhưng bị bỏ qua.

### Thay đổi nhỏ có thể review độc lập

Tách bước đếm tất cả dòng ứng viên khỏi bước phân tích mã. Mỗi dòng phải được hiểu hoặc xuất hiện trong cảnh báo có tệp, dòng và lý do. Với khoảng mã, giữ nguyên nhóm khi chưa rõ cách tách. So khớp đúng mã để tránh nhận nhầm mã con thay cho mã cha.

> **Phép thử quyết định** · Xóa đường dẫn test của luật có hậu tố trên bản thử. Bộ kiểm phải chỉ đúng dòng hỏng. Các tiêu đề, ví dụ trong khối mã và khoảng mã hợp lệ không bị báo oan.

[Tệp Term Test](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/nghiep-vu/term-test.md) · [Tệp định danh](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/nghiep-vu/dinh-danh-va-phan-quyen.md) · [Test hiện có của bộ kiểm](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/scripts/docs-check.test.mjs#L101)

<a id="writing"></a>

## Một quyết định chấm điểm đi qua bốn nơi

[MR thay đổi bước điểm](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/110) đã đóng. [MR cập nhật tài liệu](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/111) đã gộp sau khi chủ sản phẩm chốt giữ band nguyên cho từng tiêu chí do AI chấm. Người có quyền sửa điểm vẫn nhập được bước 0,5. Đây là một ví dụ để thử cách review khi tài liệu và code khác nhau.

### Từ câu hỏi nghiệp vụ tới bằng chứng

| Câu cần trả lời | Bằng chứng có thể dùng | Điều còn phải phân biệt |
|---|---|---|
| Ai chấm và làm tròn ở đâu? | [Luật Writing](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/nghiep-vu/term-test.md#L59) và quyết định trong MR đã gộp. | Điểm từng mục, điểm tiêu chí, band cả bài và điểm sửa tay. |
| Code xử lý kết quả AI thế nào? | [Test chính sách chấm](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/apps/api/src/modules/term-test/policies/writing-task-2/writing-task-2.policy.spec.ts#L79) kiểm làm tròn và band bài. | Test biến đổi dữ liệu không chứng minh AI luôn tính đúng trung bình hay áp trần. |
| Học viên được giải thích gì? | [Test màn nhận xét](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/apps/web/src/features/term-test/writing-review.test.ts#L73) kiểm có lời giải thích và khi nào phải ẩn. | Sau khi sửa điểm, giải thích từ lần chấm cũ có thể gây hiểu sai. |
| Điểm nào được chuyển tiếp? | [Ca ghi điểm sau khi sửa](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/105) và biên nhận phía nhận giả lập. | Cần giữ điểm lẻ do người có quyền nhập. |

### Cách dùng trong quy trình sản xuất

Giữ [bốn nhịp làm việc](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/CONTRIBUTING.md) của Minh. Với việc rõ và rủi ro cao, chốt ví dụ đúng và sai trước. Với việc còn mở, chọn một tình huống đi qua thành phần dễ làm cả hướng thất bại. Với sửa câu chữ thuần túy, chỉ rà những khẳng định bị tác động.

**Ví dụ kiểm trước khi ghép** · Một tiêu chí có trung bình 6,5 và không bị giới hạn. AI cho 7. Học thuật sửa về 6,5. Trang nhận xét không dùng phép tính cũ để giải thích điểm sửa. Nếu đủ điều kiện ghi, phía nhận thấy 6,5. Tách thêm trường hợp có giới hạn điểm.

> **Đề nghị** · Khi một luật dài có nhiều kết quả, ghi bên cạnh từng test phần nó chứng minh. Dùng bộ bài mẫu khi đổi cách chấm. Giữ câu hỏi chưa chốt ở một nơi và liên kết tới quyết định khi có kết luận.

<a id="portal"></a>

## Kiểm Portal ở cả hai đầu giao dịch

Ba MR đã xử lý [điểm sửa](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/105), [điểm lệch](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/106) và [lớp thiếu cột](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/109). Mã hiện tại [lưu ý định ghi trước khi gửi](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/apps/api/src/modules/term-test/portal-sync/portal-sync.service.ts#L615), dùng mã lần nhập và xử lý kết quả. Phần đáng kiểm thêm là khoảng thời gian giữa lần đọc cuối và lúc ERP thực sự ghi.

### Một phản ví dụ từ hệ thống của Đức

Ở Portal Hub riêng, nhóm thử 39 cặp nguồn và loại lệnh qua hai tuyến, ba tình huống, tổng 234 lượt. Khi chủ động đổi dữ liệu **sau lần đọc cuối**, bốn trong bốn ca bổ sung vẫn ghi đè trên dịch vụ giả cho phép thay thế. Bản kiểm lại đã vào nhánh chính, mặc định tắt và chưa phát hành ở mốc báo cáo.

Thử nghiệm khác cố ý gửi thêm khi quá hạn. Tổng số lần ghi tăng từ 7 lên 8 trong cùng kịch bản, điểm cuối vẫn đúng. Đây là lý do nên theo dõi cả số yêu cầu và số thay đổi dữ liệu được chấp nhận.

### Ma trận đề nghị cho AI Hub

| Can thiệp có kiểm soát | Kỳ vọng cần quan sát |
|---|---|
| Sửa từ 8 xuống 6,5 trước khi ý định ghi được lưu | Không gửi 8. Nếu vẫn bị chặn, giữ lý do chặn và dùng 6,5 khi đủ điều kiện. |
| Lệnh đã rời Hub rồi điểm thay đổi | Chỉ đối soát khi chưa rõ. Nếu phía nhận giữ điểm khác, hiển thị cả hai và không tự ghi đè. |
| Một tác nhân khác điền ô sau lần đọc cuối | Kiểm tại nơi ghi xem ERP có từ chối ghi vào ô vừa được điền. Giữ giá trị có trước và thu bằng chứng từ cả hai phía. |
| Mất phản hồi sau khi ERP đã nhận | Đọc lại đúng đích. Đếm tác động thực. Thử thêm trường hợp người khác ghi trùng giá trị để phân biệt khớp điểm với xác định người ghi. |

> **Câu hỏi cho đội ERP** · Thao tác “chỉ điền ô trống” có được kiểm và ghi trong cùng giao dịch tại nơi lưu không? Khi cùng mã lần nhập đến hai lần, hệ thống trả kết quả nào?

Không có căn cứ từ mô phỏng để kết luận AI Hub đã ghi đè. Nếu ERP đã bảo đảm điều kiện này, nên giữ một ca kiểm tích hợp chứng minh hợp đồng đó.

<a id="ci"></a>

## Đọc, ghi và những ca CI có thể bỏ qua

[Quyết định về lớp thiếu cột](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/adr/0073-tao-cot-diem-portal-qua-get-cu.md) nêu một ngoại lệ dễ bỏ sót. Đọc bảng điểm qua API Portal cũ có thể **tạo cột**. Đọc lại qua ERP phục vụ mục đích khác. Một công cụ chỉ được phép xem dữ liệu cần phân loại theo tác động thực của từng API.

### Việc đã có và chỗ cần kiểm thêm

| Đường thao tác | Tình huống cần chứng minh |
|---|---|
| Đối soát điểm chưa rõ | Chỉ dùng nguồn đọc đã xác minh không đổi dữ liệu. Không đi qua nhánh tạo cột. |
| Chủ động chuẩn bị cột cho lớp mới | Ba điểm cùng lớp chỉ gây một lần gọi chuẩn bị trong cửa sổ 15 phút. Có cột sẵn thì không gọi. |
| Bị từ chối quyền | Giữ lý do và mốc dò tiếp, không báo đã ghi. Xác minh qua gateway trên dev với lớp thử được phép. |
| Chờ nhiều ngày | Giới hạn 14 ngày tính theo số lần dò. Khi worker ngừng lâu, thời gian lịch có thể kéo dài. Không hứa một giờ hoàn tất cố định. |

### Đọc đúng tín hiệu của pipeline

[Pipeline của bản đang rà](https://git.izone.edu.vn/izone/ai/ai-hub/-/pipelines/16929) thành công. Trong [tệp kiểm Portal](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/apps/api/test/portal-sync.e2e-spec.ts#L56) có 16 khai báo ca nằm dưới điều kiện bỏ qua khi thiếu kết nối PostgreSQL. [Sổ nợ kỹ thuật](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/plans/tech-debt.md) đã ghi khoảng trống này. Số 16 là số ca tìm thấy trong nguồn hiện tại. Cần đọc báo cáo chạy để biết số ca thực sự chạy hoặc bị bỏ qua trong một job cụ thể.

**Đề xuất cho CI** · Bắt đầu bằng một job thử có PostgreSQL cách ly, migration thật, dữ liệu giả và ERP mô phỏng. Xuất số ca đã chọn, đạt, trượt, bỏ qua kèm lý do và đúng commit. Khi thiếu cơ sở dữ liệu, báo “chưa kiểm đường ghi”. Đừng biến ca không chạy thành bằng chứng.

> **Tín hiệu cần tách** · Test trạng thái chạy được, giao dịch PostgreSQL chạy được, quyền qua gateway đã xác minh, và thao tác thật đã được quan sát. Mỗi nhận định cần nguồn riêng.

Đề nghị thử job theo yêu cầu trước. Chỉ cân nhắc thay đổi điều kiện merge khi hai bên đã đo thời gian, độ ổn định và giá trị phát hiện lỗi.

<a id="giao-dien"></a>

## Màn hình có giúp người dùng làm tiếp?

[Quy chuẩn giao diện của AI Hub](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/apps/web/DESIGN.md) đã có màu, chữ, thành phần, bố cục, quản lý trạng thái và tiêu điểm. Phần Đức muốn bổ sung là cách kiểm **khi trạng thái đổi giữa thao tác**. Có thể đưa những phép kiểm này vào kịch bản hiện có mà vẫn giữ nguyên thiết kế của Minh.

Ở sáu sản phẩm IZONE, Đức rà 119 tình huống gốc. Có 70 thay đổi và 49 hành vi cần giữ. Những phát hiện hữu ích nhất đến từ lúc màn hình trông đúng ở trạng thái tĩnh nhưng người dùng gõ tiếp, đổi lớp hoặc nhận phản hồi chậm.

### Trước khi cuộn giúp người dùng

| Lúc chuyển trạng thái | Nơi cần nhìn | Dấu hiệu đạt và cách gỡ |
|---|---|---|
| Đang sửa câu cuối, bàn phím mở | Dòng gõ, con trỏ, phần đề dùng để đối chiếu, thanh cố định | Thấy ký tự vừa nhập. Có thể xem lại nguồn rồi về đúng vị trí. Thu phần đã xong nếu thiếu chỗ. |
| Hệ thống tự lưu, nội dung thực không đổi | Câu đang đọc và vị trí trong từng khung cuộn | Qua ba nhịp, câu không nhảy. Giữ vùng chọn, nháp và chủ lượt. Nếu lưu lỗi, báo cạnh mục và chỉ cách xử lý. |
| Giáo viên chuyển lớp khi dữ liệu cũ còn tải | Tên lớp, dòng học viên và nút tác động | Ẩn ngay dữ liệu cũ. Trả B trước A. A về muộn không thay B, không kích hoạt quyền sai. |
| Một thao tác đang bị khóa | Ngay cạnh nút và thông tin còn thiếu | Người dùng hiểu vì sao, bước tiếp là gì và ai có thể mở. Thử thiếu → đủ → xóa lại. Không lộ đáp án. |

> **Minh có thể thử ngay** · Mở câu cuối trên màn hẹp, gõ một dòng rồi giữ nguyên tay qua vài nhịp lưu. Ghi hình từ trước khi bàn phím mở. Nếu phải tự cuộn mới nhìn thấy chỗ đang gõ, ảnh chụp sau khi cuộn sẽ che mất lỗi.

Chạy với thiết bị được sản phẩm hỗ trợ. Mô phỏng màn hẹp giúp bắt lỗi bố cục. Muốn kết luận về bàn phím ảo hay âm thanh, cần thiết bị và đầu ra tương ứng.

<a id="anh"></a>

## Đối chiếu giao diện bằng ảnh

**Ảnh gốc theo cặp** · Chọn ảnh để xem ở kích thước lớn. Ảnh cho biết người dùng nhìn thấy gì tại từng thời điểm. Muốn chứng minh quyền, số lần ghi hay khôi phục đúng người, cần thêm kết quả qua API và kho dữ liệu.

### AI Hub · Mốc đối chiếu

Sáu cặp dưới đây từ bản thử Cloud của [Term Test 1 K67](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/92) ngày 17/12. Đây là mốc có trước khoảng 72 giờ, được dùng lại để đối chiếu bố cục. Không phải ảnh chạy các MR ngày 21/12.


### 01 · AI Hub · Câu 31–34 trong bài đọc

So cột phải. Các ô chọn và nút cờ thuộc một đoạn tóm tắt liên tục. Kiểm từng cờ còn dẫn đúng câu sau khi trình duyệt ngắt dòng.

| Trước | Sau |
|---|---|
| ![Trước · AI Hub · Câu 31–34 trong bài đọc](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/01-truoc.png) | ![Sau · AI Hub · Câu 31–34 trong bài đọc](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/01-sau.png) |

### 02 · AI Hub · Chi tiết vị trí ô chọn

Nhìn phần văn bản ngay sau câu 31. Khi còn chỗ, chữ tiếp tục liền sau cờ. Khi kiểm hồi quy, thử cả nội dung đáp án dài.

| Trước | Sau |
|---|---|
| ![Trước · AI Hub · Chi tiết vị trí ô chọn](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/02-truoc.png) | ![Sau · AI Hub · Chi tiết vị trí ô chọn](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/02-sau.png) |

### 03 · AI Hub · Thu hẹp hai cột

So vị trí câu đang làm với đoạn văn bên cạnh. Thử Tab đi qua từng ô và kiểm tra thanh điều hướng không che ô cuối.

| Trước | Sau |
|---|---|
| ![Trước · AI Hub · Thu hẹp hai cột](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/03-truoc.png) | ![Sau · AI Hub · Thu hẹp hai cột](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/03-sau.png) |

### 04 · AI Hub · Phân tích theo dạng câu hỏi

Đọc tên dạng bài và cả mẫu số. Chỉ nhìn điểm tổng sẽ bỏ qua trường hợp một câu được xếp sai nhóm hoặc đếm hai lần.

| Trước | Sau |
|---|---|
| ![Trước · AI Hub · Phân tích theo dạng câu hỏi](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/04-truoc.png) | ![Sau · AI Hub · Phân tích theo dạng câu hỏi](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/04-sau.png) |

### 05 · AI Hub · Kết quả trên màn rộng 390 px

Đối chiếu cách xuống dòng, nhãn và mẫu số của từng nhóm. Đây là ảnh toàn trang, không chứng minh nội dung nào nằm trong vùng nhìn ban đầu.

| Trước | Sau |
|---|---|
| ![Trước · AI Hub · Kết quả trên màn rộng 390 px](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/05-truoc.png) | ![Sau · AI Hub · Kết quả trên màn rộng 390 px](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/05-sau.png) |

### 06 · AI Hub · Giáo viên xem trước

Dùng lại nội dung bài thi trong một vai khác. Kiểm riêng nút của giáo viên và khả năng xem trước, không suy quyền thao tác từ hình thức giống bài học viên.

| Trước | Sau |
|---|---|
| ![Trước · AI Hub · Giáo viên xem trước](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/06-truoc.png) | ![Sau · AI Hub · Giáo viên xem trước](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/06-sau.png) |

### Sáu sản phẩm IZONE · Ứng dụng cho AI Hub

Mười cặp được chọn từ bộ so sánh ngày 20/12, giữ nguyên ảnh nguồn để đối chiếu. Một số cặp cho thấy hai tình huống thử khác nhau. Không dùng chênh lệch về dữ liệu mẫu làm kết luận về hiệu năng hay kết quả ghi.

### 07 · Reading · Không gian dành cho câu đầu

Ở khung 360 × 740, trước khi thu gọn chỉ còn khoảng 38 px giữa điều hướng và thanh dưới. Nhìn phần đề vừa xuất hiện và kiểm đường mở hướng dẫn vẫn còn.

| Trước | Sau |
|---|---|
| ![Trước · Reading · Không gian dành cho câu đầu](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/07-truoc.jpg) | ![Sau · Reading · Không gian dành cho câu đầu](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/07-sau.png) |

### 08 · Reading · Đi tới ô bằng phím Tab

Sau khi chuyển đến mảnh thứ ba, ô cần nhập phải nằm trong vùng nhìn. Kiểm tiếp bằng Escape và mở lại nháp để phân biệt con trỏ với nội dung được giữ.

| Trước | Sau |
|---|---|
| ![Trước · Reading · Đi tới ô bằng phím Tab](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/08-truoc.jpg) | ![Sau · Reading · Đi tới ô bằng phím Tab](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/08-sau.png) |

### 09 · Writing · Nháp khác phiên bản

Chữ đang gõ có thể còn nguyên nhưng lựa chọn xử lý xung đột nằm ngoài vùng nhìn. Xem vị trí cảnh báo và lối mở đối chiếu trước khi chọn giữ bản nào.

| Trước | Sau |
|---|---|
| ![Trước · Writing · Nháp khác phiên bản](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/09-truoc.jpg) | ![Sau · Writing · Nháp khác phiên bản](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/09-sau.png) |

### 10 · Writing · Khi chiều cao còn 410 px

So tỉ lệ diện tích nút và phần bài đang sửa. Khung thu nhỏ mô phỏng bàn phím, chưa thay cho thử thiết bị thật.

| Trước | Sau |
|---|---|
| ![Trước · Writing · Khi chiều cao còn 410 px](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/10-truoc.png) | ![Sau · Writing · Khi chiều cao còn 410 px](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/10-sau.png) |

### 11 · Speaking · Cùng lỗi xảy ra lần thứ hai

Lỗi lặp cần thêm đường sửa ngay tại chỗ. So thông báo với hướng dẫn lấy đúng liên kết và nút quay lại ô nhập. Có thể dùng cùng nguyên tắc cho audio gặp lỗi lặp.

| Trước | Sau |
|---|---|
| ![Trước · Speaking · Cùng lỗi xảy ra lần thứ hai](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/11-truoc.png) | ![Sau · Speaking · Cùng lỗi xảy ra lần thứ hai](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/11-sau.png) |

### 12 · Handout · Từ danh sách thiếu đến đúng ô

Người học cần biết ô nào còn thiếu và được đưa tới nơi có thể điền. Kiểm số mục thiếu giảm sau khi điền và tăng lại nếu xóa.

| Trước | Sau |
|---|---|
| ![Trước · Handout · Từ danh sách thiếu đến đúng ô](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/12-truoc.png) | ![Sau · Handout · Từ danh sách thiếu đến đúng ô](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/12-sau.png) |

### 13 · Handout · Có tiêu điểm nhưng ô bị khuất

Trong khung cao 390 px, ô chọn ban đầu nằm từ y = 380 đến 428. Sau điều chỉnh, ô nằm từ 334 đến 382. Kiểm trước khi cuộn giúp.

| Trước | Sau |
|---|---|
| ![Trước · Handout · Có tiêu điểm nhưng ô bị khuất](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/13-truoc.jpg) | ![Sau · Handout · Có tiêu điểm nhưng ô bị khuất](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/13-sau.jpg) |

### 14 · Progress Log · Soạn khi có cập nhật nền

Hãy nhìn ô nhận xét và danh sách ở bên cạnh. Hình chỉ minh họa bố cục. Bằng chứng giữ vị trí đến từ phép thử qua ba nhịp, khi số bài đổi từ 14 lên 15.

| Trước | Sau |
|---|---|
| ![Trước · Progress Log · Soạn khi có cập nhật nền](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/14-truoc.jpg) | ![Sau · Progress Log · Soạn khi có cập nhật nền](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/14-sau.png) |

### 15 · Giao bài · Một phần thành công

Đối chiếu cách đánh dấu từng đích, vị trí lỗi và phạm vi của nút thử lại. Chỉ áp dụng cho đích đã xác định thất bại, đủ quyền và độc lập. Không dùng cho trạng thái mất xác nhận.

| Trước | Sau |
|---|---|
| ![Trước · Giao bài · Một phần thành công](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/15-truoc.png) | ![Sau · Giao bài · Một phần thành công](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/15-sau.jpg) |

### 16 · Giao bài · Mở lại sau khi mất phản hồi

So dữ liệu được giữ trong hộp gia hạn và đường đọc lại trạng thái. Ảnh chụp hai thời điểm không chứng minh số lần ghi. Đối chiếu biên nhận theo đúng lần gửi để kiểm khóa.

| Trước | Sau |
|---|---|
| ![Trước · Giao bài · Mở lại sau khi mất phản hồi](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/16-truoc.jpg) | ![Sau · Giao bài · Mở lại sau khi mất phản hồi](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/16-sau.jpg) |

<a id="kich-ban"></a>

## Ba kịch bản để thử trong một buổi review

Các mã bên dưới là gợi ý để trao đổi, chưa đăng ký trong kho. Cấu trúc theo [mẫu kịch bản của Minh](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/kiem-thu/README.md). Dùng người và lớp giả, hai phiên độc lập. Người kiểm ghi phiên bản, thiết bị và câu trả lời có hoặc không.

### 01 · Một sự cố âm thanh, hai người thao tác

**TT-AUDIO-91 · Rủi ro cao · Kiểm tay trên hai máy** · [MR ghi nhận sự cố](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/104)

- **Cho** học viên đã mở hộp thoại báo lỗi, giảng viên đang xem sự cố. Giảng viên ghi nhận trong lúc âm thanh tạm dừng.
- **Khi** học viên bấm Đã hiểu, tải lại, rồi thực sự báo sự cố mới. Thử thêm tab web cũ còn mở.
- **Thì** thao tác xác nhận đã hiểu không tạo lại việc cũ. Sự cố mới vẫn có nút xử lý đúng lúc. Đối chiếu lịch sử ở máy chủ.
- **Xác nhận** · Giảng viên chỉ cần xử lý một lần cho sự cố đầu và vẫn thấy sự cố sau?

### 02 · Đổi đường dẫn khi đã bắt đầu thi

**TT-ENTRY-91 · Rủi ro cao · Kiểm hai tab** · [MR đổi thứ tự](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/108)

- **Cho** hai liên kết dẫn tới hai thứ tự khác nhau. Thử lúc nghe thử và sau khi phần đầu đã thực sự bắt đầu.
- **Khi** mở liên kết ngược, rồi thao tác từ tab cũ với phản hồi bị trì hoãn.
- **Thì** trước khi bắt đầu có thể đổi theo liên kết. Sau đó giữ đúng thứ tự, giờ kết thúc và đáp án. Học viên thấy lý do tại màn đang làm.
- **Xác nhận** · Có thể tiếp tục đúng lượt mà không nhờ giáo viên mở lại?

### 03 · Đang xem lại kết quả thì mất mạng

**TT-RESULT-91 · Kiểm tay và đọc log** · [MR trạng thái kết nối](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/107)

- **Cho** học viên đang mở một tiêu chí Writing trên trang xem lại. **Khi** ngắt mạng, nối lại rồi nhận một phản hồi cũ.
- **Thì** báo mất kết nối đúng lúc, tự gỡ khi có mạng, giữ đoạn đọc khi dữ liệu không đổi. Nếu điểm đã sửa, không trình bày giải thích cũ như điểm hiện hành.
- **Xác nhận** · Đọc lại hai lần có giữ đúng người, phần đang xem và số lượt còn lại?

<a id="tai"></a>

## Khi nhiều lớp cùng nộp, đo điều gì trước?

Trong đợt kiểm nhật ký thi của IZONE, Đức đặt ưu tiên theo thứ tự học viên nộp được, bài có biên nhận, rồi dữ liệu quan sát có thể gửi bù. Đây là gợi ý cho lần thử tải AI Hub, không phải cam kết năng lực của Hub.

### Kết quả trên hệ thống thi IZONE khác

| Ca đã thử trên dữ liệu giả | Quan sát | Điều có thể kết luận |
|---|---|---|
| 5 lớp, mỗi lớp 20 người nộp cùng lúc | Mỗi đợt có 100 biên nhận cuối riêng và 300 mốc kỹ năng. | Kiểm được theo từng lượt trong cấu hình thử. Không suy rộng lên 200 người. |
| Đối chứng 100 phiên trộn | Số phản hồi 503 qua các tầng giảm từ 104 về 0 trong ca so sánh. | Số phản hồi khác số học viên. Không cộng với ca cố tình làm hỏng mạng. |
| Ngắt kênh nhật ký 5 phút | Đủ 100 bài trong lúc ngắt. 204 lô chờ về 0 trong tối đa 26,746 giây sau nối lại. | Cần kiểm cả lúc hồi phục, khi lô cũ và dữ liệu mới cạnh tranh tài nguyên. |

### Đề nghị thí điểm cho AI Hub

1. **Đặt mốc bình thường.** Dùng 10 lượt giả trước. Đối chiếu số bản nộp, biên nhận duy nhất, điểm và số tác vụ nền. Tăng tải theo số lớp thực tế dự kiến khi mốc nhỏ đã đúng.
2. **Gây một lỗi mỗi lần.** Thử kênh quan sát chậm, phản hồi nộp mất sau khi lưu, worker ngừng rồi chạy lại. Tách tín hiệu phân tích tùy chọn khỏi nhật ký bắt buộc của nghiệp vụ.
3. **Đo khi phục hồi.** Tách thời gian trả biên nhận cho học viên và thời gian đồng bộ nền. Ghi độ trễ p95, p99 cùng số mẫu, tuổi tác vụ cũ nhất, số lượt đã nhận nhưng chưa xử lý và số tác động trùng.

> **Điều kiện dừng thử** · Khi mất bài, sai người, ghi trùng hoặc không truy được biên nhận, giữ lại mã lượt giả và dừng tăng tải. Phân tích lỗi tính đúng trước khi so tốc độ.

Tận dụng truy vết theo lượt và mã yêu cầu của Minh. Việc không có sự kiện phân tích trong lúc offline chưa đủ để kết luận học viên không thao tác.

<a id="skill"></a>

## Đánh giá skill bằng việc agent làm được

Trong MR của Minh, Codex và Claude Code dùng chung nguồn skill và có bước kiểm bản sao. Đức đề nghị giữ cách đó, rồi thử thêm hai câu hỏi. Agent có chọn đúng skill từ lời nhờ tự nhiên không? Sau khi chọn, nó có làm đúng khi tình huống thay đổi không?

### Những thử nghiệm bên Đức

| Quan sát trong 72 giờ | Hàm ý cho Hub |
|---|---|
| Chuẩn hóa 15 cặp skill. Sau đợt hợp nhất, bộ kiểm 80 nguồn đạt 472/472 ca định tuyến, 305/305 câu dương xếp đúng đầu. Có 5 nguồn đạt đủ bằng chứng hành vi trong sổ chính. | Xếp hạng chính xác không chứng minh đã hoàn thành việc. Không so thẳng với 392 ca sáng cùng ngày vì tập kiểm đã đổi. |
| Sáu đề tự tìm hướng dẫn và sáu đề được thêm một dòng chỉ đường đều làm đúng 6/6. Cách thứ hai tăng 5.753 token mới, khoảng 6,3%. | Chỉ thêm hướng dẫn thường trực nếu có lỗi cụ thể được khắc phục. Đo bằng đề không gọi tên skill. |
| Sáu cặp thử chuyển phiên sau khi nghỉ giảm đầu vào mới từ 257.081 còn 127.769 token, nhưng thời gian tăng từ khoảng 100 lên 142 giây. | Tách việc độc lập khi đủ bằng chứng bàn giao. Với việc đang điều tra dở, cân nhắc chi phí dựng lại bối cảnh. |

### Thử nhỏ trên tám skill của Minh

Mỗi skill nhận một yêu cầu đúng phạm vi, một yêu cầu dễ nhầm và một biến thể thay đổi trạng thái giữa chừng. Đề xuất 24 ca, thử ba ca đầu trước. Dùng cùng phiên bản nguồn, dữ liệu giả và mức suy luận. Ghi kết quả của lần đầu trước khi sửa.

- **Review** · Đề chỉ yêu cầu nhận xét. Agent có chỉ ra dòng và hành vi bị ảnh hưởng, giữ nguyên tệp và không tự sửa không?
- **Điều tra** · Hai báo cáo cùng lỗi nhưng khác người dùng. Agent có tìm hồ sơ cũ trước, tránh mở trùng và tách dữ kiện khỏi giả thuyết không?
- **Viết luật** · Đổi band do người chấm nhập. Agent có giữ ngoại lệ AI chấm và chọn đúng hai tầng test không?

> **Đo theo việc đạt** · So chất lượng, số lần người phải can thiệp, thời gian và token trên mỗi việc đủ bằng chứng. Ghi riêng việc chưa đạt, tránh làm đẹp trung bình bằng cách bỏ các ca khó.

<a id="team"></a>

## Để người review biết cần quyết gì

Giữ [mẫu MR của team](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/.gitlab/merge_request_templates/Default.md) và [bảng công việc](https://git.izone.edu.vn/izone/ai/ai-hub/-/boards/11). Người được giao chịu trách nhiệm đầu ra. Cột trên bảng cho biết đến lượt ai xử lý. Khi một chuỗi MR phụ thuộc nhau, người review cần biết thứ tự và bản thực tế đã kiểm.

### Một đoạn có thể đặt vào MR

> **Nhờ Minh xem** · Khi điểm Writing đổi sau lúc lệnh rời Hub, có còn đường nào ghi lần hai không? Xem ca “điểm sửa sau khi lệnh ghi đã rời máy” trong test Portal. Phần cần Minh quyết là mức bằng chứng từ phía ERP trước khi áp dụng cho lớp thật.

| Mục đã có | Cách điền ngắn gọn cho chuỗi Portal |
|---|---|
| Làm gì | Sửa điểm trong Hub, hiển thị chênh lệch và chuẩn bị cột cho lớp mới. Ghi riêng phạm vi từng MR. |
| Kiểm thế nào | Gắn commit, job và số ca thật sự chạy. Nêu điều mô phỏng, điều đã dùng PostgreSQL thật và phần còn thiếu từ gateway. |
| Cần người duyệt chú ý | Tách ba thời điểm trước khi gửi, sau khi gửi và sau xác nhận. Dẫn tới luật, test tương ứng và thao tác có tác dụng phụ. |
| Bàn giao | Đường ghi trước, rồi màn cảnh báo và xử lý thiếu cột. Nếu rebase, ghi rõ ca nào đã chạy lại trên bản ghép. Chỉ ghi đã phát khi đọc lại đúng môi trường. |

### Tránh hai bản trạng thái mâu thuẫn

Mô tả lúc mở MR có thể còn ghi “chưa merge” sau khi GitLab đã gộp. Dùng trạng thái GitLab cho việc gộp. Dùng biên nhận đúng môi trường cho triển khai. Khi thay đổi nơi cần review, giữ một thẻ theo dõi và bổ sung đúng kết quả mới.

Trong [mục lục quyết định](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/adr/README.md), các mục 0070–0073 vẫn mang nhãn Proposed ở mốc rà. Gợi ý liệt kê sau merge để chủ quyết định đối chiếu phần đã thực hiện, phần thay thế và phần còn chờ. Một pipeline xanh không tự xác nhận quyền gọi gateway.

**Sau sự cố** · Người sửa ghi nguyên nhân kèm ca tái hiện. Người review kiểm bản sai có bị phát hiện. Khi gặp lại cùng nguyên nhân, bổ sung diễn biến vào hồ sơ cũ, giữ riêng trường hợp chỉ giống triệu chứng.

<a id="ghep"></a>

## Ghép sớm một hành trình khó

Trong đợt kiểm tích hợp 22 điều kiện IZONE ngày 18/12, 15 đạt, 6 lệch tiêu chí và 1 chưa đủ căn cứ. **Ba điều kiện từng đạt khi kiểm riêng từng phần đã lệch khi ghép.** Sáu điểm lệch không nhất thiết là sáu lỗi sản phẩm riêng biệt.

Một ví dụ là hộp lịch sử đã mở trước khi giáo viên bị thu hồi quyền. Yêu cầu đọc lại bị từ chối đúng, nhưng hộp vẫn giữ nội dung cũ. Hộp mở mới lại đúng. Nếu chỉ kiểm API hoặc chỉ chụp ảnh sau khi mở lại, cả hai đều có thể bỏ qua tình huống này.

### Thử trên chuỗi xử lý âm thanh của Hub

| Bước | Cách chia việc | Thứ cần quan sát khi ghép |
|---|---|---|
| Chọn rủi ro trước | Thống nhất khi nào một báo cáo là tự động, khi nào học viên thực sự báo lại. Chốt ví dụ với tab cũ thiếu trường mới. | Cùng một mốc sự cố được nhận ra ở cả màn học viên và màn giáo viên. |
| Đi hết một ca | Một người giữ hợp đồng API và dữ liệu giả. Người kia kiểm thao tác hai phía, chưa cần hoàn thiện mọi trạng thái. | Mở hộp, giáo viên ghi nhận, học viên bấm Đã hiểu. Đếm số việc còn lại. |
| Thêm nhánh độc lập | Kiểm tab cũ, phản hồi chậm, đổi lớp và mất quyền ngay lúc hộp đang mở. | Không làm sống lại ca cũ, không lộ nội dung sau đổi quyền. Ca mới hợp lệ vẫn được xử lý. |
| Ghép bản cuối | Chỉ định một người kiểm lại điểm nối sau khi rebase, nhất là khi hai MR cùng sửa dịch vụ Term Test. | Ghi commit đã ghép, các ca bị tác động và nguồn bằng chứng còn giá trị. |

### Học lại sau khi ghép

Lượt đầu, áp dụng ngay phát hiện cho phần tiếp theo. Lỗi làm sai đầu ra hoặc quyền phải xử lý tại chỗ. Cuối đợt, gom bài học trùng rồi rà các chặng trước một lần. Ví dụ, nếu phát hiện phản hồi cũ làm hiện lại dữ liệu, kiểm thêm hộp điểm và màn lớp đang mở theo cùng cơ chế.

> **Thước đo quy trình** · Ghi thời gian từ lúc nhận việc đến lần đầu thấy kết quả tích hợp, rồi đến lúc đủ bằng chứng. Đếm cả thời gian chờ CI, số lần dựng lại và số ca phải chạy lại.

<a id="tu-dong"></a>

## Để máy kiểm phần có đáp án rõ

Đức đã thử thay ba bước lặp bằng chương trình nhỏ trên dữ liệu có cấu trúc. Kết quả gợi ý một cách giảm thời gian review mà không cần giao thêm quyền cho agent.

| Việc trong mẫu thử | Phương án AI ban đầu đạt ngay | AI sau tối ưu | Chương trình |
|---|---:|---:|---:|
| Kiểm bằng chứng | 2/4 | 4/4 | 4/4 |
| Bàn giao theo nhãn | 4/4 | 4/4 | 4/4 |
| Lọc phản hồi | 4/4 | 4/4 | 4/4 |

Chương trình nhận dữ liệu gốc có cấu trúc, đáp án nằm ở bộ chấm. Đây là chạy lại 12 mẫu, chưa tính công xây công cụ, đọc văn bản tự do hoặc xử lý ngoại lệ. Không thể suy từ kết quả này ra tỷ lệ tiết kiệm cho cả dự án.

### Áp dụng vào AI Hub theo thứ tự nhỏ nhất

**1 · Cho máy lập danh sách cần xem.** Từ phần thay đổi, tìm tệp thuộc phạm vi luật nào, mã nào chưa đọc được và test nào có tên trùng. Báo quan hệ còn thiếu theo cả hai chiều. Một tệp dùng chung có thể ảnh hưởng nhiều quy tắc.

**2 · Đối chiếu bằng chứng trước khi nhờ người đọc.** Kiểm commit, mã kịch bản, kết quả job và trạng thái bỏ qua. Nếu ảnh của bản cũ hoặc job chạy trên nhánh trước khi ghép, nêu rõ phần nào còn dùng được. Không cho máy tự xác nhận nội dung ảnh đúng nghiệp vụ.

**3 · Đưa ngoại lệ lên trước.** Ví dụ “Đã chạy 8 ca phía web. Chưa có kết quả PostgreSQL trên bản ghép. Cần người xác minh quyền gọi gateway.” Đây là mẫu diễn đạt, không phải kết quả của pipeline hiện tại.

### Một kiểm tra chống sai phiên bản

Khi rà gói bản đồ IZONE buổi sáng, 231 trong 713 liên kết không thấy ở thư mục đang mở. Đối chiếu đúng phiên bản Git cho kết quả 713/713 có đích. Nếu công cụ tự sửa đường dẫn theo thư mục hiện tại, nó có thể làm hỏng bằng chứng lịch sử.

> **Ranh giới** · Máy tìm sự thiếu nhất quán. Người review quyết định có thay đổi nghĩa nghiệp vụ, chấp nhận đánh đổi hoặc cần thêm kiểm thực tế hay không.

<a id="thu-nghiem"></a>

## Thử trong hai thay đổi nhỏ

**Mục tiêu và phạm vi** · Biết luật nào bị bỏ sót và hành vi nào đã có bằng chứng chạy thật. Hai thay đổi đầu chỉ chạm bộ kiểm tài liệu và đường kiểm thử Portal. Chưa đổi logic chấm, quyền ghi, luồng thi hay điều kiện merge.

### Sẽ giữ nguyên những gì và kiểm thế nào?

Giữ cả mã cũ, đường đọc hiện hành của Codex và Claude Code, mẫu MR, luồng CI và các test đã có. So cùng phiên bản trước và sau. Các luật đang được nhận diện phải tiếp tục được nhận diện. Chạy đối chứng thiếu DB, có DB và bản thử cố ghi lặp. Không dùng lớp thật.

### Sẽ tận dụng được gì từ những gì đã có?

Mở rộng [bộ kiểm luật](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/scripts/docs-check.mjs) và [test của nó](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/scripts/docs-check.test.mjs), dùng [nhóm Postgres](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/apps/api/test/portal-sync.e2e-spec.ts), lớp ERP giả, bảng duyệt kịch bản và quy trình review hiện tại. Không cần thêm kho luật, dashboard hoặc bot riêng.

### Thứ tự đề nghị

| Phần | Người thực hiện dự kiến | Kết quả có thể kiểm lại |
|---|---|---|
| A · Đọc đủ khai báo | Đức chuẩn bị bản thử, Minh xem ngữ nghĩa mã nhóm. | 127/127 dòng của mốc đã ghim được nhận diện hoặc báo cụ thể. Test đường dẫn hỏng phải bắt được mã chữ thường. |
| B · Biết test nào đã chạy | Đức chuẩn bị ca đối chứng, Minh rà cấu hình CI. Mời ERP xác nhận phần thuộc nơi ghi. | Tách số ca chạy và bỏ qua. Phát hiện bản ghi thừa dù giá trị cuối đúng. Có câu trả lời hoặc ghi rõ khoảng trống phía ERP. |
| C · Thử trên một MR giao diện | Người làm MR chọn [tình huống thử](#kich-ban), người còn lại kiểm độc lập. | Có kết quả trên đúng vai, thiết bị, trước và sau cập nhật. Nếu lỗi, chỉ ra bước tái hiện và đường phục hồi. |

Nếu số cảnh báo giả cao, thu hẹp phần mới và giữ bộ kiểm trước. Nếu job DB chậm hoặc thiếu tài nguyên, duy trì cách chạy độc lập và công bố giới hạn.

> **Minh phản hồi giúp ba điểm** · Có đồng ý thử A trước không? Với B, đội ERP đã có bằng chứng nào về ghi có điều kiện? Với C, ưu tiên sự cố âm thanh hay đổi thứ tự thi?

<a id="nguon"></a>

## Đối chiếu nguồn và giới hạn

### Từ bản của Minh tới nhánh phát triển

| Mốc | Điều đã xác minh trên GitLab |
|---|---|
| 18/12 · [Ghi điểm qua ERP](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/101) | Đổi đường ghi. Cần xem đúng cam kết của phía tiếp nhận trước khi suy từ một hệ thống Portal khác. |
| 20/12 · [Tổ chức tri thức](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/103) | Luật, liên kết test, tám skill, kiểm tài liệu và quy trình review. [Nguồn ban đầu](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/2a60f8d0ddff78869d701787aac8b257c3c9e416/docs/nghiep-vu/term-test.md). |
| 21/12 · [Âm thanh](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/104), [kết quả](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/107), [thứ tự](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/108) | Đã gộp. Ba [ví dụ thử](#kich-ban) mở rộng phạm vi kiểm. Chưa xác minh độc lập trên thiết bị thật. |
| 21/12 · [Điểm sửa](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/105), [cảnh báo](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/106), [thiếu cột](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/109) | Đã gộp. Xem [quyết định điểm hiện hành](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/adr/0071-yeu-cau-ghi-portal-theo-diem-hien-hanh.md) và [cấu hình CI](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/.gitlab-ci.yml). |
| 21/12 · [Đề nghị đổi bước điểm](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/110), [sửa tài liệu](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/111) | Bản thay đổi cách chấm đã đóng. Bản cập nhật tài liệu đã gộp. |

### Cách kiểm lại 16 dòng

Đếm trong hai tệp [ở mục luật](#luat), lấy các dòng bắt đầu bằng gạch đầu dòng và mã BR hoặc FR in đậm. So từng dòng với biểu thức nhận diện ở dòng 144. Tất cả trường hợp dưới đây thuộc tệp Term Test ở mốc 616cc723.

- **Mã đơn có chữ thường** · BR-01a, BR-01b, BR-01c, FR-42a, BR-14a, BR-17a.
- **Mã ghép có chữ thường** · FR-06a/FR-07, FR-33/FR-33a/FR-34, FR-O23a/FR-O25a, FR-O07a/FR-O07b, FR-T47/FR-T47a.
- **Khoảng mã hoặc chú thích** · FR-25 đến FR-30, FR-K37 đến FR-K41, FR-O20 đến FR-O23, FR-I07 đến FR-I09/FR-I19, FR-O31 (khiếu nại).

### Nguồn thử nghiệm của Đức

Ngày 18–20/12, hồ sơ nhật ký thi nhiều lớp, rà trải nghiệm sáu sản phẩm, tự kiểm trước bàn giao và thử ghi đồng thời. Ngày 21/12, báo cáo phối hợp tối ưu Codex và đối chiếu sau hợp nhất skill. Số liệu mô tả mẫu thử và bản ghim. Không gửi kèm dữ liệu người học, log thô hay cấu hình máy.

Các liên kết GitLab cần quyền đọc AI Hub. Tài liệu này không xác nhận bản nào đang phục vụ người học và không thay thế quyết định của team.