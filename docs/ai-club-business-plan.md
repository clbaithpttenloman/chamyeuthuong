# Kế hoạch kinh doanh: làm cho học sinh và giáo viên muốn vào CLB AI

Trạng thái: bản nháp trên nhánh `feat/ai-club-direction`. Chưa đụng mã nguồn.
Thiết kế và yêu cầu chi tiết: `.kiro/delivery/2026-12-08-ai-club/` (epic, PRD, requirements, plan).
Giới hạn kỹ thuật đã kiểm chứng: `docs/tech.md`, mục "Cloudflare Free-plan limits".

Câu hỏi của kế hoạch: **website và CLB cần có gì để một học sinh hoặc giáo viên thấy "mình muốn vào CLB AI", vào thật, và ở lại?** Website là cánh cửa và phòng trưng bày. Giá trị lớn nhất của CLB (người, buổi thực hành, dự án nhóm, cố vấn) diễn ra ngoài website; website dẫn người ta tới đó và giữ lại kết quả. Đơn xin tham gia chỉ là bước giữa của phễu, không phải đích.

## 1. Lời hứa của CLB

> Ở CLB AI, bạn không cần biết lập trình để bắt đầu. Bạn thử AI, học một kỹ năng mới, rồi biến ý tưởng của mình thành một sản phẩm thật mà cả trường nhìn thấy.

Ba trụ cột: **Khám phá** AI, **Học** kỹ năng mới, **Làm ra** sản phẩm từ ý tưởng sáng tạo.

### Học sinh nhận được gì
- **Thử trước, không rủi ro**: chơi thử thách AI trong vài phút, không cần tài khoản, không cần biết code.
- **Kỹ năng dùng được ngay**: viết prompt tốt, kiểm chứng câu trả lời của AI, nhận biết ảnh và tin do AI tạo, dùng AI an toàn trong học tập.
- **Sản phẩm thật mang tên mình**: poster, video, ảnh, bài hát, trò chơi, chatbot nhỏ, làm cùng nhóm và được trưng bày.
- **Người đi cùng**: bạn cùng chí hướng, anh chị kèm, thầy cô cố vấn phản hồi cụ thể.
- **Chỗ cho mọi sở trường**: người viết, vẽ, quay dựng, kiểm thử, thuyết trình đều có vai trò.

### Giáo viên nhận được gì
- **Học AI thực tế mà không cần chuyên môn tin học**, cùng học sinh, bằng công cụ miễn phí.
- **Cách dùng AI an toàn cho lớp học**: quy tắc, ví dụ, buổi chia sẻ ngắn mà thầy cô áp dụng lại được.
- **Thấy học sinh đang dùng AI thế nào**: sản phẩm và quy trình công khai, thay vì đoán.
- **Đặt đề bài thật cho học sinh làm** (ví dụ bộ câu hỏi ôn tập cho môn mình, poster cho một sự kiện của trường) và nhận lại sản phẩm.
- **Vai trò cố vấn được ghi nhận công khai**, và nếu nhà trường công nhận thì được ghi nhận cho hoạt động chuyên môn (chưa xác nhận, xem mục 8).

## 2. Ai cần được thuyết phục

| Nhóm | Họ đang nghĩ gì | Họ cần thấy |
|---|---|---|
| Học sinh tò mò, chưa có kỹ năng | "AI khó, dành cho người giỏi tin học" | Thử được ngay, không cần đăng ký, không cần biết code |
| Học sinh có ý tưởng nhưng chưa biết làm | "Mình có ý hay nhưng không biết bắt đầu từ đâu" | Quy trình từ ý tưởng đến sản phẩm, có người đi cùng |
| Học sinh cần hồ sơ nổi bật | "Mình cần một thứ để ghi vào hồ sơ" | Sản phẩm thật, huy hiệu, chứng nhận, trang cá nhân |
| Học sinh không thuộc nhóm tin học | "Mình không hợp với CLB công nghệ" | Vai trò cho người viết, vẽ, làm video, kiểm thử, thuyết trình |
| Giáo viên muốn dùng AI trong dạy học | "AI có an toàn không, dùng thế nào" | Ví dụ thực tế, buổi chia sẻ ngắn, vai trò cố vấn |
| Giáo viên và phụ huynh quan tâm an toàn | "Con mình làm gì trong CLB" | Quy tắc rõ ràng, sản phẩm công khai, thầy cô giám sát |

## 3. Vì sao họ chưa vào CLB

1. Không biết CLB làm gì, chỉ thấy tên.
2. Sợ mình không đủ giỏi.
3. Không thấy kết quả cụ thể của người đi trước.
4. Không biết bắt đầu từ đâu, hỏi ai.
5. Sợ tốn thời gian, ảnh hưởng việc học.
6. Không hình dung được vào rồi mỗi tuần làm gì, ngồi với ai.
7. Nộp đơn là bước lớn, sợ bị từ chối hoặc sợ không hợp. Cần một bước nhỏ hơn đơn: đến thử một buổi.

Mỗi tính năng phải gỡ ít nhất một rào cản trên. Tính năng không gỡ rào cản nào thì không làm.

## 4. Nguyên tắc nền: AI chạy ngoài, kết quả ở trong

