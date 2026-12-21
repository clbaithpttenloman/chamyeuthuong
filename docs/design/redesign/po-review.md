# Product owner review: redesign wireframes (v2)

Date: 2026-12-21. Reviewed: `routes.md`, `pages.md`, `wireframes-v2.html` (mock data). Scope: value, priority, risk, and open decisions. Not a visual design review.

Verdict: the route map is sound. Scope is too wide for the first release, and three items need a decision before build: minors' data, the join channel, and Phase 3 pages in navigation.

## 1. Scope and priority

| # | Finding | Recommendation |
|---|---|---|
| S1 | 9 kinds and about 40 routes. Only quiz, path, gift_tree and teacher_cards are in the first release. | Ship the first release with: `/`, `/about`, `/contact`, `/teachers`, `/this-week`, `/:slug`, `/:slug/play`, `/:slug/path`, `/:slug/at/:period`, `/20-11/send`, `/noel-2026` routes, `/t/:token`, `/register`, `/login`, admin A1, A2, A3, A4 (quiz), A6, A8, A9, A10. Everything else is Phase 3. |
| S2 | Phase 3 pages (gallery, entry, exhibition, art, battle, product) are drawn with normal content. A reader may think they exist. | Mark them "Phase 3" in the wireframe and keep them out of navigation until built. Current wireframe already tags them; keep that tag visible on the page. |
| S3 | `/this-week` and `/activities` overlap: both list what is open now. | Keep `/this-week` as the student's entry (open now only). Keep `/activities` as an index for admins and for future kinds, or remove it from the first release. |
| S4 | Four info pages (`/about`, `/contact`, `/teachers`, `/join`) with thin content. | Merge `/contact` into `/join` until the club confirms channels. Keep `/about` and `/teachers` (they have real content). |
| S5 | Admin has 17 routes. The nav has 4 groups. | Acceptable for admin. Ship A1, A2, A3, A4, A6, A8 first; the rest can stay as current tabs until their route moves. |

## 2. Value and user journeys

| # | Journey | Finding | Recommendation |
|---|---|---|---|
| J1 | Student tries a quiz (no account) | Clear path: home card → "Chơi ngay" → `/:slug/play`. Good. | Add a result screen spec: score, explanation, and what happens next. Not yet in any wireframe. |
| J2 | Student comes back next week | Weekly series and archive (`/at/`) give a reason to return. | Define what "return" means: streak? badge? For MVP, a simple "Tuần này" list is enough. Do not build a leaderboard yet. |
| J3 | Teacher sends a card | Only from the 20-11 instance home. Printed QR goes to `/t/:token`. Good. | Teachers need to know the card flow exists. Add the link to `/teachers` text (not a button) as a plain sentence, not the send page. Decide with the club. |
| J4 | Visitor wants to join | `/join` shows a form with a mock name field. The application channel is not decided (business plan §7, §13). | Do not build the form. Show "Liên hệ CLB" until the channel is confirmed. This is already the open question 4 in the wireframe; answer it: hide form. |
| J5 | Admin creates a repeat activity | Fixed by the series rule (one series, many occurrences). | Confirm the admin can see upcoming occurrences without content on A3 (done in v2). |
| J6 | Moderator | Sees only assigned gifts. | A6 (`/admin/gifts`) shows counts for all activities in the wireframe. A moderator must not see other activities even as counts. Change the moderator view to assigned activities only. |

## 3. Risk and compliance

| # | Risk | Severity | Recommendation |
|---|---|---|---|
| R1 | Students (minors) appear by name in galleries and entries (`Bé Lan`, `Bé Nam` in mock). | High | Public pages show only a nickname chosen by the student or the moderator. No full name, class or school. Decide before any upload feature. |
| R2 | Quiz answers could leak to the browser. | High | API returns the answer only after the student answers. Add an acceptance criterion in the spec and a test. |
| R3 | Dates in mock data (Tết 06/02/2027, Trung thu) are not verified. | Medium | Keep mock dates labelled "mock". Real dates only after checking the lunar calendar (business plan §16). |
| R4 | Gift moderation list applies LIMIT 200 before scoping (known limit). | Medium | Fix before any moderator uses the page for a larger activity. |
| R5 | Permanent delete of gifts in admin (A7). | Medium | Keep the two-step confirmation shown in the wireframe; log the action in the audit log (A17). |
| R6 | Unconfirmed club facts (schedule, mentors, FAQ answers, certificates). | Medium | Hidden until confirmed (already in the design). Keep it that way in the build: empty means hidden, not "Đang cập nhật" on a public page for long. |

## 4. Missing from the wireframes

- **Mobile layout.** Students use phones, often inside a Facebook or Zalo browser (`InAppBrowserGuide` exists). All wireframes are desktop. Add a mobile frame for `/`, `/:slug/play` and `/t/:token` before build.
- **Result and empty states** for play, this-week and the 404 (only 404 is drawn).
- **Accessibility**: quiz options need keyboard and screen-reader labels; colour alone must not mark the correct answer in the admin editor (A4 uses colour plus "(đúng)", which is fine).
- **Error states** for the send form (no teacher, duplicate send, closed window).

## 5. Decisions needed from the product owner

1. First release scope: accept S1, or name what else must ship.
2. Join channel: hide the form until confirmed (recommended).
3. Minors' names on public pages: nickname only (recommended).
4. Show Phase 3 pages in navigation? Recommended: no.
5. Quiz result: show explanation after each question, or only at the end?

## 6. Summary

The structure works: one series per activity type, occurrences for each run, and one send flow inside 20-11. The main risks are scope (too many routes for one release), minors' privacy in the gallery design, and a join form that depends on an unconfirmed channel. Fix those three before the next design round.
