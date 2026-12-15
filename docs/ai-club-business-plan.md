# Kế hoạch kinh doanh: làm cho học sinh muốn vào CLB AI

Trạng thái: bản nháp trên nhánh `feat/ai-club-direction`. Thiết kế chi tiết và yêu cầu nằm ở `.kiro/delivery/2026-12-08-ai-club/` (epic, PRD, requirements, plan). Chưa đụng mã nguồn, không ảnh hưởng hoạt động Noel đang chạy.

Câu hỏi của kế hoạch này: **website cần có gì để một học sinh hoặc giáo viên thấy "mình muốn vào CLB AI"?** Đăng ký chỉ là bước cuối của phễu. Phần lớn công việc nằm ở các bước trước.

## 1. Lời hứa của CLB

> Ở CLB AI, bạn không cần biết lập trình để bắt đầu. Bạn thử AI, học một kỹ năng mới, rồi biến ý tưởng của mình thành một sản phẩm thật mà cả trường nhìn thấy.

Ba trụ cột, theo đúng định hướng: **Khám phá** AI, **Học** kỹ năng mới, **Làm ra** sản phẩm từ ý tưởng sáng tạo.

## 2. Ai là người cần thuyết phục

| Nhóm | Họ đang nghĩ gì | Điều họ cần thấy |
|---|---|---|
| Học sinh tò mò, chưa có kỹ năng | "AI khó, dành cho người giỏi tin học" | Thử được ngay, không cần đăng ký, không cần biết code |
| Học sinh có ý tưởng nhưng chưa biết làm | "Mình có ý hay nhưng không biết bắt đầu từ đâu" | Có người đi cùng, có quy trình từ ý tưởng đến sản phẩm |
| Học sinh muốn nổi bật (hồ sơ, học bổng, thi) | "Mình cần một thứ để ghi vào hồ sơ" | Sản phẩm thật, chứng nhận, trang cá nhân |
| Học sinh nhút nhát hoặc không thuộc nhóm tin học | "Mình không hợp với CLB công nghệ" | Có vai trò cho người viết, thiết kế, làm video, kiểm thử, thuyết trình |
| Giáo viên muốn dùng AI trong dạy học | "AI có an toàn không, dùng thế nào" | Buổi chia sẻ thực tế, ví dụ trong lớp học, vai trò cố vấn |
| Giáo viên và phụ huynh quan tâm an toàn | "Con mình làm gì trong CLB" | Quy tắc rõ ràng, sản phẩm công khai, có thầy cô giám sát |

## 3. Vì sao học sinh chưa vào CLB (rào cản)
1. Không biết CLB làm gì, chỉ thấy tên.
2. Sợ mình không đủ giỏi.
3. Không thấy kết quả cụ thể của người đi trước.
4. Không biết bắt đầu từ đâu, ai hỏi.
5. Sợ tốn thời gian ảnh hưởng việc học.

Mỗi tính năng bên dưới phải gỡ ít nhất một rào cản trong danh sách này. Tính năng không gỡ rào cản nào thì không làm.

## 4. Hành trình người dùng: nhìn, thử, thuộc về, làm ra, chia sẻ

| Bước | Học sinh thấy gì | Trang cần có | Dùng lại được từ hiện tại |
|---|---|---|---|
| 1. Nhìn | "CLB này làm ra những thứ hay" | Trang chủ có sản phẩm thật của CLB | Noel, thiệp 20/11, `/ve-clb-ai` |
| 2. Thử | "Mình thử được ngay, dễ hơn mình nghĩ" | Thử thách 5 phút, không cần tài khoản | Cần làm mới |
| 3. Thuộc về | "Có người như mình, có chỗ cho mình" | Vai trò trong CLB, câu chuyện thành viên, lịch sinh hoạt | Phần thành viên của `/ve-clb-ai` |
| 4. Làm ra | "Ý tưởng của mình thành sản phẩm" | Bảng ý tưởng, quy trình, cố vấn, buổi demo | Cần làm mới |
| 5. Chia sẻ | "Mình được ghi nhận, bạn mình cũng muốn vào" | Trang dự án, chứng nhận, link chia sẻ | Link chia sẻ quà, hệ thống thả tim |