CLB chưa có ngân sách token. Học sinh dùng công cụ AI miễn phí các em đã có. Website chỉ giao đề, nhận kết quả, cho thả tim và bình chọn, tính điểm, kiểm duyệt và trưng bày. Website không gọi mô hình AI nào, nên chi phí chạy AI bằng 0.

**Lợi ích**
- Không tốn token, không giữ khóa API, không lo hóa đơn tăng đột ngột.
- Học sinh làm quen công cụ thật mà các em sẽ dùng sau này.
- Website chỉ làm việc nó đã làm tốt: tài khoản, thả tim, báo cáo, xếp hạng, kiểm duyệt.

**Cái giá chấp nhận**
- Không kiểm chứng được tác phẩm có thật do AI tạo ra hay prompt có đúng như khai. Cách giảm: ghi công cụ, nộp cả prompt, và không chấm điểm dựa trên việc "dùng AI", chỉ dựa trên hành động đã xác minh (nộp bài hợp lệ, được duyệt).
- Mỗi công cụ ngoài có điều kiện tuổi và tài khoản riêng. Chưa kiểm tra công cụ nào. Phải kiểm điều khoản hiện hành trước khi giới thiệu cho học sinh, và có phương án cho em không có tài khoản.
- Công cụ trả phí cho kết quả tốt hơn là bất công. Quy tắc: chỉ dùng công cụ miễn phí.
- Nhập thông tin cá nhân vào công cụ ngoài là rủi ro. Mọi trang dẫn ra công cụ AI phải nhắc: không nhập tên thật, số điện thoại, ảnh người thật; không dùng khuôn mặt bạn bè hoặc thầy cô.

## 5. Hành trình: từ biết đến trang web tới thành viên đóng góp

Phễu có bảy bước. Mỗi bước có một việc người dùng làm, một lời mời bước kế tiếp (CTA) và một số đo (mục 14). Website phụ trách các bước 1 đến 3 và 5. Bước 4 và phần lớn bước 6 và 7 xảy ra ngoài đời; website phải dẫn tới đó, ghi lịch và giữ lại sản phẩm.

| # | Bước | Người dùng làm gì | Website | Ngoài đời | CTA kế tiếp | Điểm rơi thường gặp |
|---|---|---|---|---|---|---|
| 1 | Biết đến | Thấy poster, nghe ở chào cờ, bạn gửi liên kết | Trang chủ nói rõ lời hứa trong 5 giây | Poster có mã QR, giới thiệu ở chào cờ và lớp | "Thử ngay" | Tên CLB không nói gì; trang tải chậm trên điện thoại |
| 2 | Thử | Chơi một Quiz hoặc Detective, không tài khoản | Thử thách luyện tập, giải thích sau từng câu | | "Thử thêm một thử thách" rồi "Xem CLB làm gì" | Câu hỏi quá khó hoặc quá dài; không thấy kết quả |
| 3 | Quan tâm | Xem sản phẩm, vai trò, lịch, quy tắc an toàn | Trang CLB, sản phẩm đã làm, lộ trình bản đọc | | "Đến buổi thử" (ưu tiên hơn "Xin tham gia") | Không biết sinh hoạt khi nào; lo mất thời gian |
| 4 | Đến buổi thử | Dự một buổi thử 45 đến 60 phút mở cho mọi người, làm ra một thứ cầm về | Lịch buổi thử, nhắc quy tắc | Buổi thử có người dẫn và anh chị kèm | "Xin tham gia" ngay tại chỗ | Buổi thử nhàm hoặc quá kỹ thuật |
| 5 | Xin tham gia | Điền đơn ngắn (vì sao quan tâm, muốn thử vai trò nào) | Đơn trên web (Phase 2) hoặc kênh tạm (xem mục 13) | CLB trả lời trong vài ngày | Thông báo kết quả kèm buổi đầu tiên | Đơn dài; chờ lâu không ai trả lời |
| 6 | Hội nhập 14 ngày đầu | Dự buổi đầu, có anh chị kèm, chọn vai trò, vào nhóm hoặc làm một mini-dự án | Hồ sơ, thông tin nhóm | Buổi đầu, anh chị kèm, nhóm | Một việc nhỏ cụ thể tuần này | Thành viên mới không biết làm gì, không quen ai |
| 7 | Đóng góp | Làm dự án nhóm, demo, kèm người mới, biên tập nội dung | Trang dự án, triển lãm, đóng góp nội dung | Demo, triển lãm, kèm khóa sau | Dự án kế tiếp, vai trò dẫn dắt | Dự án bỏ dở; không được ghi nhận |

**Bước then chốt là bước 4.** Nộp đơn từ một cú nhấp trên web là bước lớn với học sinh nhút nhát. Buổi thử biến "đăng ký vào một thứ chưa biết" thành "đến xem một lần". Vì vậy mọi trang trên website ưu tiên dẫn tới buổi thử trước, đơn sau.

**Hành trình của giáo viên** (ngắn hơn, nhẹ hơn):

