# Route redesign (draft for review, 2026-12-21)

Scope: routes only. No code changed. Wireframes and components come after this is approved.

## 1. Nine activity types

| # | Kind (`type`) | Activity | Mechanic | Public output |
|---|---|---|---|---|
| 1 | `quiz` | AI Quiz | Short questions, answer and explanation | Play + result |
| 2 | `detective` | AI Detective | Judge real vs AI-made item, find clues | Play + case reveal |
| 3 | `art` | AI Art Challenge | Weekly theme, submit image + prompt, hearts | Gallery |
| 4 | `battle` | Prompt Battle | Same brief, submit prompt + result, anonymous vote | Rounds + results |
| 5 | `path` | AI Learning Paths | Ordered steps, external links, submit evidence | Steps + progress |
| 6 | `product` | Creative Products | Long-term group project, cover, notes from mentor | Product page |
| 7 | `exhibition` | Digital Exhibition | Curated picks from kinds 3, 4, 6 | Exhibition page |
| 8 | `gift_tree` | Noel tree (Cây Thông Điều Ước) | Hang gifts, hearts, reports, ranking | Tree scene |
| 9 | `teacher_cards` | Thank-you cards (Tri ân thầy cô, 20/11) | Pick template and teacher, write wish, admin approves | Teacher card wall |

Each activity is an **instance** (one row in `campaign`): slug, kind, name, tagline, cadence, status. Its content lives on **occurrences** (see §9). An instance has its own moderators.

Build order by phase (`phases.md`): kinds 1 (quiz) and 5 (path) and kinds 8, 9 (existing) in Phase 1; kind 2 (detective) in Phase 1 with quiz; kinds 3, 4, 6, 7 in Phases 3 and 4 (uploads and moderation).

## 2. Public routes

| Route | Page | Notes |
|---|---|---|
| `/` | Home | Landing; shows the active instance card (MVP-FR-2a) |
| `/about` | About club | Replaces `/club` (drop `/club` from the plan) |
| `/contact` | Contact | Built |
| `/teachers` | Teacher page | Built; links to `/contact` |
| `/join` | Join steps | Planned (MVP-FR-12) |
| `/this-week` | Open challenges now | Lists instances of kinds 1, 2, 3, 4 open now |
| `/activities` | Index of nine kinds | Each kind with its open and upcoming instances |
| `/activities/:kind` | Instances of one kind | e.g. `/activities/quiz` |
| `/:slug` | Instance home | Current occurrence, dispatched by kind (see §3) |
| `/:slug/at/:period` | One occurrence by key | Archive and share links (see §9) |
| `/:slug/play` | Play quiz or detective | kinds 1, 2 |
| `/:slug/path` | Path steps and progress | kind 5 |
| `/:slug/gallery` | Submissions list | kinds 3, 4, 6 |
| `/:slug/entry/:entryId` | One submission | kinds 3, 4, 6 |
| `/:slug/exhibition` | Curated exhibition | kind 7 |
| `/:slug/send` | Send a thank-you card | kind 9 only; not linked from home or about |
| `/:slug/g/:publicId` | Share link to one gift | kind 8 |
| `/t/:token` | Teacher QR landing | Kept (printed QR codes) |
| `/register`, `/login` | Account | Old `/dang-ky`, `/dang-nhap` stay as aliases |
| `*` | Not found | |

Entry points for teachers and students are menu links only; no page links into `/:slug/send` except the instance home of kind 9.

## 3. Instance home dispatch (`/:slug`)

| kind | Renders |
|---|---|
| `quiz`, `detective` | Intro with "Bắt đầu", links to `/:slug/play` |
| `art`, `battle`, `product` | Gallery (`/:slug/gallery`) and rules |
| `path` | Steps (`/:slug/path`) |
| `exhibition` | Exhibition (`/:slug/exhibition`) |
| `gift_tree` | Noel scene (the existing `NoelPage`) |
| `teacher_cards` | Intro with "Gửi thiệp" → `/:slug/send` |
| draft or unknown | 404 |

## 4. Legacy aliases (must keep working)

| Old | New |
|---|---|
| `/send-card`, `/gui-thiep` | `/20-11/send` (keep query `?t=`, `?thay=`) |
| `/ve-clb-ai` | `/about` |
| `/dang-ky`, `/dang-nhap` | `/register`, `/login` |
| `/gui-thiep` printed QR | same as above |

Planned but not built, so they are not aliases (no redirect needed): `/challenge/:id` (dropped), `/paths/:id` → `/:slug/path`, `/products` → `/activities/product`, `/monthly` → `/activities`.

## 5. Admin routes

Admin has four groups, and each group is a route, not a tab. Full admin sees all. Moderator (ADR 0003) sees only `/admin/gifts/:slug` for the instances they are assigned.

