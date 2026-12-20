# Thiết kế sản phẩm: MVP cổng CLB AI

Trạng thái: bản nháp trên nhánh `feat/ai-club-direction`. Chưa có mã nguồn.
Phạm vi: **MVP = Phase 0 + Phase 1** trong `docs/ai-club-business-plan.md` (mục 13 và 15) và `.kiro/delivery/2026-12-08-ai-club/epic.md`.
Wireframe: [`wireframes.html`](./wireframes.html) (mở bằng trình duyệt, 12 màn hình, điện thoại 360 px là chính).
Yêu cầu cha: `.kiro/delivery/2026-12-08-ai-club/requirements.md` (FR, NFR, AC). Tài liệu này chi tiết hóa phần thuộc MVP; số FR cha ghi trong ngoặc.

## 1. Mục tiêu và phạm vi MVP

**Giả thuyết cần kiểm chứng:** nếu học sinh thử được AI trong vài phút, không cần đăng ký, và có một buổi thử ngoài đời, thì một phần đủ lớn sẽ xin vào CLB và ở lại.

**Điều MVP phải làm được**
1. Một người lạ mở trang trên điện thoại, hiểu CLB làm gì trong 5 giây, và chơi xong một thử thách trong dưới 3 phút.
2. Từ mọi trang, có đường rõ ràng tới **buổi thử** và tới **xin tham gia**.
3. Giáo viên tìm được quy tắc an toàn và cách tham gia trong tối đa 2 lần chạm.
4. CLB đưa nội dung mới lên bằng cách sửa tệp trong repo, có kiểm tra tự động, không cần đổi mã.

**Trong phạm vi**: 9 trang mới (mục 2), thử thách luyện tập (Quiz, Detective), lộ trình bản đọc, trang sản phẩm tĩnh, trang giáo viên, trang "Xin tham gia" dẫn sang kênh tạm, quy tắc an toàn, nội dung 4 tuần.

**Ngoài phạm vi (đã nằm ở phase sau)**: tài khoản mới, điểm và huy hiệu, nộp bài, thử thách xếp hạng, Art Challenge, Prompt Battle, Creative Products trên web, triển lãm số có nộp bài, bộ đếm của website, AI chạy trên web, mọi thay đổi `/api/*` và schema.

**Ràng buộc kỹ thuật cho MVP** (từ `docs/tech.md`, kiểm 2026-12-08): gói Free chỉ cho 100.000 request Worker mỗi ngày. Vì vậy mọi trang MVP là tệp tĩnh, **không gọi `/api/*`**, nội dung nằm trong `dist/`.

## 2. Sơ đồ trang (sitemap)

```mermaid
flowchart TD
  H["/ Trang chủ"]
  H --> W["/this-week Tuần này"]
  W --> C["/challenge/:id Chơi thử thách (câu hỏi, kết quả)"]
  H --> S["/products Sản phẩm của CLB"]
  S --> N20["/20-11 Thiệp 20/11 (đã có)"]
  H --> L["/paths Lộ trình học"]
  L --> L2["/paths/:id Chi tiết lộ trình"]
  H --> K["/club Về CLB: vai trò, lịch, FAQ, an toàn"]
  K --> J["/join Xin tham gia (kênh tạm)"]
  K --> A["/about Giới thiệu, thành viên (đã có)"]
  H --> T["/teachers Dành cho giáo viên"]
  T --> J
  C -. "CTA cuối kết quả" .-> K
  C -. "CTA cuối kết quả" .-> J
  H -. "CTA hero" .-> C
  X["Hiện có, giữ nguyên: /send-card, /t/:token, /admin, /dang-ky, /dang-nhap, /:slug"]
```

| Đường dẫn | Mục đích | Trạng thái | Dữ liệu | Gọi API |
|---|---|---|---|---|
| `/` | Trang chủ mới: lời hứa, thử ngay, sản phẩm, buổi thử | Thay trang chủ hiện tại | `src/content/club.json`, `public/challenges/index.json` | Không |
| `/this-week` | Danh sách thử thách đang mở và đã đóng | Mới | `public/challenges/index.json` | Không |
| `/challenge/:id` | Chơi một thử thách; kết quả nằm cùng trang | Mới | `public/challenges/<id>.json` | Không |
| `/products` | Sản phẩm CLB đã làm, kể ý tưởng và cách dùng AI | Mới | `src/content/products.json` | Không |
| `/paths`, `/paths/:id` | Lộ trình học bản đọc, tick tiến độ trên máy | Mới | `public/paths/<id>.json` | Không |
| `/club` | CLB làm gì, ai vào được, vai trò, lịch, FAQ, an toàn | Mới | `src/content/club.json` | Không |
| `/teachers` | Giá trị, cách tham gia, quy tắc an toàn cho giáo viên | Mới | `src/content/club.json` | Không |
| `/join` | Các bước xin tham gia, dẫn tới kênh tạm | Mới (phase 2 nâng lên đơn trên web) | `src/content/club.json` | Không |
| `/about` | Giới thiệu và thành viên | Đã có, giữ nguyên | `/api/about` hiện có | Có (hiện có) |
| `/send-card`, `/t/:token`, `/admin`, `/dang-ky`, `/dang-nhap`, `/:slug` | Chức năng hiện có | Giữ nguyên | như cũ | như cũ |

