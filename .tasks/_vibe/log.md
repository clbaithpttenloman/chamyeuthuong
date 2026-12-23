2026-12-21 | ornament styles 1-6 -> 1-12 (ORNAMENT_COUNT); gift.ornament_style CHECK rebuilt keeping heart/report rows; admin slots ornament_7..12 | shared/themeSlots.ts, shared/themeSlots.test.ts, worker/schema.ts, worker/schema.test.ts, worker/gifts.ts, src/game/createGiftValidation.ts, src/game/createGiftValidation.test.ts, src/game/CreateGift.tsx, src/game/Scene.tsx, docs/runbooks/theme.md, docs/tech.md
2026-12-21 | noel header title: one line with ellipsis, right buttons no shrink | src/styles.css
2026-12-21 | noel header: title may wrap 2 lines; hearts badge moved under header (top: 100%+8px); header padding 10px | src/game/NoelPage.tsx, src/styles.css
2026-12-21 | uploaded ornament_7..12 now applied in useThemeUrls (were dropped) | src/game/defaultTheme.ts, src/game/defaultTheme.test.tsx
2026-12-21 | uploaded ornament_7..12 now applied (mergeThemeUrls; were dropped by useThemeUrls) | src/game/defaultTheme.ts, src/game/defaultTheme.test.tsx
2026-12-23 | add client message for account_too_new (heart 403 for accounts <24h was showing generic error) | src/game/errors.ts, src/game/errors.test.ts
2026-12-23 | default heart_min_account_age_hours 24 -> 0 (feature kept; tests pin 24 explicitly); docs updated | shared/campaign.ts, worker/gifts.ts, worker/heartAge.test.ts, docs/runbooks/admin.md, README.md