| Bước | Giáo viên làm gì | Website và CLB hỗ trợ |
|---|---|---|
| Biết đến | Nghe từ đồng nghiệp, thông báo của trường, học sinh | Trang "Dành cho giáo viên" nói rõ quy tắc an toàn và ví dụ lớp học |
| Thử | Chơi thử một thử thách, xem sản phẩm của học sinh | Luyện tập không cần tài khoản |
| Tham gia một lần | Dự một workshop, một buổi demo hoặc triển lãm | Lịch mở cho giáo viên |
| Cam kết nhẹ | Đặt một đề bài cho học sinh, hoặc nhận vai trò cố vấn một dự án | Đăng ký giáo viên, admin xác minh thủ công |
| Đóng góp | Cố vấn qua các mốc dự án, chia sẻ bài học | Ghi nhận công khai |

## 6. Tám hoạt động

Bảy hoạt động đầu là các thử thách và dự án trên web. Hoạt động thứ 8 là **chiến dịch theo tháng** (mục 6.1): mỗi tháng một chủ đề, gắn với một trong bảy hoạt động trên.

| Hoạt động | Cách chơi | AI chạy ở đâu | Website lưu gì | Giữ người dùng bằng gì |
|---|---|---|---|---|
| **AI Quiz** | Câu hỏi ngắn: "AI hay người viết?", "AI đúng hay sai?", kiến thức nền | Không có | Bộ câu hỏi, điểm; đáp án của bản xếp hạng chỉ nằm trên server | Quiz hằng tuần, chuỗi ngày, bảng điểm |
| **AI Detective** | Xem ảnh, văn bản, tin; đoán thật hay do AI tạo, rồi tìm dấu hiệu | Không có (tác phẩm do admin chuẩn bị) | Vụ án, đáp án, lời giải, điểm | "Vụ án của tuần", học nhận biết thông tin giả |
| **AI Art Challenge** | Mỗi tuần một chủ đề; tạo ảnh bằng công cụ ngoài rồi nộp | Công cụ ngoài | Ảnh nén, prompt, tên công cụ, thả tim, báo cáo | Chủ đề mới mỗi tuần, thả tim, top tuần |
| **Prompt Battle** | Cùng một đề; mỗi người nộp prompt và kết quả; bình chọn ẩn tên | Công cụ ngoài | Prompt, kết quả, phiếu bầu | Đấu theo vòng, học viết prompt tốt hơn |
| **AI Learning Paths** | Chuỗi bài ngắn: đọc hoặc xem tài liệu ngoài, làm nhiệm vụ, nộp bằng chứng | Công cụ ngoài | Lộ trình, tiến độ, bằng chứng | Huy hiệu từng cấp, thấy mình tiến bộ |
| **Creative Products** | Nhóm làm sản phẩm dài hạn (poster, video, bài hát, chatbot, app nhỏ) | Công cụ ngoài | Mô tả, liên kết, ảnh bìa, nhận xét của cố vấn | Sản phẩm thật, được góp ý, được ghi nhận |
| **Digital Exhibition** | Phòng triển lãm số tuyển từ Art, Battle và Products theo chủ đề | Không có | Danh sách tác phẩm được chọn, lời giới thiệu | Sự kiện mở và đóng, đẹp để chia sẻ, là đầu ra của mọi hoạt động |

**Phân loại theo chi phí**

| Mức | Hoạt động | Chi phí chính |
|---|---|---|
| 0: nội dung tĩnh, không lưu tệp của người dùng | Quiz, Detective, Learning Paths (bản đọc) | Gần như không có |
| 1: có tải ảnh hoặc tệp lên | Art Challenge, Prompt Battle, Creative Products, Exhibition | Dung lượng lưu trữ, giới hạn kích thước và số lượt nộp, công sức duyệt |
| 2: AI chạy trên website | Gợi ý prompt, chatbot hướng dẫn (chưa làm) | Token. Chỉ xem xét khi có ngân sách, có hạn mức theo ngày và theo người |

**Ngân sách hệ thống** (gói Free của Cloudflare, kiểm 2026-12-08): 100.000 request/ngày, 100.000 dòng ghi D1/ngày, D1 500 MB. Mức 0 làm bằng tệp tĩnh để không tốn request. Ảnh bài nộp bị chặn ở 120 KB mỗi ảnh vì base64 trong D1 chiếm nhiều chỗ.

### 6.1 Chiến dịch theo tháng (hoạt động thứ 8)

Mỗi tháng một chiến dịch, theo lịch lễ và mùa học của năm 2027. Mỗi chiến dịch dùng một trong bảy hoạt động ở trên. Hệ thống chỉ có một chiến dịch active tại một thời điểm, nên chuyển tháng là chuyển chiến dịch (admin bấm Kích hoạt, không cần sửa mã).