**Điều hướng**
- Thanh trên cùng (điện thoại): logo, nút "Menu". Menu mở danh sách: Tuần này, Sản phẩm, Lộ trình, Về CLB, Dành cho giáo viên.
- Chân trang: Quy tắc an toàn (neo trong `/club`), Giáo viên, Xin tham gia, Giới thiệu (`/about`).
- Mục "Gửi thiệp" hiện có bị bỏ khỏi thanh trên; trang `/send-card` vẫn chạy và được liên kết từ `/products`.
- Đường dẫn mới phải thêm vào `RESERVED_SLUGS` (`shared/campaign.ts`): `this-week`, `challenge`, `products`, `paths`, `club`, `teachers`, `join`.

### 2.1 Lịch chiến dịch theo tháng (nguồn: mục 6.1 của kế hoạch kinh doanh)

MVP chỉ cần biết chiến dịch nào là nội dung tĩnh, chiến dịch nào phải đợi Phase 3.

| Tháng | Chiến dịch | Slug | Hoạt động | Trạng thái ở MVP |
|---|---|---|---|---|
| 1 | Năm mới, mục tiêu mới | `new-year-goals` | AI Learning Paths | Tĩnh, làm được (bản đọc) |
| 2 | Xuân AI | `lunar-new-year-ai` | AI Art Challenge | Phase 3 (có tải ảnh) |
| 3 | Phụ nữ và AI | `women-in-ai` | Prompt Battle | Phase 3 |
| 4 | Quê hương hôm nay | `homeland-april` | AI Art Challenge | Phase 3 |
| 5 | Thiệp gửi mẹ | `mothers-day-cards` | Prompt Battle | Phase 3 |
| 6 | Ngày hè sáng tạo | `summer-creative-days` | Digital Exhibition | Phase 3 |
| 7 | Ôn hè cùng AI | `summer-ai-quiz` | AI Quiz | Tĩnh, làm được (cùng bộ Quiz của `/this-week`) |
| 8 | Kỹ năng AI cho hè | `summer-ai-skills` | AI Learning Paths | Tĩnh, làm được |
| 9 | Khai giảng dự án mới | `new-school-year-projects` | Creative Products | Phase 4 |
| 10 | Đèn lồng AI | `mid-autumn-lanterns` | AI Art Challenge | Phase 3 |
| 11 | Tri ân thầy cô (20/11) | `20-11` | Thiệp 20/11 | Đã có (`/20-11`, `/send-card`) |
| 12 | Cây thông ước nguyện (Noel) | `noel-2026` | Cây quà Noel | Đã có (`/:slug`) |

Chưa quyết định (cần chốt trước khi làm MVP):
- Chiến dịch theo tháng hiển thị ở đâu: thêm đường dẫn riêng `/monthly` (đề xuất), hay gắn vào `/this-week`? Nếu thêm đường dẫn, phải thêm `monthly` vào `RESERVED_SLUGS`.
- Đã chốt: khối chiến dịch trên trang chủ lấy từ `/api/campaigns/active`, theo MVP-FR-2a.

## 3. Luồng người dùng

### F1. Học sinh: từ biết đến tới xin tham gia
```mermaid
flowchart TD
  A["Thấy poster, nghe ở chào cờ, bạn gửi liên kết"] --> B["Mở / trên điện thoại"]
  B --> C{"Hiểu CLB làm gì sau 5 giây?"}
  C -->|Không| Z["Thoát"]
  C -->|Có| D["Bấm Thử ngay"]
  D --> E["Chơi thử thách đầu tiên (luồng F2)"]
  E --> F{"Hoàn thành?"}
  F -->|Không| Z
  F -->|Có| G["Màn kết quả với 3 lối: thử thách khác, Xem CLB, Đến buổi thử"]
  G --> H["Xem /club: vai trò, lịch, FAQ, an toàn"]
  H --> I{"Muốn đến buổi thử?"}
  I -->|Có| J["Dự buổi thử (ngoài đời)"]
  I -->|Chưa| K["Quay lại Tuần này hoặc Sản phẩm"]
  J --> L["Bấm Xin tham gia /join"]
  H --> L
  L --> M["Mở kênh tạm, điền đơn ngắn"]
  M --> N["CLB trả lời trong 3 ngày"]
  N --> O["Hội nhập 14 ngày (ngoài đời)"]
```

