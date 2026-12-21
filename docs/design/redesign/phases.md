# Phase split for the redesign (revised, 2026-12-21)

Source of phases: `docs/ai-club-business-plan.md` §15. Routes: `routes.md`. Pages: `pages.md`. Wireframes: `wireframes-v2.html`. Reviews: `po-review.md`, `po-review-phases.md`. Accountability: `tracking-accountability.md`.

Phases are 0 to 6, in order. Phase 1 is the MVP (business plan §13). Phases 2 to 4 follow the business plan. Phase 5 (new) holds the operations and safety work that must be done before real student data is kept at scale. Phase 6 (new) holds the optional items. Every phase from 1 on changes D1.

## Migration rule (decided 2026-12-21: keep current)

Keep the current approach: `worker/schema.ts` holds `CREATE TABLE IF NOT EXISTS` for new tables, and the `UPGRADES` list (run by `ensureSchema`) for changes to existing tables. No numbered SQL files and no separate runner.

- Each change is one entry in `SCHEMA` or `UPGRADES`. The `0002`–`0016` labels below are only names for change sets.
- Every entry is idempotent and has a test in `worker/schema.test.ts`: on a fresh in-memory DB, and on a DB already at the previous version.
- Before a production change: D1 export as backup.

## Data we already hold (from register and profile, user-provided)

| Field | Where | Required | Used by |
|---|---|---|---|
| username | `/register` | yes | login only; never shown publicly |
| password | `/register` | yes | login only |
| nickname (biệt danh) | `/register`, profile (`PUT /api/me`) | yes | public display (gifts, cards, quiz board, gallery) |
| class (lớp) | `/register`, profile | no | shown only if the user filled it; never on public pages |
| email | Google sign-in only (`user_identity.email`) | no | account recovery only |

Rules for every phase:
- No personal field is asked twice. Forms prefill nickname and class from the profile; the user may edit them in the form.
- Public pages show nickname only.
- A new field (for example, contact for an application) is stored only in the table for that purpose (`application`), with its retention period in the migration comment. It is not copied into `app_user`.
- Gallery and entries (Phase 3) use the nickname the user chose, not a legal name.

## Phase 0: Chuẩn bị (no product code, no D1 change)

Checklist with owners and status: `phase0-checklist.md`.

- Collect real club facts (business plan §17).
- Decide: the temporary join channel (G2), minors' display rule, brand name, first-release scope (`po-review.md` §5).
- Content owner and volume (G3): who writes and reviews quiz items and path steps, and how many (suggested: 4 weeks of quiz, 3 paths). A club mentor reviews each quiz item before publish.
- Measurement (G1): choose the event counts (visit, quiz play, join click, application, trial attendance). Counts only, no personal data.
- Accountability (tracking §8): write the teacher verification steps (option B).
- Create staging D1; confirm the current `schema.ts` matches production as the baseline.

## Phase 1: Cửa chính (MVP: public site, activity model, quiz, measurement)

Goal: the site is live with first content, the join channel works, and the hypothesis is measured.

Migrations:
- `0002_p1_measure.sql`: `visit_event` (page, kind, day, count; no user id, no IP).
- `0003_p1_activity.sql`: `activity` (series: id, slug unique, kind, name, tagline, cadence, status, created_at), `activity_occurrence` (id, activity_id, period_key, opens_at, closes_at, status draft|published), `activity_moderator` (admin scope from day one).
- `0004_p1_quiz.sql`: `quiz_item` (occurrence_id, position, kind mcq|true_false|detective, prompt, options_json, explanation) and `quiz_answer` (item_id, correct_option; never returned by public reads). Also seed `campaign` rows (`20-11`, `noel-2026`) into `activity`; keep `campaign` until Phase 5.

Routes and pages per phase: `routes.md` (§2 and §3) and `pages.md` (Phase column). Not repeated here.

Admin in Phase 1: A1 (list), A2 (create series, rare), A3 (series detail with occurrences), A4 (quiz editor, form not JSON), A6 (gifts, existing), and a read-only count page for `visit_event`.

## Phase 2: Danh tính, thành viên, điểm (accounts, applications, scores)

Business plan §15 Phase 2. Starts only after the gate (below).

Migrations:
- `0005_p2_application.sql`: `application` (name, contact, reason, status, created_at, activity_id nullable). Minimal fields; retention rule in the migration comment.
- `0006_p2_score.sql`: `attempt` (occurrence_id, user_id nullable, score, submitted_at), `badge` (code, user_id, awarded_at).
- `0007_p2_teacher_verify.sql`: `verified_by_teacher_id`, `verified_at` on the student account (tracking §8, option B).

| Route | Page |
|---|---|
| `/activities`, `/activities/:kind` | Index and per-kind list |
| `/:slug/at/:period` | Occurrence archive |
| `/:slug/play` | Score on the server (`attempt`) |
| `/join` | Application form; nickname and class prefilled from profile |
| `/admin/activities/*` (A1 to A5 full), `/admin/system/audit` (A17) | Series, occurrences, moderators, audit |

## Phase 3: Sáng tạo và triển lãm (submissions, uploads, reports)

Business plan §15 Phase 3. Blocked until the upload policy, school approval and minors' data rule are in writing (`po-review.md` R1).

