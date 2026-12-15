# Kế hoạch kinh doanh: làm cho học sinh và giáo viên muốn vào CLB AI

Trạng thái: bản nháp trên nhánh `feat/ai-club-direction`. Chưa đụng mã nguồn.
Thiết kế và yêu cầu chi tiết: `.kiro/delivery/2026-12-08-ai-club/` (epic, PRD, requirements, plan).
Giới hạn kỹ thuật đã kiểm chứng: `docs/tech.md`, mục "Cloudflare Free-plan limits".

Câu hỏi của kế hoạch: **website cần có gì để một học sinh hoặc giáo viên thấy "mình muốn vào CLB AI" và quay lại mỗi tuần?** Đơn xin tham gia chỉ là bước cuối của phễu. Phần lớn giá trị nằm ở các bước trước nó.

## 1. Lời hứa của CLB

> Ở CLB AI, bạn không cần biết lập trình để bắt đầu. Bạn thử AI, học một kỹ năng mới, rồi biến ý tưởng của mình thành một sản phẩm thật mà cả trường nhìn thấy.

Ba trụ cột: **Khám phá** AI, **Học** kỹ năng mới, **Làm ra** sản phẩm từ ý tưởng sáng tạo.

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

## 5. Hành trình: nhìn, thử, thuộc về, làm ra, chia sẻ

| Bước | Học sinh nghĩ | Website cần có |
|---|---|---|
| 1. Nhìn | "CLB này làm ra những thứ hay" | Trang chủ có sản phẩm thật, triển lãm |
| 2. Thử | "Thử được ngay, dễ hơn mình nghĩ" | Quiz và Detective chơi không cần tài khoản; bước đầu của lộ trình |
| 3. Thuộc về | "Có người như mình, có chỗ cho mình" | Vai trò trong CLB, câu chuyện thành viên, lịch sinh hoạt |
| 4. Làm ra | "Ý tưởng của mình thành sản phẩm" | Art Challenge, Prompt Battle, Creative Products, cố vấn |
| 5. Chia sẻ | "Mình được ghi nhận, bạn mình cũng muốn vào" | Triển lãm, huy hiệu, liên kết chia sẻ, chứng nhận |

## 6. Bảy hoạt động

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

## 7. Vòng giữ chân

- **Nhịp tuần** (chỉnh theo lịch CLB): đầu tuần có Quiz, giữa tuần có Detective, cuối tuần có Art Challenge hoặc Prompt Battle. Cuối tháng có triển lãm.
- **Điểm khám phá chung**: mọi hoạt động cộng vào một điểm. Điểm mở huy hiệu và cấp độ Khám phá, Thực hành, Sáng tạo. Cấp độ chỉ để ghi nhận, không khóa quyền truy cập.
- **Đầu ra là triển lãm**: tác phẩm hay được chọn trưng bày. Học sinh làm vì muốn được nhìn thấy.
- **Từ người chơi thành thành viên**: người ngoài CLB chơi, nộp bài và thả tim được. Dự án nhóm, cố vấn, chứng nhận và huy hiệu cấp cao chỉ dành cho thành viên. Đó là lý do để xin tham gia.
- **Không có thông báo đẩy hay email.** Việc nhắc quay lại đến từ lịch sinh hoạt thật, bảng tin trường và mã QR. CLB cần làm sẵn poster và mã QR.

## 8. Ai thấy và làm được gì

| | Khách | Học sinh ngoài CLB | Giáo viên | Thành viên | Cố vấn | Quản trị viên |
|---|---|---|---|---|---|---|
| Xem trang, triển lãm, chơi luyện tập | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Thử thách xếp hạng, điểm, huy hiệu | | ✓ | ✓ | ✓ | ✓ | ✓ |
| Nộp bài Art và Battle, thả tim, báo cáo | | ✓ | ✓ (đã xác minh) | ✓ | ✓ | ✓ |
| Xin tham gia | | ✓ | ✓ | | | |
| Tạo dự án (Creative Products) | | | | ✓ | ✓ | ✓ |
| Nhận xét dự án | | | | | ✓ | ✓ |
| Duyệt đơn, bài nộp, triển lãm | | | | | | ✓ |

Giáo viên đăng ký ở trạng thái chưa xác minh (quyền như học sinh, không có quyền nộp bài và không có quyền cố vấn). Quản trị viên xác minh thủ công. Thành viên và quản trị viên là hai thứ riêng: làm thành viên không cho quyền quản trị.

## 9. Niềm tin và an toàn

- **Bằng chứng thật**: sản phẩm của chính trường, không phải ví dụ nước ngoài.
- **Câu chuyện thành viên**: một học sinh lúc đầu chưa biết gì rồi làm ra điều gì. Kể thật, có sự đồng ý của em đó.
- **Được ghi nhận**: tên trên sản phẩm, huy hiệu, chứng nhận có thầy cô ký, giới thiệu ở chào cờ hoặc bảng tin.
- **Cam kết thời gian rõ**: nói trước mỗi tuần mất bao lâu.
- **Bài của học sinh được duyệt trước** ở giai đoạn đầu: tài khoản chưa có 3 bài được duyệt thì bài chờ admin; sau đó đăng ngay, vẫn có báo cáo và tự ẩn. Cấm ảnh người thật.
- **Quyền riêng tư**: trang công khai chỉ hiện nickname và lớp (tùy chọn). Đơn xin tham gia chỉ admin đọc và bị xóa khi từ chối hoặc khi xóa tài khoản.
- **Cần có sự đồng ý của nhà trường** (và có thể của phụ huynh) trước khi đăng công khai ảnh tác phẩm học sinh.

