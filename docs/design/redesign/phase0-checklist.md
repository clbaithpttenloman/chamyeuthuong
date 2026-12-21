# Phase 0 checklist (Chuẩn bị)

Date: 2026-12-21. Source: `phases.md` (Phase 0), `po-review-phases.md` (G1–G3), `tracking-accountability.md` §8.
Rule: Phase 0 changes no product code and no D1 schema. It ends when every item below is `done` or has a named owner and date.

Status: **open** = not decided; **agent** = can be done in the repo; **club** = needs the club or school to answer.

| # | Item | Gap | Status | Owner | What is needed |
|---|---|---|---|---|---|
| 1 | Club facts (business plan §17, questions 1–14) | — | club | CLB | Answers to §17 (schedule, members, mentors, products, consent for photos, AI tools and cost, targets, contact channels) |
| 2 | Temporary join channel (form or in-person sign-up) | G2 | club | CLB | Pick one channel; say who reads applications and how often |
| 3 | Content owner and volume | G3 | club | CLB | Name the writer and reviewer for quiz and path content; confirm 4 weeks of quiz and 3 paths (or change the number) |
| 4 | Review step for quiz items | G3 | agent (proposal) | — | Proposal in this file (below): a mentor approves each item before publish. Club confirms the mentor |
| 5 | Measurement event list | G1 | agent (proposal) | — | Proposal in this file (below). Club confirms |
| 6 | Minors' display rule | R1 / §11 | club | Nhà trường | Can student names, nicknames and works be shown publicly? Is parental consent needed? |
| 7 | Brand name | §7 open item 6 | club | CLB | Keep "Chạm yêu thương" or use "CLB AI" |
| 8 | First-release scope | po-review §5 | agent (proposal) | — | Proposal below: Phase 1 scope as in `phases.md` Phase 1. Club confirms |
| 9 | Teacher verification steps (option B) | tracking §8 | agent (draft) | — | Draft below. School confirms |
| 10 | D1 strategy | phases Phase 0 | done (2026-12-21) | Owner | Keep the current D1 (`cham-yeu-thuong`). No new staging D1 for now. New tables are added with `CREATE TABLE IF NOT EXISTS` in `worker/schema.ts` |
| 11 | Baseline: code schema is the baseline | phases Phase 0 | done (2026-12-21) | — | Baseline = `worker/schema.ts` (`SCHEMA` + `UPGRADES`, 24 tables incl. `site_content`, `campaign`, `gift`, `admin_audit`). No Cloudflare access needed. Production is assumed to match it through `ensureSchema` |
| 12 | Lunar dates (Tết 2027, Trung thu 2027) | R5 | done (2026-12-21) | — | Verified across several Vietnamese calendar sources (see below). Re-check before scheduling |
| 13 | Data-retention period | tracking §8 item 3 | deferred | Nhà trường | Needed before Phase 5 (`0014`), not Phase 0 |

## Proposal 4: review of quiz items

- Every quiz item and path step is written by the content owner and approved by a club mentor before it is published.
- The mentor is recorded in the occurrence's notes (not in a new table in Phase 0).
- Items marked "chưa duyệt" stay hidden from the public.

## Proposal 5: measurement events (Phase 1, counts only)

Counts per day, no user id, no IP, no cookie (`visit_event`: page, kind, day, count).

| Event | Counted when | Funnel step |
|---|---|---|
| `home_view` | Home page loads | 1 Biết đến |
| `about_view` | About page loads | 3 Quan tâm |
| `quiz_start` | Quiz or detective starts | 2 Thử |
| `quiz_finish` | Quiz or detective finishes | 2 Thử |
| `cta_click` | "Đến buổi thử" or "Xin tham gia" is clicked | 3 Quan tâm |
| `join_channel_click` | Click on the Phase 0 channel from `/join` | 5 Xin tham gia |

Attendance and applications stay manual (sheet at the trial session), as in business plan §14.

## Proposal 8: first-release scope (Phase 1)

In: home, about, teachers, contact, `/join` with the chosen channel, `/this-week`, quiz and detective practice, reading path, the existing 20-11 and Noel pages, `visit_event` counts, admin for quiz content.
Out: accounts for students, applications on the web, scores and badges, gallery and uploads, AI on the web.

## Proposal 9: teacher verification (option B, draft)

Purpose: a teacher confirms once that a student account belongs to a real member, so the club can contact a responsible adult about a rule break. The club stores only the teacher's id and the time.

1. The student registers normally (username, password, nickname, optional class).
2. The student asks the teacher in person or through the school channel (teacher chooses).
3. The teacher checks the student against the school's own list. The club does not get a copy of the list.
4. An admin marks the account verified: `verified_by_teacher_id` and `verified_at` are stored (Phase 2, migration `0007`).
5. The teacher's id is stored; the student's name is not.
6. Verified status is shown only to admins. It is never shown on public pages.
7. A verified flag can be removed by an admin if the student leaves the club.

Open for the school: whether the verification step is required before a student can join an activity, or only before an application is accepted.

## Verified dates (item 12)

| Event | Lunar | Solar 2027 | Note |
|---|---|---|---|
| Ông Công Ông Táo | 23 tháng Chạp (Bính Ngọ) | Sat 30/01 | |
| 29 Tết, Giao thừa | 29 tháng Chạp | Fri 05/02 | Tháng Chạp 2026 has 29 days: no 30 Tết |
| Tết Nguyên Đán | mùng 1 tháng Giêng (Đinh Mùi) | Sat 06/02 | |
| Nghỉ Tết (Chính phủ, công chức) | — | 04/02 to 10/02 (7 days) | gov.cn notice; sources differ on the range, so check the notice before any Tết-week activity |
| Rằm tháng Giêng | 15/1 | Sat 20/02 | |
| Giỗ Tổ Hùng Vương | 10/3 | Fri 16/04 | |
| Tết Đoan Ngọ | 5/5 | Wed 09/06 | |
| Vu Lan, rằm tháng Bảy | 15/7 | Mon 16/08 | |
| Tết Trung thu | 15/8 | Wed 15/09 | Not an official holiday |
| Tết Trùng Cửu | 9/9 | Fri 08/10 | |

Sources: lichamviet.com, thuvienphapluat.vn, lichviet.app, gov.cn (2027 holiday notice), phamhungtien.com (2027 lunar table).

## Done when

- Items 1–3, 6–7 are decided by the club or school, not the engineer. Item 10 is done.
- Items 4, 5, 8, 9 are confirmed by the club.
- Item 11: the baseline is recorded (done). No production drift check is needed (decided 2026-12-21).
- Item 12 cites a source.