| Route | Page | Who |
|---|---|---|
| `/admin` | Redirect: admin → `/admin/activities`; moderator → `/admin/gifts` | Both |
| `/admin/activities` | Instance list (all kinds, filter by kind and status) | Admin |
| `/admin/activities/new` | Create a **series** (rare): kind → name → auto slug → cadence. Each run is added as an occurrence, not a new series | Admin |
| `/admin/activities/:slug` | Instance: Details · Resources · Moderators · Status | Admin |
| `/admin/activities/:slug/resources/:resourceKey` | Resource editor (quiz set, case, steps, templates) | Admin |
| `/admin/activities/:slug/moderators` | Assign and remove moderators for this instance | Admin |
| `/admin/gifts` | Gift moderation queue (all assigned instances) | Admin, moderator |
| `/admin/gifts/:slug` | Gift moderation for one instance | Admin, moderator (scoped) |
| `/admin/cards` | Teacher card review (kind 9) | Admin |
| `/admin/content` | Site content: club, teachers, contact, about | Admin |
| `/admin/content/:key` | One site resource (replaces the JSON tab) | Admin |
| `/admin/themes` | Tree theme (kind 8 assets) | Admin |
| `/admin/system` | Admins list, audit log | Admin |

Design rule: the resource editor for kind 1/2 is a form (question list, options, answer, explanation), not raw JSON. The JSON editor is removed from `/admin/content/:key`.

## 6. Auto slug (proposal)

- Generated from the name: strip Vietnamese accents, lowercase, spaces to `-`. `Xuân AI 2027` → `xuan-ai-2027`.
- Collisions and reserved words get `-2`, `-3`.
- Editable before first publish; locked after the instance is shown publicly (keeps printed links working).

## 7. Reserved slugs (new set)

Existing: `admin, api, t, send-card, gui-thiep, about, ve-clb-ai, assets, theme, g, this-week, challenge, products, paths, club, teachers, join, monthly, contact, register, login, dang-ky, dang-nhap`.

Add: `activities`, `introduce`, `login`, `register`. Remove `challenge`, `paths`, `products`, `monthly`, `club` only after nothing links to them.

## 8. Decisions (final, 2026-12-21)

1. Many series may run at once; the home card shows the most specific current occurrence (§9).
2. `/about` only; `/club` is retired.
3. Admin tabs are routes (§5). One slug per series, kept across years.
4. Teacher card send (kind 9) is reached only from its instance home.
5. Business plan §6 and §6.1 list the nine kinds and cadence.

## 9. Schedule (cadence) — draft

Every instance has a **cadence**. It decides how the instance repeats, and so which occurrence is current.

| Cadence | Occurrence period | Example |
|---|---|---|
| `one_off` | the whole window, once | Hội thảo khai giảng |
| `daily` | one calendar day (Vietnam time) | Câu đố mỗi ngày trong tuần lễ Tết |
| `weekly` | Monday 00:00 to next Monday 00:00 (Vietnam time) | Quiz hằng tuần |
| `monthly` | calendar month | Hoạt động hằng tháng |
| `yearly` | the same month and day each year | 20-11, Noel |

**Series and occurrence.** The instance (`campaign` row) is the **series**: slug, kind, name, tagline, cadence, first and last period it may run. An **occurrence** is one period of the series, with its own content (quiz set, case, steps, templates, gallery). Occurrence key: `2027-02-06` (daily), `2027-W06` (weekly), `2027-02` (monthly), `2027` (yearly), `once` (one_off).

**Why resources move to occurrences.** A weekly quiz needs a new question set each week, and 20-11 needs a new template set each year. So resources belong to the occurrence, not the series. The series keeps identity (slug, name, rules) only.

**Routes with schedule:**

| Route | Shows |
|---|---|
| `/:slug` | The current occurrence; if none is current, the next one, or "Chưa mở" |
| `/:slug/at/:period` | One occurrence by key (for archive and share links). Example `/quiz-tuan/at/2027-W06` |
| `/:slug/play`, `/:slug/path`, `/:slug/gallery`, `/:slug/exhibition`, `/:slug/send`, `/:slug/g/:publicId` | Act on the current occurrence; with `/at/:period` they act on that one |

`/at/` keeps the subpaths unambiguous: a period key never collides with `play`, `path`, etc.

**Rule changes:**
- "One active campaign" (current code: unique partial index on `active`) is replaced by: any number of series may run; the home page shows the one whose occurrence is current and most specific (`one_off` or `yearly` first, then `monthly`, `weekly`, `daily`). Ties: earliest close time.
- `/activities/:kind` lists the current and upcoming occurrences of each series of that kind.
- Time windows are stored as ISO with offset and checked in Vietnam time (existing convention, UTC+7).

**Series vs occurrence rule (decided 2026-12-21):** admin creates a new series only when kind, audience, rules or moderators differ. Repeating the same activity adds occurrences to the existing series; the slug never changes.

**Admin create form (`/admin/activities/new`):** kind → name → auto slug → cadence → first period → last period (optional) → open time and close time within each period (for example 19:00 to 21:00 each day). Then the admin creates occurrences: the form lists the generated periods with a "Thêm nội dung" button each. A period without content is shown as "Chưa có nội dung" in admin and hidden on the public site.

**Examples mapped to cadence:**
- 20-11 → `yearly`, anchored 20/11 (the template set can change each year).
- Noel 2026 → `yearly` with a one-year range (the current campaign is one occurrence).
- Ôn hè cùng AI → `weekly` over June–August.
- Xuân AI → `daily` for a fixed span, or `one_off`, depending on the content plan.
- Hoạt động hằng tháng → `monthly`. The business plan does not list campaigns; admin creates them in the platform.

**Decisions to confirm:**
Resolved: 1 Monday start. 2 Occurrences are generated automatically; admin fills content. 3 `yearly` series keep one slug across years; each year is an occurrence (`/20-11/at/2027`). No new slug per year, no redirect needed.