## 10. Nội dung là rủi ro lớn nhất

Hoạt động hằng tuần cần nội dung hằng tuần. Hết nội dung là người dùng bỏ đi.

- Soạn trước **ít nhất 4 tuần** (khoảng 4 quiz, 4 vụ án Detective, 2 đề Art, 1 lộ trình) trước khi quảng bá ra trường.
- Lập **đội biên tập luân phiên** trong CLB, mỗi tuần một nhóm nhỏ chịu trách nhiệm một thử thách. Đây cũng là một vai trò cho học sinh không code.
- Nội dung ở dạng tệp JSON có kiểm tra lược đồ, để người kế nhiệm viết được mà không cần hiểu toàn bộ mã nguồn.
- Ảnh trong Detective phải ghi nguồn và giấy phép, tránh ảnh người thật nhận ra được.
- Ghi quy trình vận hành vào `docs/runbooks/` để lớp học sinh sau tiếp nhận (học sinh sẽ tốt nghiệp).

## 11. Thước đo thành công

Chưa đặt con số vì chưa có số liệu gốc. Đo 2 tuần đầu để lấy mức gốc, sau đó CLB cùng đặt mục tiêu. Chỉ dùng số liệu tổng hợp, không theo dõi cá nhân. Bộ đếm riêng của website có từ Phase 2; Phase 1 chưa có.

- Tỷ lệ người mở trang chủ rồi bắt đầu một thử thách; tỷ lệ bắt đầu rồi hoàn thành.
- Số người hoàn thành ≥ 1 thử thách mỗi tuần, và số người quay lại tuần kế.
- Số bài nộp mỗi vòng Art Challenge và tỷ lệ được duyệt.
- Số đơn xin tham gia mỗi tháng, tỷ lệ nhận, số thành viên còn hoạt động sau 4 tuần.
- Tỷ lệ thành viên ngoài nhóm tin học (ô tự khai tùy chọn trong đơn).
- Sức khỏe hệ thống: request/ngày, dòng ghi D1/ngày, dung lượng D1, thời gian duyệt bài trung vị (mục tiêu ≤ 24 giờ).

## 12. Lộ trình theo phase

Cùng cách đánh số với `epic.md`.

| Phase | Nội dung | Ghi chú |
|---|---|---|
| 0. Chuẩn bị | Thu thập thông tin thật (mục 14), soạn nội dung 4 tuần, tạo D1 staging, xác nhận cấu hình deploy, sửa lỗi eslint | Không đổi mã sản phẩm |
| 1. Cửa chính | Trang chủ mới, trang CLB, "Tuần này", Quiz và Detective luyện tập, lộ trình bản đọc, quy tắc an toàn | Thuần tĩnh, không đổi schema hay API. Điểm chỉ lưu ở trình duyệt |
| 2. Danh tính, thành viên, điểm | Loại người dùng, đơn xin tham gia và duyệt, thử thách xếp hạng chấm trên server, điểm và huy hiệu, admin nhập thử thách | Có bảng mới; cần review bảo mật |
| 3. Sáng tạo và triển lãm | Art Challenge, thả tim, báo cáo, duyệt trước, triển lãm | Cần chốt đồng ý của nhà trường và phương án lưu ảnh (R2 hay D1) |
| 4. Học và làm ra | Tiến độ lộ trình, Prompt Battle, Creative Products, cố vấn, góc giáo viên | |
| 5. Tùy chọn | AI chạy trên web có hạn mức, trình soạn nội dung, chứng nhận PDF | Cần quyết định ngân sách riêng và plan riêng |

Phase 1 là bước đầu rủi ro thấp nhất và cho CLB thấy ngay phản ứng của học sinh.

## 13. Ràng buộc và điều chưa kiểm chứng

- Gói Free: 100.000 request/ngày, CPU 10 ms mỗi request, D1 100.000 dòng ghi/ngày và 500 MB. Giả định tối đa 1.500 người dùng hoạt động mỗi ngày; cần CLB xác nhận.
- Chưa kiểm: tệp tĩnh có tính vào hạn mức request hằng ngày không; điều khoản tuổi của từng công cụ AI; cấu hình Git build của Cloudflare (nhánh nào kích hoạt deploy); R2 có bật được không.
- Chưa đặt mục tiêu số cho bất kỳ thước đo nào.

## 14. Thông tin cần CLB cung cấp

1. CLB sinh hoạt khi nào, ở đâu, mỗi tuần mất bao lâu?
2. Hiện có bao nhiêu thành viên, thầy cô nào cố vấn?
3. Các sản phẩm đã làm (ngoài thiệp 20/11)?
4. Có câu chuyện thành viên nào kể được, đã được đồng ý?
5. CLB có thể trao chứng nhận hoặc ghi nhận thật nào?
6. Các công cụ AI nào đang dùng, có tốn phí không?
7. Mục tiêu năm nay: bao nhiêu thành viên mới?
8. Nhà trường có cho đăng ảnh tác phẩm học sinh công khai không, có cần phụ huynh đồng ý không?
9. Ai sẽ duyệt đơn và bài nộp, mỗi ngày dành được bao lâu?