Migrations:
- `0008_p3_submission.sql`: `submission` (occurrence_id, user_id, nickname, kind, image_ref, prompt, tool_name, status, created_at), `submission_heart`, `submission_report`, `mentor_note`.
- `0009_p3_exhibition.sql`: `exhibition_item` (occurrence_id, submission_id, position).
- Image storage: **D1 base64 first** (decided 2026-12-21). Keep images small (resize on upload, size cap in the API); move to R2 later if D1 size or row limits bind. The switch is a later migration, not a Phase 3 blocker.

| Route | Page |
|---|---|
| `/:slug/gallery` | Submissions |
| `/:slug/entry/:entryId` | One submission |
| `/:slug/exhibition` | Curated exhibition |
| `/admin/cards`, `/admin/cards/templates` (A8, A9) | Moved from tabs |

## Phase 4: Học và làm ra (progress, battles, products)

Business plan §15 Phase 4.

Migrations:
- `0010_p4_progress.sql`: `path_progress` (user_id, activity_id, step_id, evidence_ref, done_at).
- `0011_p4_battle.sql`: `battle_round`, `battle_entry`, `battle_vote` (anonymous; a one-way hash for duplicate checks only).
- `0012_p4_product.sql`: `product` (activity_id, title, cover_ref, story, links_json), `mentor_comment`.

| Route | Page |
|---|---|
| `/:slug/path` (progress saved on server) | Progress |
| `/:slug/gallery` for battle rounds | Rounds and voting |
| `/:slug/gallery` for products | Product page |
| `/teachers` extended | Teacher corner |

## Phase 5: Vận hành và an toàn (operations, retention, safety) — new

Why its own phase: once Phase 2 and 3 hold real student data, the club must be able to delete it, prove who did what, and drop the old model. This phase does not add a user-facing feature.

Migrations:
- `0013_p5_drop_campaign.sql`: after all routes use `activity` and the data is verified, drop `campaign` and its active-only index. Backup first.
- `0014_p5_retention.sql`: `retain_until` on `application`, `submission_report` and `admin_audit`; a scheduled job deletes or anonymises past that date (nickname replaced, `app_user.id` kept).

Admin and operations:
- Right to ask: an admin action to show what is held for one account and to delete it (not self-service).
- Moderator scope: fix the gifts list (LIMIT 200 applied before scoping) before any moderator uses A7 at scale.
- Accountability log (tracking §6 rule codes, decided later): `moderation_event` only after the codes and retention are confirmed.
- Ban notice flow: only after the school decides (tracking §8, item 5).

| Route | Page |
|---|---|
| `/admin/gifts/:slug` (A7) | Scoped moderation, fixed |
| `/admin/system/audit` (A17) | Audit view with retention |
| `/admin/accounts/:id` | Show and delete held data for one account (new, admin only) |

## Phase 6: Tùy chọn (AI, certificates, content editor)

Business plan §15 Phase 5. Needs its own budget and plan.

Migrations:
- `0015_p6_ai_quota.sql`: `ai_usage` (user_id, day, count).
- `0016_p6_certificate.sql`: `certificate` (user_id, activity_id, issued_at, code).
- Content editor: reuse `site_content`; no new table unless needed.

| Route | Page |
|---|---|
| `/:slug/play` with AI hint (quota) | AI feature on the web, limited |
| `/certificate/:code` | Certificate view and PDF |
| `/admin/content/*` | Content editor (form per kind) |

## Mapping summary

| Phase | Migrations | Adds (details in `pages.md`) |
|---|---|---|
| 0 | none (baseline check of `schema.ts`) | none |
| 1 | `0002` to `0004` | public pages, play, path, admin A1 to A4, A6, count page |
| 2 | `0005` to `0007` | activities index, archive, scored play, join form, admin A5, A17 |
| 3 | `0008` to `0009` | gallery, entry, exhibition, admin A8, A9 |
| 4 | `0010` to `0012` | progress, battle, product, teacher corner |
| 5 | `0013` to `0014` | drop `campaign`, retention, right-to-ask, A7 fixed |
| 6 | `0015` to `0016` | AI quota, certificate, content editor (A14 form) |

## Gates

- **Gate to Phase 2 (G5):** at least 2 weeks of Phase 1 in use; measured counts for every funnel step (business plan §14); trial attendances and applications reach the numbers the product owner sets in Phase 0; school approval for storing student contact data (business plan §11) in writing.
- **Gate to Phase 3:** Phase 2 in use; upload policy decided; minors' data rule approved. (Image storage: D1, decided.)
- **Gate to Phase 5:** the retention rule and right-to-ask wording approved by the school. Must be done before Phase 3 keeps real student images for more than a test period.
- **Gate to Phase 6:** budget and token decision; a separate plan.

## Decisions still open

1. **Quiz answers:** checked by a Worker endpoint; the browser never gets `correct_option`. Confirmed for Phase 1.
2. **Image storage:** decided as D1 base64 first (Phase 3). R2 only if D1 limits bind; a later migration.
3. **Retention periods** (tracking §8, item 3): needed before Phase 5 migration `0014`.
4. **Retiring `campaign`:** Phase 5, after data is copied. Confirm.

## Next step

After approval: confirm the baseline in `schema.ts` (Phase 0), then add the Phase 1 entries to `SCHEMA` and `UPGRADES` with tests.