| Tháng | Chiến dịch | Slug | Lý do chọn | Hoạt động | Mức chi phí |
|---|---|---|---|---|---|
| 1 | Năm mới, mục tiêu mới | `new-year-goals` | Đầu năm, học sinh đặt mục tiêu | AI Learning Paths | 0 |
| 2 | Xuân AI (Tết Nguyên Đán) | `lunar-new-year-ai` | Lễ lớn nhất, dễ thu hút | AI Art Challenge | 1 |
| 3 | Phụ nữ và AI (8/3) | `women-in-ai` | Ngày Quốc tế Phụ nữ | Prompt Battle | 1 |
| 4 | Quê hương hôm nay (30/4, 1/5) | `homeland-april` | Lễ lớn, chủ đề lịch sử | AI Art Challenge | 1 |
| 5 | Thiệp gửi mẹ (Ngày của mẹ) | `mothers-day-cards` | Gần gũi, dễ tham gia | Prompt Battle | 1 |
| 6 | Ngày hè sáng tạo (1/6, cuối năm học) | `summer-creative-days` | Kết thúc năm học | Digital Exhibition | 1 |
| 7 | Ôn hè cùng AI | `summer-ai-quiz` | Nghỉ hè, nội dung nhẹ | AI Quiz | 0 |
| 8 | Kỹ năng AI cho hè | `summer-ai-skills` | Nghỉ hè, học kỹ năng | AI Learning Paths | 0 |
| 9 | Khai giảng dự án mới (2/9, 5/9) | `new-school-year-projects` | Đầu năm học, bắt đầu dự án nhóm | Creative Products | 1 |
| 10 | Đèn lồng AI (Trung thu) | `mid-autumn-lanterns` | Lễ thiếu nhi, dễ làm poster | AI Art Challenge | 1 |
| 11 | Tri ân thầy cô (20/11) | `20-11` | Đã có, đang chạy (`teacher_cards`) | Thiệp gửi thầy cô | 1 |
| 12 | Cây thông ước nguyện (Noel) | `noel-2026` | Đã có, đang chạy (`gift_tree`) | Cây quà Noel | 1 |

Ghi chú:
- Tháng 11 và 12 là hai chiến dịch đã có. Tháng 1 đến 10 cần chiến dịch mới; loại hoạt động (Quiz, Art, Battle, Paths, Products, Exhibition) cần nâng cấp schema, vì `campaign.kind` hiện chỉ có `teacher_cards` và `gift_tree` (xem mục 15).
- Ngày Tết và Trung thu 2027 theo âm lịch chưa được kiểm tra; cần xác nhận lại trước khi lên lịch.
- Chiến dịch có tải ảnh lên (tháng 2, 3, 4, 5, 6, 9, 10) thuộc Phase 3. Tháng 1, 7, 8 có thể làm sớm dưới dạng nội dung tĩnh ở MVP.

## 7. Trải nghiệm thành viên

Đây là lý do thật để vào CLB. Tám hoạt động ở mục 6 (gồm chiến dịch theo tháng) là phần của website; phần này mô tả CLB mỗi tuần làm gì với thành viên. Tần suất và thời lượng bên dưới là đề xuất khởi điểm, CLB điều chỉnh theo năng lực người dẫn (mục 17).

### Workshop
- Mỗi buổi 45 đến 60 phút, một chủ đề, mỗi người làm ra một thứ mang về. Đề xuất chủ đề: AI không cần code; viết prompt tốt; nhận biết ảnh và tin do AI tạo (chơi Detective trực tiếp); dùng AI an toàn trong học tập; làm poster hoặc video bằng AI.
- Mỗi tháng có một **buổi thử mở cho mọi người** (bước 4 của hành trình). Các buổi còn lại dành cho thành viên, giáo viên có thể dự.
- Website hiển thị lịch (tĩnh ở Phase 1). Đăng ký tham dự trên web là việc về sau, ngoài phạm vi hiện tại.

### Dự án nhóm
- Nhóm 3 đến 5 người, có vai trò rõ: ý tưởng và nội dung, thiết kế, kiểm thử, thuyết trình, người dùng công cụ AI chính. Người không code vẫn có vai trò thật.
- Chu kỳ 4 tuần: tuần 1 ý tưởng và phân vai; tuần 2 thử nghiệm; tuần 3 làm; tuần 4 demo. Mỗi tuần một buổi check-in 15 phút với cố vấn.
- Nguồn đề bài: học sinh tự nghĩ; CLB đề xuất; **thầy cô đặt đề bài thật** (có xác minh giáo viên và admin duyệt đề).
- Kết quả là một sản phẩm có trang công khai ghi tên các thành viên (Creative Products, Phase 4).

### Cố vấn
- **Thầy cô cố vấn**: phản hồi ở các mốc (ý tưởng, giữa kỳ, demo). Vai trò này gắn với giáo viên đã xác minh (Phase 4).
- **Anh chị kèm**: mỗi thành viên mới có một thành viên cũ kèm trong 4 tuần đầu. Xếp cặp thủ công ngoài website.
- Cố vấn không phải giảng bài. Họ hỏi, góp ý và giúp nhóm không bị kẹt.

### Triển lãm
- **Triển lãm số** (đã có trong mục 6): chọn tác phẩm theo chủ đề, mở và đóng theo thời gian.
- **Triển lãm ở trường** cuối học kỳ nếu nhà trường cho phép: bàn trưng bày, mã QR dẫn tới trang tác phẩm, mời thầy cô và phụ huynh. Đây cũng là kênh tuyển thành viên mới (vòng lặp ngoài đời tới web).

### Nhịp một học kỳ (đề xuất)
| Thời điểm | Việc |
|---|---|
| Hằng tuần | Thử thách mới trên web; một buổi sinh hoạt hoặc check-in nhóm |
| Hai tuần một lần | Workshop |
| Mỗi tháng | Buổi thử mở cho mọi người; triển lãm số |
| Mỗi dự án (4 tuần) | Demo trước thầy cô và các nhóm khác |
| Cuối học kỳ | Triển lãm ở trường; trao ghi nhận; tuyển cố vấn và anh chị kèm cho khóa sau |

