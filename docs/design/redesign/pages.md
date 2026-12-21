# Page inventory (rewritten 2026-12-21)

Scope: every screen the site has today, and where it goes in the target route map (`routes.md`). Terms: **hoạt động** = an instance on the platform (one row in `campaign`, with a kind and a cadence). **Sinh hoạt** = a club activity run in person (business plan §7).

Status: **Built** = in code now. **Planned** = in `routes.md`, not built. **Moves** = built, but its route changes.
Phase: the phase in `phases.md` that builds or changes the page. **Keep** = exists, no phase change needed. **1 (kept)** = exists, no change.

## 1. Public pages

| # | Target route | Today | File | Purpose | Status | Phase |
|---|---|---|---|---|---|---|
| P1 | `/` | `/` | `pages/Home.tsx` | Landing: promise, active hoạt động card, pillars, roles, teacher strip, safety note | Built | 1 |
| P2 | `/about` | `/about`, alias `/ve-clb-ai` | `pages/About.tsx` | Club story, steps, members, who may join, schedule, FAQ, safety (`#safety`) | Built | 1 |
| P3 | `/contact` | `/contact` | `pages/Contact.tsx` | Contact channels (empty until club sets them) | Built | 1 |
| P4 | `/teachers` | `/teachers` | `pages/Teachers.tsx` | Benefits, ways to take part, class examples; links to `/contact` | Built | 1 |
| P5 | `/join` | none | — | Steps to join, next taster dates, how data is handled | Planned (MVP-FR-12) | 1 |
| P6 | `/this-week` | `/this-week` | `pages/ThisWeek.tsx` | Open and closed challenges (kinds quiz, detective) | Built (empty data) | 1 |
| P7 | `/activities` | none | — | Index of nine kinds, with current and upcoming hoạt động | Planned | 2 |
| P8 | `/activities/:kind` | none | — | Hoạt động of one kind | Planned | 2 |
| P9 | `/:slug` | `/:slug` | `pages/CampaignPage.tsx` | Hoạt động home; dispatches by kind (see §3) | Built for `teacher_cards`, `gift_tree` only | 1 |
| P10 | `/:slug/at/:period` | none | — | One occurrence (archive, share) | Planned | 2 |
| P11 | `/:slug/play` | none | — | Play quiz or detective | Planned | 1 |
| P12 | `/:slug/path` | none | — | Steps and progress (kind `path`) | Planned | 1 |
| P13 | `/:slug/gallery` | none | — | Submissions (kinds `art`, `battle`, `product`) | Planned | 3 |
| P14 | `/:slug/entry/:entryId` | none | — | One submission | Planned | 3 |
| P15 | `/:slug/exhibition` | none | — | Curated exhibition (kind `exhibition`) | Planned | 3 |
| P16 | `/:slug/send` | `/send-card`, `/gui-thiep` redirect to `/20-11/send` | `pages/SendPage.tsx` | Send a thank-you card (kind `teacher_cards`); not linked from site menus | Built, moved (under hoạt động) | 1 (kept) |
| P17 | `/:slug/g/:publicId` | same | `pages/CampaignPage.tsx` | Share link to one gift (kind `gift_tree`) | Built | 1 (kept) |
| P18 | `/t/:token` | same | `pages/QrPage.tsx` | Teacher QR landing for printed cards | Built | 1 (kept) |
| P19 | `/register` | `/dang-ky` alias | `pages/Register.tsx` | Create account | Built, moved | 1 (kept) |
| P20 | `/login` | `/dang-nhap` alias | `pages/Login.tsx` | Sign in, forced password change | Built, moved | 1 (kept) |
| P21 | `*` | same | inline | Not found | Built | 1 |
| P22 | `/introduce/noel-2026` | same | `public/introduce/noel-2026/index.html` | Static Facebook intro for Noel (not in menus, `noindex`) | Built (static) | 1 |

Retired after the redesign: `/products` and `/paths/:id` (use `/activities/product` and `/:slug/path`), `/challenge/:id` (use `/:slug/play`), `/club` (use `/about`), `/monthly` (use `/activities`).

## 2. Activity kinds and their pages

| Kind | Hoạt động | Home shows | Play or act | Result |
|---|---|---|---|---|
| `quiz` | AI Quiz | intro, "Bắt đầu" | `/:slug/play` | score, explanation |
| `detective` | AI Detective | intro, "Bắt đầu" | `/:slug/play` | case reveal |
| `path` | AI Learning Paths | steps | `/:slug/path` | progress, badge |
| `art` | AI Art Challenge | theme, rules | submit, `/:slug/gallery` | hearts, top |
| `battle` | Prompt Battle | brief, rounds | submit, `/:slug/gallery` | anonymous vote |
| `product` | Creative Products | project list | `/:slug/gallery` | product page |
| `exhibition` | Digital Exhibition | intro | `/:slug/exhibition` | curated picks |
| `gift_tree` | Cây Thông Điều Ước (Noel) | the tree (`NoelPage`) | hang gift, heart, report | ranking |
| `teacher_cards` | Tri ân thầy cô (20/11) | intro, "Gửi thiệp" | `/:slug/send` | teacher card wall |

## 3. Admin pages

Admin is organised by route, not tabs. Full admin sees all. Moderator (ADR 0003) sees only gift moderation for the hoạt động they hold.

