import type { D1 } from './types.ts'
import { SEEDS } from './seed.ts'
import { aboutSeedSql } from './aboutSeed.ts'
import SITE_CONTENT from '../src/content/site.json'
import { ORNAMENT_COUNT, THEME_MAX_BYTES } from '../shared/themeSlots.ts'

// DDL for all tables, converted to CREATE TABLE IF NOT EXISTS so each run is idempotent.
// IF NOT EXISTS never alters an existing table: any column change also needs an upgrade
// step in UPGRADES below, or databases created by an older deploy keep the old shape.
// SHORTCUT: probe-and-rebuild upgrades — move to a schema_version table or
//   wrangler d1 migrations once there are more than a few of them.
// Card v3 columns on student_card (also used by the ADD COLUMN upgrades). Font ids are checked
// in the app (shared/fonts.ts) so the list can change without a table rebuild; only the length
// is bounded here. Ink is always stored as lowercase #rrggbb.
const FONT_COLUMN = "TEXT NOT NULL DEFAULT 'patrick-hand' CHECK (length(font) <= 32)"
const INK_COLUMN =
  "TEXT NOT NULL DEFAULT '#1d3fa6' CHECK (ink GLOB '#[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]')"

// Chức vụ column; the same definition is used by CREATE and by the ADD COLUMN upgrade.
// Labels must match ROLES in shared/api.ts (tested).
const ROLE_COLUMN =
  "TEXT NOT NULL DEFAULT 'Giáo viên' CHECK (role IN ('Giáo viên','Hiệu trưởng','Phó hiệu trưởng','Giám thị'))"

// gift.ornament_style range; the same text is in the gift DDL and in the rebuild probe.
const ORNAMENT_CHECK = `CHECK (ornament_style BETWEEN 1 AND ${ORNAMENT_COUNT})`

// campaign_id column added to template, wish, student_card via ALTER TABLE (ADR-2).
// SQLite rejects ADD COLUMN … REFERENCES … DEFAULT <non-null>, so there is no FK here.
// campaign 1 is inserted before every ADD COLUMN so the DEFAULT 1 is always valid.
const CAMPAIGN_ID_COLUMN = 'INTEGER NOT NULL DEFAULT 1'

