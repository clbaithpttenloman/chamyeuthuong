# Tracking for accountability (draft, 2026-12-21)

Status: partly decided 2026-12-21 (see §8). No code changed.
Scope: how the club knows who broke a rule, without making student activity public and without collecting more than needed. Covers every phase in `phases.md`.

## 1. What we already hold

| Data | Where | Used for | Public? |
|---|---|---|---|
| username, password hash | `user_identity`, `password_credential` | login | no |
| nickname, class | `app_user` (from register and profile) | display; class is for moderators | nickname only |
| email (Google only) | `user_identity.email` | account recovery | no |
| hashed IP per login and per gift | `user_identity.ip_hash`, `gift.ip_hash` | ban and abuse checks | no |
| gifts, hearts, reports | `gift`, `heart`, `report` | moderation | content only |
| admin actions | `admin_audit` | who changed what | no |
| bans | `banned_identity` | blocking | no |

Good: most of what accountability needs already exists. Gap: no real name and no verified school identity; no record of moderator decisions on user content beyond `report`.

## 2. What accountability needs (and what it does not)

**Needed** to act on a rule break: which account (`app_user.id`), what was posted (content id and a copy at time of action), when, what action was taken, by whom (moderator or admin), and a way to contact a responsible adult.

**Not needed, do not collect:** browsing history per student, device fingerprint, location, full IP, reading time per student, third-party trackers, photos of students.

## 3. Two kinds of record

| Record | Holds | Who sees it | Public? |
|---|---|---|---|
| **Accountability log** (new table `moderation_event`) | account id, content id, rule code, action (hide, delete, warn, ban), actor (admin or moderator id), time, short reason | admin only | no |
| **Aggregate counts** (`visit_event` for G1) | page, kind, day, count | admin and public dashboards if wanted | yes (counts only) |

Aggregate counts never store `app_user.id`, IP, or session. Accountability log never feeds public pages.

## 4. Real identity for minors (decision needed from school)

Nickname plus class is enough for display, but not enough to contact a student about a rule break. Options:

| Option | Accountability | Privacy | Effort |
|---|---|---|---|
| A. Nickname and class only (current) | weak: the club can only ban the account | strong | none |
| B. Teacher or school verifies the student once (name written to a school-held list; club stores a verified flag and the teacher's id, not the name) | strong: a teacher can be told | good | small: a verify step for admin |
| C. Club stores full name and parent contact at sign-up | strongest | weakest; needs parental consent | large |

Recommended: **B.** The club stores only `verified_by_teacher_id` and a time, and the name stays in the school's list. Option C is not recommended for MVP.

## 5. Rules for the data

- **Purpose:** accountability for club rules only. Not for marketing, not for ranking students, not shared outside the club and school.
- **Minimum:** store the smallest field that serves the purpose. Store the rule and action, not a full copy of private messages.
- **Retention (proposal):** accountability log 12 months, then deleted or anonymised (`app_user.id` kept, nickname replaced). Content of reports deleted when resolved + 30 days. Aggregate counts kept without limit (they hold no personal data).
- **Right to ask:** a student or parent can ask the club what is held and ask for deletion. An admin action (not self-service) in Phase 2.
- **Access:** admin and scoped moderators only. Every read of the accountability log writes `admin_audit` (already the pattern).
- **Notice:** a short privacy notice on `/join` and at sign-up, in plain Vietnamese: what is stored, why, how long, who sees it, how to ask. Written with the school. Wording to be checked by the school (not drafted here as legal text).
- **No public exposure:** student name, class, and accountability records never appear on public pages. Public gallery (Phase 3) uses nickname only.
- **Parents:** the school decides whether parental consent is needed for an account; the club does not decide this alone.

## 6. Rule codes (short, for the log)

The log stores a code, not free text. Starting list (to confirm with the club):

| Code | Rule | Action |
|---|---|---|
| R-01 | Real photo of a person | hide, warn |
| R-02 | Offensive or hateful text | hide, warn |
| R-03 | Personal data of others (name, phone, address) | hide, warn, ban if repeated |
| R-04 | Spam or mass gifts | hide, ban |
| R-05 | Cheating in quiz or vote (multiple accounts) | void score, ban |
| R-06 | Harassment of another member | ban, notify school |

Repeat cases: the moderator escalates to an admin; a ban is recorded with `banned_identity`.

## 7. Phase placement

| Phase | Tracking item |
|---|---|
| 0 | School decision on option B; privacy notice text reviewed by school; retention agreed |
| 1 | `visit_event` aggregate counts (no personal data); privacy notice on `/join` |
| 1 | No moderation table yet; rely on `report` and `admin_audit`. Rule codes (R-01 to R-06) only after they are confirmed |
| 2 | Teacher verification flag (`verified_by_teacher_id`) |
| 5 | `moderation_event` log with rule codes; retention job; right-to-ask admin action |
| 3 | Gallery reports and mentor notes (`submission_report`) |

## 8. Decisions (2026-12-21)

1. **Real identity: option B (decided).** Teacher verifies the student once. Club stores only `verified_by_teacher_id` and time.
2. **Parental consent at sign-up: no (decided).** Not required for MVP.
3. **Retention periods: deferred.** Add before Phase 5 ships the moderation log; until then, no moderation log is stored beyond what `report` and `admin_audit` already keep.
4. **Rule codes and who may ban: deferred.** Use the codes in §6 only as a draft. Do not build the codes table until confirmed.
5. **Notice when a student is banned: deferred.** No notice flow in MVP; admin handles it manually.

Consequences for the phases:
- Phase 0: only the option B process needs to be written (teacher verification steps). Items 3 to 5 move to a later review.
- Phase 1: no `moderation_event` table yet. Rely on `report` and `admin_audit`.
- Phase 2: teacher verification flag, `verified_by_teacher_id`, plus retention and rule codes when they are decided.

## Summary

The club can already ban accounts and see who posted what. To know who broke a rule in a way the school accepts, it needs (a) a teacher-verified link to a real student, (b) a short, private moderation log with fixed rule codes, and (c) written retention and access rules. Public pages stay nickname-only. Decide the school option first; the rest follows.