## 5. Website cần có gì

### Phải có (làm trước, đây là lý do để học sinh bước vào)
1. **Trang chủ nói rõ lời hứa**: một câu về CLB, ba trụ cột, nút "Thử ngay" và "Xin tham gia". Dưới đó là sản phẩm thật của CLB.
2. **Cổng "Thử AI trong 5 phút"**: 3 đến 5 thử thách ngắn, không cần đăng ký, không cần kỹ năng. Ví dụ: nhờ AI viết lời chúc cho thầy cô rồi tự chỉnh; tạo một ý tưởng poster; hỏi AI rồi tự kiểm chứng câu trả lời. Mỗi thử thách có hướng dẫn từng bước và kết quả để khoe.
3. **Trưng bày sản phẩm**: Noel Cây Thông Điều Ước, thiệp 20/11, và dự án của thành viên. Mỗi sản phẩm kể: ý tưởng ban đầu, ai làm, dùng AI vào chỗ nào, mất bao lâu. Đây là bằng chứng mạnh nhất vì đó là sản phẩm có thật của chính trường.
4. **"CLB có chỗ cho bạn"**: các vai trò dành cả người không code (ý tưởng, viết nội dung, thiết kế, làm video, kiểm thử, thuyết trình, truyền thông).
5. **Thông tin thực tế**: sinh hoạt khi nào, ở đâu, mỗi tuần mất bao lâu, ai phụ trách, thầy cô nào cố vấn, quy tắc an toàn khi dùng AI.
6. **Xin tham gia đơn giản**: vài câu hỏi ngắn (vì sao bạn quan tâm, bạn muốn thử vai trò nào). Đây là bước cuối, không phải bước đầu.

### Nên có (làm sau khi có thành viên đầu tiên)
7. **Lộ trình học theo cấp độ** (Khám phá, Thực hành, Tạo sản phẩm) với huy hiệu cho từng cột mốc. Phase 4 "huy hiệu" trong kế hoạch cũ có thể dùng lại.
8. **Bảng ý tưởng**: thành viên đăng ý tưởng, người khác thả tim và xin tham gia nhóm. Dùng lại cơ chế thả tim hiện có.
9. **Quy trình từ ý tưởng đến sản phẩm**: Ý tưởng, Thử nghiệm, Làm, Trình bày. Có cố vấn nhận xét ở mỗi bước.
10. **Buổi demo định kỳ**: mỗi nhóm giới thiệu sản phẩm, có trang sự kiện và đăng ký tham dự.
11. **Trang cá nhân của thành viên**: nickname, vai trò, huy hiệu, dự án đã làm. Dùng được vào hồ sơ cá nhân.
12. **Chứng nhận tham gia và dự án**, có thầy cô ký.

### Dành cho giáo viên
13. **Góc giáo viên**: ví dụ dùng AI trong dạy học, buổi chia sẻ ngắn, cách dùng an toàn.
14. **Vai trò cố vấn**: giáo viên nhận xét dự án, được ghi nhận công khai.

### Để sau, cần quyết định riêng
15. **Công cụ AI chạy trực tiếp trên website.** Có chi phí API và rủi ro nội dung AI tạo ra. Chỉ làm khi đã chốt ngân sách và cách kiểm duyệt.

## 5A. Hoạt động giữ người dùng ở lại (AI chạy bên ngoài, website chỉ giữ kết quả)

**Nguyên tắc: "AI chạy ngoài, kết quả ở trong".** Học sinh dùng công cụ AI miễn phí họ đã có (chatbot, tạo ảnh, v.v.). Website chỉ giao đề, nhận kết quả, cho bình chọn, tính điểm và trưng bày. Website không gọi mô hình AI nào, nên chi phí chạy AI là 0.

