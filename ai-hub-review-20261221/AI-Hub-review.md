<a id="de-xuat"></a>

# AI Hub · Xây dựng hệ thống sản xuất phần mềm với AI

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

### Bốn kết quả cần đo cùng nhau

**Nhanh hơn** tính đến lúc có kết quả đã kiểm. **Ít token hơn** tính cả lượt sửa. **Đáng tin hơn** thể hiện ở tỷ lệ đạt lần đầu. **Ít bỏ sót lỗi hơn** thể hiện ở số lỗi đã biết bị lọt và lỗi phát hiện sau bàn giao. Nếu một thay đổi làm lọt lỗi nghiêm trọng, ưu tiên khôi phục phép kiểm trước khi tối ưu tiếp.

Đọc phần chính của tám chương để nắm đề xuất. Mở từng phần thực hành khi cần tra 40 quy tắc và 24 mục tối ưu ký hiệu T. Các số dùng để trao đổi, không tạo thêm thủ tục cho từng MR. “Hướng dẫn” thuộc quy trình của Đức, “Đã thử” có phạm vi thử riêng, “Đề xuất” cần đội cân nhắc. Các liên kết GitLab cần quyền dự án.

**Mục lục** · [Kiến trúc tri thức](#luat) · [Quy trình sản xuất](#san-xuat) · [Tốc độ và token](#toi-uu) · [Trải nghiệm](#giao-dien) · [Độ tin cậy](#phuc-hoi) · [Phát hiện lỗi](#bang-chung) · [Cộng tác GitLab](#cong-tac) · [Tự cải tiến](#cai-tien) · [Lộ trình và góp ý](#thu-nghiem) · [Ảnh Term Test 1 K67](#anh)

<a id="luat"></a>

## Kiến trúc tri thức cho AI

Một câu trả lời có thể xuất hiện trong hướng dẫn cho người mới, chỉ dẫn cho AI, bài kiểm thử và lịch sử thảo luận. Nếu cả bốn nơi đều có quyền định nghĩa câu trả lời, sau vài lần sửa, người nhận việc sẽ phải tự chọn phiên bản đáng tin. Cách tổ chức tài liệu quyết định AI có lặp lại sự mơ hồ đó hay không.

Đức muốn giữ liên kết hai chiều mà Minh đã đặt giữa [luật nghiệp vụ](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/nghiep-vu/README.md) và [kiểm thử](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/kiem-thu/README.md). Hai chiều phục vụ hai câu hỏi khác nhau. Từ một luật vừa đổi, cần chạy lại những gì? Từ một bài kiểm vừa thất bại, hành vi nào của người dùng có thể đã bị ảnh hưởng?

### Tách ba loại thông tin có tuổi thọ khác nhau

- **Điều đội đã thống nhất** nằm ở tài liệu nghiệp vụ hoặc thiết kế. Ghi rõ đối tượng, điều kiện, kết quả phải giữ và ngoại lệ. Người quyết định nghiệp vụ xử lý điểm còn mâu thuẫn.
- **Cách hệ thống đang thực hiện** nằm ở mã và bài kiểm. Cả hai cùng trỏ về quy tắc. Nếu mã và tài liệu khác nhau, ghi rõ chỗ lệch trước khi chọn sửa bên nào.
- **Điều đã quan sát được** thuộc về một phiên bản và môi trường cụ thể. Lưu kết quả ở lần chạy và dẫn từ MR. Một kết quả cũ vẫn hữu ích để so sánh, nhưng hết giá trị xác nhận khi phần liên quan đã đổi.

Như vậy, hướng dẫn cho AI có thể ngắn hơn. Chỉ cần chỉ đường đến nguồn đúng, nói khi nào cần đọc sâu và khi nào phải dừng để hỏi người có quyền quyết định. Lịch sử giữ lại lý do lựa chọn để đội biết lúc nào nên xem xét lại.

### Từ tài liệu đúng đến hành động đúng

Trong đợt chuẩn hóa 15 cặp kỹ năng, Đức tách nguồn dùng chung khỏi ngoại lệ cá nhân. Sau hợp nhất, số nguồn tùy chỉnh giảm từ 84 xuống 80. Bộ kiểm định tuyến đạt 472/472, trong đó 305/305 yêu cầu cần kích hoạt xếp đúng lựa chọn đầu. Chỉ 5 nguồn có đủ bằng chứng hành vi trong sổ chính. Chưa thể dùng con số còn lại để kết luận kỹ năng nào làm sai.

Đề nghị mở rộng cơ chế `covers:` và `Kiểm bởi:` của Minh. Từ phần mã đổi, báo luật liên quan, bài kiểm sẽ chạy và khai báo chưa đọc được. Dùng [tiêu chí quyết định kiến trúc](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/adr/README.md) hiện có cho lựa chọn khó đảo ngược, dễ khiến người sau bất ngờ và có đánh đổi thật. Giữ quyết định ngắn hạn ở MR.

> **Minh cùng cân nhắc** · Bộ kiểm nên báo gì khi một dòng khai báo hợp lệ với người đọc nhưng máy chưa hiểu?

---

### Quy tắc thực hành

**01 · Đếm cả phần máy không hiểu** — Đề xuất. Khi kiểm tài liệu, đối chiếu số khai báo tìm thấy với số đã đọc được. Báo riêng dòng sai định dạng, đích không tồn tại và phần được miễn có lý do. Thử một dòng hợp lệ và một dòng cố ý viết sai để tránh báo đạt khi đã bỏ qua dữ liệu.

**02 · Lần ngược từ phần sửa tới luật** — Đề xuất. Khi mã đổi, liệt kê luật có thể bị ảnh hưởng và bài kiểm liên quan. Nếu không tìm được liên kết, ghi “chưa xác định”. Nếu tác giả xác nhận hành vi không đổi, chỉ rõ căn cứ để reviewer kiểm lại.

**03 · Chọn đúng nơi lưu bài học** — Hướng dẫn. Điều luôn cần biết đặt ở cửa vào. Điều có điều kiện đặt tại nguồn chuyên môn đã có. Giữ trường hợp riêng trong hồ sơ công việc. Trước khi thêm câu mới, tìm cả cách gọi cũ, ngoại lệ và chỉ dẫn đã bị thay thế.

**04 · Một nguồn sửa, nhiều nơi dùng** — Hướng dẫn. Khi đồng bộ kỹ năng cho nhiều công cụ, chỉ sửa nguồn chung. So nội dung và đích của bản cài sau đồng bộ. Thử cả cách gọi cũ, kiểm ngoại lệ theo dự án và báo rõ nếu bản cài không còn trỏ đúng nguồn.

**05 · Kiểm chọn đúng và làm đúng riêng biệt** — Hướng dẫn. Giao yêu cầu tự nhiên không nhắc tên kỹ năng. Thử việc cần áp dụng, việc gần giống cần loại, ngoại lệ, đổi việc rồi quay lại và sau rút gọn. Chấm thao tác, quyền và kết quả ở đích riêng với thứ hạng tìm kiếm.

**06 · Đo chi phí trước khi thêm hướng dẫn** — Đã thử. So hai phiên cùng yêu cầu, dữ liệu, mô hình và mức suy luận. Đo riêng phần luôn phải đọc, phần đọc theo việc và phần tra sâu. Chỉ mở rộng hướng dẫn khi xác định được lỗi giảm hoặc lợi ích đáng giữ.

### Giảm ngữ cảnh thừa

**T01 · Nạp theo nhu cầu** — Giữ điều bắt buộc ngay ở cửa vào. Khi đã nhận diện loại việc, mở đủ chỉ dẫn theo vai, quyền và hậu quả.

**T02 · Tra bản đồ trước** — Định vị định nghĩa, nơi gọi và nguồn dữ liệu. Đối chiếu phiên bản bản đồ với mã đích trước khi tin kết quả.

**T03 · Đọc trọn mục** — Giữ lời dẫn, điều kiện áp dụng, ngoại lệ và cập nhật thay thế. Nếu tiêu đề trùng hoặc bảng bị cắt, mở rộng vùng đọc.

**T04 · Gộp phần trùng** — Trích một lần đoạn giống nhau, giữ danh sách nơi sử dụng. Hai đoạn giống chữ có thể khác phạm vi hiệu lực.

**T05 · Dùng lại có điều kiện** — So phiên bản, môi trường và dữ liệu. Khi nguồn đổi giữa hai lần trích, lấy lại một bộ nhất quán.

**T06 · Tính chi phí của chỉ dẫn** — Đo phần nạp mọi phiên và tỷ lệ sửa lỗi ở đúng nhóm việc. Đừng thêm chi phí cho mọi người chỉ vì một ngoại lệ.

<a id="san-xuat"></a>

## Quy trình sản xuất phần mềm với AI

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

### Từ yêu cầu đến phát hành

| Chặng | Đầu ra người sau dùng được | Khi nào cần quay lại |
|---|---|---|
| Làm rõ và lập kế hoạch | Người dùng, kết quả, giới hạn, mốc so và câu hỏi còn mở | Hai cách hiểu dẫn tới quyền hoặc dữ liệu khác nhau |
| Phân tích và xây | Một phần chạy được qua điểm rủi ro nhất, kèm dữ liệu để lặp lại | Giả định nền tảng bị bác bỏ |
| Kiểm và ghép | Phiên bản ghép, hành vi đạt và phần còn thiếu | Nhánh đích hoặc hợp đồng thay đổi |
| Phát hành | Đường mở thật, bản nhận được và cách khôi phục | Sai phiên, sai vai hoặc không đọc lại được |
| Rút kinh nghiệm | Ca hồi quy hoặc quyết định sửa nguồn chung | Phát hiện nơi khác cùng chịu ảnh hưởng |

Trong AI Hub, ghi các đầu ra này vào nơi đang dùng ở từng chặng. Một sửa đổi câu chữ có thể kết thúc bằng việc đọc lại đúng màn hình. Rủi ro mất bài cần đi đến biên nhận cuối và thử đường phục hồi.

> **Minh cùng cân nhắc** · Điểm nào phải kiểm trên bản ghép ngay từ đầu để tránh làm lại?

---

### Quy tắc thực hành

**07 · Xếp rủi ro theo hậu quả lớn nhất** — Hướng dẫn. Dù sửa ít dòng, nếu có thể sai người, sai quyền, mất bài, sai điểm hoặc ghi lặp thì kiểm trực tiếp hậu quả đó. Sửa thuần kỹ thuật có căn cứ không đổi hành vi thì dùng phép kiểm kỹ thuật tương ứng.

**08 · Chốt mốc giữ và phần tái sử dụng** — Hướng dẫn. Trước khi chọn cách xây, nêu hành vi cũ, bên đang dùng, mốc so và dấu hiệu đạt. Với thứ đã có, chọn dùng thẳng, mở rộng, làm tương tự hoặc tách riêng theo khác biệt về quyền và ý nghĩa dữ liệu.

**09 · Viết đến bước người dùng tiếp tục được** — Hướng dẫn. Với mỗi bước có tác động, ghi thao tác → phản hồi nhìn thấy → nơi cần nhìn → việc tiếp theo → cách thoát khi bị chặn. Người kiểm phải quan sát được việc tiếp tục hoặc khôi phục.

**10 · Giảm quy mô thử, giữ điều có thể làm phương án thất bại** — Hướng dẫn. Chọn một đầu vào nhỏ đi tới đúng đích qua phần khó nhất. Nếu giả lập đã thay mất điều kiện quyết định, nêu rõ giới hạn và dành một phép kiểm riêng cho điều đó trước khi nhân rộng.

**11 · Có vướng mới thì xét lại giả định** — Hướng dẫn. Phân biệt lỗi cục bộ với dấu hiệu cả hướng làm không đáp ứng yêu cầu. Dùng phép thử nhỏ nhất phân biệt được hai khả năng. Chỉ tạm dừng phần phụ thuộc vào kết quả đó.

**12 · Đổi phần dùng chung phải chỉ ra nơi chịu ảnh hưởng** — Hướng dẫn. Liệt kê đường đang chạy, đường dự phòng, phiên cũ còn mở và nhóm giữ nguyên. Kiểm đại diện từng cách dùng khác nhau. Xác nhận cả nơi không được chuyển sang bản mới.

<a id="toi-uu"></a>

## Tối ưu tốc độ và chi phí sử dụng AI

Chi phí lớn thường nằm ở việc nạp lại cùng ngữ cảnh, chờ nhiều lượt và sửa đầu ra thiếu dữ kiện. Trong AI Hub, hệ thống kỹ năng chung và bộ kiểm tự động của Minh đã có thể cung cấp phần lớn dữ liệu đầu vào. Đức đề xuất thử gom bằng chứng theo quyết định cần đưa ra, rồi chuyển phần tính được sang chương trình.

### Khi nào gom việc có lợi?

| Thử nghiệm ngày 20–21/12 | Tổng token trước → sau | Giây trước → sau | Kiểm chất lượng |
|---|---|---|---|
| Sáu việc lập trình, phân loại trước khi gọi AI | 411.858 → 137.209 | 220,8 → 74,2 | Cùng 30/30 tiêu chí |
| Sáu việc đối chiếu, gom và trích trường | 412.992 → 203.436 | 246,0 → 136,8 | Cùng 30/30 tiêu chí |
| Mười chức năng nhỏ, hai lô thành một | 69.528 → 35.516 | 50,4 → 34,3 | Cùng 10/10 việc và 89/89 ca |
| Bàn giao ngắn, thêm ba dòng nguồn | 242.639 → 102.210 | 155,9 → 46,7 | Cùng 15/15 trường, số lần đọc lại từ 4 xuống 0 |

Ở phép thử đầu, chương trình xử lý hai việc tra cứu, AI nhận bằng chứng cho bốn việc còn lại. Bộ thử cấp sẵn đoạn liên quan, nên điểm cuối chưa đo khả năng tự tìm đủ nơi gọi. Ở phép thử thứ hai, chỉ gom bước đã đưa tổng token xuống 205.669. Trích trường giảm thêm khoảng 1,1% so với bản gom. Nên ưu tiên giảm lượt qua lại trước khi nén nội dung sâu hơn.

### Ba đánh đổi dễ bị che khuất

- **Bàn giao quá ngắn.** Trong một thử nghiệm khác gồm bốn đề, bản gọn đạt 0/4 ngay lần đầu so với 4/4 ở bản cũ. Sau sửa chỉ đạt 1/4 và tổng token tăng từ 114.282 lên 234.188. Cần giữ dữ kiện quyết định ngay trong bàn giao.
- **Tổng token giảm nhưng đầu vào mới tăng.** Với năm việc JavaScript và TypeScript, tổng giảm 320.724 → 143.445, đầu vào chưa lưu đệm tăng 60.088 → 73.945. Tỷ lệ đạt lần đầu giảm 5/5 → 4/5, sau sửa cùng đạt 5/5.
- **Phiên mới có thể chậm hơn.** Sáu cặp nghỉ 2, 6 và 12 giờ giảm đầu vào mới 257.081 → 127.769 nhưng tổng thời gian tăng từ khoảng 100 lên 142 giây. Đừng chuyển phiên chỉ vì đã qua một khoảng thời gian.

### Cách đọc số liệu

Thời gian là tổng giây chạy công cụ theo từng lượt trong phạm vi đo. Tổng token gồm đầu vào, phần lưu đệm và đầu ra. Bộ nhớ đệm, tải máy và thứ tự chạy có thể khác nhau. Một số thí nghiệm không tính chuẩn bị, thu thập nguồn hay chạy bộ kiểm độc lập. Không cộng các tỷ lệ tiết kiệm hoặc quy thành tiền. Mẫu nhỏ cho biết hướng đáng thử, chưa dự báo mức giảm của AI Hub.

Đề nghị thử trên nhóm MR tương đương. Giữ cùng yêu cầu, nguồn, mô hình và bộ chấm. Ghi cả công chuẩn bị, thời gian đến khi kiểm xong và lỗi bị bỏ sót. Dùng dữ liệu giả độc lập ở môi trường thử, kiểm tích hợp trên nền tương thích, giữ bước xác nhận thiết bị thật khi hành vi phụ thuộc thiết bị.

> **Minh cùng cân nhắc** · Nhóm việc nào đủ ổn định để chương trình tự làm, và dữ kiện nào AI luôn phải nhận?

---

### Quy tắc thực hành

**32 · Dùng chương trình cho phần có đáp án xác định** — Đã thử. Đối chiếu phiên bản, lọc trùng và kiểm đủ trường bằng quy tắc rõ ràng trên dữ liệu có cấu trúc. Chuyển phần mâu thuẫn hoặc cần hiểu ý nghĩa cho người hoặc AI. Chạy lại trên cùng bộ mẫu trước khi thay cách cũ.

**33 · Đọc theo việc, kiểm lại khi nguồn đổi** — Hướng dẫn. Đọc trọn mục liên quan cùng điều kiện, ngoại lệ và cập nhật thay thế. Gộp đoạn trùng. Nếu nguồn đổi giữa hai lần lấy trích đoạn, đọc lại bản nhất quán. Khi chỉ mục mới lệch nguồn, giữ bản tốt đã biết và báo độ lệch.

**34 · Đo trên mỗi việc hoàn thành đúng** — Đã thử. Giữ cùng tiêu chí chấm, đo tỷ lệ đạt lần đầu, công làm lại, thời gian chờ, chi phí AI và số lần cần người can thiệp. Khi giảm chi phí nhưng tăng thời gian, ghi cả hai trước khi quyết định dùng rộng.

### Giảm số lượt và chi phí chuyển phiên

**T07 · Gom theo câu hỏi** — Gửi cùng lúc yêu cầu, định nghĩa, nơi gọi, đoạn liên quan và kết quả kiểm để AI quyết định trong một lượt.

**T08 · Gom các việc cùng loại** — Chỉ gom khi cùng dữ liệu, có thể chấm riêng từng đầu ra và kết quả trước không quyết định cách làm việc sau.

**T09 · Giao phép tính cho chương trình** — Đếm, lọc, so phiên bản và kiểm kiểu dữ liệu bằng chương trình. Báo rõ lời gọi động hay bí danh chưa phân tích được.

**T10 · Tự thu bằng chứng** — Trả kết quả có cấu trúc kèm nguồn, bản chạy, thời điểm, phạm vi và mục thiếu. Để AI phân tích ý nghĩa phần bất thường.

**T11 · Trả đủ thông tin lỗi** — Đưa bước hỏng, vị trí, đầu vào tối thiểu, trạng thái trước lỗi và nguyên nhân đã xác minh. Tách giả thuyết khỏi điều đã quan sát.

**T12 · Song song có giới hạn** — Chạy đồng thời việc độc lập có tài nguyên riêng. Xếp tuần tự phần cùng thay đổi cấu trúc hoặc ghi chung dữ liệu.

**T13 · Giữ lịch sử khi cần** — Tiếp tục phiên đang nắm các quyết định phụ thuộc nhau. Chỉ tách khi có thể mô tả độc lập đầu vào, quyền và kết quả.

**T14 · Bàn giao có trích đoạn** — Gửi mục tiêu, phạm vi, giới hạn, phiên bản, bằng chứng gốc ngắn nhất đủ quyết định, điều chưa rõ và bước tiếp.

**T15 · Kiểm lại sau gián đoạn** — Đọc lại quyền, nhánh đích, trạng thái lần chạy trước và phần đã đổi. Nếu chưa biết lần ghi cũ thành công chưa, chỉ đối soát.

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

### Chuẩn đặt tại thành phần, ca kiểm đặt tại nơi dùng

Đề nghị mỗi thành phần dùng chung mô tả cách nhận tiêu điểm, trạng thái chờ, lỗi, khóa, phục hồi và quyền thao tác. Màn hình sử dụng nó chịu trách nhiệm về thứ tự đọc và quan hệ với nội dung xung quanh. Khi kiểm Term Test 1 K67, so cùng đoạn văn ở hai độ rộng, sau đó thử phím Tab, mở bàn phím và chờ ba nhịp tự lưu. Ghi lại từ trước khi chạm màn hình. [Phụ lục ảnh](#anh) giúp chọn vị trí quan sát.

> **Minh cùng cân nhắc** · Hành vi nào nên kiểm tại thành phần chung, hành vi nào cần kiểm riêng trên màn thi?

---

### Quy tắc thực hành

**13 · Tôn trọng quyền tự chọn** — Hướng dẫn. Khi chỉ có một bước hợp lý, làm nổi hành động đó. Khi người dùng tự chọn thứ tự, giữ các lựa chọn ngang hàng. Sau lưu chủ động chỉ gợi ý bước tiếp, không tự chuyển người hoặc mục.

**14 · Đưa người dùng tới vị trí chắc chắn nhất** — Hướng dẫn. Khi mở từ phản hồi, đến đúng câu nếu xác định duy nhất và có quyền. Nếu trùng câu, dừng ở đoạn đủ chắc, giữ đường quay về và vị trí trước đó.

**15 · Lý do khóa phải thay đổi cùng điều kiện** — Hướng dẫn. Đặt lý do, phần thiếu và cách mở ngay cạnh thao tác. Thử thiếu → đủ → xóa lại. Cảnh báo phải xuất hiện và biến mất đúng lúc, không tiết lộ nội dung bị giới hạn.

**16 · Kiểm vùng nhìn trước khi cuộn giúp** — Hướng dẫn. Mở bàn phím, đến ô cuối bằng phím Tab hoặc chạm. Kiểm từng khung cuộn, dòng đang gõ, con trỏ và vật che. Một ô vẫn nhận phím nhưng bị thanh cố định che là chưa đạt.

**17 · Giữ đồng thời những gì cần đối chiếu** — Hướng dẫn. Thu phần đã xong, giữ nguồn tham chiếu và vùng nhập cùng trong tầm nhìn. Nếu bắt buộc phải chuyển qua lại, nhớ vị trí từng bên và giữ nội dung đang gõ.

**18 · Cập nhật nền không làm mất chỗ** — Hướng dẫn. Khi dữ liệu không đổi, so vị trí đọc trong từng khung, vùng chọn, con trỏ, nháp và chủ lượt qua nhiều nhịp. Khi dữ liệu khác thay đổi, chỉ cập nhật phần cần thiết. Giữ cập nhật hoạt động trong lúc kiểm.

**19 · Phân biệt gián đoạn với chủ ý xóa** — Hướng dẫn. Sau gián đoạn, mở lại đúng người, lượt và quyền để khôi phục nháp. Sau thao tác xóa đã xác nhận, mở lại và kiểm nội dung cũ không quay về. Ô trống do người dùng chọn cũng có ý nghĩa.

**20 · Khi lỗi lặp, đổi cách hỗ trợ** — Hướng dẫn. Hướng dẫn lại theo nguyên nhân, đưa tới đúng mục vướng và chỉ gỡ cảnh báo đã hết hiệu lực. Giữ nguyên điều kiện, điểm, số lượt và phạm vi được xem.

<a id="phuc-hoi"></a>

## Thiết kế hệ thống đáng tin cậy và có khả năng phục hồi

Khi người dùng bấm nộp rồi mất kết nối, giao diện biết rằng chưa nhận phản hồi. Nơi nhận có thể đã ghi thành công. Trong [hướng dẫn kiểm thử](https://git.izone.edu.vn/izone/ai/ai-hub/-/blob/616cc7235648abec452a427da90227d715153dc4/docs/kiem-thu/README.md), Minh đã dùng tình huống mạng chập chờn để mô tả yêu cầu tránh bài trùng. Đức đề xuất tách rõ điều người dùng thấy với điều hệ thống có căn cứ xác nhận.

### Một thao tác, nhiều kết quả quan sát được

| Điều đã biết | Phản hồi nên thấy | Bước an toàn tiếp theo |
|---|---|---|
| Thiếu điều kiện trước khi gửi | Chỉ rõ phần thiếu, giữ nội dung | Sửa tại chỗ rồi kiểm lại |
| Đã gửi, chưa có xác nhận | Đang đối soát, giữ nguyên lượt | Tra đúng mã thao tác, chưa cho gửi trùng |
| Đã nhận, còn xử lý | Hiện biên nhận và phần còn chờ | Theo dõi bằng thao tác đọc |
| Xác nhận đã hoàn tất | Kết quả đúng người, đúng lượt | Cho xem lại trong quyền |
| Hai phiên xung đột | Báo dữ liệu đã đổi, giữ phần nhập | Đọc lại bản mới rồi xử lý khác biệt |

### Khi nhiều lớp dùng chung tài nguyên

Trong đợt thử tải của Đức, 5 lớp giả lập × 20 học viên nộp đồng thời cho 100 biên nhận cuối mỗi đợt ở mức tải này. Chưa có căn cứ suy ra sức tải gấp đôi hoặc hiệu năng trên AI Hub. Điều đáng chú ý là có thể thiếu mốc ghi nhận ngay cả khi không thấy lỗi HTTP 503. Vì thế cần so số đáng lẽ nhận được với số thực nhận.

Đề nghị AI Hub theo dõi riêng thời điểm nhận, lưu bền, chuyển tiếp và đọc lại. Với Term Test 1 K67, có thể thử chặn đường chuyển nhật ký phụ trong môi trường cách ly. Quan sát bài nộp, biên nhận và hàng chờ sau phục hồi. Nếu nghiệp vụ bắt buộc lưu một sự kiện trước khi xác nhận, giữ sự kiện ấy trong đường xử lý chính.

> **Minh cùng cân nhắc** · Đâu là bằng chứng cuối cùng cho phép báo đã nhận và chuyển bước?

---

### Quy tắc thực hành

**21 · Trạng thái phải nói đúng điều đã biết** — Hướng dẫn. Phân biệt thiếu dữ liệu, danh sách rỗng, lỗi tải, đã tiếp nhận, chưa rõ kết quả và hoàn tất. Với thao tác nhiều phần, báo riêng từng phần. Chỉ cho chuyển bước khi đủ điều kiện của bước đó.

**22 · Đổi người phải loại phản hồi cũ** — Hướng dẫn. Ẩn dữ liệu cũ ngay khi đổi người hoặc lớp. Thử gửi yêu cầu A rồi B và cho B trả trước. Khi A về muộn, màn hình vẫn thuộc B, nháp và biên nhận của A vẫn gắn đúng chủ.

**23 · Kiểm quyền cả khi tiếp nhận thao tác ghi** — Đã thử. Thay đổi quyền, tài khoản hoặc phiên bản dữ liệu sau khi giao diện đọc xong. Nếu thay đổi xảy ra sát lúc ghi, nơi nhận phải kiểm điều kiện cùng lúc với cập nhật, từ chối lệnh cũ và cho đọc lại trạng thái mới.

**24 · Mất xác nhận thì đối soát đúng lần** — Hướng dẫn. Khi có khả năng đã ghi, giữ nguyên mã thao tác, người nhận và lượt. Chặn gửi lặp, chỉ tra biên nhận tương ứng. Tách phép thử mất mạng trước khi ghi với mất phản hồi sau khi ghi.

**25 · Kiểm rằng đọc không gây ghi** — Hướng dẫn. Mở lại kết quả hai lần. So số lượt, bản ghi và tác động trước sau tại đích thử. Hai màn hình giống nhau vẫn có thể che việc hệ thống đã tiêu thêm một lượt.

**26 · Thử tranh chấp bằng hai phiên** — Đã thử. Cho hai phiên hợp lệ cùng đọc một trạng thái rồi cùng cập nhật. Xác định trước kết quả được phép theo nghiệp vụ. Đếm tác động thực tại nơi nhận, kiểm cả phản hồi của phiên không được ghi.

**27 · Phân biệt lô độc lập với gói phải cùng thành công** — Hướng dẫn. Nếu từng đích độc lập, giữ phần thành công và chỉ thử lại phần đã xác định thất bại khi còn quyền. Nếu cả gói phải nhất quán, không tự ghi từng phần. Phần chưa rõ chỉ đối soát.

**28 · Tách khôi phục phần mềm khỏi phục hồi dữ liệu** — Hướng dẫn. Trước khi chuyển phiên bản, xác định cách quay lại bản cũ và cách xử lý dữ liệu phát sinh trong khoảng chuyển. Kiểm nháp, biên nhận và quyền của phiên còn mở sau khi quay lại.

**29 · Đo riêng từng chặng** — Hướng dẫn. Tách thời gian chờ, xử lý, lưu tại nguồn, nơi nhận xác nhận và lúc người dùng xem lại được. Ghi mã liên kết cùng phiên bản. Không cộng số lỗi của nhiều tầng khi cùng một yêu cầu có thể được ghi nhiều lần.

**30 · Tách xử lý chính khỏi nhật ký phụ** — Hướng dẫn. Xác định phần bắt buộc để xác nhận nghiệp vụ và phần có thể gửi bù. Khi nhật ký phụ bị chậm, phục hồi đúng lô nhật ký với cùng mã. Không thực hiện lại nghiệp vụ để tái tạo nhật ký.

**31 · Thử tải theo cách người dùng chia sẻ tài nguyên** — Đã thử. Thử nhiều nhóm cùng bắt đầu, cùng hoàn tất và cùng dùng mạng. Khi hàng đợi tồn đọng, đo đồng thời khả năng tiếp nhận lượt mới, tốc độ xử lý phần cũ và số biên nhận còn thiếu của từng nhóm.

<a id="bang-chung"></a>

## Khi tất cả test đều xanh nhưng sản phẩm vẫn sai

Một dấu tích xanh có thể có nhiều nghĩa. Người viết bài kiểm đã gắn đúng mã luật. Máy đã chạy bài kiểm. Hoặc người dùng đã thực hiện thành công trên bản được giao. Người review cần phân biệt được từng mức để quyết định phần còn phải xem.

| Câu cần trả lời | Bằng chứng phù hợp | Điều còn bỏ ngỏ |
|---|---|---|
| Có đường từ luật đến bài kiểm không? | Kiểm liên kết hai chiều, báo cả dòng không đọc được và liên kết đã hỏng. | Bài kiểm có phát hiện hành vi sai không? |
| Bài kiểm có đủ nhạy không? | Trên bản thử cô lập, cố ý làm sai đúng điều cần bảo vệ. Bài kiểm phải thất bại vì lý do dự kiến rồi đạt khi khôi phục. | Các phần có làm việc đúng khi ghép không? |
| Cả hành trình có hoạt động không? | Chạy trên bản đã ghép, với đúng vai và dữ liệu phù hợp. Đọc lại kết quả ở phía sử dụng. | Bản nào thực sự đến tay người dùng? |
| Bản đã giao có giữ hành vi đó không? | Xác nhận phiên bản đang phục vụ và kiểm lại phần chịu ảnh hưởng trong quyền cho phép. | Những điều kiện chưa quan sát vẫn phải ghi riêng. |

**Áp dụng trong GitLab.** Với những luật bị tác động, để tác vụ kiểm tra tự liệt kê phần đã chạy, phần trượt, phần bị bỏ qua và phần chưa xác định được. Người review có thể xem ngay chỗ còn thiếu. Với sửa đổi hẹp, chỉ cần đưa bằng chứng trả lời đúng câu hỏi đang xét.

Để biết cơ chế này có ích, hãy theo dõi xem đội có phát hiện được một kết luận nhầm trước khi giao hay không, và mất thêm bao nhiêu thời gian để làm điều đó.

### Tìm lỗi trong chính quy trình kiểm

Minh đã đặt yêu cầu kiểm qua ranh giới thật ở luồng rủi ro cao, kiểm cả đường tạo dữ liệu cần đọc và lưu bằng chứng theo phiên bản. Đức đề xuất bổ sung một phép đối chiếu trước khi kết luận. So danh sách ca dự kiến với mã ca thực chạy, sau đó kiểm trên bản ghép và xác định kết quả nào còn có giá trị.

Trong đợt tự kiểm của Đức, 120 ca được chọn trên dữ liệu thử đã qua và hai bản cố ý làm sai đều bị phát hiện đúng nguyên nhân. Mẫu này kiểm tra hai lỗi cụ thể. Chưa đo được thời gian review tiết kiệm hoặc số lỗi ngoài mẫu.

| Thử phá kết luận | Dấu hiệu bộ kiểm đủ nhạy |
|---|---|
| Bỏ một ca, chạy lặp một ca khác | Báo tên ca thiếu dù số lượt vẫn đủ |
| Gắn kết quả đạt của bản trước | Chỉ ra phiên bản lệch và phần phải chạy lại |
| Trả đúng dữ liệu cuối nhưng tạo tác động hai lần | Phát hiện qua số lần ghi tại đích thử |
| Giữ tiêu điểm nhưng che dòng nhập | Phép đo vùng nhìn hoặc người kiểm trên thiết bị phát hiện |

Ảnh minh họa không thay cho bằng chứng một lượt chạy. Khi quy tắc chấm thay đổi, giữ bộ bài mẫu và so cả ngoại lệ theo chuẩn của Minh. Nếu mô phỏng đã thay một phụ thuộc thật, nêu phần còn thiếu trước khi ký nhận.

> **Minh cùng cân nhắc** · Lỗi nào nguy hiểm nhất nếu bộ kiểm vẫn báo xanh?

---

### Quy tắc thực hành

**38 · Kiểm độc lập trước khi đọc kết luận của người xây** — Đề xuất. Với rủi ro cao, chuyển cho người kiểm yêu cầu đã chốt, phiên bản, dữ liệu an toàn và cách đọc kết quả. Ghi quan sát đầu tiên rồi mới đối chiếu với tự kiểm của tác giả. Giữ phát hiện cũ khi kiểm lại bản sửa.

**39 · Thử một bản sai có chủ ý** — Đã thử. Với điều kiện quan trọng, làm sai một hành vi trên bản cô lập. Bài kiểm phải trượt đúng lý do và đạt sau khi khôi phục. Nếu trượt do lỗi môi trường, chưa thể kết luận bài kiểm phát hiện được lỗi cần bắt.

### Giữ khả năng phát hiện lỗi

**T17 · Rút gọn phần đạt** — Nhóm các kết quả đạt cùng điều kiện. Giữ riêng lỗi, ngoại lệ, dữ liệu thiếu và liên kết đến bản đầy đủ trong phạm vi quyền.

**T18 · Đối chiếu với danh sách dự kiến** — So theo mã từng ca. Hai lần chạy cùng một ca có thể che một ca chưa chạy dù tổng số vẫn đủ.

**T19 · Chọn kiểm theo tác động** — Tra cả bên dùng gián tiếp. Nếu chưa khoanh được phạm vi, mở rộng kiểm ở tầng dùng chung.

**T20 · Thử một lỗi đã biết** — Trên bản cô lập, cài lỗi làm thay đổi đúng hành vi cần bảo vệ. Kiểm rằng quy trình phát hiện đúng nguyên nhân.

**T21 · Kiểm chính bộ rút gọn** — Bỏ một kết quả, tráo phiên bản rồi thêm ngoại lệ hợp lệ. Bộ tổng hợp phải báo thiếu, báo lệch và giữ ngoại lệ tương ứng.

**T22 · Giữ kết quả trung gian** — Ghi riêng trạng thái từng bước. Bước xuất báo cáo thành công không được thay trạng thái thất bại của bước kiểm.

**T23 · Tách năm trạng thái** — Đạt khi có đủ bằng chứng, lỗi khi sai kỳ vọng, chưa kiểm khi chưa chạy, bỏ qua khi có lý do, chưa đủ căn cứ khi kết quả không cho phép kết luận.

**T24 · Quay về cách đầy đủ** — Nếu cách gọn làm lọt lỗi quan trọng, dùng lại phép kiểm đầy đủ cho phần đó. Chỉ thử lại sau khi bổ sung ca hồi quy.

<a id="cong-tac"></a>

## Cộng tác giữa con người và nhiều AI trên GitLab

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

### Khi hai MR cùng thay đổi một hành trình

Giữ cách chia hai đợt trong hướng dẫn của Minh. Chốt thuật ngữ, hợp đồng, cấu trúc dữ liệu và hàm chung trước. Sau đó chia phần giao diện và dịch vụ theo vùng độc lập. Nếu dùng chung cơ sở dữ liệu, tránh chạy đồng thời thay đổi cấu trúc và kiểm toàn hành trình.

Trong đợt rà tích hợp của Đức, ba kết luận từng đạt đã đổi khi ghép. Để tránh tình huống này, người ghép cần nhận phiên bản của từng phần, một bộ dữ liệu thử chung và một kết quả người dùng có thể xác nhận. Khi một phần thay đổi, chỉ rõ bên nào cần kiểm lại và ai chịu trách nhiệm trả lời. Đừng dùng kết quả hai nhánh riêng để ký cho bản ghép.

> **Minh cùng cân nhắc** · Khi hai MR cùng đổi một hành trình, ai giữ kết quả kiểm chung?

---

### Quy tắc thực hành

**35 · Phân biệt chủ việc và người cần hành động** — Đề xuất. Giữ người chịu trách nhiệm kết quả trên thẻ. Dùng cột hiện có để thể hiện lượt xử lý. Khi bàn giao, ghi rõ cần ai quyết định điều gì, bằng chứng ở đâu và việc nào vẫn có thể tiếp tục.

**36 · Giao người phụ trách phần dùng chung** — Hướng dẫn. Trước khi chia song song, chốt tên, dữ liệu, quyền, cách báo lỗi và người ghép. Tách vùng sửa và dữ liệu thử. Khi dùng chung cơ sở dữ liệu, xếp lần lượt những phép kiểm hoặc thay đổi cấu trúc có thể ảnh hưởng nhau.

**37 · Giữ bản đang kiểm, ghép trên nền mới** — Hướng dẫn. Cố định phiên bản của lượt kiểm dài. Nếu nhánh đích thay đổi, tạo bản ghép riêng, kiểm lại các điểm giao nhau và ghi bằng chứng cũ nào còn dùng được. Đừng thay bản giữa lượt rồi gắn tất cả kết quả cho bản cuối.

### Phân chia ngữ cảnh

**T16 · Chia ngữ cảnh theo vai** — Mỗi người hoặc AI nhận phần cần làm, cùng tham chiếu quyết định và hợp đồng chung. Ghi chủ phần giao nhau.

<a id="cai-tien"></a>

## Xây dựng hệ thống có khả năng tự cải tiến

Mỗi lỗi lặp lại khiến đội phải lựa chọn giữa thêm một lời nhắc cho AI, sửa thiết kế hoặc bổ sung kiểm thử. Hệ thống tài liệu, kỹ năng và lịch sử MR của Minh đã có chỗ lưu cả quyết định lẫn bằng chứng. Đức đề xuất bắt đầu bằng việc xác định chỗ đầu tiên quy trình có thể phát hiện lỗi với chi phí thấp.

| Dấu hiệu | Nơi sửa trước | Đo lại |
|---|---|---|
| Hai người hiểu nghiệp vụ khác nhau | Quy tắc gốc và ngoại lệ | Cùng đầu vào, hai người dự đoán cùng kết quả |
| AI đọc sai nguồn | Chỉ dẫn định tuyến và tên gọi | Thử yêu cầu tự nhiên cùng ca gần giống phải loại |
| Hiểu đúng nhưng thực hiện sai | Thành phần chung hoặc bài kiểm hành vi | Bản sai trượt đúng lý do, bản đúng đạt |
| Cùng phép tính lặp qua nhiều MR | Chương trình đọc dữ liệu có cấu trúc | So đầu ra, kiểu dữ liệu và số lần phải can thiệp |
| Hướng dẫn dài dần, kết quả không đổi | Gộp trùng hoặc chuyển chi tiết xuống mục chuyên môn | Đo lại token, ngoại lệ cũ và tỷ lệ đạt |

### Thử trước khi biến một kinh nghiệm thành mặc định

Trong sáu đề tự tra, hai cách cùng đạt 6/6. Thêm một dòng chỉ dẫn làm tăng 5.753 token đầu vào mới qua các lượt, khoảng 6,3%. Trong phép chạy lại ba nhóm việc có dữ liệu cấu trúc, chương trình đạt ngay 12/12 mà không gọi AI ở bước xử lý. Chi phí xây bộ thử và phân loại văn bản tự do nằm ngoài phép đo.

Đề nghị chọn một vấn đề lặp hoặc một hậu quả nghiêm trọng từ lịch sử MR. Khóa tiêu chí trước khi thử. So hai cách trên cùng đầu vào, gồm cả điều kiện hợp lệ dễ bị báo nhầm. Ghi cách khôi phục nếu cách mới kém hơn. Khi đã thay nguồn, cập nhật các liên kết đang dùng và ngừng duy trì bản sao cũ.

> **Minh cùng cân nhắc** · Dấu hiệu nào đủ để đội bỏ một chỉ dẫn hoặc thay nó bằng bài kiểm?

---

### Quy tắc thực hành

**40 · Chuyển lỗi lặp thành cải tiến dùng chung** — Hướng dẫn. Khi cùng nguyên nhân xuất hiện lần hai, hoặc hậu quả nặng ngay lần đầu, rà lại ca cũ. Ưu tiên sửa thiết kế hoặc tự động kiểm. Áp dụng ngay ở phần sắp làm, sau đó rà ngược nơi đã làm. Nếu đầu ra đang sai, sửa ngay phần ảnh hưởng.

<a id="thu-nghiem"></a>

## Lộ trình áp dụng cho AI Hub

Đề xuất thử theo sáu giai đoạn. Giữ nhịp làm việc, quyền duyệt và cách phát hành hiện có. Có thể làm từng phần độc lập khi đủ dữ liệu. Không cần chờ hoàn thiện cả hệ thống.

### Sẽ giữ nguyên những gì và kiểm thế nào?

Giữ đường đọc của người mới, các luật và ca kiểm đang có, quyền theo vai và quy trình MR nhỏ. Chọn một MR gần đây làm mốc. Cho người chưa theo dõi đọc lại và tìm nguồn, hành vi, bằng chứng cùng phần còn thiếu. Dùng cùng nhiệm vụ để so sau mỗi đợt.

### Sẽ tận dụng được gì từ những gì đã có?

Dùng lại tài liệu, kỹ năng, mẫu MR và bằng chứng CI của Minh. Mở rộng bộ kiểm hiện có ở những điểm đo được. Chỉ thêm công cụ khi đầu ra có thể đối chiếu và có cách quay về quy trình trước.

| Giai đoạn | Việc đầu tiên và nơi xem kết quả | Khi nào mở rộng hoặc dừng |
|---|---|---|
| 1 · Tri thức | Cho bộ kiểm tài liệu báo khai báo chưa hiểu ngay tại dòng liên quan | Thử một dòng đúng, một dòng sai và một ngoại lệ. Sửa báo nhầm trước khi mở rộng |
| 2 · Sản xuất | Dùng một MR thật để đối chiếu điều giữ, điều đổi và bằng chứng | Người mới xác định được việc tiếp theo. Bỏ trường trùng |
| 3 · Tối ưu | So hai cách gom nguồn trên cùng nhóm yêu cầu | Chỉ giữ phần tiết kiệm có thể lặp lại và không làm lọt lỗi |
| 4 · Giao diện | Thử một thành phần qua các trạng thái, vai và độ rộng liên quan | Nếu mất chỗ đọc, khôi phục hành vi cũ trước khi dùng rộng |
| 5 · Độ tin cậy | Gây mất phản hồi và xung đột trên dữ liệu thử. Đọc số lần ghi | Phải nhận ra bản sai. Thiếu bằng chứng thì giữ phép kiểm đầy đủ |
| 6 · Cải tiến | Ghi nhận lỗi lặp, chi phí sửa và lượt hỏi lại ngay trong issue | Kiểm lại sau vài MR tương tự. Hủy bước không giúp ra quyết định |

### Ba điều Đức muốn Minh góp ý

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