### F2. Chơi một thử thách luyện tập
```mermaid
flowchart TD
  S["Mở /challenge/:id"] --> L{"Tải tệp thử thách thành công?"}
  L -->|Không| ER["Hiện lỗi: Không tải được. Thử lại"]
  L -->|Có| Q["Hiện câu 1 ngay, không màn giới thiệu"]
  Q --> P["Người chơi chọn một đáp án"]
  P --> FB["Hiện đúng hoặc sai bằng chữ và biểu tượng, kèm lời giải"]
  FB --> NX{"Còn câu?"}
  NX -->|Có| Q
  NX -->|Không| R["Kết quả: số câu đúng, xem lại từng câu"]
  R --> C1["Thử thách khác"]
  R --> C2["Đến buổi thử"]
  R --> C3["Xem CLB làm gì"]
  R --> C4["Sao chép liên kết"]
```
Quy tắc: đã chọn thì không đổi được đáp án; không gọi mạng sau khi tệp đã tải; làm lại thì bắt đầu từ câu 1; kết quả chỉ ở trên máy.

### F3. Giáo viên
```mermaid
flowchart TD
  A["Nghe từ đồng nghiệp, thông báo của trường, học sinh"] --> B["Mở /teachers hoặc /club"]
  B --> C["Đọc quy tắc an toàn và ví dụ lớp học"]
  C --> D{"Muốn tham gia?"}
  D -->|Dự một buổi| E["Xem lịch, đến buổi thử hoặc workshop"]
  D -->|Đặt đề bài| F["Liên hệ qua kênh ghi trên trang"]
  D -->|Làm cố vấn| F
  E --> G["Gặp CLB, thống nhất vai trò"]
  F --> G
```
MVP chưa có tài khoản giáo viên. Việc đặt đề bài và nhận vai trò cố vấn diễn ra qua liên hệ trực tiếp.

### F4. Từ đời thực tới web và ngược lại
```mermaid
flowchart LR
  P["Poster có mã QR"] --> H["/ Trang chủ"]
  T["Buổi thử"] --> J["/join"]
  H --> T
  E["Triển lãm ở trường: bàn trưng bày có QR"] --> S["/products"]
```

### Các trạng thái đặc biệt
| Tình huống | Hành vi mong đợi |
|---|---|
| Không có thử thách đang mở | `/this-week` hiện "Tuần này chưa có thử thách mới" và danh sách "Đã đóng, vẫn chơi được" |
| Tệp thử thách lỗi hoặc không tải được | Thông báo lỗi bằng tiếng Việt và nút "Thử lại"; không để màn hình trống |
| Mất mạng giữa chừng | Thử thách đã tải tiếp tục chơi được; chỉ ảnh chưa tải thì hiện chữ thay thế |
| Đường dẫn sai (`/challenge/xyz`) | Trang "Không tìm thấy" có nút về `/this-week` |
| Chưa có lịch buổi thử | Trang hiện "Chưa có lịch. Liên hệ [kênh]" thay vì ngày trống |
| Người dùng tắt JavaScript | Hiện thông báo "Cần bật JavaScript để chơi" (trang là SPA) |

## 4. Wireframe

File: [`wireframes.html`](./wireframes.html). Mỗi màn hình có chú thích đánh số khớp với yêu cầu bên dưới.

| # | Màn hình | Yêu cầu chính |
|---|---|---|
| W1 | Trang chủ (điện thoại) | MVP-FR-2 |
| W2 | Trang chủ (máy tính) | MVP-FR-2 |
| W3 | Tuần này | MVP-FR-3 |
| W4 | Thử thách: câu hỏi Quiz sau khi trả lời | MVP-FR-4, MVP-FR-5 |
| W5 | Thử thách: một mục Detective sau khi trả lời | MVP-FR-4, MVP-FR-6 |
| W6 | Thử thách: kết quả | MVP-FR-7 |
| W7 | Về CLB | MVP-FR-8 |
| W8 | Sản phẩm của CLB | MVP-FR-9 |
| W9 | Chi tiết lộ trình | MVP-FR-10 |
| W10 | Dành cho giáo viên | MVP-FR-11 |
| W11 | Xin tham gia (kênh tạm) | MVP-FR-12 |
| W12 | Menu | MVP-FR-1 |

