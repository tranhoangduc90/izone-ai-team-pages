<a id="de-xuat"></a>

# AI Hub · Cách cả đội giữ đúng ý định khi sản phẩm thay đổi

Minh, nếu ngày mai một người khác cùng một trợ lý AI khác tiếp quản công việc, họ sẽ dựa vào đâu để biết điều gì được phép đổi, điều gì phải giữ và khi nào có thể tin vào kết quả?

Trong [MR về tri thức cho AI Hub](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/103), Minh đã nối quy tắc nghiệp vụ với kiểm thử và đưa cách làm việc của đội vào kho mã. Nhờ vậy, người nhận việc có thể lần từ một yêu cầu đến nơi kiểm tra yêu cầu ấy.

Đức đề xuất dùng chính mối liên hệ đó để tổ chức cả quy trình sản xuất. **Mỗi thay đổi cần giải thích được tác động tới người dùng. Mỗi kết luận cần chỉ ra bằng chứng và giới hạn của nó.** Đội có thể đổi công cụ, chia lại việc hoặc rút ngắn quy trình mà vẫn giữ được hai điều này.

| Nền tảng Minh đã đặt | Điều Đức đề xuất làm tiếp |
|---|---|
| Luật nghiệp vụ liên kết với bài kiểm thử | Cho người đọc biết luật nào bị ảnh hưởng và phần nào đã được kiểm trên bản sắp giao. |
| Cách làm thay đổi theo độ rõ và rủi ro | Thử sớm giả định có thể khiến cả cách làm thất bại. Việc nhỏ vẫn có đường đi ngắn. |
| Hướng dẫn giao diện và kỹ năng dùng chung | Mô tả trải nghiệm khi trạng thái thay đổi. Đo xem AI có làm đúng đến cuối việc hay chỉ tìm đúng tài liệu. |
| Cả đội dùng chung GitLab | Để người tiếp quản thấy ngay quyết định còn mở, bằng chứng đã có và lượt hành động tiếp theo. |

