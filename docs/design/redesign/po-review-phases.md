# Product owner review: phase split (round 2)

Date: 2026-12-21. Reviewed: `phases.md` (revised, keep current migration approach), against `docs/ai-club-business-plan.md` §13 (MVP and gate) and §15 (phases), and `po-review.md` round 1.

**Verdict: the web is good enough to direction, not yet good enough to start Phase 1.** The phase order and the D1 plan are sound. Three gaps would make the MVP hypothesis impossible to test, and one change makes Phase 1 bigger than the hypothesis needs.

## What is good

- Phases follow the business plan order. Noel and 20-11 are kept as-is, so there is no regression for existing users.
- Quiz answers are checked on the server; the browser never receives the correct option.
- Gallery, uploads, and minors' display are kept out of Phase 1 and Phase 2 forms.
- Phase 3 is blocked by upload policy, school approval, and minors' data rules. That is the right order.
- Migrations use the existing `schema.ts` pattern, with tests. No new tooling.

## Gaps (must fix before Phase 1 starts)

Status (2026-12-21): all four gaps are resolved in `phases.md` as follows. G1: `visit_event` in Phase 1 (counts only). G2: channel chosen in Phase 0; `/join` links to it in Phase 1. G3: content owner and volume are a Phase 0 item; a club mentor reviews each quiz item. G4: the split is no longer 1a/1b. Phase 1 is one phase in the MVP; the test starts once Phase 1 content and measurement are live.

| # | Gap | Why it matters | Fix |
|---|---|---|---|
| G1 | **No measurement in any phase.** §13 needs counts for the funnel (visits, quiz plays, interest, trial attendance, applications, sources) and a gate before Phase 2. | Without numbers the Phase 2 gate cannot be decided. Phase 1 would ship and nobody could say whether the hypothesis held. | Add to Phase 1: a minimal event table (`visit_event`: page, kind, day; no personal data) and a page for the admin to read counts. Or use Cloudflare analytics only and record manual counts in a sheet, stated in Phase 0. Pick one. |
| G2 | **`/join` has steps but no way to apply in Phase 1.** §13 says the MVP uses a temporary channel (form or in-person sign-up). | The "Xin tham gia" step is the conversion the test measures. A page with no action leaves the test blind on applications. | Phase 1: `/join` links to the channel the club chooses (form on an existing club tool, or "đăng ký tại buổi thử"). The channel decision moves from Phase 2 to Phase 0. |
| G3 | **Content owner and content volume are not in Phase 0.** §12 says content is the biggest risk. Phase 1 needs quiz items and path steps, and each quiz item needs an explanation. | D1 and code are ready on time, but the site is empty without content. | Phase 0 must name a content owner, a count (for example 4 weeks of quiz, 3 paths), and a review step. Quiz items are reviewed by a club mentor before publish. |
| G4 | **Phase 1 is now bigger than the hypothesis needs.** Business plan §13 says MVP is 4–6 weeks and "ít code nhất". The current Phase 1 adds the series/occurrence model, quiz tables, activity seed, Worker answer check, and four admin pages. | Longer time to test. Risk that the test starts after the school term ends. | Keep the migrations, but ship in two steps inside Phase 1: **1a** the club and teacher pages, `/this-week`, `/join` with channel, measurement (G1); **1b** quiz with series model and admin editor. The test can start after 1a. Confirm the Phase 1 date with the club. |

## Risks (accept, or add a control)

| # | Risk | Severity | Control |
|---|---|---|---|
| R1 | Phase 2 `application` table stores name and contact of students (minors). | High | Phase 2 cannot start until the school approves the data rule and the retention period (business plan §11). Write the retention in the migration comment. |
| R2 | New Worker endpoint for quiz answers is a new attack surface (guessing, scraping). | Medium | Rate limit per IP and per session; answer check returns only correct or not, never the full key. Add a test that the answer is absent from every public JSON. |
| R3 | `activity_moderator` in Phase 1 adds scope to the API before anything uses it. | Low | Accept if the moderator scope test already exists (`moderatorScope.test.ts`). Otherwise move to Phase 2. |
| R4 | Phase 5 AI features: there is no LLM token in the runtime today. | Low now | Keep Phase 5 out of planning until budget and token decision exist. |
| R5 | Mock dates (Tết 2027) not verified. | Low | Verify lunar dates in Phase 0 before any `daily` or `one_off` activity is scheduled. |

## Decisions the product owner must make

1. **G1 measurement:** resolved as the `visit_event` table in Phase 1 (counts only, no personal data).
2. **G2 channel:** which temporary application channel does the club use? This is needed in Phase 0.
3. **G4 split:** resolved. The 1a/1b split was dropped; phases are numbered 0 to 6 (`phases.md`).
4. **G3 content:** who writes and reviews the quiz and path content, and by which date?
5. **Phase 2 gate:** name the numbers that must be met (for example, N trial attendances, N applications, M quiz plays per week) before any schema for users and applications is built.

## Summary

The web is a good shape: one data model, clear phases, and privacy kept out of the first release. It is not ready to start, because the test cannot measure itself (G1), has no way to apply (G2), depends on content nobody owns yet (G3), and puts too much into Phase 1 (G4). Fix those four in `phases.md` and the plan is good enough to start. Resolved in the 0–6 split (see status above).