// Content for campaign 1 (20/11) is derived from src/content/site.json .home,
// wrapped in the { home: {...} } shape that Home and the editor both expect.
const CAMPAIGN_1_CONTENT = JSON.stringify({ home: (SITE_CONTENT as { home: unknown }).home }).replace(/'/g, "''")

/** SQL for the campaign upgrade: INSERT campaign 1 (always, so fresh DBs get it too) then
 *  per-table ADD COLUMN. INSERT OR IGNORE is safe for concurrent runs (idempotent).
 *  The WHERE EXISTS guard was removed so staging/local get campaign 1 without manual steps
 *  (Fix Group 5a Accept #1). Tests that previously relied on "no campaign on fresh DB" were
 *  adjusted — see the Fix Group 5a report.
 *  Exported so testDb() can apply them directly to represent a fully-upgraded live DB baseline.
 */
export const CAMPAIGN_UPGRADE_SQLS: string[] = [
  // INSERT always (no WHERE EXISTS guard) — fresh DBs get campaign 1 as the default active campaign.
  `INSERT OR IGNORE INTO campaign (id, slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) ` +
    `VALUES (1, '20-11', 'teacher_cards', 'Ngày 20/11', 'Tri ân thầy cô', '${CAMPAIGN_1_CONTENT}', '{}', '{}', '2026-01-01T00:00:00Z', '2026-12-31T23:59:59Z', 'active', datetime('now'), 'upgrade')`,
  'ALTER TABLE template ADD COLUMN campaign_id ' + CAMPAIGN_ID_COLUMN,
  'ALTER TABLE wish ADD COLUMN campaign_id ' + CAMPAIGN_ID_COLUMN,
  'ALTER TABLE student_card ADD COLUMN campaign_id ' + CAMPAIGN_ID_COLUMN,
]

/** Campaign_id indexes created unconditionally at the end of the campaign runFn (optional #10).
 *  Separated from CAMPAIGN_UPGRADE_SQLS so they always run, even if the ADD COLUMN crashed and
 *  recovered; IF NOT EXISTS is always safe.
 *  Exported so testDb() can apply them alongside CAMPAIGN_UPGRADE_SQLS.
 */
export const CAMPAIGN_INDEX_SQLS: string[] = [
  'CREATE INDEX IF NOT EXISTS idx_template_campaign_id ON template(campaign_id)',
  'CREATE INDEX IF NOT EXISTS idx_wish_campaign_id ON wish(campaign_id)',
  'CREATE INDEX IF NOT EXISTS idx_student_card_campaign_id ON student_card(campaign_id)',
]

export const SCHEMA: string[] = [
  // ---- Phase 1: Google sign-in users + sessions ----
  // These are new tables — no existing data to migrate.
  // app_user: identity-agnostic profile (ADR-9). Login methods live in user_identity, admin
  // rights in admin_role, so no email or Google sub is stored here.
  `CREATE TABLE IF NOT EXISTS app_user (
  id           INTEGER PRIMARY KEY,
  nickname     TEXT    NOT NULL DEFAULT '',
  class_name   TEXT    NOT NULL DEFAULT '',
  banned       INTEGER NOT NULL DEFAULT 0 CHECK (banned IN (0,1)),
  created_at   TEXT    NOT NULL,
  last_seen_at TEXT    NOT NULL
)`,
  // user_identity: one row per login method. provider 'password' uses the lowercase username as
  // subject; 'google' (later) uses the Google sub. Unique per (provider, subject).
  `CREATE TABLE IF NOT EXISTS user_identity (
  id           INTEGER PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  provider     TEXT    NOT NULL CHECK (provider IN ('password','google')),
  subject      TEXT    NOT NULL CHECK (length(subject) BETWEEN 1 AND 255),
  email        TEXT,
  hd           TEXT,
  ip_hash      TEXT    NOT NULL DEFAULT '',
  created_at   TEXT    NOT NULL,
  last_used_at TEXT    NOT NULL,
  CHECK (provider <> 'password' OR (subject NOT GLOB '*[^a-z0-9_]*' AND length(subject) BETWEEN 3 AND 20)),
  UNIQUE (provider, subject)
)`,
  `CREATE INDEX IF NOT EXISTS user_identity_user ON user_identity(user_id)`,
  `CREATE INDEX IF NOT EXISTS user_identity_created ON user_identity(created_at)`,
  // password_credential: one row per password identity. Hash is over HMAC(pepper, password).
  `CREATE TABLE IF NOT EXISTS password_credential (
  user_id        INTEGER PRIMARY KEY REFERENCES app_user(id) ON DELETE CASCADE,
  hash           TEXT    NOT NULL,
  salt           TEXT    NOT NULL,
  iterations     INTEGER NOT NULL CHECK (iterations BETWEEN 10000 AND 100000),
  must_change    INTEGER NOT NULL DEFAULT 0 CHECK (must_change IN (0,1)),
  temp_expires_at TEXT,
  failed_count   INTEGER NOT NULL DEFAULT 0,
  locked_until   TEXT,
  updated_at     TEXT    NOT NULL
)`,
  // admin_role: presence = admin. Replaces the email list (ADR-9).
  `CREATE TABLE IF NOT EXISTS admin_role (
  user_id    INTEGER PRIMARY KEY REFERENCES app_user(id) ON DELETE CASCADE,
  granted_at TEXT    NOT NULL,
  granted_by TEXT    NOT NULL
)`,
  // admin_audit: who did what to whom. No FK, so history survives deletions. Never holds a password.
  `CREATE TABLE IF NOT EXISTS admin_audit (
  id              INTEGER PRIMARY KEY,
  actor_user_id   INTEGER,
  action          TEXT    NOT NULL CHECK (action IN ('first_account','reset_password','grant_admin','revoke_admin','ban','unban','hide_gift','restore_gift','delete_gift','remove_tombstone','assign_moderator','revoke_moderator')),
  target_user_id  INTEGER,
  at              TEXT    NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS idx_admin_audit_at ON admin_audit(at)`,
  // session: stores only the SHA-256 hash of the token (never the raw token).
  `CREATE TABLE IF NOT EXISTS session (
  token_hash TEXT    PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  expires_at TEXT    NOT NULL,
  created_at TEXT    NOT NULL,
  ip_hash    TEXT    NOT NULL DEFAULT ''
)`,
  // ---- Core tables ----
  `CREATE TABLE IF NOT EXISTS teacher (
  id         INTEGER PRIMARY KEY,
  token      TEXT    UNIQUE NOT NULL,
  name       TEXT           NOT NULL,
  subject    TEXT           NOT NULL DEFAULT '',
  created_at TEXT           NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS teacher_title (
  teacher_id INTEGER PRIMARY KEY REFERENCES teacher(id) ON DELETE CASCADE,
  title      TEXT    NOT NULL CHECK (title IN ('Thầy','Cô'))
)`,
  `CREATE TABLE IF NOT EXISTS teacher_profile (
  teacher_id   INTEGER PRIMARY KEY REFERENCES teacher(id) ON DELETE CASCADE,
  department   TEXT    NOT NULL DEFAULT '',
  show_on_home INTEGER NOT NULL DEFAULT 1 CHECK (show_on_home IN (0,1)),
  role         ${ROLE_COLUMN}
)`,
  `CREATE TABLE IF NOT EXISTS admin (
  id         INTEGER PRIMARY KEY,
  email      TEXT    UNIQUE NOT NULL,
  created_at TEXT           NOT NULL,
  created_by TEXT           NOT NULL,
  CHECK (email = lower(email) AND length(email) <= 254)
)`,
  `CREATE TABLE IF NOT EXISTS image (
  id         INTEGER PRIMARY KEY,
  token      TEXT    UNIQUE NOT NULL,
  name       TEXT           NOT NULL,
  mime       TEXT           NOT NULL CHECK (mime IN ('image/jpeg','image/png','image/webp')),
  size       INTEGER        NOT NULL CHECK (size > 0 AND size <= 307200),
  data       TEXT           NOT NULL,
  created_at TEXT           NOT NULL,
  created_by TEXT           NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS template (
  id         INTEGER PRIMARY KEY,
  name       TEXT    NOT NULL,
  layout     TEXT    NOT NULL,
  active     INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at TEXT    NOT NULL,
  created_by TEXT    NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS template_image (
  template_id INTEGER NOT NULL REFERENCES template(id) ON DELETE CASCADE,
  slot        TEXT    NOT NULL CHECK (slot IN ('background')),
  image_id    INTEGER NOT NULL REFERENCES image(id) ON DELETE RESTRICT,
  PRIMARY KEY (template_id, slot)
)`,
  `CREATE TABLE IF NOT EXISTS student_card (
  id          INTEGER PRIMARY KEY,
  public_id   TEXT    UNIQUE NOT NULL,
  teacher_id  INTEGER NOT NULL REFERENCES teacher(id) ON DELETE CASCADE,
  template_id INTEGER NOT NULL REFERENCES template(id) ON DELETE RESTRICT,
  message     TEXT    NOT NULL CHECK (length(message) BETWEEN 1 AND 300),
  from_name   TEXT    NOT NULL DEFAULT '' CHECK (length(from_name) <= 40),
  from_class  TEXT    NOT NULL DEFAULT '' CHECK (length(from_class) <= 10),
  anonymous   INTEGER NOT NULL DEFAULT 0 CHECK (anonymous IN (0,1)),
  status      TEXT    NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','hidden')),
  created_at  TEXT    NOT NULL,
  reviewed_at TEXT,
  reviewed_by TEXT,
  font        ${FONT_COLUMN},
  ink         ${INK_COLUMN}
)`,
  `CREATE INDEX IF NOT EXISTS idx_student_card_teacher_status ON student_card (teacher_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_student_card_status_created ON student_card (status, created_at)`,
  `CREATE TABLE IF NOT EXISTS wish (
  id         INTEGER PRIMARY KEY,
  title      TEXT    NOT NULL,
  body       TEXT    NOT NULL,
  created_at TEXT    NOT NULL,
  created_by TEXT    NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS site_content (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL
)`,
  // ---- Campaign platform (ADR-1, ADR-2) ----
  // campaign_id on template/wish/student_card is added via UPGRADES (ALTER TABLE), not here,
  // because the SCHEMA batch runs on old DBs too and CREATE INDEX on a column that does not
  // yet exist would fail. See CAMPAIGN_UPGRADE_SQLS below.
  `CREATE TABLE IF NOT EXISTS campaign (
  id          INTEGER PRIMARY KEY,
  slug        TEXT    UNIQUE NOT NULL
              CHECK (length(slug) BETWEEN 2 AND 32 AND NOT slug GLOB '*[^a-z0-9-]*'),
  kind        TEXT    NOT NULL CHECK (kind IN ('teacher_cards','gift_tree')),
  name        TEXT    NOT NULL DEFAULT '',
  tagline     TEXT    NOT NULL DEFAULT '',
  content     TEXT    NOT NULL DEFAULT '{}',
  theme_colors TEXT   NOT NULL DEFAULT '{}',
  settings    TEXT    NOT NULL DEFAULT '{}',
  starts_at   TEXT    NOT NULL,
  ends_at     TEXT    NOT NULL,
  status      TEXT    NOT NULL DEFAULT 'draft'
              CHECK (status IN ('draft','active','closed')),
  created_at  TEXT    NOT NULL,
  created_by  TEXT    NOT NULL
)`,
  // campaign_moderator: a normal user who moderates gifts in one campaign (ADR 0003). Many-to-many.
  `CREATE TABLE IF NOT EXISTS campaign_moderator (
  campaign_id INTEGER NOT NULL REFERENCES campaign(id),
  user_id     INTEGER NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  granted_at  TEXT    NOT NULL,
  granted_by  TEXT    NOT NULL,
  PRIMARY KEY (campaign_id, user_id)
)`,
  `CREATE INDEX IF NOT EXISTS idx_campaign_moderator_user ON campaign_moderator(user_id)`,
  // Partial unique index: at most one active campaign at a time (FR-2 / ADR-1).
  `CREATE UNIQUE INDEX IF NOT EXISTS one_active ON campaign(status) WHERE status = 'active'`,
  // ---- Phase 2: Gift tree game tables (ADR-7, ADR-8) ----
  // New tables (not ALTER TABLE), so no UPGRADES step is needed.
  // background_template_id is nullable — no ON DELETE clause so a template with gift references
  // can still be deactivated; the FK is validated on gift creation, not enforced on template update.
  `CREATE TABLE IF NOT EXISTS gift (
  id                     INTEGER PRIMARY KEY,
  public_id              TEXT    UNIQUE NOT NULL,
  campaign_id            INTEGER NOT NULL REFERENCES campaign(id),
  user_id                INTEGER NOT NULL REFERENCES app_user(id),
  box_style              INTEGER NOT NULL CHECK (box_style BETWEEN 1 AND 6),
  ornament_style         INTEGER NOT NULL ${ORNAMENT_CHECK},
  layout                 TEXT    NOT NULL DEFAULT '',
  background_template_id INTEGER REFERENCES template(id),
  font                   TEXT    NOT NULL DEFAULT '',
  ink                    TEXT    NOT NULL DEFAULT '',
  message                TEXT    NOT NULL CHECK (length(message) BETWEEN 1 AND 300),
  nickname               TEXT    NOT NULL CHECK (length(nickname) BETWEEN 1 AND 30),
  class_name             TEXT    NOT NULL DEFAULT '' CHECK (length(class_name) <= 10),
  heart_count            INTEGER NOT NULL DEFAULT 0,
  report_count           INTEGER NOT NULL DEFAULT 0,
  status                 TEXT    NOT NULL DEFAULT 'visible'
                         CHECK (status IN ('visible','hidden_auto','hidden_admin','deleted')),
  status_before_ban      TEXT,
  created_at             TEXT    NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS gift_rank ON gift(campaign_id, status, heart_count DESC, created_at)`,
  // gift_user: speeds up per-user gift count and DELETE by user (create/delete quota checks).
  `CREATE INDEX IF NOT EXISTS gift_user ON gift(user_id, campaign_id, status)`,
  // gift_new: speeds up "sort=new" list scan (campaign_id + status + date, no full-table sort).
  `CREATE INDEX IF NOT EXISTS gift_new ON gift(campaign_id, status, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS heart (
  gift_id    INTEGER NOT NULL REFERENCES gift(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  day        TEXT    NOT NULL,
  created_at TEXT    NOT NULL,
  PRIMARY KEY (gift_id, user_id)
)`,
  `CREATE INDEX IF NOT EXISTS heart_user_day ON heart(user_id, day)`,
  `CREATE TABLE IF NOT EXISTS report (
  gift_id      INTEGER NOT NULL REFERENCES gift(id) ON DELETE CASCADE,
  user_id      INTEGER NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  reason       TEXT    NOT NULL CHECK (reason IN ('inappropriate','spam','other')),
  acknowledged INTEGER NOT NULL DEFAULT 0 CHECK (acknowledged IN (0,1)),
  created_at   TEXT    NOT NULL,
  PRIMARY KEY (gift_id, user_id)
)`,
  `CREATE TABLE IF NOT EXISTS banned_identity (
  sub_hmac   TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
)`,
  // report_user: speeds up per-user report count (daily cap check) and DELETE by user.
  `CREATE INDEX IF NOT EXISTS report_user ON report(user_id)`,
  // Phase 3: theme images, one row per campaign slot (ADR-6). Size CHECK is the largest slot (THEME_MAX_BYTES).
  // The music slot stores mp3 (audio/mpeg), so the mime CHECK and size CHECK include it.
  `CREATE TABLE IF NOT EXISTS theme_image (
  id          INTEGER PRIMARY KEY,
  campaign_id INTEGER NOT NULL REFERENCES campaign(id),
  slot        TEXT    NOT NULL,
  token       TEXT    UNIQUE NOT NULL CHECK (length(token) = 32 AND token NOT GLOB '*[^0-9a-f]*'),
  mime        TEXT    NOT NULL CHECK (mime IN ('image/png','image/jpeg','image/webp','image/gif','audio/mpeg')),
  size        INTEGER NOT NULL CHECK (size > 0 AND size <= ${THEME_MAX_BYTES}),
  width       INTEGER NOT NULL,
  height      INTEGER NOT NULL,
  frames      INTEGER NOT NULL DEFAULT 1 CHECK (frames >= 1 AND frames <= 512),
  fps         INTEGER CHECK (fps IS NULL OR (fps BETWEEN 12 AND 30)),
  data        TEXT    NOT NULL,
  created_at  TEXT    NOT NULL,
  created_by  TEXT    NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS theme_image_campaign_slot ON theme_image (campaign_id, slot)`,
  // ---- Seeds: 12 example wishes + meta flag (run once, guarded by meta flag) ----
  ...SEEDS,
  // ---- About seed (INSERT OR IGNORE — idempotent) ----
  aboutSeedSql(),
]

const TEACHER_PROFILE_DDL = SCHEMA.find((q) => q.includes('IF NOT EXISTS teacher_profile ('))!

type Table = 'teacher_profile' | 'student_card' | 'admin' | 'app_user'
const columnsSql = (t: Table) => `PRAGMA table_info('${t}')`
const TABLES: Table[] = ['teacher_profile', 'student_card', 'admin', 'app_user']

/**
 * In-place upgrades for databases created by older deploys, run in order. Each entry checks
 * the live columns of its own table and, only if they are old, runs its SQL in one batch
 * (one D1 transaction, so a failure rolls back and the next request retries).
 * Entries with `runFn` run per-SQL instead of as a single batch (used when partial state
 * is possible, e.g. when only some tables may need the new column).
 */
const UPGRADES: {
  table: Table
  needed(cols: Set<string>): boolean
  sql: string[]
  runFn?: (db: D1) => Promise<void>
}[] = [
  {
    // 4d3a5df had teacher_profile.public_id TEXT UNIQUE NOT NULL; the column was removed in
    // plan 2026-11-18-privacy-about. SQLite cannot DROP a UNIQUE column, so copy the table.
    // Nothing references teacher_profile, so dropping it violates no foreign key.
    // The new table comes from the current DDL, so copied rows get role's default.
    // `!role` stops the re-probe inside runUpgrades from repeating the copy. It cannot stop an
    // isolate whose probe ran before another isolate's rebuild committed; that replay resets
    // role to the default, which only matters if an admin set a role in that same instant.
    table: 'teacher_profile',
    needed: (cols) => cols.has('public_id') && !cols.has('role'),
    sql: [
      TEACHER_PROFILE_DDL.replace('IF NOT EXISTS teacher_profile (', 'teacher_profile_new ('),
      'INSERT INTO teacher_profile_new (teacher_id, department, show_on_home) ' +
        'SELECT teacher_id, department, show_on_home FROM teacher_profile',
      'DROP TABLE teacher_profile',
      'ALTER TABLE teacher_profile_new RENAME TO teacher_profile',
    ],
  },
  {
    // Chức vụ added in plan 2026-11-18-teacher-role. Existing rows get 'Giáo viên'.
    // Two isolates racing an ADD COLUMN: the loser fails with "duplicate column name",
    // returns one 503, and the retry sees the column and skips. Same for font and ink.
    table: 'teacher_profile',
    needed: (cols) => !cols.has('role'),
    sql: [`ALTER TABLE teacher_profile ADD COLUMN role ${ROLE_COLUMN}`],
  },
  {
    // Card v3: the student's font and ink. Existing cards get Bút bi and blue.
    table: 'student_card',
    needed: (cols) => !cols.has('font'),
    sql: [`ALTER TABLE student_card ADD COLUMN font ${FONT_COLUMN}`],
  },
  {
    table: 'student_card',
    needed: (cols) => !cols.has('ink'),
    sql: [`ALTER TABLE student_card ADD COLUMN ink ${INK_COLUMN}`],
  },
  {
    // ADR-2: add campaign_id (DEFAULT 1) to the three legacy tables, preceded by an
    // INSERT OR IGNORE for campaign 1 so the default value is always valid.
    // The `sql` field lists all 7 statements so UPGRADE_SQL includes them for the testDb
    // ddl counter. The `runFn` runs each SQL individually, catching only "duplicate column
    // name" so a partially-upgraded DB (template/wish already have campaign_id but
    // student_card does not) is handled without failing the whole batch.
    table: 'student_card',
    needed: (cols) => !cols.has('campaign_id'),
    sql: CAMPAIGN_UPGRADE_SQLS,
    runFn: async (db: D1) => {
      for (const sql of CAMPAIGN_UPGRADE_SQLS) {
        await db.batch([db.prepare(sql)]).catch((e: unknown) => {
          const msg = e instanceof Error ? e.message : String(e)
          // ALTER TABLE … ADD COLUMN fails with "duplicate column name: campaign_id" if the
          // column was already added by a concurrent isolate or a prior partial upgrade.
          // INSERT OR IGNORE never fails on a PK conflict.
          // Any other error is a real failure that must propagate.
          if (msg.includes('duplicate column name')) return
          throw e
        })
      }
      // Create the indexes after all three columns. IF NOT EXISTS makes a replay safe.
      // SHORTCUT: if an isolate dies after the last ALTER and before this loop, the step is
      // never re-run (needed() is false) and the indexes stay missing — only reads get slower;
      // create them by hand (docs/runbooks/admin.md) or make index creation its own probe step.
      for (const sql of CAMPAIGN_INDEX_SQLS) {
        await db.batch([db.prepare(sql)])
      }
    },
  },
]

// ---- One-time seed: six mockup backgrounds + one example template each (card v3) ----
// Guarded by a meta flag; every statement repeats the guard so a racing isolate inserts
// nothing, and the flag is written last in the same batch. INSERT-only: never updates or
// deletes an image or template. Data is bound, so the 100 KB SQL-text limit does not apply.

export const IMAGES_SEEDED_KEY = 'images_seeded'
const SEED_ABSENT = `NOT EXISTS (SELECT 1 FROM meta WHERE key = '${IMAGES_SEEDED_KEY}')`
const SEED_PROBE_SQL = `SELECT 1 AS done FROM meta WHERE key = '${IMAGES_SEEDED_KEY}'`
const SEED_IMAGE_SQL =
  'INSERT OR IGNORE INTO image (token, name, mime, size, data, created_at, created_by) ' +
  `SELECT ?, ?, 'image/webp', ?, ?, ?, 'seed' WHERE ${SEED_ABSENT}`
const SEED_TEMPLATE_SQL =
  'INSERT INTO template (name, layout, active, created_at, created_by) ' +
  `SELECT ?, ?, 1, ?, 'seed' WHERE ${SEED_ABSENT}`
// Links only a template created by the seed (created_by = 'seed') to the image with the seed token.
const SEED_LINK_SQL =
  'INSERT OR IGNORE INTO template_image (template_id, slot, image_id) ' +
  "SELECT t.id, 'background', i.id FROM template t JOIN image i ON i.token = ? " +
  `WHERE t.created_by = 'seed' AND t.name = ? AND ${SEED_ABSENT}`
const SEED_FLAG_SQL = `INSERT OR IGNORE INTO meta (key, value) VALUES ('${IMAGES_SEEDED_KEY}', ?)`

/** Statements in the seed batch: image + template + link per seed image, then the flag. */
export const SEED_STATEMENT_COUNT = 6 * 3 + 1

/**
 * Best-effort: a failure logs a fixed string and never rejects, so it cannot 503 the site.
 * It runs inside ensureSchema's cached promise, so each isolate attempts it at most once.
 */
async function seedImages(db: D1): Promise<void> {
  try {
    if (await db.prepare(SEED_PROBE_SQL).first()) return
    const { SEED_IMAGES } = await import('./seedImages.ts')
    const now = new Date().toISOString()
    const stmts = [
      ...SEED_IMAGES.map((s) => db.prepare(SEED_IMAGE_SQL).bind(s.token, s.name, s.size, s.data, now)),
      ...SEED_IMAGES.map((s) => db.prepare(SEED_TEMPLATE_SQL).bind(s.name, s.layout, now)),
      ...SEED_IMAGES.map((s) => db.prepare(SEED_LINK_SQL).bind(s.token, s.name)),
      db.prepare(SEED_FLAG_SQL).bind(now),
    ]
    await db.batch(stmts)
  } catch {
    console.error('schema: seed images failed')
  }
}

// ---- Role list change (Giám thị): SQLite cannot alter a CHECK, so copy the table ----
// The stored CREATE text contains ROLE_COLUMN verbatim (from CREATE or ADD COLUMN), so a table
// whose text lacks the current ROLE_COLUMN has an older role list. All four columns are copied,
// so a racing isolate that replays the copy changes nothing. Nothing references teacher_profile.
const ROLE_CHECK_PROBE_SQL = "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'teacher_profile'"
const ROLE_REBUILD_SQL: string[] = [
  TEACHER_PROFILE_DDL.replace('IF NOT EXISTS teacher_profile (', 'teacher_profile_new ('),
  'INSERT INTO teacher_profile_new (teacher_id, department, show_on_home, role) ' +
    'SELECT teacher_id, department, show_on_home, role FROM teacher_profile',
  'DROP TABLE teacher_profile',
  'ALTER TABLE teacher_profile_new RENAME TO teacher_profile',
]

// site_content key probe (see upgradeSiteContentKey). Declared before UPGRADE_SQL, which lists it.
const SITE_CONTENT_PROBE_SQL =
  "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'site_content'"
// admin_audit.action probe (see upgradeAdminAuditCheck). Declared before UPGRADE_SQL, which lists it.
const AUDIT_CHECK_PROBE_SQL =
  "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'admin_audit'"

// gift.ornament_style CHECK gained slots 7–12 (ORNAMENT_COUNT). Same rebuild as above, but gift has
// two child tables, heart and report, with ON DELETE CASCADE: dropping gift would delete their rows.
// So they are copied aside and dropped first (dropping a child deletes nothing), then gift is rebuilt,
// then the children are recreated with their rows and indexes. One batch, so a failure rolls back.
const GIFT_CHECK_PROBE_SQL = "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'gift'"
// theme_image probe (see upgradeThemeImageAudio). Declared before UPGRADE_SQL, which lists it.
const THEME_CHECK_PROBE_SQL = "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'theme_image'"
const schemaDdl = (table: string) => SCHEMA.find((q) => q.includes(`CREATE TABLE IF NOT EXISTS ${table} (`))!
const GIFT_COLUMNS =
  'id, public_id, campaign_id, user_id, box_style, ornament_style, layout, background_template_id, font, ink, ' +
  'message, nickname, class_name, heart_count, report_count, status, status_before_ban, created_at'
const GIFT_REBUILD_SQL: string[] = [
  'DROP TABLE IF EXISTS gift_rebuild',
  'DROP TABLE IF EXISTS gift_heart_bak',
  'DROP TABLE IF EXISTS gift_report_bak',
  'CREATE TABLE gift_heart_bak AS SELECT * FROM heart',
  'CREATE TABLE gift_report_bak AS SELECT * FROM report',
  'DROP TABLE heart',
  'DROP TABLE report',
  schemaDdl('gift').replace('IF NOT EXISTS gift (', 'gift_rebuild ('),
  `INSERT INTO gift_rebuild (${GIFT_COLUMNS}) SELECT ${GIFT_COLUMNS} FROM gift`,
  'DROP TABLE gift',
  'ALTER TABLE gift_rebuild RENAME TO gift',
  schemaDdl('heart'),
  schemaDdl('report'),
  'INSERT INTO heart SELECT * FROM gift_heart_bak',
  'INSERT INTO report SELECT * FROM gift_report_bak',
  'DROP TABLE gift_heart_bak',
  'DROP TABLE gift_report_bak',
  // Indexes died with the old tables; recreate every gift, heart and report index from SCHEMA.
  ...SCHEMA.filter((q) => /^CREATE INDEX IF NOT EXISTS \w+ ON (gift|heart|report)\(/.test(q)).map((q) =>
    q.replace('IF NOT EXISTS ', ''),
  ),
]

async function upgradeGiftOrnamentCheck(db: D1): Promise<void> {
  const row = await db.prepare(GIFT_CHECK_PROBE_SQL).first<{ sql: string }>()
  if (!row || row.sql.includes(ORNAMENT_CHECK)) return
  await db.batch(GIFT_REBUILD_SQL.map((q) => db.prepare(q))).catch((e: unknown) => {
    console.error('schema: gift upgrade failed')
    throw e
  })
}

/** Every SQL string the upgrade and seed steps can prepare (probes included); testDb counts these as DDL. */
export const UPGRADE_SQL: string[] = [
  ...TABLES.map(columnsSql),
  ...UPGRADES.flatMap((u) => u.sql),
  ...CAMPAIGN_INDEX_SQLS,
  ROLE_CHECK_PROBE_SQL, ...ROLE_REBUILD_SQL,
  AUDIT_CHECK_PROBE_SQL, SITE_CONTENT_PROBE_SQL,
  GIFT_CHECK_PROBE_SQL, ...GIFT_REBUILD_SQL,
  THEME_CHECK_PROBE_SQL,
  SEED_PROBE_SQL, SEED_IMAGE_SQL, SEED_TEMPLATE_SQL, SEED_LINK_SQL, SEED_FLAG_SQL,
]

async function tableColumns(db: D1, table: Table): Promise<Set<string>> {
  const { results } = await db.prepare(columnsSql(table)).all<{ name: string }>()
  return new Set(results.map((c) => c.name))
}

// admin_audit.action gained hide_gift / restore_gift / delete_gift (commit 2448063), but
// CREATE TABLE IF NOT EXISTS never alters an existing table, so an older DB keeps the old CHECK
// and every gift hide/delete fails on its audit insert. Probe the stored DDL and rebuild the
// table once. The rebuild is one batch (one transaction): a failure rolls back and retries.
const AUDIT_NEW_CHECK = 'revoke_moderator'
async function upgradeAdminAuditCheck(db: D1): Promise<void> {
  const row = await db.prepare(AUDIT_CHECK_PROBE_SQL).first<{ sql: string }>()
  if (!row || row.sql.includes(AUDIT_NEW_CHECK)) return
  const ddl = SCHEMA.find((q) => q.includes('CREATE TABLE IF NOT EXISTS admin_audit ('))!
  await db.batch([
    db.prepare('DROP TABLE IF EXISTS admin_audit_new'),
    db.prepare(ddl.replace('IF NOT EXISTS admin_audit (', 'admin_audit_new (')),
    db.prepare(
      'INSERT INTO admin_audit_new (id, actor_user_id, action, target_user_id, at) ' +
        'SELECT id, actor_user_id, action, target_user_id, at FROM admin_audit',
    ),
    db.prepare('DROP TABLE admin_audit'),
    db.prepare('ALTER TABLE admin_audit_new RENAME TO admin_audit'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_admin_audit_at ON admin_audit(at)'),
  ]).catch((e: unknown) => {
    console.error('schema: upgrade failed')
    throw e
  })
}

// site_content.key once allowed only 'about'; resources (resource:<key>) need more keys. Probe the
// stored DDL and rebuild the table once, copying rows. Keys are validated in code (shared/resources.ts).
async function upgradeSiteContentKey(db: D1): Promise<void> {
  const row = await db.prepare(SITE_CONTENT_PROBE_SQL).first<{ sql: string }>()
  if (!row || !row.sql.includes("CHECK (key IN ('about'))")) return
  const ddl = SCHEMA.find((q) => q.includes('CREATE TABLE IF NOT EXISTS site_content ('))!
  await db.batch([
    db.prepare('DROP TABLE IF EXISTS site_content_new'),
    db.prepare(ddl.replace('IF NOT EXISTS site_content (', 'site_content_new (')),
    db.prepare('INSERT INTO site_content_new (key, value, updated_at, updated_by) SELECT key, value, updated_at, updated_by FROM site_content'),
    db.prepare('DROP TABLE site_content'),
    db.prepare('ALTER TABLE site_content_new RENAME TO site_content'),
  ]).catch((e: unknown) => {
    console.error('schema: site_content upgrade failed')
    throw e
  })
}

// theme_image.mime / size gained audio/mpeg and the 1.4 MB limit (the music slot). Same copy-and-rename
// as above; nothing references theme_image, so no child rows need saving. Probe the stored DDL once.
async function upgradeThemeImageAudio(db: D1): Promise<void> {
  const row = await db.prepare(THEME_CHECK_PROBE_SQL).first<{ sql: string }>()
  if (!row || row.sql.includes('audio/mpeg')) return
  const ddl = schemaDdl('theme_image')
  await db.batch([
    db.prepare('DROP TABLE IF EXISTS theme_image_new'),
    db.prepare(ddl.replace('IF NOT EXISTS theme_image (', 'theme_image_new (')),
    db.prepare(
      'INSERT INTO theme_image_new (id, campaign_id, slot, token, mime, size, width, height, frames, fps, data, created_at, created_by) ' +
        'SELECT id, campaign_id, slot, token, mime, size, width, height, frames, fps, data, created_at, created_by FROM theme_image',
    ),
    db.prepare('DROP TABLE theme_image'),
    db.prepare('ALTER TABLE theme_image_new RENAME TO theme_image'),
    db.prepare('CREATE INDEX IF NOT EXISTS theme_image_campaign_slot ON theme_image (campaign_id, slot)'),
  ]).catch((e: unknown) => {
    console.error('schema: theme_image upgrade failed')
    throw e
  })
}

async function runUpgrades(db: D1): Promise<void> {
  // One probe per table on an up-to-date database; re-probe a table only after one of its
  // steps changed it.
  const cols = new Map<Table, Set<string>>()
  for (const t of TABLES) cols.set(t, await tableColumns(db, t))
  // Phase 2b: a database still carrying the Phase 1 app_user (google_sub) came from a branch
  // build and cannot be upgraded in place (CREATE IF NOT EXISTS would keep it). Fail with an
  // operator message instead of a later SQL error.
  if (cols.get('app_user')!.has('google_sub')) {
    throw new Error('stale app_user (recreate this database, docs/runbooks/staging.md)')
  }
  await upgradeAdminAuditCheck(db)
  await upgradeSiteContentKey(db)
  await upgradeGiftOrnamentCheck(db)
  await upgradeThemeImageAudio(db)
  for (const u of UPGRADES) {
    if (!u.needed(cols.get(u.table)!)) continue
    if (u.runFn) {
      // Per-SQL execution for entries that must tolerate partial state (e.g. some tables
      // already upgraded). The runFn is responsible for its own error handling.
      await u.runFn(db).catch((e: unknown) => {
        console.error('schema: upgrade failed')
        throw e
      })
    } else {
      // Fixed string only: tells an operator this 503 is a failed upgrade, not a D1 outage.
      await db.batch(u.sql.map((q) => db.prepare(q))).catch((e: unknown) => {
        console.error('schema: upgrade failed')
        throw e
      })
    }
    cols.set(u.table, await tableColumns(db, u.table))
  }
  // After the column steps, so a table that just got role via ADD COLUMN already has the
  // current list and is not copied.
  const tp = await db.prepare(ROLE_CHECK_PROBE_SQL).first<{ sql: string }>()
  if (tp && !tp.sql.includes(ROLE_COLUMN)) {
    await db.batch(ROLE_REBUILD_SQL.map((q) => db.prepare(q))).catch((e: unknown) => {
      console.error('schema: upgrade failed')
      throw e
    })
  }
}

// Per-isolate cache: one Promise<void> per D1 binding object.
// WeakMap keys are the D1 binding instances so they are garbage-collected with the binding.
const _ready = new WeakMap<D1, Promise<void>>()

/**
 * Ensures SCHEMA tables exist by running a single D1 batch, then applies any needed
 * UPGRADES and the one-time image seed, once per D1 binding per isolate.
 * The seed is best-effort and never rejects.
 * Concurrent callers share the same promise. On rejection the cache entry is evicted
 * (only if the map still holds that exact promise) so the next request retries.
 * Logs only fixed strings: `schema: upgrade failed`, `schema: seed images failed`.
 */
export function ensureSchema(db: D1): Promise<void> {
  const cached = _ready.get(db)
  if (cached !== undefined) return cached

  const p: Promise<void> = db
    .batch(SCHEMA.map((sql) => db.prepare(sql)))
    .then(() => runUpgrades(db))
    .then(() => seedImages(db))

  // Attach .catch to p itself (not to the returned promise) so callers still receive
  // the rejection while the side-effect evicts the cache entry.
  p.catch(() => {
    // Evict only if the map still holds this promise — guards against a race where a newer
    // call already installed a fresh promise before this catch fires.
    if (_ready.get(db) === p) _ready.delete(db)
  })

  _ready.set(db, p)
  return p
}