### Hội nhập 14 ngày đầu
Ngày 0, thành viên được nhận. Trong 3 ngày: gặp anh chị kèm và biết buổi gần nhất. Trong 7 ngày: dự ít nhất một buổi. Trong 14 ngày: có vai trò và một việc cụ thể (vào nhóm hoặc làm mini-dự án). Thành viên mới mà không dự buổi nào trong 14 ngày được anh chị kèm chủ động hỏi thăm, không chờ họ tự bỏ đi.

## 8. Làm thành viên được gì thật

Bảng dưới chỉ ghi những điều CLB có thể thực hiện. Cột "Trạng thái" nói rõ điều gì cần CLB hoặc nhà trường xác nhận trước khi đưa lên trang web. **Không được hứa điều CLB chưa trao được.**

| Lợi ích | Bằng chứng người ngoài nhìn thấy | Trạng thái |
|---|---|---|
| Kỹ năng AI thực hành, có hướng dẫn | Danh sách workshop và sản phẩm cầm về | Cần người dẫn workshop (mục 17) |
| Sản phẩm thật mang tên mình trong hồ sơ cá nhân | Trang dự án công khai ghi tên thành viên | Làm được ở Phase 4; cần nhà trường đồng ý đăng công khai |
| Phản hồi cụ thể từ thầy cô cố vấn | Ghi chú cố vấn trên trang dự án | Cần giáo viên nhận vai trò |
| Anh chị kèm và nhóm bạn cùng chí hướng | Câu chuyện thành viên | Làm được ngay, thủ công |
| Kỹ năng làm việc nhóm và thuyết trình | Buổi demo có người xem | Làm được ngay |
| Được nhìn thấy: triển lãm số, triển lãm ở trường | Trang triển lãm, bàn trưng bày có QR | Triển lãm số: Phase 3; ở trường: cần nhà trường cho phép |
| Cơ hội dẫn dắt: biên tập nội dung, kèm người mới, làm cố vấn khóa sau | Danh sách vai trò công khai | Làm được ngay |
| Chứng nhận tham gia hoặc dự án, có thầy cô ký | Mẫu chứng nhận | **Chưa xác nhận.** Cần CLB và nhà trường quyết định ai ký và có giá trị gì |
| Ghi nhận trong hồ sơ hoạt động, xét thi đua hoặc học bổng | Công văn hoặc xác nhận của nhà trường | **Chưa xác nhận.** Không đưa lên website cho tới khi có văn bản |

Giáo viên thành viên (cố vấn): được ghi nhận công khai trên trang dự án; ghi nhận chuyên môn chỉ khi nhà trường công nhận (chưa xác nhận).

## 9. Giữ chân: người, mục đích, nhịp, được nhìn thấy

Giữ chân dựa vào bốn thứ theo thứ tự quan trọng. Điểm và huy hiệu là lớp phủ phụ, không phải động cơ chính.

1. **Người**: nhóm dự án, anh chị kèm, thầy cô cố vấn. Người ta ở lại vì có người chờ mình.
2. **Mục đích**: một sản phẩm thật hoặc đề bài thật của thầy cô. Làm ra một thứ có người dùng, người xem.
3. **Nhịp**: lịch cố định (check-in hằng tuần, workshop hai tuần một lần, demo mỗi 4 tuần), thử thách mới hằng tuần trên web (mục 6). Nhịp trên web, chỉnh theo lịch CLB và theo phase đã có: đầu tuần Quiz, giữa tuần Detective, cuối tuần Art Challenge hoặc Prompt Battle, cuối tháng triển lãm. Thói quen đến từ lịch, không từ phần thưởng.
4. **Được nhìn thấy**: phản hồi của cố vấn, demo, triển lãm số và ở trường, tên trên sản phẩm.

**Điểm và huy hiệu (lớp phủ phụ)**
- Chỉ ghi nhận hành động đã xác minh (nộp bài hợp lệ, dự án hoàn thành), không khóa quyền truy cập.
- Mặc định hiển thị tiến độ cá nhân (đã làm gì), **không** bảng xếp hạng công khai theo người; chỉ bật xếp hạng sau khi đo thấy nó giúp quay lại mà không gây áp lực.
- Phạm vi ở Phase 2 giữ tối thiểu: số thử thách đã hoàn thành và vài huy hiệu mốc. Đầu tư thêm chỉ khi số liệu (mục 14) cho thấy nó làm tăng người quay lại.
- Cấp độ Khám phá, Thực hành, Sáng tạo (nếu có) chỉ để ghi nhận.
- Điểm không được dùng để quyết định ai được nhận vào CLB.

**Dấu hiệu giữ chân thật (không dựa vào điểm)**: thành viên dự buổi, hoàn thành mốc dự án, tham gia demo, kèm người mới, biên tập một thử thách. Thước đo ở mục 14 dùng các dấu hiệu này.

**Từ người chơi thành thành viên**: người ngoài CLB chơi, nộp bài và thả tim được. Dự án nhóm, cố vấn, workshop dành riêng cho thành viên và chứng nhận là phần chỉ thành viên có. Đó là lý do để xin tham gia.