Nguyên tắc thiết kế: điện thoại trước (360 × 800); một việc chính mỗi màn hình; nút chính luôn cùng một chỗ; chữ tiếng Việt có dấu; đúng hoặc sai luôn có chữ và biểu tượng, không chỉ dùng màu; mọi ảnh có văn bản thay thế.

## 5. Yêu cầu MVP

Số cha: FR/NFR trong `requirements.md`. Ưu tiên: **M** = phải có để chạy MVP, **S** = nên có, làm nếu kịp.

### Chức năng
| ID | Yêu cầu | Ưu tiên | Cha |
|---|---|---|---|
| MVP-FR-1 | The system shall show on every page a header with the club name and a menu that lists Tuần này, Sản phẩm, Lộ trình, Về CLB and Dành cho giáo viên, and a footer with links to Quy tắc an toàn, Dành cho giáo viên, Xin tham gia and Giới thiệu. | M | FR-1, FR-4 |
| MVP-FR-2 | The home page shall show, in this order: the club promise in one sentence with the primary action "Thử ngay" and the secondary action "Xem CLB làm gì"; the three pillars Khám phá, Học, Làm ra; up to two current challenges; up to three club products; the next taster session; the roles open to people who do not code; a strip for teachers; and a short safety note. | M | FR-1 |
| MVP-FR-2a | The home page shall show, between the club promise and the pillars, a card for the active campaign when one exists: its name and tagline, with the action "Vào chiến dịch" linking to `/<slug>`. The card shall be hidden when no campaign is active or the request fails. The home page shall never render a campaign itself and shall never redirect to one. The card is the only `/api/*` call on the home page; this is an exception to the static rule, limited to this card (decision 3 in section 7). | M | FR-2 |
| MVP-FR-3 | The page `/this-week` shall list every challenge whose open window includes the current time under "Đang mở" with kind, title, estimated minutes and close time in Vietnam time, and list all other published challenges under "Đã đóng, vẫn chơi được". If none is open, the page shall show an explanatory empty state. | M | FR-2, FR-5 |
| MVP-FR-4 | When a visitor opens a challenge, the system shall show the first item immediately, without an intro screen, sign-in or consent prompt, and shall show progress as "n / N". | M | FR-5 |
| MVP-FR-5 | When a visitor answers a quiz item, the system shall lock the answer, show correct or incorrect with text and an icon, show the explanation, and offer "Tiếp" (or "Xem kết quả" on the last item). | M | FR-5, FR-7 |
| MVP-FR-6 | A detective item shall show an image with author-written alt text, ask "thật hay do AI tạo", and after the answer reveal the correct label, the list of clues, and the image source and licence. | M | FR-5, FR-7 |
| MVP-FR-7 | When the last item is answered, the system shall show the score, a per-item review the visitor can expand, and the actions "Thử thách khác", "Đến buổi thử", "Xem CLB làm gì" and "Sao chép liên kết", with a line saying the result is stored only on this device. | M | FR-5, FR-6 |
| MVP-FR-8 | The page `/club` shall show what the club does, who may join (including people who do not code), the roles, the weekly time commitment, the schedule of workshops and monthly open taster sessions, the mentors that agreed to be listed, five frequently asked questions, the AI safety rules, and the actions "Đến buổi thử" and "Xin tham gia". | M | FR-3, FR-45 |
| MVP-FR-9 | The page `/products` shall list the club's products, each with title, image, and a short story that says the idea, who made it, where AI was used and how long it took, plus a link to the product when it exists. | M | FR-1 |
| MVP-FR-10 | The page `/paths/:id` shall show the ordered steps with estimated minutes and external links; every external link shall show its destination domain and carry `rel="noopener noreferrer nofollow"`; when a step sends the user to an external AI tool, the page shall show the safety rules above the steps. A visitor may tick steps; the ticks are stored only on the device. | M | FR-37, FR-39, FR-45 |
| MVP-FR-11 | The page `/teachers` shall show the benefits for teachers, the ways to take part (attend a session, post a brief, act as mentor), the AI safety rules, example uses in class, and a contact channel. | M | FR-3, FR-45 |
| MVP-FR-12 | The page `/join` shall explain the steps (taster session, short form, reply within 3 days), show the next taster dates, state exactly which data the temporary form collects and who reads it, and link to the form. The site shall not collect or store any application data itself. | M | FR-16 (tạm) |
| MVP-FR-13 | Editable content (challenges, quiz and detective items, club, teachers, contact) shall be stored in D1 (`site_content`, key `resource:<key>`), edited by a full admin in the `/admin` tab "Nội dung trang", and read through `GET /api/resources/<key>`. Each value shall be validated on save with the same rules on server and client (`shared/resources.ts`); an invalid value shall be rejected and nothing stored. When no stored value exists, or a stored value fails validation, the public page shall use the bundled default (`src/content/club.json`, `public/challenges/index.json`). An image lacks alt text or a quiz answer index outside its options shall fail validation. | M | NFR-12, ADR-0004 |
| MVP-FR-14 | Each route shall set a distinct Vietnamese page title. | S | NFR-13 |
| MVP-FR-15 | The system shall keep every existing route and its behavior unchanged: `/about`, `/send-card`, `/t/:token`, `/admin`, `/dang-ky`, `/dang-nhap`, `/:slug` and the 20/11 pages. | M | FR-4 |
| MVP-FR-16 | The system shall remember which challenges the visitor finished and which path steps were ticked, in the browser's local storage only, and shall show a "Đã chơi" mark; if storage is unavailable the pages shall still work. | S | FR-6 |
| MVP-FR-17 | When the challenge loader receives a response that is not valid JSON of the expected shape (including the HTML page that the single-page-application fallback returns with status 200 for a missing file), it shall treat the challenge as not found and show the "Không tìm thấy" page. | M | FR-5 |
| MVP-FR-18 | The temporary application channel shall have a named data controller, a named list of people who may read the answers, a stated retention period after the decision, a consent basis appropriate for minors that the school has approved, and no third-party trackers; the page `/join` shall state all of these. | M | FR-16 |