Cách này hợp lý ở giai đoạn đầu vì:
- Không tốn token, không cần khóa API, không có rủi ro hóa đơn tăng đột ngột.
- Học sinh học dùng công cụ thật mà các em sẽ dùng sau này, thay vì một bản thu nhỏ trong web của mình.
- Website chỉ làm những việc nó đã giỏi: tài khoản, thả tim, báo cáo, bảng xếp hạng, kiểm duyệt.

Cái giá phải chấp nhận:
- Không kiểm chứng được kết quả có thật sự do AI tạo ra và prompt có đúng như khai hay không. Giảm thiểu: ghi rõ công cụ dùng, yêu cầu nộp cả prompt, chấp nhận đây là hoạt động dựa trên sự trung thực.
- Mỗi công cụ ngoài có điều kiện tuổi và tài khoản riêng. Cần kiểm tra điều khoản hiện hành của từng công cụ trước khi giới thiệu cho học sinh, và có phương án khi học sinh không có tài khoản.
- Không công bằng nếu công cụ trả phí cho kết quả tốt hơn. Quy tắc: chỉ dùng công cụ miễn phí.
- Dán thông tin cá nhân vào công cụ ngoài là rủi ro. Mỗi hoạt động phải nhắc: không nhập tên thật, số điện thoại, ảnh người thật.

### Bảy hoạt động

| Hoạt động | Cách chơi | AI chạy ở đâu | Website lưu gì | Giữ người dùng bằng gì |
|---|---|---|---|---|
| **AI Quiz** | Câu hỏi ngắn về AI: "AI hay người viết?", "AI đúng hay sai?", kiến thức nền | Không có AI | Bộ câu hỏi, đáp án (chỉ ở server), điểm | Quiz hàng tuần, chuỗi ngày chơi, bảng điểm |
| **AI Detective** | Xem ảnh, văn bản, tin tức; đoán thật hay do AI tạo, rồi tìm dấu hiệu | Không có AI (tác phẩm do admin chuẩn bị trước) | Vụ án, đáp án, lời giải thích, điểm | "Vụ án của tuần", giải thích sau mỗi lượt, dạy nhận biết thông tin giả |
| **AI Art Challenge** | Mỗi tuần một chủ đề; tạo ảnh bằng công cụ ngoài rồi nộp | Công cụ ngoài, học sinh tự dùng | Ảnh (nén), prompt, tên công cụ, thả tim, báo cáo | Chủ đề mới mỗi tuần, thả tim, top tuần |
| **Prompt Battle** | Cùng một đề; mỗi người viết prompt, chạy ngoài, nộp prompt và kết quả; bình chọn ẩn tên | Công cụ ngoài | Prompt, kết quả, phiếu bầu | Đấu theo vòng, xếp hạng, học cách viết prompt tốt hơn |
| **AI Learning Paths** | Chuỗi bài ngắn: đọc hoặc xem tài liệu ngoài, làm nhiệm vụ, nộp bằng chứng | Công cụ ngoài | Lộ trình, tiến độ, bằng chứng (link, ảnh, văn bản) | Huy hiệu từng cấp, thấy được mình tiến bộ |
| **Creative Products** | Nhóm làm sản phẩm dài hạn (poster, video, bài hát, chatbot, app nhỏ) | Công cụ ngoài | Mô tả, link, ảnh bìa, quá trình, nhận xét của cố vấn | Có sản phẩm thật, được cố vấn góp ý, được ghi nhận |
| **Digital Exhibition** | Phòng triển lãm số tuyển từ Art, Prompt Battle và Creative Products theo chủ đề và thời gian | Không có AI | Danh sách tác phẩm được chọn, lời giới thiệu | Sự kiện mở và đóng theo mùa, đẹp để chia sẻ, đầu ra cho mọi hoạt động khác |

### Phân loại theo chi phí