**Không có thông báo đẩy hay email.** Việc nhắc quay lại đến từ lịch sinh hoạt thật, anh chị kèm, bảng tin trường và mã QR. CLB cần làm sẵn poster và mã QR.

## 10. Ai thấy và làm được gì

| | Khách | Học sinh ngoài CLB | Giáo viên | Thành viên | Cố vấn | Quản trị viên |
|---|---|---|---|---|---|---|
| Xem trang, triển lãm, chơi luyện tập | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Thử thách xếp hạng, điểm, huy hiệu | | ✓ | ✓ | ✓ | ✓ | ✓ |
| Nộp bài Art và Battle | | ✓ | ✓ (chỉ giáo viên đã xác minh) | ✓ | ✓ | ✓ |
| Thả tim, báo cáo | | ✓ | ✓ (kể cả chưa xác minh) | ✓ | ✓ | ✓ |
| Xin tham gia | | ✓ | ✓ | | | |
| Tạo dự án (Creative Products) | | | | ✓ | ✓ | ✓ |
| Nhận xét dự án | | | | | ✓ | ✓ |
| Duyệt đơn, bài nộp, triển lãm | | | | | | ✓ |

Giáo viên đăng ký ở trạng thái chưa xác minh (quyền như học sinh, không có quyền nộp bài và không có quyền cố vấn). Quản trị viên xác minh thủ công. Thành viên và quản trị viên là hai thứ riêng: làm thành viên không cho quyền quản trị.

## 11. Niềm tin và an toàn

- **Bằng chứng thật**: sản phẩm của chính trường, không phải ví dụ nước ngoài.
- **Câu chuyện thành viên**: một học sinh lúc đầu chưa biết gì rồi làm ra điều gì. Kể thật, có sự đồng ý của em đó.
- **Được ghi nhận**: tên trên sản phẩm, huy hiệu, chứng nhận có thầy cô ký, giới thiệu ở chào cờ hoặc bảng tin.
- **Cam kết thời gian rõ**: nói trước mỗi tuần mất bao lâu.
- **Bài của học sinh được duyệt trước** ở giai đoạn đầu: tài khoản chưa có 3 bài được duyệt thì bài chờ admin; sau đó đăng ngay, vẫn có báo cáo và tự ẩn. Cấm ảnh người thật.
- **Quyền riêng tư**: trang công khai chỉ hiện nickname và lớp (tùy chọn). Đơn xin tham gia chỉ admin đọc và bị xóa khi từ chối hoặc khi xóa tài khoản.
- **Kênh nộp đơn tạm của MVP** phải có người chịu trách nhiệm dữ liệu, danh sách người được đọc, thời hạn lưu và căn cứ đồng ý phù hợp với học sinh vị thành niên, đã được nhà trường duyệt, trước khi công khai.
- **Cần có sự đồng ý của nhà trường** (và có thể của phụ huynh) trước khi đăng công khai ảnh tác phẩm học sinh.
- **Buổi thử và workshop ngoài đời** có ít nhất một giáo viên hoặc người lớn có trách nhiệm có mặt. Không bắt học sinh tạo tài khoản ở công cụ ngoài khi chưa kiểm điều kiện tuổi của công cụ đó; dùng máy chung hoặc để người dẫn thao tác mẫu.

## 12. Nội dung là rủi ro lớn nhất

Hoạt động hằng tuần cần nội dung hằng tuần. Hết nội dung là người dùng bỏ đi.

- Soạn trước **ít nhất 4 tuần** (khoảng 4 quiz, 4 vụ án Detective, 2 đề Art, 1 lộ trình) trước khi quảng bá ra trường.
- Lập **đội biên tập luân phiên** trong CLB, mỗi tuần một nhóm nhỏ chịu trách nhiệm một thử thách. Đây cũng là một vai trò cho học sinh không code.
- Nội dung ở dạng tệp JSON có kiểm tra lược đồ, để người kế nhiệm viết được mà không cần hiểu toàn bộ mã nguồn.
- Ảnh trong Detective phải ghi nguồn và giấy phép, tránh ảnh người thật nhận ra được.
- Ghi quy trình vận hành vào `docs/runbooks/` để lớp học sinh sau tiếp nhận (học sinh sẽ tốt nghiệp).
- Mỗi workshop cần một người dẫn và một tài liệu ngắn. Tài liệu và lịch ghi vào `docs/runbooks/` cùng với quy trình soạn thử thách, để lớp sau tiếp nhận.

## 13. MVP thực tế

**Giả thuyết cần kiểm chứng:** nếu học sinh thử được AI trong vài phút không cần đăng ký, và có một buổi thử ngoài đời, thì một phần đủ lớn sẽ xin vào CLB và ở lại. MVP phải trả lời giả thuyết này sớm, với ít code nhất.