### Nội dung tối thiểu trước khi công khai (MVP-NFR-9)
- 4 Quiz và 4 Detective, mỗi thử thách 5 đến 10 mục, có lời giải.
- 1 lộ trình ít nhất 6 bước.
- Ít nhất 3 sản phẩm của CLB, có kể chuyện và có sự đồng ý của người làm. (Thiệp 20/11 là một trong số đó.)
- 1 lịch buổi thử và 1 lịch workshop.
- Danh sách vai trò, thời gian mỗi tuần, 5 câu FAQ, quy tắc an toàn đã được thầy cô cố vấn xem.
- Thầy cô cố vấn chỉ được liệt kê khi đã đồng ý bằng văn bản hoặc tin nhắn.

### Hình thức thể hiện mục tiêu nội dung
Định dạng thử thách luyện tập (đáp án nằm trong tệp, vì không có điểm hay xếp hạng):
```json
{
  "id": "quiz-ai-hay-nguoi-01",
  "kind": "quiz",
  "title": "AI hay người viết?",
  "minutes": 3,
  "opens": "2027-01-04T00:00:00+07:00",
  "closes": "2027-01-10T23:59:59+07:00",
  "items": [
    { "id": "q1", "type": "single", "prompt": "…", "options": ["…", "…", "…"], "answer": 1, "explain": "…" },
    { "id": "q2", "type": "ai_or_human", "image": "/challenges/img/q2.webp", "alt": "…",
      "answer": "ai", "clues": ["…"], "source": "…", "licence": "…" }
  ]
}
```

### Phi chức năng
| ID | Yêu cầu | Cha |
|---|---|---|
| MVP-NFR-1 | The MVP pages shall make no request to a third-party domain, except links the visitor chooses to follow. Requests to `/api/*` are allowed only for the home campaign card (MVP-FR-2a), `/api/about`, and `/api/resources/<key>` (MVP-FR-13), and each shall fall back to the bundled default when it fails. | NFR-1, NFR-2 |
| MVP-NFR-2 | The MVP shall set no cookie, run no analytics script and store no personal data on a server. Local storage shall hold only challenge completion and ticked steps. | NFR-11 |
| MVP-NFR-3 | The first item of a challenge shall be answerable within 3 seconds on a mid-range Android phone over 4G, measured on a real device. Each image shall be at most 150 KB. | NFR-5 |
| MVP-NFR-4 | Every page shall work at 360 px width and up, with touch targets of at least 44 px, keyboard-only operation, visible focus, WCAG AA text contrast, and no meaning carried by colour alone. | NFR-6 |
| MVP-NFR-5 | Motion shall respect `prefers-reduced-motion`. | NFR-6 |
| MVP-NFR-6 | All user-facing text shall be Vietnamese with diacritics. | NFR-13 |
| MVP-NFR-7 | The pages shall work on current Chrome and Edge for desktop and Android, and Safari on iOS. | NFR-5 |
| MVP-NFR-8 | The change shall not alter any table, column or `/api/*` route, and the existing test suite shall still pass. | NFR-8 |
| MVP-NFR-9 | Public launch shall not happen before the minimum content above is ready and reviewed. | NFR-9 |
| MVP-NFR-10 | Public launch shall not happen before the school has approved the temporary application channel (MVP-FR-18) and the open questions on data policy and teacher verification are answered. | NFR-11 |