[Đến ba câu đề nghị Minh góp ý](#thu-nghiem) · [Xem minh họa Term Test 1 K67](#anh)

*Đức tổng hợp từ các thay đổi của hệ thống Codex trong 72 giờ, từ 14:15 ngày 18/12 đến 14:15 ngày 21/12/2026, giờ Việt Nam. Số liệu dưới đây thuộc các đợt rà soát bên Đức. Phần áp dụng cho AI Hub là đề xuất để hai bên trao đổi.*

**Đọc theo mục** · [Nguồn quy tắc](#luat) · [Quy trình sản xuất](#san-xuat) · [Mức bằng chứng](#bang-chung) · [Chuẩn giao diện](#giao-dien) · [Tối ưu hệ thống](#toi-uu) · [Cộng tác trên GitLab](#cong-tac) · [Câu hỏi cho Minh](#thu-nghiem) · [Ảnh Term Test 1 K67](#anh)

<a id="luat"></a>

## Một quy tắc nên có một nơi để sửa

Một câu trả lời có thể xuất hiện trong hướng dẫn cho người mới, chỉ dẫn cho AI, bài kiểm thử và lịch sử thảo luận. Nếu cả bốn nơi đều có quyền định nghĩa câu trả lời, sau vài lần sửa, người nhận việc sẽ phải tự chọn phiên bản đáng tin. Cách tổ chức tài liệu quyết định AI có lặp lại sự mơ hồ đó hay không.

Đức muốn giữ liên kết hai chiều mà Minh đã đặt giữa [luật nghiệp vụ](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/nghiep-vu/README.md) và [kiểm thử](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/kiem-thu/README.md). Hai chiều phục vụ hai câu hỏi khác nhau. Từ một luật vừa đổi, cần chạy lại những gì? Từ một bài kiểm vừa thất bại, hành vi nào của người dùng có thể đã bị ảnh hưởng?

### Tách ba loại thông tin có tuổi thọ khác nhau

- **Điều đội đã thống nhất** nằm ở tài liệu nghiệp vụ hoặc thiết kế. Ghi rõ đối tượng, điều kiện, kết quả phải giữ và ngoại lệ. Người quyết định nghiệp vụ xử lý điểm còn mâu thuẫn.
- **Cách hệ thống đang thực hiện** nằm ở mã và bài kiểm. Cả hai cùng trỏ về quy tắc. Nếu mã và tài liệu khác nhau, ghi rõ chỗ lệch trước khi chọn sửa bên nào.
- **Điều đã quan sát được** thuộc về một phiên bản và môi trường cụ thể. Lưu kết quả ở lần chạy và dẫn từ MR. Một kết quả cũ vẫn hữu ích để so sánh, nhưng hết giá trị xác nhận khi phần liên quan đã đổi.

Như vậy, hướng dẫn cho AI có thể ngắn hơn. Chỉ cần chỉ đường đến nguồn đúng, nói khi nào cần đọc sâu và khi nào phải dừng để hỏi người có quyền quyết định. Lịch sử giữ lại lý do lựa chọn để đội biết lúc nào nên xem xét lại.

<a id="san-xuat"></a>

## Chọn cách làm theo điều chưa biết và hậu quả nếu sai

[Bốn cách làm trong hướng dẫn đóng góp](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/CONTRIBUTING.md) của Minh có một ưu điểm lớn. Đội có thể tăng độ chắc chắn cho việc khó mà không làm mọi sửa đổi đều chậm đi. Đức đề xuất dùng hai câu hỏi để chọn việc cần làm đầu tiên.

| Mức độ rõ | Dễ khôi phục, tác động hẹp | Khó khôi phục hoặc tác động rộng |
|---|---|---|
| Đã rõ kết quả cần có | Sửa trực tiếp, đối chiếu kết quả và hành vi gần nhất cần giữ. | Thống nhất trước kết quả đúng và sai, kiểm nơi chịu tác động, chuẩn bị cách quay lui. |
| Còn khác cách hiểu | Dựng bản thử nhỏ để người dùng chỉ ra điểm cần đổi. | Làm rõ quyết định ảnh hưởng đến quyền hoặc dữ liệu. Thử giả định rủi ro nhất trên dữ liệu an toàn trước khi mở rộng. |

### Trước khi chia việc, thống nhất hai điều

**Sẽ giữ nguyên những gì và kiểm thế nào?** Gọi tên người đang dùng và thao tác họ vẫn cần làm được. Chọn một mốc so sánh trước khi sửa. Nếu thay phần dùng chung, coi các nơi đang phụ thuộc vào nó là một phần của phạm vi kiểm.

**Sẽ tận dụng được gì từ những gì đã có?** Tìm hành vi, thành phần, dữ liệu thử và cách kiểm gần nhất. Dùng trực tiếp khi cùng ý nghĩa. Mở rộng khi có khác biệt rõ ràng. Tách riêng khi dùng chung sẽ khiến hai nghiệp vụ có quyền hoặc kết quả khác nhau bị ràng buộc vào nhau.

### Làm một đường đi trọn vẹn trước

Chọn hành trình ngắn nhất đi từ thao tác đến kết quả mà người dùng có thể kiểm lại. Ưu tiên đi qua chỗ các thành phần phải hiểu đúng nhau. Nếu vướng ở đó, đội còn kịp đổi hướng với chi phí thấp. Khi đầu vào, đầu ra và cách báo lỗi đã rõ, các phần độc lập mới dễ giao song song.

Trong đợt rà tích hợp của Đức, **3 điều kiện từng được đánh giá đạt khi kiểm riêng đã đổi kết luận khi ghép**. Trên tổng số 22 điều kiện, 15 đạt, 6 lệch tiêu chí và 1 chưa đủ căn cứ. Đây là lý do nên chọn sớm đường đi cần kiểm chung. Tỷ lệ này chỉ mô tả đợt rà đó.

<a id="bang-chung"></a>

## Kết luận đến đâu, đưa bằng chứng đến đó

Một dấu tích xanh có thể có nhiều nghĩa. Người viết bài kiểm đã gắn đúng mã luật. Máy đã chạy bài kiểm. Hoặc người dùng đã thực hiện thành công trên bản được giao. Người review cần phân biệt được từng mức để quyết định phần còn phải xem.

| Câu cần trả lời | Bằng chứng phù hợp | Điều còn bỏ ngỏ |
|---|---|---|
| Có đường từ luật đến bài kiểm không? | Kiểm liên kết hai chiều, báo cả dòng không đọc được và liên kết đã hỏng. | Bài kiểm có phát hiện hành vi sai không? |
| Bài kiểm có đủ nhạy không? | Trên bản thử cô lập, cố ý làm sai đúng điều cần bảo vệ. Bài kiểm phải thất bại vì lý do dự kiến rồi đạt khi khôi phục. | Các phần có làm việc đúng khi ghép không? |
| Cả hành trình có hoạt động không? | Chạy trên bản đã ghép, với đúng vai và dữ liệu phù hợp. Đọc lại kết quả ở phía sử dụng. | Bản nào thực sự đến tay người dùng? |
| Bản đã giao có giữ hành vi đó không? | Xác nhận phiên bản đang phục vụ và kiểm lại phần chịu ảnh hưởng trong quyền cho phép. | Những điều kiện chưa quan sát vẫn phải ghi riêng. |

**Áp dụng trong GitLab.** Với những luật bị tác động, để tác vụ kiểm tra tự liệt kê phần đã chạy, phần trượt, phần bị bỏ qua và phần chưa xác định được. Người review có thể xem ngay chỗ còn thiếu. Với sửa đổi hẹp, chỉ cần đưa bằng chứng trả lời đúng câu hỏi đang xét.

Để biết cơ chế này có ích, hãy theo dõi xem đội có phát hiện được một kết luận nhầm trước khi giao hay không, và mất thêm bao nhiêu thời gian để làm điều đó.

<a id="giao-dien"></a>

## Quy chuẩn giao diện cần bảo vệ việc người dùng đang làm

[Hướng dẫn thiết kế của AI Hub](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/apps/web/DESIGN.md) đã đặt nền về chữ, màu, bố cục, thành phần và tiêu điểm. Đức đề xuất bổ sung một cách mô tả hành vi dùng chung cho mọi màn hình. Khi hệ thống chuyển trạng thái, người dùng có còn biết mình đang làm gì, điều gì vừa xảy ra và nên làm gì tiếp theo?

### Bốn điều cần giữ qua mỗi lần chuyển trạng thái

1. **Nhìn thấy việc chính.** Ngay khi mở màn hình, người dùng nhận ra đối tượng đang thao tác và hành động tiếp theo. Kiểm ở vùng nhìn đầu tiên, trước khi người kiểm thử cuộn giúp.
2. **Giữ mạch làm việc.** Khi dữ liệu nền không đổi, giữ chỗ đang đọc, nội dung đang nhập và vùng chọn. Khi mở bàn phím, kiểm cả ô cuối và con trỏ. Một ô vẫn nhận phím có thể đã bị che khuất.
3. **Hiểu phản hồi.** Phân biệt đang xử lý, thành công, thất bại và chưa rõ kết quả. Đặt lý do bị khóa hoặc thiếu điều kiện cạnh nơi người dùng muốn thao tác. Báo rõ điều gì đã được giữ.
4. **Tiếp tục hoặc khôi phục được.** Chỉ ra bước an toàn tiếp theo. Khi đổi người hoặc vai trò, ẩn thông tin cũ ngay và giữ bản nháp đúng chủ. Nếu chưa biết một thao tác đã hoàn tất chưa, giúp người dùng kiểm tra trước khi thử lại.

Trong 119 tình huống Đức rà ở các sản phẩm IZONE, 70 tình huống dẫn đến thay đổi và 49 tình huống giúp xác định hành vi cần giữ. **Hành vi tốt đang có cũng là đầu vào cho quy chuẩn.** Có thể mô tả nó ngay cạnh thành phần dùng chung để các sản phẩm kế thừa.

> **Minh họa từ Term Test 1 K67.** Khi ô trả lời nằm giữa đoạn văn, học viên cần đọc tiếp được ngay sau khi chọn. [Ảnh trước và sau](#anh) cho thấy bố cục. Muốn biết học viên có giữ được chỗ đọc qua lần tự lưu, cần quan sát cả quá trình.

<a id="toi-uu"></a>

## Tối ưu theo chi phí để hoàn thành đúng một việc

Một lượt gọi AI ngắn hơn có thể khiến người sau phải đọc lại nhiều hơn. Một thao tác phản hồi nhanh hơn có thể đẩy việc chờ sang bước kế tiếp. Đơn vị Đức muốn đội cùng đo là **một kết quả đã được kiểm và có người nhận**, tính cả công làm lại.

### Với sản phẩm, đo từ thao tác đến lúc tiếp tục được

Tách phần người dùng bắt buộc phải chờ khỏi phần có thể hoàn thành sau. Việc quyết định quyền, tính hợp lệ và kết quả cần được xác nhận đúng lúc. Việc phụ chỉ nên chạy nền khi biết cách báo trạng thái, phát hiện lỗi và khôi phục sau gián đoạn.

Đo thời gian người dùng thực sự chờ, gồm cả nhóm chậm nhất. Ghi phiên bản, bước đang xử lý và kết quả để phân biệt thời gian chờ với thời gian làm lại. Chỉ coi cách mới tốt hơn nếu vẫn giữ được tính đúng, khả năng phục hồi và trải nghiệm đọc, nhập liệu.

### Với AI, tách tìm đúng hướng dẫn khỏi làm đúng việc

Đức đã hợp nhất 15 cặp hướng dẫn kỹ năng. Bộ kiểm sau đó đạt 472/472 tình huống định tuyến. Tại thời điểm rà, sổ theo dõi chính mới ghi nhận 5 nguồn có đủ bằng chứng thực hiện trọn việc. Hai phép đo trả lời hai câu khác nhau. Những nguồn còn thiếu bằng chứng vẫn cần được đánh giá riêng.

Với bộ kỹ năng dùng chung của Minh, có thể thử giao cùng một yêu cầu tự nhiên cho hai phiên độc lập. Một phiên dùng hướng dẫn hiện tại, phiên kia dùng bản rút gọn hoặc bổ sung. Giữ nguyên dữ liệu và tiêu chí chấm. So kết quả, số lần phải sửa, thời gian và lượng văn bản AI phải đọc.

Trong một thử nghiệm nhỏ bên Đức, cả hai cách đều làm đúng 6/6 đề. Thêm một dòng chỉ đường làm tăng tổng số token mới khoảng 6,3%. Mẫu này chưa đủ để kết luận cho mọi kỹ năng. Nó cho thấy giá trị của việc thử trước khi thêm một hướng dẫn mà mọi phiên đều phải đọc.

<a id="cong-tac"></a>

## Người tiếp quản cần biết đến lượt ai quyết định

Một MR có thể đủ mã, ảnh và kết quả chạy nhưng vẫn nằm chờ vì người đọc chưa biết tác giả đang cần họ kiểm phần nào. Đức đề xuất dùng mỗi nơi trên GitLab cho một mục đích cụ thể.

| Nơi làm việc | Điều người tiếp quản cần thấy |
|---|---|
| Issue và [bảng công việc](https://git.izone.edu.vn/izone/ai/ai-hub/-/boards/11) | Kết quả cần đạt, ai chịu trách nhiệm đến cuối, ai cần hành động tiếp theo và điều gì đang chặn. Người giữ việc có thể đang đợi ý kiến của người khác. |
| Tài liệu nghiệp vụ và thiết kế | Quyết định đang có hiệu lực, giới hạn áp dụng và lý do khi có đánh đổi lâu dài. |
| Merge request | Phần thay đổi so với mốc cũ, điều cần giữ, điểm còn bất định và câu hỏi cần người review trả lời. |
| Kết quả kiểm tự động | Bản đã chạy, môi trường, phần đã kiểm và phần bỏ qua. Dẫn tới bằng chứng gốc để tránh phải chép lại mỗi khi có bản mới. |

### Một đoạn có thể dùng trong mô tả MR

> **Tác động** · Ai sẽ thấy hoặc làm được điều gì khác trước?<br>
> **Giữ nguyên** · Điều gì dễ bị ảnh hưởng và đã so với mốc nào?<br>
> **Bằng chứng** · Đã kiểm ở đâu, trên bản nào và còn thiếu gì?<br>
> **Cần review** · Ai cần quyết định điều gì và sau đó ai làm tiếp?

Có thể dùng ngay trong [mẫu MR hiện tại](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/.gitlab/merge_request_templates/Default.md), gộp những ý đã có sẵn và bỏ dòng không liên quan. Máy có thể điền đường dẫn và trạng thái chạy. Tác giả giải thích tác động. Người review tập trung vào điểm cần phán đoán.

### Khi một vấn đề lặp lại

Nếu hai người hiểu khác nhau, làm rõ nguồn nghiệp vụ. Nếu mọi người đều hiểu đúng nhưng máy vẫn bỏ lọt lỗi, sửa bài kiểm. Nếu nhiều màn hình cùng vướng, xem lại thành phần dùng chung và kiểm những nơi đang sử dụng. Nếu vấn đề chỉ xảy ra một lần, giữ ghi chú ở chính việc đó. Cách này giúp hệ thống học từ thực tế mà vẫn gọn.

<a id="thu-nghiem"></a>

## Ba điều Đức muốn Minh góp ý

**1. Nên lấy thay đổi hành vi làm đơn vị review đến mức nào?** Đức nghiêng về việc để mỗi MR nêu một kết quả mà người dùng hoặc người vận hành có thể kiểm lại. Nếu nhiều phần kỹ thuật cùng phục vụ kết quả ấy, có thể chia việc triển khai và giữ một đường kiểm chung.

**2. Chuẩn giao diện nào nên áp dụng cho toàn AI Hub?** Đức đề nghị dùng chung bốn yêu cầu về khả năng nhìn thấy, giữ mạch, phản hồi và khôi phục. Từng sản phẩm chọn cách thể hiện phù hợp với người sử dụng. Chỉ đưa chi tiết vào thành phần chung khi các nơi dùng thực sự có cùng nhu cầu.

**3. Những kết luận nào máy có thể tự đưa ra?** Đức đề nghị để máy xác nhận liên kết, phiên bản và kết quả của phép kiểm đã định nghĩa. Người phụ trách nghiệp vụ quyết định ngoại lệ. Người review đánh giá bằng chứng có đủ để chấp nhận rủi ro còn lại hay chưa.

### Cách thử ít tốn công nhất

Chọn một MR sắp làm có thay đổi hành vi. Dùng mẫu đang có, bổ sung những dòng còn thiếu ở trên và nhờ một người chưa theo dõi cuộc trao đổi đọc độc lập. Xem họ có chỉ ra đúng điều đã đổi, điều cần giữ, phần chưa chắc và bước tiếp theo được không.

So với một MR tương tự, ghi lại công chuẩn bị, số lượt phải hỏi lại và rủi ro phát hiện sớm. Giữ những mục làm thay đổi quyết định review. Rút gọn mục chỉ lặp thông tin GitLab đã có. Sau vài lần áp dụng, đội mới có căn cứ để quyết định phần nào đáng tự động hóa.

<a id="anh"></a>

## Phụ lục · Term Test 1 K67

Sáu cặp ảnh từ [MR về Term Test 1 K67](https://git.izone.edu.vn/izone/ai/ai-hub/-/merge_requests/92) ngày 17/12/2026 minh họa cách đọc một thay đổi giao diện. Đây là tư liệu có trước đợt rà 72 giờ. Ảnh cho thấy những gì hiện trên màn hình tại thời điểm chụp. Việc lưu dữ liệu, chuyển quyền hay giữ vị trí qua nhiều lần cập nhật cần được kiểm bằng thao tác riêng.

### 01 · Giữ mạch đọc

Quan sát đoạn tóm tắt ở cột phải. Ô chọn và nút đánh dấu có thể làm thay đổi cách học viên đọc cả đoạn.

| Trước | Sau |
|---|---|
| ![Trước · Giữ mạch đọc](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/01-truoc.png) | ![Sau · Giữ mạch đọc](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/01-sau.png) |

### 02 · Đặt công cụ cạnh nội dung

Nhìn phần chữ sau ô trả lời. Khi còn đủ chỗ, người đọc có thể theo tiếp dòng văn bản.

| Trước | Sau |
|---|---|
| ![Trước · Đặt công cụ cạnh nội dung](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/02-truoc.png) | ![Sau · Đặt công cụ cạnh nội dung](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/02-sau.png) |

### 03 · Giữ hai vùng làm việc trong tầm nhìn

Khi thu hẹp cửa sổ, học viên vẫn cần đối chiếu đoạn đọc với câu hỏi đang làm.

| Trước | Sau |
|---|---|
| ![Trước · Giữ hai vùng làm việc trong tầm nhìn](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/03-truoc.png) | ![Sau · Giữ hai vùng làm việc trong tầm nhìn](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/03-sau.png) |

### 04 · Giữ rõ ý nghĩa của số liệu

Đọc tên từng dạng câu hỏi cùng mẫu số để hiểu mỗi kết quả đang phản ánh nhóm nào.

| Trước | Sau |
|---|---|
| ![Trước · Giữ rõ ý nghĩa của số liệu](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/04-truoc.png) | ![Sau · Giữ rõ ý nghĩa của số liệu](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/04-sau.png) |

### 05 · Giữ thông tin khi thu hẹp màn hình

Trên màn hình rộng 390 px, chú ý nhãn và số có còn đi cùng nhau. Ảnh toàn trang không cho biết người dùng nhìn thấy gì trước khi cuộn.

| Trước | Sau |
|---|---|
| ![Trước · Giữ thông tin khi thu hẹp màn hình](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/05-truoc.png) | ![Sau · Giữ thông tin khi thu hẹp màn hình](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/05-sau.png) |

### 06 · Phân biệt vai trò

Giáo viên xem trước cùng nội dung với học viên. Hai vai có thể dùng chung bố cục và vẫn cần kiểm quyền riêng.

| Trước | Sau |
|---|---|
| ![Trước · Phân biệt vai trò](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/06-truoc.png) | ![Sau · Phân biệt vai trò](https://tranhoangduc90.github.io/izone-ai-team-pages/ai-hub-review-20261221/anh/06-sau.png) |