| # | Target route | Today (tab) | File | Who | Status | Phase |
|---|---|---|---|---|---|---|
| A0 | `/admin` | `/admin` | `pages/Admin.tsx` | Redirect: admin → `/admin/activities`, moderator → `/admin/gifts` | Built, to change | 1 |
| A1 | `/admin/activities` | Hoạt động (`campaigns`) | `admin/CampaignsSection.tsx` | Admin: list, filter by kind and status | Built (as tab), to move | 1 |
| A2 | `/admin/activities/new` | inside A1 | `admin/CampaignsSection.tsx` | Admin: create a series (rare): kind → name → auto slug → cadence; runs are added as occurrences | Planned (create form exists, no cadence or auto slug yet) | 1 |
| A3 | `/admin/activities/:slug` | none | — | Admin: details, occurrences (past and upcoming, with add-content), moderators, status; slug fixed | Planned | 1 |
| A4 | `/admin/activities/:slug/resources/:key` | none | — | Admin: resource editor (form per kind; no raw JSON) | Planned | 1 |
| A5 | `/admin/activities/:slug/moderators` | inside A1 | `admin/AdminsSection.tsx` (moderators part) | Admin: assign and remove moderators | Built (as part of tab), to move | 1 (moderators), 2 (full) |
| A6 | `/admin/gifts` | Kiểm duyệt quà | `admin/GiftModerationSection.tsx` | Admin and moderator (scoped) | Built, to move | 1 |
| A7 | `/admin/gifts/:slug` | inside A6 | `admin/GiftModerationSection.tsx` | Admin and moderator, one hoạt động | Built (scoped by server), route planned | 5 |
| A8 | `/admin/cards` | Duyệt thiệp (`moderation`) | `admin/ModerationSection.tsx` | Admin: review teacher cards | Built, to move | 3 |
| A9 | `/admin/cards/templates` | Mẫu thiệp (`templates`) | `admin/TemplateSection.tsx` | Admin | Built, to move | 3 |
| A10 | `/admin/teachers` | Thầy cô (`teachers`) | `admin/TeachersSection.tsx` | Admin | Built, to move | Keep |
| A11 | `/admin/content/wishes` | Thư viện lời chúc (`wishes`) | `admin/WishLibrary.tsx` | Admin | Built, to move | Keep |
| A12 | `/admin/content/images` | Thư viện ảnh (`images`) | `admin/ImageLibrary.tsx` | Admin | Built, to move | Keep |
| A13 | `/admin/content/about` | Giới thiệu CLB (`about`) | `admin/AboutSection.tsx` | Admin | Built, to move | Keep |
| A14 | `/admin/content/site` | Nội dung trang (`resources`) | `admin/ResourcesSection.tsx` | Admin; JSON editor now, form planned | Built (JSON), to change | 6 |
| A15 | `/admin/themes` | Chủ đề cây thông (`theme`) | `admin/ThemeSection.tsx` | Admin (Noel assets) | Built, to move | Keep |
| A16 | `/admin/system/admins` | Quản trị viên (`admins`) | `admin/AdminsSection.tsx` | Admin | Built, to move | Keep |
| A17 | `/admin/system/audit` | none in UI | — | Admin: audit log (API exists: `/api/admin/audit`) | Planned | 2 |

Tabs in code today: 11 (`Section` in `Admin.tsx`). Target: routes in 4 groups (Hoạt động, Nội dung, Chủ đề, Hệ thống); phase per route as above.

## 4. Gift game screens (kind `gift_tree`, route P17 and P9)

| # | Screen | File |
|---|---|---|
| G1 | Tree scene (full screen, ← → to rotate) | `game/NoelPage.tsx`, `game/Scene.tsx` |
| G2 | Header: hoạt động name, sign-in or user menu | `game/NoelPage.tsx` |
| G3 | Action bar: Treo quà, Bảng xếp hạng, Tất cả quà | `game/NoelPage.tsx` |
| G4 | Hearts indicator | `game/NoelPage.tsx` |
| G5 | Create gift dialog | `game/CreateGift.tsx` |
| G6 | Gift sheet (one gift, heart, report) | `game/GiftSheet.tsx` |
| G7 | Leaderboard dialog | `game/Leaderboard.tsx` |
| G8 | All gifts dialog | `game/AllGifts.tsx` |
| G9 | My gifts and account panel | `game/MyGifts.tsx` |
| G10 | In-app browser guide | `game/InAppBrowserGuide.tsx` |
| G11 | Closed banner ("Hoạt động đã kết thúc") | `game/NoelPage.tsx` |

## 5. Shared pieces

| Piece | Where | Note |
|---|---|---|
| Header: nav and profile widget | `src/App.tsx`, `components/ProfileWidget.tsx` | Nav: Về CLB, Tuần này, Thầy cô, Liên hệ; widget: Đăng nhập / Đăng xuất |
| Dialog shell | `game/useDialog.ts`, `noel-dialog-*` | Used by G5–G9 |
| Site resource loader | `src/resources/useResource.ts` | Used by P1, P3, P4; falls back to bundled JSON |
| Auth change signal | `src/auth/authEvents.ts` | Login, register, logout dispatch `auth-changed` |
| Stylesheet | `src/styles.css` (2217 lines) | Single file; redesign target |

## 6. Notes for the redesign

- Two visual systems exist: the gift game (Noel) and the club pages. Decide one theme first.
- Every hoạt động kind reuses the same frame: hero (name, tagline, time window), then the kind-specific body. The frame is built once.
- Legacy routes keep working: `/send-card`, `/gui-thiep` (to `/20-11/send`), `/ve-clb-ai` (to `/about`), `/dang-ky`, `/dang-nhap`.
- Public links to `/:slug/send` appear only on the hoạt động home of kind `teacher_cards`.