## 6. Tiêu chí chấp nhận

Cách kiểm: **A** = tự động (vitest), **T** = thủ công trên thiết bị thật hoặc DevTools, **U** = thử nghiệm với người dùng thật.

| ID | Cho trước, khi, thì | Kiểm | Yêu cầu |
|---|---|---|---|
| MVP-AC-1 | Cho một khách chưa đăng nhập trên điện thoại 360 px, khi mở `/`, thì thấy lời hứa, nút "Thử ngay" và nút "Xem CLB làm gì" mà không cần cuộn. | T | MVP-FR-2 |
| MVP-AC-2 | Cho trang chủ, khi quan sát, thì các phần xuất hiện đúng thứ tự trong MVP-FR-2 và có đúng một thẻ `h1`. | A | MVP-FR-2 |
| MVP-AC-3 | Cho 5 học sinh ngoài CLB xem trang chủ trong 5 giây, khi hỏi "CLB này làm gì?", thì ít nhất 4 em nêu được đại ý "thử, học hoặc làm ra gì đó với AI". | U | MVP-FR-2 |
| MVP-AC-4 | Cho trang chủ, khi bấm "Thử ngay", thì tới thử thách đang mở đầu tiên và thấy câu 1 ngay, không qua màn hình trung gian, không đăng nhập. | T | MVP-FR-4 |
| MVP-AC-5 | Cho thời điểm hiện tại nằm trong cửa sổ mở của hai thử thách, khi mở `/this-week`, thì hai thử thách nằm trong "Đang mở" kèm loại, tên, số phút và giờ đóng theo giờ Việt Nam; thử thách quá hạn nằm trong "Đã đóng, vẫn chơi được". | A | MVP-FR-3 |
| MVP-AC-6 | Cho không có thử thách đang mở, khi mở `/this-week`, thì thấy trạng thái trống có giải thích và danh sách thử thách đã đóng; trang không để trống. | A | MVP-FR-3 |
| MVP-AC-7 | Cho một câu Quiz, khi chọn một đáp án, thì đáp án bị khóa, hiện đúng hoặc sai bằng chữ và biểu tượng, hiện lời giải, và không đổi được lựa chọn. | A | MVP-FR-5 |
| MVP-AC-8 | Cho một mục Detective, khi trả lời, thì hiện nhãn đúng, danh sách dấu hiệu, nguồn và giấy phép ảnh. | A | MVP-FR-6 |
| MVP-AC-9 | Cho người chơi trả lời hết mục cuối, khi hết thử thách, thì thấy điểm, phần xem lại có thể mở từng câu, bốn hành động trong MVP-FR-7 và dòng nói kết quả chỉ lưu trên máy. | A | MVP-FR-7 |
| MVP-AC-10 | Cho một thử thách đã tải xong, khi chơi hết, thì DevTools không ghi nhận request nào tới `/api/*` hoặc tên miền khác. | T | MVP-NFR-1 |
| MVP-AC-11 | Cho nội dung thử thách, khi chạy kiểm tra nội dung trong `npm test`, thì thất bại nếu thiếu `alt`, chỉ số `answer` ngoài phạm vi, ngày không có múi giờ, hoặc thiếu trường bắt buộc. | A | MVP-FR-13 |
| MVP-AC-12 | Cho 5 học sinh chưa biết trang, khi tự chơi một thử thách trên điện thoại, thì ít nhất 4 em hoàn thành trong dưới 3 phút mà không cần hướng dẫn. | U | MVP-FR-4 |
| MVP-AC-13 | Cho `/club`, khi mở, thì có đủ các khối trong MVP-FR-8 và khối quy tắc an toàn. | A | MVP-FR-8 |
| MVP-AC-14 | Cho một giáo viên chưa từng vào trang, khi tìm quy tắc an toàn từ trang chủ, thì tới được trong tối đa 2 lần chạm. Ít nhất 3 trên 3 giáo viên thử thành công. | U | MVP-FR-11 |
| MVP-AC-15 | Cho `/teachers`, khi mở, thì có đủ các khối trong MVP-FR-11. | A | MVP-FR-11 |
| MVP-AC-16 | Cho `/products`, khi mở, thì mỗi sản phẩm có tên, ảnh có alt, câu chuyện bốn ý (ý tưởng, ai làm, dùng AI ở đâu, mất bao lâu). | A | MVP-FR-9 |
| MVP-AC-17 | Cho một bước lộ trình có liên kết ngoài, khi hiển thị, thì thấy tên miền đích và thẻ có `rel="noopener noreferrer nofollow"`. | A | MVP-FR-10 |
| MVP-AC-18 | Cho một lộ trình có bước dẫn tới công cụ AI ngoài, khi mở, thì khối quy tắc an toàn xuất hiện phía trên danh sách bước. | A | MVP-FR-10 |
| MVP-AC-19 | Cho `/join`, khi mở, thì có các bước, ngày buổi thử kế tiếp, câu nói rõ biểu mẫu thu thập dữ liệu gì và ai đọc, và không có ô nhập dữ liệu nào do website xử lý. | A | MVP-FR-12 |
| MVP-AC-20 | Cho không có lịch buổi thử trong nội dung, khi mở `/club` hoặc `/join`, thì hiện dòng "Chưa có lịch" kèm cách liên hệ, không hiện ngày trống. | A | MVP-FR-8, MVP-FR-12 |
| MVP-AC-21 | Cho mọi đường dẫn mới, khi kiểm `RESERVED_SLUGS` và bảng route, thì `/this-week`, `/challenge`, `/products`, `/paths`, `/club`, `/teachers`, `/join` không bị `/:slug` nuốt. | A | MVP-FR-1 |
| MVP-AC-22 | Cho bộ kiểm thử hiện có, khi chạy sau khi làm MVP, thì toàn bộ test hiện có vẫn đạt và các route trong MVP-FR-15 trả về như trước. | A | MVP-FR-15, MVP-NFR-8 |
| MVP-AC-23 | Cho khách đã hoàn thành một thử thách, khi quay lại `/this-week` trên cùng thiết bị, thì thấy dấu "Đã chơi"; khi tắt lưu trữ cục bộ, thì trang vẫn dùng được và không có dấu. | A | MVP-FR-16 |
| MVP-AC-24 | Cho mỗi route, khi mở, thì tiêu đề trang khác nhau và bằng tiếng Việt. | A | MVP-FR-14 |
| MVP-AC-25 | Cho trang trên điện thoại Android tầm trung qua 4G, khi mở thử thách, thì câu hỏi đầu tiên trả lời được trong 3 giây; mỗi ảnh không quá 150 KB. | T | MVP-NFR-3 |
| MVP-AC-26 | Cho mọi trang MVP, khi kiểm bằng bàn phím và trình đọc màn hình, thì mọi hành động tới được, thứ tự focus hợp lý, ảnh có alt, độ tương phản đạt WCAG AA, mục tiêu chạm ≥ 44 px, đúng/sai không chỉ dựa vào màu. | T | MVP-NFR-4 |
| MVP-AC-27 | Cho thiết bị bật giảm chuyển động, khi xem phản hồi đúng/sai, thì không có hoạt ảnh mạnh. | T | MVP-NFR-5 |
| MVP-AC-28 | Cho trình duyệt, khi mở các trang MVP, thì không có cookie nào được đặt và không có script phân tích. | T | MVP-NFR-2 |
| MVP-AC-29 | Cho bản dựng sản phẩm, khi chạy `npm run build`, thì thành công và không thay đổi bảng, cột hoặc route `/api/*` nào. | A | MVP-NFR-8 |
| MVP-AC-33 | Cho trang chủ khi có chiến dịch active, thì thẻ chiến dịch hiện giữa lời hứa và ba trụ cột, nút "Vào chiến dịch" trỏ tới `/<slug>`, và trang không chuyển hướng. Khi không có chiến dịch hoặc gọi API lỗi, thì thẻ ẩn và trang vẫn đầy đủ. | M | MVP-FR-2a |
| MVP-AC-30 | Cho ngày dự kiến công khai, khi kiểm nội dung tối thiểu, thì đủ 4 Quiz, 4 Detective, 1 lộ trình, 3 sản phẩm, lịch buổi thử và FAQ đã được thầy cô cố vấn xem. | T | MVP-NFR-9 |
| MVP-AC-31 | Cho kênh nộp đơn tạm, khi người dùng bấm "Xin tham gia", thì tới đúng biểu mẫu do CLB quản lý, và trang `/join` đã ghi rõ biểu mẫu chỉ hỏi họ tên, lớp, cách liên hệ, lý do quan tâm. | T | MVP-FR-12 |
| MVP-AC-32 | Cho đường dẫn `/challenge/khong-ton-tai` và một tệp JSON không có thật, khi tải, thì hiện trang "Không tìm thấy" có nút về `/this-week`, không hiện màn hình trống hay lỗi trình duyệt. | A | MVP-FR-17 |
| MVP-AC-33 | Cho DB production trước khi deploy, khi chạy kiểm tra slug, thì không có campaign nào dùng slug trùng `this-week`, `challenge`, `products`, `paths`, `club`, `teachers`, `join`. | T | MVP-FR-1 |
| MVP-AC-34 | Cho tệp nội dung có chuỗi chứa `<script>` hoặc thẻ HTML ở tiêu đề, câu hỏi, lời giải, mô tả sản phẩm hay FAQ, khi hiển thị, thì hiện nguyên văn như chữ và không có gì chạy. | A | MVP-FR-13 |
| MVP-AC-35 | Cho `/join`, khi mở, thì nêu rõ người chịu trách nhiệm dữ liệu, ai được đọc, thời hạn lưu sau quyết định, căn cứ đồng ý, và biểu mẫu không có công cụ theo dõi bên thứ ba. | T | MVP-FR-18 |
| MVP-AC-37 | Cho một khóa tài nguyên, khi admin đầy đủ lưu giá trị sai cấu trúc hoặc chứa `javascript:` trong liên kết, thì server trả 400, không ghi D1, và trang công khai vẫn hiện nội dung cũ hoặc mặc định. | T | MVP-FR-13 |
| MVP-AC-38 | Cho moderator, khi mở `/admin` hoặc gọi `PUT /api/admin/resources/<key>`, thì không thấy tab "Nội dung trang" và nhận 403 khi ghi. | T | MVP-FR-13, ADR-0003 |
| MVP-AC-36 | Cho ngày dự kiến công khai, khi kiểm cổng khởi chạy, thì có văn bản hoặc tin nhắn xác nhận của nhà trường về kênh nộp đơn tạm. | T | MVP-NFR-10 |