**MVP gồm (khoảng 4 đến 6 tuần sau khi có nội dung)**
- Web: Phase 0 và Phase 1 trong mục 15. Trang chủ, trang CLB, "Tuần này", Quiz và Detective luyện tập, lộ trình bản đọc, quy tắc an toàn. Thuần tĩnh, không đổi API hay schema.
- Ngoài đời: poster có mã QR; một đến hai buổi thử mở cho mọi người; một workshop thật cho thành viên hiện tại; một nhóm thí điểm 3 đến 5 người làm một dự án nhỏ để có sản phẩm thật trưng bày.
- **Đường nộp đơn tạm thời**: vì đơn trên web cần Phase 2 (schema mới), MVP dùng một kênh CLB đã có (biểu mẫu hoặc điền trực tiếp tại buổi thử). Cần CLB chọn. Nếu dùng dịch vụ ngoài, phải kiểm quy định dữ liệu học sinh của nhà trường và chỉ thu thông tin tối thiểu (tên, lớp, cách liên hệ).
- Đo bằng số liệu có sẵn của Cloudflare (chưa kiểm xem có dùng được không), số người dự buổi thử, số đơn, và một câu hỏi "bạn biết CLB từ đâu".

**MVP không gồm**: tài khoản mới, điểm và huy hiệu, nộp bài, thử thách xếp hạng, Art Challenge, Prompt Battle, Creative Products trên web, triển lãm số có nộp, AI chạy trên web. Tất cả đã nằm trong các phase sau (mục 15).

**Cổng quyết định trước Phase 2** (đo sau ít nhất 2 tuần): chỉ bắt đầu đổi schema và tài khoản khi (a) có số liệu thủ công cho các bước 4 đến 7 của phễu (buổi thử, đơn, nguồn biết CLB, hội nhập) và số lượt xem nếu số liệu của Cloudflare dùng được; số liệu bước 2 và 3 từ chính website chỉ có sau Phase 2 nên **không** là điều kiện của cổng, (b) có người đến buổi thử và có đơn xin tham gia thật, (c) có đủ người dẫn workshop và duyệt đơn. Nếu không đạt, sửa trang chủ, nội dung và buổi thử trước, rồi đo lại.

## 14. Thước đo chuyển đổi

Chỉ dùng số liệu tổng hợp, không theo dõi cá nhân. Người chưa đăng nhập không có định danh, nên không đo được "quay lại" của họ; việc đó chỉ đo được từ Phase 2 (có tài khoản). Bộ đếm riêng của website cũng chỉ có từ Phase 2 và đếm cả lượt chơi luyện tập bằng một yêu cầu đếm tổng hợp không chứa kết quả; Phase 1 chưa có bộ đếm nào. Con số trong cột "Giả thuyết khởi điểm" **không phải cam kết**. Chúng là mức để so sánh ban đầu và phải được thay bằng số liệu gốc sau 2 tuần đo.

| Bước | Chỉ số | Cách tính | Nguồn | Có từ | Giả thuyết khởi điểm |
|---|---|---|---|---|---|
| 1 Biết đến | Lượt xem trang chủ; số người vào từ mã QR | Đếm | Số liệu có sẵn của Cloudflare (chưa kiểm); bộ đếm website từ Phase 2 | P1 (một phần), P2 | Chỉ ghi nhận, chưa đặt mục tiêu |
| 2 Thử | Tỷ lệ bắt đầu thử thách | Bắt đầu / lượt xem trang chủ | Bộ đếm `challenge_start` | P2 | ≥ 30% |
| 2 Thử | Tỷ lệ hoàn thành thử thách | Hoàn thành / bắt đầu | `challenge_finish` | P2 | ≥ 60% |
| 3 Quan tâm | Tỷ lệ bấm "Đến buổi thử" hoặc "Xin tham gia" | Bấm / lượt xem trang CLB | Bộ đếm `club_view`, `cta_click`, `apply` | P2 | ≥ 8% |
| 4 Đến thử | Số người dự buổi thử; nguồn biết CLB | Điểm danh, hỏi tại chỗ | Thủ công | P0 | Ghi nhận từ buổi đầu |
| 5 Xin tham gia | Số đơn mỗi tháng; tỷ lệ đơn đến từ người đã dự buổi thử | Đếm | Kênh đơn tạm (MVP) hoặc admin (P2) | P0 | Ghi nhận; đặt mục tiêu sau baseline |
| 5 Xin tham gia | Thời gian trả lời đơn (trung vị) | Ngày nộp tới ngày trả lời | Admin | P0 | ≤ 3 ngày |
| 5 Xin tham gia | Tỷ lệ nhận | Nhận / đơn | Admin | P0 | Ghi nhận; không chạy theo con số cao |
| 6 Hội nhập | Dự một buổi trong 14 ngày sau khi được nhận | Dự / được nhận | Điểm danh | P0 | ≥ 60% |
| 7 Đóng góp | Thành viên hoạt động tuần 4 và tuần 12 | Hoạt động / được nhận. "Hoạt động" = dự buổi, hoàn thành mốc dự án, demo hoặc đóng góp nội dung trong 4 tuần gần nhất | Điểm danh, trang dự án | P0 (thủ công), P4 | Tuần 4 ≥ 50%; tuần 12 ≥ 35% |
| 7 Đóng góp | Số dự án nhóm hoàn thành và demo mỗi học kỳ | Đếm | Thủ công, P4 trang dự án | P0 | Ít nhất 1 nhóm thí điểm |
| Đa dạng | Tỷ lệ thành viên ngoài nhóm tin học | Ô tự khai tùy chọn trong đơn | Đơn | P0 | Ghi nhận |
| Giáo viên | Số giáo viên dự một buổi, đặt đề bài, nhận vai trò cố vấn | Đếm | Thủ công, admin | P0 | Ít nhất 1 giáo viên cố vấn cho nhóm thí điểm |
| Sức khỏe hệ thống | Request/ngày, dòng ghi D1/ngày, dung lượng D1, thời gian duyệt bài trung vị | Từ bảng điều khiển | Cloudflare | P1 trở đi | ≤ 60% hạn mức; duyệt bài ≤ 24 giờ |