| Mức | Hoạt động | Chi phí chính |
|---|---|---|
| 0: nội dung tĩnh, không lưu file của người dùng | AI Quiz, AI Detective, AI Learning Paths | Đọc D1 |
| 1: có tải ảnh hoặc file lên | AI Art Challenge, Prompt Battle, Creative Products, Digital Exhibition | Dung lượng lưu trữ, giới hạn kích thước và số lượt nộp, công sức kiểm duyệt |
| 2: AI chạy trên website (chưa làm) | Gợi ý cho Prompt Battle, chatbot hướng dẫn | Token. Chỉ xem xét khi có ngân sách; nếu làm thì có hạn mức theo ngày và theo người |

Hạn mức lưu trữ và giới hạn của D1 cần kiểm tra lại với tài liệu hiện hành trước khi cho tải ảnh hàng loạt. Code hiện có đã nén ảnh phía client (`src/imageCompress.ts`) và có đường tải ảnh cho admin (`worker/images.ts`).

### Một vòng lặp chung để giữ người dùng
- **Nhịp tuần** (ví dụ, chỉnh theo lịch CLB): đầu tuần có Quiz, giữa tuần có Detective, cuối tuần có Art Challenge hoặc Prompt Battle. Cuối tháng có Digital Exhibition.
- **Điểm khám phá chung**: mọi hoạt động cộng vào một điểm duy nhất. Điểm mở huy hiệu và các cấp của Learning Paths. Học sinh chơi gì cũng thấy mình tiến bộ.
- **Đầu ra đổ về triển lãm**: tác phẩm hay của Art, Battle, Products được chọn vào triển lãm. Học sinh làm vì muốn được trưng bày.
- **Từ người chơi thành thành viên**: học sinh ngoài CLB chơi được Quiz, Detective và xem triển lãm. Muốn nộp bài, vào nhóm Creative Products và nhận huy hiệu cấp cao thì xin tham gia CLB.

### Khớp với nền hiện có
- Thả tim, báo cáo, tự ẩn khi bị báo cáo, hàng đợi admin, cấm tài khoản: dùng lại cho Art, Battle, Products.
- Mô hình "hoạt động" (`campaign`): mỗi hoạt động là một loại mới. Loại hoạt động hiện bị ràng buộc bằng `CHECK (kind IN ('teacher_cards','gift_tree'))` trong schema, nên thêm loại mới cần một bước nâng cấp schema (dựng lại bảng). Đây là việc cho giai đoạn B, không làm trước 24/12.
- Bảng xếp hạng và thả tim: dùng lại cho top tuần.
- Nội dung do học sinh nộp là ảnh và văn bản của học sinh vị thành niên. Cần cân nhắc duyệt trước khi hiện công khai (khác với Noel đang duyệt sau), ít nhất cho vài lượt nộp đầu của mỗi tài khoản. Chốt ở thiết kế bảo mật.
- Cấm ảnh tạo ra từ người thật, đặc biệt bạn bè và giáo viên. Cần ghi trong luật mỗi hoạt động.

## 6. Ngoài CLB và trong CLB được thấy gì

| | Ngoài CLB (học sinh và giáo viên) | Trong CLB |
|---|---|---|
| Xem sản phẩm, câu chuyện, lịch sinh hoạt | Có | Có |
| Thử thách 5 phút | Có, không cần tài khoản | Có, tính vào tiến độ |
| Tham gia hoạt động (Noel, thả tim) | Có, cần tài khoản | Có |
| Nộp bài Art Challenge, Prompt Battle (cần tài khoản) | Có, học sinh và giáo viên đã xác minh | Có |
| Lộ trình học và huy hiệu | Xem trước | Đầy đủ |
| Bảng ý tưởng, nhóm dự án, cố vấn | Không | Có |
| Trang cá nhân, chứng nhận | Không | Có |
| Duyệt đơn, quản lý nội dung | Không | Chỉ quản trị viên |