### Tiêu chí chuyển tiếp sang Phase 2 (cổng quyết định, từ `docs/ai-club-business-plan.md` mục 13)
Bắt đầu Phase 2 chỉ khi: (a) đã đo ít nhất 2 tuần và có số liệu thủ công cho các bước 4 đến 7 của phễu (số liệu bước 2 và 3 từ website chỉ có sau Phase 2 nên không là điều kiện); (b) đã có người dự buổi thử và có đơn xin tham gia thật; (c) có đủ người dẫn workshop và người duyệt đơn.

## 7. Quyết định cần chốt trước khi làm

| # | Quyết định | Lựa chọn | Đề xuất |
|---|---|---|---|
| 1 | Trang chủ `/` hiện tải chiến dịch đang chạy qua `/api/campaigns/active` | Thay hẳn bằng trang tĩnh mới, hoặc giữ ở đường dẫn khác | Đã chốt (MVP-FR-2a): trang chủ là trang giới thiệu theo MVP-FR-2, có một thẻ chiến dịch đang diễn ra lấy từ `/api/campaigns/active`. Trang không render chiến dịch và không chuyển hướng. Chiến dịch vẫn truy cập qua `/:slug` |
| 2 | Kênh nộp đơn tạm | Biểu mẫu CLB đang dùng, hoặc điền tại buổi thử | Cần CLB chọn; kiểm quy định dữ liệu học sinh của nhà trường |
| 3 | Đo lường ở MVP | Số liệu có sẵn của Cloudflare (chưa kiểm), hoặc đếm thủ công | Đo thủ công + hỏi "bạn biết CLB từ đâu" ở buổi thử; xác nhận Cloudflare trước khi dựa vào |
| 4 | Ảnh trong Detective | Do CLB tự tạo, hoặc ảnh có giấy phép | Tự tạo hoặc giấy phép rõ ràng; mỗi ảnh ghi nguồn |
| 5 | Có sản phẩm nào để trưng bày ngoài 20/11 | Cần ít nhất 3 | CLB cung cấp (mục 17 của kế hoạch kinh doanh) |
| 6 | Tên và nhận diện CLB | Giữ tên "Chạm yêu thương" của trang hay dùng tên CLB AI | Chưa quyết; wireframe dùng "CLB AI" làm chỗ giữ chỗ |