**Quy tắc quyết định**: sau 2 tuần đo, đặt mục tiêu thật từ số liệu gốc. Bước nào tụt nhiều nhất so với bước trước thì sửa bước đó trước (ví dụ nếu tỷ lệ hoàn thành thử thách thấp thì rút ngắn thử thách; nếu ít người bấm CTA thì sửa trang CLB và buổi thử). Không thêm tính năng mới trong khi một bước phễu phía trước còn hỏng.

## 15. Lộ trình theo phase

Cùng cách đánh số với `epic.md`.

| Phase | Nội dung | Ghi chú |
|---|---|---|
| 0. Chuẩn bị | Thu thập thông tin thật (mục 17), soạn nội dung 4 tuần, tạo D1 staging, xác nhận cấu hình deploy, sửa lỗi eslint; lên lịch buổi thử và workshop đầu tiên | **MVP.** Không đổi mã sản phẩm |
| 1. Cửa chính | Trang chủ mới, trang CLB, "Tuần này", Quiz và Detective luyện tập, lộ trình bản đọc, quy tắc an toàn | **MVP.** Thuần tĩnh, không đổi schema hay API. Điểm, nếu có, chỉ lưu ở trình duyệt |
| 2. Danh tính, thành viên, điểm | Loại người dùng, đơn xin tham gia và duyệt, thử thách xếp hạng chấm trên server, điểm và huy hiệu, admin nhập thử thách | Có bảng mới; cần review bảo mật |
| 3. Sáng tạo và triển lãm | Art Challenge, thả tim, báo cáo, duyệt trước, triển lãm | Cần chốt đồng ý của nhà trường và phương án lưu ảnh (R2 hay D1) |
| 4. Học và làm ra | Tiến độ lộ trình, Prompt Battle, Creative Products, cố vấn, góc giáo viên | |
| 5. Tùy chọn | AI chạy trên web có hạn mức, trình soạn nội dung, chứng nhận PDF | Cần quyết định ngân sách riêng và plan riêng |

Phase 0 và Phase 1 cùng các hoạt động ngoài đời tạo thành MVP (mục 13). **Cổng quyết định ở mục 13 phải đạt trước khi bắt đầu Phase 2.** Phase 2 đến 5 giữ nguyên nội dung; điểm và huy hiệu ở Phase 2 giữ tối thiểu (mục 9).

## 16. Ràng buộc và điều chưa kiểm chứng

- Gói Free: 100.000 request/ngày, CPU 10 ms mỗi request, D1 100.000 dòng ghi/ngày và 500 MB. Giả định tối đa 1.500 người dùng hoạt động mỗi ngày; cần CLB xác nhận.
- Chưa kiểm: tệp tĩnh có tính vào hạn mức request hằng ngày không; điều khoản tuổi của từng công cụ AI; cấu hình Git build của Cloudflare (nhánh nào kích hoạt deploy); R2 có bật được không.
- Chưa đặt mục tiêu số cho bất kỳ thước đo nào.

## 17. Thông tin cần CLB cung cấp

1. CLB sinh hoạt khi nào, ở đâu, mỗi tuần mất bao lâu?
2. Hiện có bao nhiêu thành viên, thầy cô nào cố vấn?
3. Các sản phẩm đã làm (ngoài thiệp 20/11)?
4. Có câu chuyện thành viên nào kể được, đã được đồng ý?
5. CLB có thể trao chứng nhận hoặc ghi nhận thật nào?
6. Các công cụ AI nào đang dùng, có tốn phí không?
7. Mục tiêu năm nay: bao nhiêu thành viên mới?
8. Nhà trường có cho đăng ảnh tác phẩm học sinh công khai không, có cần phụ huynh đồng ý không?
9. Ai sẽ duyệt đơn và bài nộp, mỗi ngày dành được bao lâu?
10. Workshop mỗi tháng làm được bao nhiêu buổi, ai dẫn, cần cơ sở vật chất gì (máy, mạng, phòng)?
11. Có bao nhiêu thầy cô sẵn sàng làm cố vấn, mỗi người dành được mấy giờ mỗi tháng? Có bao nhiêu thành viên cũ làm anh chị kèm?
12. Có tổ chức được buổi thử mở cho mọi người không, và triển lãm ở trường cuối học kỳ có được nhà trường cho phép không?
13. Đường nộp đơn tạm thời cho MVP là gì (biểu mẫu nào, ai đọc), và nhà trường có quy định gì về thu thập thông tin học sinh?
14. Hiện CLB dùng kênh nào để liên lạc với học sinh (nhóm chat, bảng tin, chào cờ)?