Nguyên tắc: người ngoài CLB được chơi và nộp bài để thấy CLB hấp dẫn (phễu rộng). Dự án nhóm, cố vấn, chứng nhận và huy hiệu cấp cao là phần chỉ dành cho thành viên. Đó là lý do để xin tham gia.

## 7. Điều khiến người ta tin và ở lại
- **Bằng chứng thật**: sản phẩm của trường, của bạn mình, không phải ví dụ nước ngoài.
- **Câu chuyện thành viên**: một học sinh lúc đầu chưa biết gì, rồi làm ra điều gì. Cần kể thật, có sự đồng ý của em đó.
- **Được ghi nhận**: tên trên sản phẩm, huy hiệu, chứng nhận, được giới thiệu trong buổi chào cờ hoặc bảng tin trường.
- **Cam kết thời gian rõ ràng**: nói trước mỗi tuần mất bao lâu.
- **An toàn**: quy tắc dùng AI, bảo vệ thông tin cá nhân, kiểm duyệt nội dung. Quan trọng để giáo viên và phụ huynh ủng hộ.

## 8. Thước đo thành công
Chưa đặt con số vì chưa có số liệu hiện tại. Cần ghi lại số liệu gốc trước, sau đó cùng bạn đặt mục tiêu.

- Số lượt xem trang chủ chuyển thành lượt bắt đầu một thử thách.
- Số người hoàn thành ít nhất một thử thách.
- Số đơn xin tham gia mỗi tháng, và tỷ lệ được nhận.
- Số thành viên còn hoạt động sau 4 tuần.
- Số dự án được hoàn thành và trình bày.
- Tỷ lệ thành viên không thuộc nhóm tin học (đo mức độ "ai cũng vào được").

## 9. Thứ tự làm đề xuất

| Giai đoạn | Nội dung | Điều kiện |
|---|---|---|
| 0 | Giữ Noel ổn định đến 24/12, thu thập thông tin thật của CLB (mục 10) | Đang diễn ra |
| A | Trang chủ mới, trưng bày sản phẩm, "CLB có chỗ cho bạn", thông tin thực tế, thử thách 5 phút (tĩnh trước), AI Quiz và AI Detective bản đầu (mức 0, nội dung nạp bằng file) | Chỉ nội dung và giao diện, không đổi schema. Điểm lưu ở trình duyệt, chưa gắn tài khoản |
| A2 | AI Learning Paths bản đọc (liệt kê bài, chưa theo dõi tiến độ) | Như A |
| B | Đơn xin tham gia, duyệt đơn, loại người dùng (học sinh hoặc giáo viên), thành viên | Cần thiết kế bảo mật (xem `.kiro/delivery/2026-12-08-ai-club/plan.md`) |
| C | AI Art Challenge, Prompt Battle (mức 1), điểm khám phá chung, huy hiệu, theo dõi tiến độ Learning Paths | Cần giai đoạn B, thiết kế bảo mật cho nội dung học sinh nộp |
| C2 | Creative Products, Digital Exhibition, bảng ý tưởng, trang cá nhân, buổi demo | Sau khi có thành viên đầu tiên |
| D | Góc giáo viên, vai trò cố vấn | Song song với C |
| E | Công cụ AI trên web | Quyết định riêng |

Giai đoạn A có thể làm trước và không làm ảnh hưởng chiến dịch hiện tại vì chỉ thêm trang mới, không đổi dữ liệu.

## 10. Cần bạn cung cấp (thông tin thật, tôi không tự bịa)
1. CLB đang sinh hoạt khi nào, ở đâu, bao lâu mỗi tuần?
2. Hiện có bao nhiêu thành viên, và thầy cô nào cố vấn?
3. Các sản phẩm đã làm ngoài Noel và 20/11?
4. Có câu chuyện thành viên nào có thể kể (đã được đồng ý)?
5. Chứng nhận hoặc ghi nhận nào CLB có thể trao thật?
6. Công cụ AI nào các bạn đang dùng, có tốn phí không?
7. Mục tiêu năm nay: bao nhiêu thành viên mới?
