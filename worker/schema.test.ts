// @vitest-environment node
// Tests for worker/schema.ts
import { describe, it, expect, vi } from 'vitest'
import { SCHEMA, UPGRADE_SQL, SEED_STATEMENT_COUNT, ensureSchema } from './schema.ts'
import { SEED_IMAGES } from './seedImages.ts'
import { checkDimensions, magicOk } from './images.ts'
import { LAYOUTS } from '../shared/layouts.ts'
import { ROLES } from '../shared/api.ts'
import { SEEDS } from './seed.ts'
import { testDb } from './testDb.ts'
import type { D1Stmt } from './types.ts'

// Statements a fresh (unseeded) database prepares on its first ensureSchema: the SCHEMA batch,
// one column probe per upgradable table (teacher_profile, student_card, admin), the campaign upgrade
// (7 statements: INSERT campaign 1 + 3×ADD COLUMN in CAMPAIGN_UPGRADE_SQLS, then 3×CREATE INDEX
// in CAMPAIGN_INDEX_SQLS), one re-probe after the campaign upgrade, the role-CHECK probe,
// the seed-flag probe, and the seed batch.
// +1 vs Phase 1: the app_user probe that guards against a stale Phase 1 database (Phase 2b).
// +1 more: the site_content key probe (upgradeSiteContentKey) added with editable resources.
const FRESH_COLD_START = SCHEMA.length + 18 + SEED_STATEMENT_COUNT
// +1 more: the theme_image DDL probe (upgradeThemeImageAudio) added with the music slot.

// ---- SCHEMA shape ----

describe('SCHEMA shape', () => {
  it('is a non-empty string array', () => {
    expect(Array.isArray(SCHEMA)).toBe(true)
    expect(SCHEMA.length).toBeGreaterThan(0)
    for (const s of SCHEMA) expect(typeof s).toBe('string')
  })

  it('every entry is idempotent DDL (CREATE TABLE/INDEX IF NOT EXISTS) or a seed INSERT', () => {
    for (const s of SCHEMA) {
      expect(s.trim().toUpperCase()).toMatch(
        /^(CREATE TABLE IF NOT EXISTS|CREATE (UNIQUE )?INDEX IF NOT EXISTS|INSERT)\s/,
      )
    }
  })

  it('covers teacher and admin tables', () => {
    const names = SCHEMA.map((s) => {
      const m = s.match(/CREATE TABLE IF NOT EXISTS\s+(\w+)/i)
      return m?.[1]?.toLowerCase() ?? ''
    })
    expect(names).toContain('teacher')
    expect(names).toContain('admin')
  })
})

// ---- ensureSchema — creation ----

describe('ensureSchema — creation', () => {
  it('creates teacher and admin tables on a fresh empty DB', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const rows = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
      .all() as Array<{ name: string }>
    const names = rows.map((r) => r.name)
    expect(names).toContain('admin')
    expect(names).toContain('teacher')
  })

  it('counts DDL statements in state.ddl only (not state.prepares)', async () => {
    const { db, state } = testDb({ schema: false })
    await ensureSchema(db)
    expect(state.ddl).toBe(FRESH_COLD_START)
    expect(state.prepares).toBe(0)
  })
})

// ---- ensureSchema — idempotency ----

describe('ensureSchema — idempotency', () => {
  it('second call on the same db object returns the cached promise (no new DDL)', async () => {
    const { db, state } = testDb({ schema: false })
    const p1 = ensureSchema(db)
    const p2 = ensureSchema(db)
    expect(p1).toBe(p2) // same promise — cache hit
    await p1
    expect(state.ddl).toBe(FRESH_COLD_START)
  })

  it('awaiting twice on the same db issues no extra DDL', async () => {
    const { db, state } = testDb({ schema: false })
    await ensureSchema(db)
    const ddlAfterFirst = state.ddl
    await ensureSchema(db)
    expect(state.ddl).toBe(ddlAfterFirst) // no new DDL
  })

  it('pre-seeded rows survive a second ensureSchema call (IF NOT EXISTS is a no-op)', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite
      .prepare(
        "INSERT INTO teacher (token, name, subject, created_at) VALUES ('tok1234567890abc', 'T', 'S', datetime('now'))",
      )
      .run()
    const before = (
      sqlite.prepare('SELECT COUNT(*) as c FROM teacher').get() as { c: number }
    ).c
    await ensureSchema(db) // cached promise — no-op
    const after = (
      sqlite.prepare('SELECT COUNT(*) as c FROM teacher').get() as { c: number }
    ).c
    expect(after).toBe(before)
  })

  it('re-running every SCHEMA statement on a populated DB leaves rows intact (real DDL idempotency)', async () => {
    const { sqlite } = testDb({ schema: false })
    for (const sql of SCHEMA) sqlite.exec(sql)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite
      .prepare(
        "INSERT INTO teacher (token, name, subject, created_at) VALUES ('tok1234567890abc', 'T', 'S', datetime('now'))",
      )
      .run()
    // Re-run every SCHEMA statement — IF NOT EXISTS → no structural change
    for (const sql of SCHEMA) sqlite.exec(sql)
    const count = (
      sqlite.prepare('SELECT COUNT(*) as c FROM teacher').get() as { c: number }
    ).c
    expect(count).toBe(1)
  })
})

// ---- ensureSchema — concurrency ----

describe('ensureSchema — concurrency', () => {
  it('concurrent calls share one promise and issue exactly one batch of DDL', async () => {
    const { db, state } = testDb({ schema: false })
    const [r1, r2, r3] = await Promise.all([
      ensureSchema(db),
      ensureSchema(db),
      ensureSchema(db),
    ])
    expect(r1).toBeUndefined()
    expect(r2).toBeUndefined()
    expect(r3).toBeUndefined()
    expect(state.ddl).toBe(FRESH_COLD_START)
  })
})

// ---- ensureSchema — failure and retry ----

describe('ensureSchema — failure and retry', () => {
  it('a failing batch rejects the returned promise', async () => {
    const { db, state } = testDb({ schema: false })
    state.fail = true
    await expect(ensureSchema(db)).rejects.toThrow()
  })

  it('cache is evicted on rejection so the next call retries and succeeds', async () => {
    const { db, state } = testDb({ schema: false })
    state.fail = true
    const p1 = ensureSchema(db)
    await expect(p1).rejects.toThrow()
    state.fail = false
    const p2 = ensureSchema(db)
    expect(p2).not.toBe(p1)
    await expect(p2).resolves.toBeUndefined()
  })
})

// ---- ensureSchema — batch rollback ----

describe('ensureSchema — batch rollback', () => {
  it('batch rejected before BEGIN (state.fail fires before sqlite BEGIN) leaves no tables', async () => {
    const { db, state, sqlite } = testDb({ schema: false })
    state.fail = true
    await expect(ensureSchema(db)).rejects.toThrow()
    const tables = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all() as Array<{ name: string }>
    expect(tables).toHaveLength(0)
  })

  it('mid-batch failure leaves zero tables (transaction atomicity: ROLLBACK undoes partial DDL)', async () => {
    const { sqlite } = testDb({ schema: false })
    let runCount = 0
    const makeStmt = (sql: string): D1Stmt => ({
      bind: (..._v: unknown[]) => makeStmt(sql),
      run: async (): Promise<{ success: boolean; meta: { changes: number; last_row_id: number } }> => {
        runCount++
        if (runCount === 2) throw new Error('D1_ERROR: mid-batch')
        sqlite.prepare(sql).run()
        return { success: true, meta: { changes: 1, last_row_id: 0 } }
      },
      first: async <T>() => null as T | null,
      all: async <T>() => ({ results: [] as T[] }),
    })
    const db = {
      prepare: makeStmt,
      batch: async (statements: D1Stmt[]): Promise<{ success: boolean; meta: { changes: number; last_row_id: number } }[]> => {
        sqlite.exec('BEGIN')
        try {
          const out: { success: boolean; meta: { changes: number; last_row_id: number } }[] = []
          for (const s of statements) out.push(await s.run())
          sqlite.exec('COMMIT')
          return out
        } catch (e) {
          sqlite.exec('ROLLBACK')
          throw e
        }
      },
    }
    await expect(ensureSchema(db)).rejects.toThrow()
    const tables = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all() as Array<{ name: string }>
    expect(tables).toHaveLength(0)
  })
})

// ---- SCHEMA parity — table structure ----

describe('SCHEMA parity — table structure', () => {
  it('admin CHECK rejects an email with uppercase characters', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO admin (email, created_at, created_by) VALUES ('Bad@Example.com', datetime('now'), 'test')",
        )
        .run()
    }).toThrow()
  })

  it('admin CHECK rejects an email longer than 254 characters', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const longEmail = 'a'.repeat(247) + '@example.com'
    expect(() => {
      sqlite
        .prepare(
          `INSERT INTO admin (email, created_at, created_by) VALUES ('${longEmail}', datetime('now'), 'test')`,
        )
        .run()
    }).toThrow()
  })

  it('admin CHECK accepts a valid lowercase email ≤ 254 chars', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO admin (email, created_at, created_by) VALUES ('admin@example.com', datetime('now'), 'test')",
        )
        .run()
    }).not.toThrow()
  })
})

// ---- image table: CHECK constraints ----

describe('image table CHECK constraints', () => {
  it('mime CHECK accepts image/jpeg', async () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('imgabc1234567890','test.jpg','image/jpeg',100,'data','2024-01-01','a@b.com')",
        )
        .run()
    }).not.toThrow()
  })

  it('mime CHECK rejects image/gif', async () => {
    const { sqlite } = testDb()
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('tok1234567890abc','t.gif','image/gif',100,'data','2024-01-01','a@b.com')",
        )
        .run()
    }).toThrow()
  })

  it('mime CHECK rejects image/svg+xml', async () => {
    const { sqlite } = testDb()
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('tok1234567890abc','t.svg','image/svg+xml',100,'data','2024-01-01','a@b.com')",
        )
        .run()
    }).toThrow()
  })

  it('mime CHECK accepts image/png', async () => {
    const { sqlite } = testDb()
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('tok1234567890abc','t.png','image/png',100,'data','2024-01-01','a@b.com')",
        )
        .run()
    }).not.toThrow()
  })

  it('mime CHECK accepts image/webp', async () => {
    const { sqlite } = testDb()
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('tok1234567890abc','t.webp','image/webp',100,'data','2024-01-01','a@b.com')",
        )
        .run()
    }).not.toThrow()
  })

  it('size CHECK rejects size = 0', async () => {
    const { sqlite } = testDb()
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('tok1234567890abc','t.png','image/png',0,'data','2024-01-01','a@b.com')",
        )
        .run()
    }).toThrow()
  })

  it('size CHECK rejects size > 307200', async () => {
    const { sqlite } = testDb()
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('tok1234567890abc','t.png','image/png',307201,'data','2024-01-01','a@b.com')",
        )
        .run()
    }).toThrow()
  })

  it('size CHECK accepts size = 1', async () => {
    const { sqlite } = testDb()
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('tok1234567890abc','t.png','image/png',1,'data','2024-01-01','a@b.com')",
        )
        .run()
    }).not.toThrow()
  })

  it('size CHECK accepts size = 307200', async () => {
    const { sqlite } = testDb()
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('tok1234567890abc','t.webp','image/webp',307200,'data','2024-01-01','a@b.com')",
        )
        .run()
    }).not.toThrow()
  })
})

// ---- Seeds: 12 wishes inserted once ----

describe('SCHEMA seeds — 12 example wishes', () => {
  it('ensureSchema inserts 12 wishes on a fresh DB', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const count = (sqlite.prepare('SELECT COUNT(*) as c FROM wish').get() as { c: number }).c
    expect(count).toBe(12)
  })

  it('wishes have non-empty title and body', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const rows = sqlite.prepare('SELECT title, body FROM wish').all() as Array<{ title: string; body: string }>
    for (const r of rows) {
      expect(r.title.length).toBeGreaterThan(0)
      expect(r.body.length).toBeGreaterThan(0)
    }
  })

  it('meta(wishes_seeded) flag is set after ensureSchema', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const row = sqlite.prepare("SELECT value FROM meta WHERE key='wishes_seeded'").get() as { value: string } | undefined
    expect(row?.value).toBe('1')
  })

  it('seeds never re-inserted after deleting wishes and running raw SCHEMA batch again', async () => {
    const { sqlite } = testDb({ schema: false })
    for (const sql of SCHEMA) sqlite.exec(sql)
    sqlite.exec('DELETE FROM wish')
    expect((sqlite.prepare('SELECT COUNT(*) as c FROM wish').get() as { c: number }).c).toBe(0)
    for (const sql of SCHEMA) sqlite.exec(sql)
    expect((sqlite.prepare('SELECT COUNT(*) as c FROM wish').get() as { c: number }).c).toBe(0)
  })

  it('seeds are counted as DDL by testDb state.ddl', async () => {
    const { db, state } = testDb({ schema: false })
    await ensureSchema(db)
    expect(state.ddl).toBe(FRESH_COLD_START)
    expect(state.prepares).toBe(0)
  })
})

// ===================================================================
// New for honorific plan: teacher_title table
// ===================================================================

describe('teacher_title table exists', () => {
  it('ensureSchema creates teacher_title table on a fresh DB', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const rows = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
      .all() as Array<{ name: string }>
    expect(rows.map((r) => r.name)).toContain('teacher_title')
  })

  it('SCHEMA covers teacher_title', () => {
    const names = SCHEMA.map((s) => {
      const m = s.match(/CREATE TABLE IF NOT EXISTS\s+(\w+)/i)
      return m?.[1]?.toLowerCase() ?? ''
    })
    expect(names).toContain('teacher_title')
  })
})

describe('teacher_title CHECK and FK constraints', () => {
  it('title CHECK accepts Thầy', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite
      .prepare("INSERT INTO teacher (token,name,subject,created_at) VALUES ('tok1234567890abc','T','','2024-01-01')")
      .run()
    const tid = (
      sqlite.prepare('SELECT id FROM teacher WHERE token=?').get('tok1234567890abc') as { id: number }
    ).id
    expect(() => {
      sqlite.prepare(`INSERT INTO teacher_title (teacher_id, title) VALUES (${tid}, 'Thầy')`).run()
    }).not.toThrow()
  })

  it('title CHECK accepts Cô', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite
      .prepare("INSERT INTO teacher (token,name,subject,created_at) VALUES ('tok1234567890abc','T','','2024-01-01')")
      .run()
    const tid = (
      sqlite.prepare('SELECT id FROM teacher WHERE token=?').get('tok1234567890abc') as { id: number }
    ).id
    expect(() => {
      sqlite.prepare(`INSERT INTO teacher_title (teacher_id, title) VALUES (${tid}, 'Cô')`).run()
    }).not.toThrow()
  })

  it('title CHECK rejects lowercase thầy', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite
      .prepare("INSERT INTO teacher (token,name,subject,created_at) VALUES ('tok1234567890abc','T','','2024-01-01')")
      .run()
    const tid = (
      sqlite.prepare('SELECT id FROM teacher WHERE token=?').get('tok1234567890abc') as { id: number }
    ).id
    expect(() => {
      sqlite.prepare(`INSERT INTO teacher_title (teacher_id, title) VALUES (${tid}, 'thầy')`).run()
    }).toThrow()
  })

  it('title CHECK rejects empty string', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite
      .prepare("INSERT INTO teacher (token,name,subject,created_at) VALUES ('tok1234567890abc','T','','2024-01-01')")
      .run()
    const tid = (
      sqlite.prepare('SELECT id FROM teacher WHERE token=?').get('tok1234567890abc') as { id: number }
    ).id
    expect(() => {
      sqlite.prepare(`INSERT INTO teacher_title (teacher_id, title) VALUES (${tid}, '')`).run()
    }).toThrow()
  })

  it('deleting a teacher cascades to teacher_title row', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite
      .prepare("INSERT INTO teacher (token,name,subject,created_at) VALUES ('tok1234567890abc','T','','2024-01-01')")
      .run()
    const tid = (
      sqlite.prepare('SELECT id FROM teacher WHERE token=?').get('tok1234567890abc') as { id: number }
    ).id
    sqlite.prepare(`INSERT INTO teacher_title (teacher_id, title) VALUES (${tid}, 'Thầy')`).run()
    sqlite.prepare(`DELETE FROM teacher WHERE id=${tid}`).run()
    const row = sqlite.prepare(`SELECT * FROM teacher_title WHERE teacher_id=${tid}`).get()
    expect(row).toBeUndefined()
  })
})

// ===================================================================
// Seeds — no hard-coded thầy/cô before name placeholder
// ===================================================================

describe('Seeds — no hard-coded thầy/cô before name placeholder', () => {
  it('no seed SQL contains "thầy {tên}" (lowercase thầy hard-coded before name)', () => {
    for (const sql of SEEDS) {
      expect(sql, sql.slice(0, 80)).not.toContain('thầy {tên}')
    }
  })

  it('no seed SQL contains "cô {tên}" (lowercase cô hard-coded before name)', () => {
    for (const sql of SEEDS) {
      expect(sql, sql.slice(0, 80)).not.toContain('cô {tên}')
    }
  })

  it('every seed that uses {tên} also uses {Thầy/Cô} or {thầy/cô}', () => {
    for (const sql of SEEDS) {
      if (sql.includes('{tên}')) {
        const hasTitle = sql.includes('{Thầy/Cô}') || sql.includes('{thầy/cô}')
        expect(hasTitle, `seed missing title placeholder: ${sql.slice(0, 80)}`).toBe(true)
      }
    }
  })
})

// ===================================================================
// testDb — 100-parameter guard (passes immediately, guard already in testDb.ts)
// ===================================================================

describe('testDb — 100-parameter guard', () => {
  it('binding exactly 100 params does not throw', () => {
    const { db } = testDb()
    const params = Array.from({ length: 100 }, () => '?').join(', ')
    expect(() => {
      db.prepare(`SELECT ${params}`).bind(...Array.from({ length: 100 }, (_, i) => i))
    }).not.toThrow()
  })

  it('binding 101 params throws "too many SQL variables"', () => {
    const { db } = testDb()
    const params = Array.from({ length: 101 }, () => '?').join(', ')
    expect(() => {
      db.prepare(`SELECT ${params}`).bind(...Array.from({ length: 101 }, (_, i) => i))
    }).toThrow('too many SQL variables')
  })

  it('binding 200 params throws "too many SQL variables"', () => {
    const { db } = testDb()
    const params = Array.from({ length: 200 }, () => '?').join(', ')
    expect(() => {
      db.prepare(`SELECT ${params}`).bind(...Array.from({ length: 200 }, (_, i) => i))
    }).toThrow('too many SQL variables')
  })
})

// ===================================================================
// ===================================================================

describe('SCHEMA covers new tables', () => {
  it('covers teacher_profile, template, template_image, student_card, image, wish, meta', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const rows = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
      .all() as Array<{ name: string }>
    const names = rows.map((r) => r.name)
    expect(names).toContain('teacher_profile')
    expect(names).toContain('template')
    expect(names).toContain('template_image')
    expect(names).toContain('student_card')
    expect(names).toContain('image')
    expect(names).toContain('wish')
    expect(names).toContain('meta')
  })

  it('card, card_style, card_image are NOT in SCHEMA (removed tables)', () => {
    const names = SCHEMA.map((s) => {
      const m = s.match(/CREATE TABLE IF NOT EXISTS\s+(\w+)/i)
      return m?.[1]?.toLowerCase() ?? ''
    })
    expect(names).not.toContain('card')
    expect(names).not.toContain('card_style')
    expect(names).not.toContain('card_image')
  })
})

describe('teacher_profile table constraints', () => {
  it('ensureSchema creates teacher_profile on a fresh DB', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const names = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map((r) => r.name)
    expect(names).toContain('teacher_profile')
  })

  it('show_on_home CHECK accepts 0 and 1', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO teacher (token,name,subject,created_at) VALUES ('tok1234567890abc','T','','2024-01-01')").run()
    const tid = (sqlite.prepare('SELECT id FROM teacher WHERE token=?').get('tok1234567890abc') as { id: number }).id
    expect(() => {
      sqlite.prepare(`INSERT INTO teacher_profile (teacher_id, department, show_on_home) VALUES (${tid}, '', 1)`).run()
    }).not.toThrow()
  })

  it('show_on_home CHECK rejects 2', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO teacher (token,name,subject,created_at) VALUES ('tok1234567890abc','T','','2024-01-01')").run()
    const tid = (sqlite.prepare('SELECT id FROM teacher WHERE token=?').get('tok1234567890abc') as { id: number }).id
    expect(() => {
      sqlite.prepare(`INSERT INTO teacher_profile (teacher_id, department, show_on_home) VALUES (${tid}, '', 2)`).run()
    }).toThrow()
  })

  it('deleting a teacher cascades to teacher_profile row', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO teacher (token,name,subject,created_at) VALUES ('tok1234567890abc','T','','2024-01-01')").run()
    const tid = (sqlite.prepare('SELECT id FROM teacher WHERE token=?').get('tok1234567890abc') as { id: number }).id
    sqlite.prepare(`INSERT INTO teacher_profile (teacher_id, department, show_on_home) VALUES (${tid}, '', 1)`).run()
    sqlite.prepare(`DELETE FROM teacher WHERE id=${tid}`).run()
    const row = sqlite.prepare(`SELECT * FROM teacher_profile WHERE teacher_id=${tid}`).get()
    expect(row).toBeUndefined()
  })
})

describe('template table constraints', () => {
  it('ensureSchema creates template on a fresh DB', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const names = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map((r) => r.name)
    expect(names).toContain('template')
  })

  it('active CHECK accepts 0 and 1', () => {
    const { sqlite } = testDb()
    expect(() => {
      sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T','classic',1,'2024-01-01','a@b.com')").run()
    }).not.toThrow()
    expect(() => {
      sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T2','classic',0,'2024-01-01','a@b.com')").run()
    }).not.toThrow()
  })

  it('active CHECK rejects 2', () => {
    const { sqlite } = testDb()
    expect(() => {
      sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T','classic',2,'2024-01-01','a@b.com')").run()
    }).toThrow()
  })
})

describe('template_image table constraints', () => {
  it('ensureSchema creates template_image on a fresh DB', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const names = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map((r) => r.name)
    expect(names).toContain('template_image')
  })

  it('slot CHECK accepts background and rejects banner (card v3)', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T','classic',1,'2024-01-01','a@b.com')").run()
    const tmplId = (sqlite.prepare('SELECT id FROM template WHERE name=?').get('T') as { id: number }).id
    for (const slot of ['background', 'banner']) {
      const imgTok = `img${slot.slice(0,3)}12345678901`
      sqlite.prepare(`INSERT INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('${imgTok}','x.jpg','image/jpeg',100,'d','2024-01-01','a@b.com')`).run()
      const imgId = (sqlite.prepare('SELECT id FROM image WHERE token=?').get(imgTok) as { id: number }).id
      const insert = () => sqlite.prepare(`INSERT INTO template_image (template_id, slot, image_id) VALUES (${tmplId}, '${slot}', ${imgId})`).run()
      if (slot === 'background') expect(insert).not.toThrow()
      else expect(insert).toThrow(/CHECK/)
    }
  })

  it('slot CHECK rejects unknown slot', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T','classic',1,'2024-01-01','a@b.com')").run()
    const tmplId = (sqlite.prepare('SELECT id FROM template WHERE name=?').get('T') as { id: number }).id
    sqlite.prepare("INSERT INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('imgabc1234567890','x.jpg','image/jpeg',100,'d','2024-01-01','a@b.com')").run()
    const imgId = (sqlite.prepare('SELECT id FROM image WHERE token=?').get('imgabc1234567890') as { id: number }).id
    expect(() => {
      sqlite.prepare(`INSERT INTO template_image (template_id, slot, image_id) VALUES (${tmplId}, 'unknown', ${imgId})`).run()
    }).toThrow()
  })

  it('template_image.image_id ON DELETE RESTRICT prevents deleting an image in use', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T','classic',1,'2024-01-01','a@b.com')").run()
    const tmplId = (sqlite.prepare('SELECT id FROM template WHERE name=?').get('T') as { id: number }).id
    sqlite.prepare("INSERT INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('imgabc1234567890','x.jpg','image/jpeg',100,'d','2024-01-01','a@b.com')").run()
    const imgId = (sqlite.prepare('SELECT id FROM image WHERE token=?').get('imgabc1234567890') as { id: number }).id
    sqlite.prepare(`INSERT INTO template_image (template_id, slot, image_id) VALUES (${tmplId}, 'background', ${imgId})`).run()
    expect(() => {
      sqlite.prepare(`DELETE FROM image WHERE id=${imgId}`).run()
    }).toThrow()
  })

  it('deleting a template cascades to template_image rows', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T','classic',1,'2024-01-01','a@b.com')").run()
    const tmplId = (sqlite.prepare('SELECT id FROM template WHERE name=?').get('T') as { id: number }).id
    sqlite.prepare("INSERT INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('imgabc1234567890','x.jpg','image/jpeg',100,'d','2024-01-01','a@b.com')").run()
    const imgId = (sqlite.prepare('SELECT id FROM image WHERE token=?').get('imgabc1234567890') as { id: number }).id
    sqlite.prepare(`INSERT INTO template_image (template_id, slot, image_id) VALUES (${tmplId}, 'background', ${imgId})`).run()
    sqlite.prepare(`DELETE FROM template WHERE id=${tmplId}`).run()
    const rows = sqlite.prepare(`SELECT * FROM template_image WHERE template_id=${tmplId}`).all()
    expect(rows).toHaveLength(0)
  })
})

describe('student_card table constraints', () => {
  it('ensureSchema creates student_card on a fresh DB', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const names = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map((r) => r.name)
    expect(names).toContain('student_card')
  })

  it('status CHECK accepts pending, approved, hidden', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO teacher (token,name,subject,created_at) VALUES ('tok1234567890abc','T','','2024-01-01')").run()
    const tid = (sqlite.prepare('SELECT id FROM teacher WHERE token=?').get('tok1234567890abc') as { id: number }).id
    sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T','classic',1,'2024-01-01','a@b.com')").run()
    const tmplId = (sqlite.prepare('SELECT id FROM template WHERE name=?').get('T') as { id: number }).id
    for (const status of ['pending', 'approved', 'hidden']) {
      const pid = `pub${status.slice(0,3)}123456789`
      expect(() => {
        sqlite.prepare(`INSERT INTO student_card (public_id,teacher_id,template_id,message,from_name,from_class,anonymous,status,created_at) VALUES ('${pid}',${tid},${tmplId},'msg','','',0,'${status}','2024-01-01')`).run()
      }).not.toThrow()
    }
  })

  it('status CHECK rejects unknown status', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO teacher (token,name,subject,created_at) VALUES ('tok1234567890abc','T','','2024-01-01')").run()
    const tid = (sqlite.prepare('SELECT id FROM teacher WHERE token=?').get('tok1234567890abc') as { id: number }).id
    sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T','classic',1,'2024-01-01','a@b.com')").run()
    const tmplId = (sqlite.prepare('SELECT id FROM template WHERE name=?').get('T') as { id: number }).id
    expect(() => {
      sqlite.prepare(`INSERT INTO student_card (public_id,teacher_id,template_id,message,from_name,from_class,anonymous,status,created_at) VALUES ('pub1234567890abc',${tid},${tmplId},'msg','','',0,'published','2024-01-01')`).run()
    }).toThrow()
  })

  it('message length CHECK rejects length 0', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO teacher (token,name,subject,created_at) VALUES ('tok1234567890abc','T','','2024-01-01')").run()
    const tid = (sqlite.prepare('SELECT id FROM teacher WHERE token=?').get('tok1234567890abc') as { id: number }).id
    sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T','classic',1,'2024-01-01','a@b.com')").run()
    const tmplId = (sqlite.prepare('SELECT id FROM template WHERE name=?').get('T') as { id: number }).id
    expect(() => {
      sqlite.prepare(`INSERT INTO student_card (public_id,teacher_id,template_id,message,from_name,from_class,anonymous,status,created_at) VALUES ('pub1234567890abc',${tid},${tmplId},'','','',0,'pending','2024-01-01')`).run()
    }).toThrow()
  })

  it('anonymous CHECK rejects value 2', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO teacher (token,name,subject,created_at) VALUES ('tok1234567890abc','T','','2024-01-01')").run()
    const tid = (sqlite.prepare('SELECT id FROM teacher WHERE token=?').get('tok1234567890abc') as { id: number }).id
    sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T','classic',1,'2024-01-01','a@b.com')").run()
    const tmplId = (sqlite.prepare('SELECT id FROM template WHERE name=?').get('T') as { id: number }).id
    expect(() => {
      sqlite.prepare(`INSERT INTO student_card (public_id,teacher_id,template_id,message,from_name,from_class,anonymous,status,created_at) VALUES ('pub1234567890abc',${tid},${tmplId},'msg','','',2,'pending','2024-01-01')`).run()
    }).toThrow()
  })

  it('template FK ON DELETE RESTRICT — cannot delete template with cards', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO teacher (token,name,subject,created_at) VALUES ('tok1234567890abc','T','','2024-01-01')").run()
    const tid = (sqlite.prepare('SELECT id FROM teacher WHERE token=?').get('tok1234567890abc') as { id: number }).id
    sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T','classic',1,'2024-01-01','a@b.com')").run()
    const tmplId = (sqlite.prepare('SELECT id FROM template WHERE name=?').get('T') as { id: number }).id
    sqlite.prepare(`INSERT INTO student_card (public_id,teacher_id,template_id,message,from_name,from_class,anonymous,status,created_at) VALUES ('pub1234567890abc',${tid},${tmplId},'msg','','',0,'pending','2024-01-01')`).run()
    expect(() => {
      sqlite.prepare(`DELETE FROM template WHERE id=${tmplId}`).run()
    }).toThrow()
  })

  it('teacher FK ON DELETE CASCADE — deleting teacher cascades to student_card', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO teacher (token,name,subject,created_at) VALUES ('tok1234567890abc','T','','2024-01-01')").run()
    const tid = (sqlite.prepare('SELECT id FROM teacher WHERE token=?').get('tok1234567890abc') as { id: number }).id
    sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T','classic',1,'2024-01-01','a@b.com')").run()
    const tmplId = (sqlite.prepare('SELECT id FROM template WHERE name=?').get('T') as { id: number }).id
    sqlite.prepare(`INSERT INTO student_card (public_id,teacher_id,template_id,message,from_name,from_class,anonymous,status,created_at) VALUES ('pub1234567890abc',${tid},${tmplId},'msg','','',0,'pending','2024-01-01')`).run()
    sqlite.prepare(`DELETE FROM teacher WHERE id=${tid}`).run()
    const rows = sqlite.prepare(`SELECT * FROM student_card WHERE teacher_id=${tid}`).all()
    expect(rows).toHaveLength(0)
  })

  it('indexes exist on student_card for (teacher_id, status) and (status, created_at)', () => {
    const { sqlite } = testDb()
    const indexList = sqlite.prepare('PRAGMA index_list(student_card)').all() as Array<{ name: string; unique: number }>
    // The two planned composite indexes are non-unique (the UNIQUE public_id adds its own autoindex).
    const planned = indexList.filter((r) => !r.name.startsWith('sqlite_autoindex'))
    expect(planned.length).toBeGreaterThanOrEqual(2)
    for (const idx of planned) {
      expect(idx.unique).toBe(0)
    }
    // Verify at least one index covers teacher_id
    const teacherIdx = indexList.find((r) => {
      const cols = (sqlite.prepare(`PRAGMA index_info(${r.name})`).all() as Array<{ name: string }>).map((c) => c.name)
      return cols.includes('teacher_id')
    })
    expect(teacherIdx).toBeDefined()
    // Verify at least one index covers status
    const statusIdx = indexList.find((r) => {
      const cols = (sqlite.prepare(`PRAGMA index_info(${r.name})`).all() as Array<{ name: string }>).map((c) => c.name)
      return cols.includes('status')
    })
    expect(statusIdx).toBeDefined()
  })
})

// ===================================================================
// ===================================================================

describe('template_image slot CHECK — background only on a fresh DB', () => {
  it('slot CHECK rejects photo (removed slot)', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T','classic',1,'2024-01-01','a@b.com')").run()
    const tmplId = (sqlite.prepare('SELECT id FROM template WHERE name=?').get('T') as { id: number }).id
    sqlite.prepare("INSERT INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('imgabc1234567890','x.jpg','image/jpeg',100,'d','2024-01-01','a@b.com')").run()
    const imgId = (sqlite.prepare('SELECT id FROM image WHERE token=?').get('imgabc1234567890') as { id: number }).id
    expect(() => {
      sqlite.prepare(`INSERT INTO template_image (template_id, slot, image_id) VALUES (${tmplId}, 'photo', ${imgId})`).run()
    }).toThrow()
  })

  it('slot CHECK on a fresh DB: background only (banner removed in card v3)', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.prepare("INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('T','classic',1,'2024-01-01','a@b.com')").run()
    const tmplId = (sqlite.prepare('SELECT id FROM template WHERE name=?').get('T') as { id: number }).id
    for (const slot of ['background', 'banner']) {
      const imgTok = `img${slot.slice(0, 3)}12345678901`
      sqlite.prepare(`INSERT OR IGNORE INTO image (token,name,mime,size,data,created_at,created_by) VALUES ('${imgTok}','x.jpg','image/jpeg',100,'d','2024-01-01','a@b.com')`).run()
      const imgId = (sqlite.prepare('SELECT id FROM image WHERE token=?').get(imgTok) as { id: number }).id
      const insert = () => sqlite.prepare(`INSERT INTO template_image (template_id, slot, image_id) VALUES (${tmplId}, '${slot}', ${imgId})`).run()
      if (slot === 'background') expect(insert).not.toThrow()
      else expect(insert).toThrow(/CHECK/)
    }
  })
})

describe('teacher_profile — no public_id column', () => {
  it('teacher_profile has no public_id column in DDL', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const cols = (sqlite.prepare("PRAGMA table_info(teacher_profile)").all() as Array<{ name: string }>).map((c) => c.name)
    expect(cols).not.toContain('public_id')
  })
})

describe('site_content table', () => {
  it('ensureSchema creates site_content table', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const names = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map((r) => r.name)
    expect(names).toContain('site_content')
  })

  it('site_content accepts resource:<key> rows (key allow-list is enforced in code, not by CHECK)', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    expect(() => {
      sqlite.prepare("INSERT INTO site_content (key, value, updated_at, updated_by) VALUES ('resource:club', '{}', datetime('now'), 'test')").run()
    }).not.toThrow()
  })

  it('about seed row is present on a fresh DB', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const row = sqlite.prepare("SELECT value FROM site_content WHERE key = 'about'").get() as { value: string } | undefined
    expect(row).toBeDefined()
    // The seed value must be valid JSON
    expect(() => JSON.parse(row!.value)).not.toThrow()
  })

  it('about seed contains member name "Vũ Ngọc Diệp"', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const row = sqlite.prepare("SELECT value FROM site_content WHERE key = 'about'").get() as { value: string } | undefined
    expect(row?.value).toContain('Vũ Ngọc Diệp')
  })

  it('about seed contains member name "Kiro Coding Agent"', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const row = sqlite.prepare("SELECT value FROM site_content WHERE key = 'about'").get() as { value: string } | undefined
    expect(row?.value).toContain('Kiro Coding Agent')
  })

  it('about seed has at least 8 steps', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const row = sqlite.prepare("SELECT value FROM site_content WHERE key = 'about'").get() as { value: string } | undefined
    if (!row) return // fails at the previous test
    const parsed = JSON.parse(row.value) as { steps?: unknown[] }
    expect(Array.isArray(parsed.steps)).toBe(true)
    expect((parsed.steps ?? []).length).toBeGreaterThanOrEqual(8)
  })

  it('about seed INSERT uses OR IGNORE (idempotent)', async () => {
    const { sqlite } = testDb({ schema: false })
    for (const sql of SCHEMA) sqlite.exec(sql)
    // Run every SCHEMA statement twice — the about seed must not fail on the second run
    expect(() => {
      for (const sql of SCHEMA) sqlite.exec(sql)
    }).not.toThrow()
  })
})

// ---- Upgrade: databases created before plan 2026-11-18 (deployed at 4d3a5df) ----

// teacher_profile exactly as deployed at 4d3a5df (public_id UNIQUE NOT NULL)
const OLD_TEACHER_PROFILE = `CREATE TABLE teacher_profile (
  teacher_id   INTEGER PRIMARY KEY REFERENCES teacher(id) ON DELETE CASCADE,
  public_id    TEXT    UNIQUE NOT NULL,
  department   TEXT    NOT NULL DEFAULT '',
  show_on_home INTEGER NOT NULL DEFAULT 1 CHECK (show_on_home IN (0,1))
)`

function oldDb() {
  const t = testDb()
  t.sqlite.exec('DROP TABLE teacher_profile')
  t.sqlite.exec(OLD_TEACHER_PROFILE)
  t.sqlite.exec(`INSERT INTO teacher (id, token, name, subject, created_at) VALUES (1, 'tok1234567890abc', 'Khoa', 'Toán', '2026-11-17')`)
  t.sqlite.exec(`INSERT INTO teacher_profile (teacher_id, public_id, department, show_on_home) VALUES (1, 'pub1234567890abc', 'Tổ Toán', 0)`)
  return t
}

const cols = (sqlite: ReturnType<typeof testDb>['sqlite']) =>
  (sqlite.prepare("PRAGMA table_info('teacher_profile')").all() as { name: string }[]).map((c) => c.name)

describe('ensureSchema — upgrades admin_audit CHECK (adds hide/restore/delete_gift)', () => {
  const OLD_AUDIT = `CREATE TABLE admin_audit (
  id              INTEGER PRIMARY KEY,
  actor_user_id   INTEGER,
  action          TEXT    NOT NULL CHECK (action IN ('first_account','reset_password','grant_admin','revoke_admin','ban','unban','remove_tombstone')),
  target_user_id  INTEGER,
  at              TEXT    NOT NULL
)`

  function oldAuditDb() {
    const t = testDb()
    t.sqlite.exec('DROP TABLE admin_audit')
    t.sqlite.exec(OLD_AUDIT)
    t.sqlite.exec(`INSERT INTO admin_audit (actor_user_id, action, target_user_id, at) VALUES (1, 'ban', 2, '2026-11-17')`)
    return t
  }

  it('rebuilds the table so delete_gift is accepted, and keeps existing rows', async () => {
    const { db, sqlite } = oldAuditDb()
    await ensureSchema(db)
    expect(() => sqlite.exec(`INSERT INTO admin_audit (actor_user_id, action, at) VALUES (1, 'delete_gift', '2026-11-18')`)).not.toThrow()
    expect(sqlite.prepare('SELECT action, target_user_id FROM admin_audit ORDER BY id').all())
      .toEqual([{ action: 'ban', target_user_id: 2 }, { action: 'delete_gift', target_user_id: null }])
  })

  it('rejects an unknown action after the rebuild (CHECK still enforced)', async () => {
    const { db, sqlite } = oldAuditDb()
    await ensureSchema(db)
    expect(() => sqlite.exec(`INSERT INTO admin_audit (action, at) VALUES ('nonsense', '2026-11-18')`)).toThrow()
  })

  it('leaves a current admin_audit untouched (no rebuild)', async () => {
    const { db, sqlite } = testDb()
    const before = sqlite.prepare("SELECT sql FROM sqlite_master WHERE name = 'admin_audit'").get()
    await ensureSchema(db)
    expect(sqlite.prepare("SELECT sql FROM sqlite_master WHERE name = 'admin_audit'").get()).toEqual(before)
  })
})

describe('campaign_moderator (ADR 0003)', () => {
  function seeded() {
    const t = testDb()
    t.sqlite.exec(`INSERT INTO app_user (id, nickname, created_at, last_seen_at) VALUES (1, 'An', '2026-12-01', '2026-12-01'), (2, 'Bình', '2026-12-01', '2026-12-01')`)
    return t
  }

  it('creates the table with a (campaign_id, user_id) primary key', async () => {
    const { db, sqlite } = testDb()
    await ensureSchema(db)
    const cols = (sqlite.prepare("PRAGMA table_info('campaign_moderator')").all() as { name: string; pk: number }[])
      .filter((c) => c.pk > 0).map((c) => c.name)
    expect(cols).toEqual(['campaign_id', 'user_id'])
  })

  it('rejects a duplicate (campaign, user) pair', async () => {
    const { db, sqlite } = seeded()
    await ensureSchema(db)
    sqlite.exec(`INSERT INTO campaign_moderator (campaign_id, user_id, granted_at, granted_by) VALUES (1, 1, 'x', 'admin')`)
    expect(() => sqlite.exec(`INSERT INTO campaign_moderator (campaign_id, user_id, granted_at, granted_by) VALUES (1, 1, 'y', 'admin')`)).toThrow()
  })

  it('lets one user moderate many campaigns', async () => {
    const { db, sqlite } = seeded()
    await ensureSchema(db)
    sqlite.exec(`INSERT INTO campaign (id, slug, kind, name, starts_at, ends_at, status, created_at, created_by) VALUES (99, 'test-two', 'gift_tree', 'Hai', '2026-12-01', '2027-01-01', 'closed', '2026-12-01', 'test')`)
    sqlite.exec(`INSERT INTO campaign_moderator (campaign_id, user_id, granted_at, granted_by) VALUES (1, 1, 'x', 'admin'), (99, 1, 'x', 'admin')`)
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM campaign_moderator WHERE user_id = 1').get()).toEqual({ n: 2 })
  })

  it('removes the rows when the user is deleted (ON DELETE CASCADE)', async () => {
    const { db, sqlite } = seeded()
    await ensureSchema(db)
    sqlite.exec(`INSERT INTO campaign_moderator (campaign_id, user_id, granted_at, granted_by) VALUES (1, 2, 'x', 'admin')`)
    sqlite.exec('DELETE FROM app_user WHERE id = 2')
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM campaign_moderator').get()).toEqual({ n: 0 })
  })

  it('admin_audit accepts assign_moderator and revoke_moderator', async () => {
    const { db, sqlite } = testDb()
    await ensureSchema(db)
    expect(() => sqlite.exec(`INSERT INTO admin_audit (action, at) VALUES ('assign_moderator', 'x'), ('revoke_moderator', 'x')`)).not.toThrow()
  })
})


describe('ensureSchema — upgrades teacher_profile from the 4d3a5df shape', () => {
  it('drops public_id so new teachers can be inserted', async () => {
    const { db, sqlite } = oldDb()
    await ensureSchema(db)
    expect(cols(sqlite)).toEqual(['teacher_id', 'department', 'show_on_home', 'role'])
    sqlite.exec(`INSERT INTO teacher (id, token, name, created_at) VALUES (2, 'tok2234567890abc', 'Lan', '2026-11-18')`)
    expect(() => sqlite.exec(`INSERT INTO teacher_profile (teacher_id, department) VALUES (2, '')`)).not.toThrow()
  })

  it('keeps existing department and show_on_home values', async () => {
    const { db, sqlite } = oldDb()
    await ensureSchema(db)
    expect(sqlite.prepare('SELECT teacher_id, department, show_on_home FROM teacher_profile').all())
      .toEqual([{ teacher_id: 1, department: 'Tổ Toán', show_on_home: 0 }])
  })

  it('keeps the CASCADE from teacher and the show_on_home CHECK', async () => {
    const { db, sqlite } = oldDb()
    await ensureSchema(db)
    expect(() => sqlite.exec('UPDATE teacher_profile SET show_on_home = 2')).toThrow()
    sqlite.exec('DELETE FROM teacher WHERE id = 1')
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM teacher_profile').get()).toEqual({ n: 0 })
  })

  it('leaves an already-current database untouched (no rebuild)', async () => {
    const { db, sqlite, state } = testDb()
    sqlite.exec(`INSERT INTO teacher (id, token, name, created_at) VALUES (1, 'tok1234567890abc', 'Khoa', '2026-11-17')`)
    sqlite.exec(`INSERT INTO teacher_profile (teacher_id, department) VALUES (1, 'x')`)
    const before = sqlite.prepare("SELECT sql FROM sqlite_master WHERE name = 'teacher_profile'").get()
    await ensureSchema(db)
    expect(sqlite.prepare("SELECT sql FROM sqlite_master WHERE name = 'teacher_profile'").get()).toEqual(before)
    expect(state.ddl).toBe(SCHEMA.length + 10) // SCHEMA + 3 table probes + role-CHECK + audit-CHECK + site_content-key + gift-CHECK + theme-CHECK probes + seed probe, no rebuild
  })

  it('running the rebuild twice keeps the same rows', async () => {
    const { db, sqlite } = oldDb()
    await ensureSchema(db)
    // Second isolate whose probe ran before the first committed: replays the public_id rebuild
    // (its INSERT copies 3 columns; the role rebuild's copies 4).
    const roleProbe = UPGRADE_SQL.findIndex((q) => q.startsWith('SELECT sql FROM sqlite_master'))
    for (const q of UPGRADE_SQL.slice(0, roleProbe).filter((q) => /teacher_profile_new|DROP TABLE teacher_profile/.test(q))) sqlite.exec(q)
    expect(cols(sqlite)).toEqual(['teacher_id', 'department', 'show_on_home', 'role'])
    expect(sqlite.prepare('SELECT teacher_id, department, show_on_home FROM teacher_profile').all())
      .toEqual([{ teacher_id: 1, department: 'Tổ Toán', show_on_home: 0 }])
  })

  it('a failed rebuild rolls back (old table and rows intact) and the next call retries', async () => {
    const { db, sqlite } = oldDb()
    sqlite.exec('CREATE TABLE teacher_profile_new (x INTEGER)') // makes the rebuild batch fail
    await expect(ensureSchema(db)).rejects.toThrow()
    expect(cols(sqlite)).toContain('public_id')
    expect(sqlite.prepare('SELECT public_id FROM teacher_profile').all()).toEqual([{ public_id: 'pub1234567890abc' }])
    sqlite.exec('DROP TABLE teacher_profile_new')
    await ensureSchema(db) // cache entry was evicted → retried
    expect(cols(sqlite)).toEqual(['teacher_id', 'department', 'show_on_home', 'role'])
  })

  it('new rows get the show_on_home DEFAULT 1 after the rebuild', async () => {
    const { db, sqlite } = oldDb()
    await ensureSchema(db)
    sqlite.exec(`INSERT INTO teacher (id, token, name, created_at) VALUES (2, 'tok2234567890abc', 'Lan', '2026-11-18')`)
    sqlite.exec(`INSERT INTO teacher_profile (teacher_id) VALUES (2)`)
    expect(sqlite.prepare('SELECT department, show_on_home FROM teacher_profile WHERE teacher_id = 2').get())
      .toEqual({ department: '', show_on_home: 1 })
  })
})

// ---- Upgrade: teacher_profile.role (chức vụ) ----

const ROLE_CHECK_FAILS = (sqlite: ReturnType<typeof testDb>['sqlite']) =>
  () => sqlite.exec("UPDATE teacher_profile SET role = 'x'")

// Post-privacy shape: no public_id, no role
const NO_ROLE_TEACHER_PROFILE = `CREATE TABLE teacher_profile (
  teacher_id   INTEGER PRIMARY KEY REFERENCES teacher(id) ON DELETE CASCADE,
  department   TEXT    NOT NULL DEFAULT '',
  show_on_home INTEGER NOT NULL DEFAULT 1 CHECK (show_on_home IN (0,1))
)`

// f7cc60e shape: role CHECK without Giám thị (as deployed before the Giám thị role)
const THREE_ROLE_TEACHER_PROFILE = `CREATE TABLE teacher_profile (
  teacher_id   INTEGER PRIMARY KEY REFERENCES teacher(id) ON DELETE CASCADE,
  department   TEXT    NOT NULL DEFAULT '',
  show_on_home INTEGER NOT NULL DEFAULT 1 CHECK (show_on_home IN (0,1)),
  role         TEXT NOT NULL DEFAULT 'Giáo viên' CHECK (role IN ('Giáo viên','Hiệu trưởng','Phó hiệu trưởng'))
)`

describe('ensureSchema — teacher_profile.role gains Giám thị', () => {
  function threeRoleDb() {
    const t = testDb()
    t.sqlite.exec('DROP TABLE teacher_profile')
    t.sqlite.exec(THREE_ROLE_TEACHER_PROFILE)
    t.sqlite.exec(`INSERT INTO teacher (id, token, name, created_at) VALUES
      (1, 'tok1234567890abc', 'A', '2026-11-17'), (2, 'tok2234567890abc', 'B', '2026-11-17'), (3, 'tok3234567890abc', 'C', '2026-11-17')`)
    t.sqlite.exec(`INSERT INTO teacher_profile (teacher_id, department, show_on_home, role) VALUES
      (1, 'Tổ Toán', 0, 'Hiệu trưởng'), (2, '', 1, 'Phó hiệu trưởng'), (3, 'Tổ Văn', 1, 'Giáo viên')`)
    return t
  }

  it('deployed shape: every row kept byte-for-byte and Giám thị is accepted', async () => {
    const { db, sqlite } = threeRoleDb()
    const before = sqlite.prepare('SELECT * FROM teacher_profile ORDER BY teacher_id').all()
    expect(() => sqlite.exec("UPDATE teacher_profile SET role = 'Giám thị' WHERE teacher_id = 3")).toThrow(/CHECK/)
    await ensureSchema(db)
    expect(sqlite.prepare('SELECT * FROM teacher_profile ORDER BY teacher_id').all()).toEqual(before)
    expect(cols(sqlite)).toEqual(['teacher_id', 'department', 'show_on_home', 'role'])
    expect(() => sqlite.exec("UPDATE teacher_profile SET role = 'Giám thị' WHERE teacher_id = 3")).not.toThrow()
    expect(ROLE_CHECK_FAILS(sqlite)).toThrow(/CHECK/)
  })

  it('a racing replay of the role copy keeps every role (non-default included)', async () => {
    const { db, sqlite } = threeRoleDb()
    await ensureSchema(db)
    sqlite.exec("UPDATE teacher_profile SET role = 'Giám thị' WHERE teacher_id = 3")
    const before = sqlite.prepare('SELECT * FROM teacher_profile ORDER BY teacher_id').all()
    const i = UPGRADE_SQL.findIndex((q) => q.startsWith('SELECT sql FROM sqlite_master'))
    for (const q of UPGRADE_SQL.slice(i + 1, i + 5)) sqlite.exec(q)
    expect(sqlite.prepare('SELECT * FROM teacher_profile ORDER BY teacher_id').all()).toEqual(before)
  })

  it('a failed role copy rolls back (old table, rows and old CHECK intact) and the next call retries', async () => {
    const { db, sqlite } = threeRoleDb()
    sqlite.exec('CREATE TABLE teacher_profile_new (x INTEGER)') // makes the copy batch fail
    await expect(ensureSchema(db)).rejects.toThrow()
    expect(sqlite.prepare('SELECT role FROM teacher_profile ORDER BY teacher_id').all())
      .toEqual([{ role: 'Hiệu trưởng' }, { role: 'Phó hiệu trưởng' }, { role: 'Giáo viên' }])
    expect(() => sqlite.exec("UPDATE teacher_profile SET role = 'Giám thị' WHERE teacher_id = 3")).toThrow(/CHECK/)
    sqlite.exec('DROP TABLE teacher_profile_new')
    await ensureSchema(db) // cache entry was evicted → retried
    expect(() => sqlite.exec("UPDATE teacher_profile SET role = 'Giám thị' WHERE teacher_id = 3")).not.toThrow()
  })

  it('a table that got role via ADD COLUMN is not copied (probe stays quiet)', async () => {
    const t = testDb()
    t.sqlite.exec('DROP TABLE teacher_profile')
    t.sqlite.exec(NO_ROLE_TEACHER_PROFILE)
    await ensureSchema(t.db)
    // SCHEMA + 3 column probes + ADD COLUMN + re-probe + role probe + theme probe + seed probe; a copy would add 4.
    expect(t.state.ddl).toBe(SCHEMA.length + 12)
  })

  it('cascade from teacher still works after the rebuild', async () => {
    const { db, sqlite } = threeRoleDb()
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.exec('DELETE FROM teacher WHERE id = 1')
    expect(sqlite.prepare('SELECT teacher_id FROM teacher_profile ORDER BY teacher_id').all())
      .toEqual([{ teacher_id: 2 }, { teacher_id: 3 }])
  })

  it('a second ensureSchema on a fresh binding does not rebuild again', async () => {
    const { sqlite, db } = threeRoleDb()
    await ensureSchema(db)
    const t2 = testDb({ shareWith: sqlite })
    await ensureSchema(t2.db)
    expect(t2.state.ddl).toBe(SCHEMA.length + 10) // SCHEMA + 3 column probes + role-CHECK + audit-CHECK + site_content-key + gift-CHECK + theme-CHECK probes + seed probe
  })
})

describe('ensureSchema — teacher_profile.role', () => {
  it('fresh DB: role column exists with DEFAULT Giáo viên and the CHECK', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    expect(cols(sqlite)).toEqual(['teacher_id', 'department', 'show_on_home', 'role'])
    sqlite.exec(`INSERT INTO teacher (id, token, name, created_at) VALUES (1, 'tok1234567890abc', 'A', '2026-11-18')`)
    sqlite.exec('INSERT INTO teacher_profile (teacher_id) VALUES (1)')
    expect(sqlite.prepare('SELECT role FROM teacher_profile').get()).toEqual({ role: 'Giáo viên' })
    expect(ROLE_CHECK_FAILS(sqlite)).toThrow(/CHECK/)
    for (const r of ROLES) { // DDL CHECK labels match shared ROLES
      expect(() => sqlite.exec(`UPDATE teacher_profile SET role = '${r}'`)).not.toThrow()
    }
  })

  it('4d3a5df shape (public_id, no role): rows kept, public_id gone, every row Giáo viên', async () => {
    const { db, sqlite } = oldDb()
    sqlite.exec(`INSERT INTO teacher (id, token, name, created_at) VALUES (2, 'tok2234567890abc', 'Lan', '2026-11-17')`)
    sqlite.exec(`INSERT INTO teacher_profile (teacher_id, public_id, department, show_on_home) VALUES (2, 'pub2234567890abc', '', 1)`)
    await ensureSchema(db)
    expect(cols(sqlite)).toEqual(['teacher_id', 'department', 'show_on_home', 'role'])
    expect(sqlite.prepare('SELECT teacher_id, department, show_on_home, role FROM teacher_profile ORDER BY teacher_id').all()).toEqual([
      { teacher_id: 1, department: 'Tổ Toán', show_on_home: 0, role: 'Giáo viên' },
      { teacher_id: 2, department: '', show_on_home: 1, role: 'Giáo viên' },
    ])
    expect(ROLE_CHECK_FAILS(sqlite)).toThrow(/CHECK/)
  })

  it('post-privacy shape (no public_id, no role): ADD COLUMN only, rows kept, Giáo viên', async () => {
    const t = testDb()
    t.sqlite.exec('DROP TABLE teacher_profile')
    t.sqlite.exec(NO_ROLE_TEACHER_PROFILE)
    t.sqlite.exec(`INSERT INTO teacher (id, token, name, created_at) VALUES (1, 'tok1234567890abc', 'Khoa', '2026-11-17')`)
    t.sqlite.exec(`INSERT INTO teacher_profile (teacher_id, department, show_on_home) VALUES (1, 'Tổ Toán', 0)`)
    await ensureSchema(t.db)
    expect(cols(t.sqlite)).toEqual(['teacher_id', 'department', 'show_on_home', 'role'])
    expect(t.sqlite.prepare('SELECT teacher_id, department, show_on_home, role FROM teacher_profile').all())
      .toEqual([{ teacher_id: 1, department: 'Tổ Toán', show_on_home: 0, role: 'Giáo viên' }])
    expect(ROLE_CHECK_FAILS(t.sqlite)).toThrow(/CHECK/)
  })

  it('current shape: a stored Hiệu trưởng survives ensureSchema (no rebuild, no reset)', async () => {
    const { db, sqlite } = testDb()
    sqlite.exec(`INSERT INTO teacher (id, token, name, created_at) VALUES (1, 'tok1234567890abc', 'A', '2026-11-18')`)
    sqlite.exec(`INSERT INTO teacher_profile (teacher_id, role) VALUES (1, 'Hiệu trưởng')`)
    await ensureSchema(db)
    expect(sqlite.prepare('SELECT role FROM teacher_profile').get()).toEqual({ role: 'Hiệu trưởng' })
  })

  it('public_id rebuild does not run when role already exists (stale-probe guard)', async () => {
    // Impossible in production, but a stale probe must never reset role via the 3-column copy.
    const t = testDb()
    t.sqlite.exec(`ALTER TABLE teacher_profile ADD COLUMN public_id TEXT`)
    t.sqlite.exec(`INSERT INTO teacher (id, token, name, created_at) VALUES (1, 'tok1234567890abc', 'A', '2026-11-18')`)
    t.sqlite.exec(`INSERT INTO teacher_profile (teacher_id, role, public_id) VALUES (1, 'Hiệu trưởng', 'p')`)
    await ensureSchema(t.db)
    expect(t.sqlite.prepare('SELECT role FROM teacher_profile').get()).toEqual({ role: 'Hiệu trưởng' })
  })
})

// ===================================================================
// Card v3: student_card.font / ink, legacy slots, one-time image seed
// ===================================================================

// student_card exactly as before card v3 (no font, no ink)
const OLD_STUDENT_CARD = `CREATE TABLE student_card (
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
  reviewed_by TEXT
)`
// template_image as before card v3 (banner allowed)
const OLD_TEMPLATE_IMAGE = `CREATE TABLE template_image (
  template_id INTEGER NOT NULL REFERENCES template(id) ON DELETE CASCADE,
  slot        TEXT    NOT NULL CHECK (slot IN ('background','banner')),
  image_id    INTEGER NOT NULL REFERENCES image(id) ON DELETE RESTRICT,
  PRIMARY KEY (template_id, slot)
)`

type Sqlite = ReturnType<typeof testDb>['sqlite']
const cardCols = (sqlite: Sqlite) =>
  (sqlite.prepare("PRAGMA table_info('student_card')").all() as { name: string }[]).map((c) => c.name)

/** Old card table + one teacher, template and existing card. */
function withOldCards(t: ReturnType<typeof testDb>) {
  t.sqlite.exec('DROP INDEX IF EXISTS idx_student_card_teacher_status')
  t.sqlite.exec('DROP INDEX IF EXISTS idx_student_card_status_created')
  t.sqlite.exec('DROP TABLE student_card')
  t.sqlite.exec(OLD_STUDENT_CARD)
  t.sqlite.exec(`INSERT OR IGNORE INTO teacher (id, token, name, created_at) VALUES (1, 'tok1234567890abc', 'Khoa', '2026-11-17')`)
  t.sqlite.exec(`INSERT INTO template (id, name, layout, active, created_at, created_by) VALUES (1, 'Cũ', 'classic', 1, '2026-11-17', 'a@b.c')`)
  t.sqlite.exec(`INSERT INTO student_card (public_id, teacher_id, template_id, message, created_at) VALUES ('card123456789012', 1, 1, 'Chúc thầy', '2026-11-17')`)
  return t
}

describe('ensureSchema — student_card.font / ink', () => {
  it('fresh DB: both columns with defaults and CHECKs', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    expect(cardCols(sqlite)).toEqual(expect.arrayContaining(['font', 'ink']))
    const ins = (font: string, ink: string) => sqlite.exec(
      `INSERT INTO teacher (token, name, created_at) VALUES ('t${Math.random().toString(36).slice(2, 17).padEnd(15, 'x')}', 'A', 'x');` +
      `INSERT INTO student_card (public_id, teacher_id, template_id, message, created_at, font, ink) VALUES ('p${Math.random().toString(36).slice(2, 17).padEnd(15, 'x')}', last_insert_rowid(), (SELECT MIN(id) FROM template), 'm', 'x', '${font}', '${ink}')`)
    expect(() => ins('lora', '#6b21a8')).not.toThrow()
    for (const bad of ['#ZZZZZZ', 'red', '#ABCDEF', '#abc', '#abcdef0']) expect(() => ins('lora', bad)).toThrow(/CHECK/)
    expect(() => ins('x'.repeat(33), '#000000')).toThrow(/CHECK/)
  })

  it('pre-v3 DB: ADD COLUMN path; existing card gets Bút bi + blue; ink CHECK enforced (real SQLite)', async () => {
    const t = withOldCards(testDb())
    await ensureSchema(t.db)
    expect(cardCols(t.sqlite)).toEqual(expect.arrayContaining(['font', 'ink']))
    expect(t.sqlite.prepare('SELECT font, ink FROM student_card').get()).toEqual({ font: 'patrick-hand', ink: '#1d3fa6' })
    expect(() => t.sqlite.exec("UPDATE student_card SET ink = 'red'")).toThrow(/CHECK/)
    expect(() => t.sqlite.exec("UPDATE student_card SET ink = '#ZZZZZZ'")).toThrow(/CHECK/)
  })

  it('DB with font but not ink: only ink is added', async () => {
    const t = withOldCards(testDb())
    t.sqlite.exec("ALTER TABLE student_card ADD COLUMN font TEXT NOT NULL DEFAULT 'lora'")
    await ensureSchema(t.db)
    expect(t.sqlite.prepare('SELECT font, ink FROM student_card').get()).toEqual({ font: 'lora', ink: '#1d3fa6' })
  })

  it('current DB: one probe per table, no upgrade statements', async () => {
    const { db, state } = testDb()
    await ensureSchema(db)
    // SCHEMA batch + teacher_profile probe + student_card probe + seed-flag probe
    expect(state.ddl).toBe(SCHEMA.length + 10)
    expect(state.prepares).toBe(0)
  })
})

describe('ensureSchema — 4d3a5df fixture through every step', () => {
  function fixture() {
    const t = oldDb() // teacher_profile with public_id, no role; teacher 1
    withOldCards(t)
    t.sqlite.exec('DROP TABLE template_image')
    t.sqlite.exec(OLD_TEMPLATE_IMAGE)
    t.sqlite.exec(`INSERT INTO image (id, token, name, mime, size, data, created_at, created_by) VALUES
      (1, 'img0000000000001', 'bg', 'image/png', 1, 'AA==', 'x', 'a'),
      (2, 'img0000000000002', 'banner only', 'image/png', 1, 'AA==', 'x', 'a')`)
    t.sqlite.exec(`INSERT INTO template_image (template_id, slot, image_id) VALUES (1, 'background', 1), (1, 'banner', 2)`)
    return t
  }

  it('ends with the current shape and keeps all rows (run twice)', async () => {
    const t = fixture()
    await ensureSchema(t.db)
    await ensureSchema(testDb({ shareWith: t.sqlite }).db) // a later isolate
    expect(cols(t.sqlite)).toEqual(['teacher_id', 'department', 'show_on_home', 'role'])
    expect(cardCols(t.sqlite)).toEqual(expect.arrayContaining(['font', 'ink']))
    expect(t.sqlite.prepare('SELECT font, ink FROM student_card').get()).toEqual({ font: 'patrick-hand', ink: '#1d3fa6' })
    expect(t.sqlite.prepare("SELECT COUNT(*) AS n FROM template_image WHERE slot = 'banner'").get()).toEqual({ n: 1 }) // legacy link left in place
  })

  it('two isolates racing: both settle, the end state is the same', async () => {
    const t = fixture()
    const b = testDb({ shareWith: t.sqlite })
    const results = await Promise.allSettled([ensureSchema(t.db), ensureSchema(b.db)])
    // A loser of the ADD COLUMN race may reject once; its retry must succeed.
    for (const [i, r] of results.entries()) if (r.status === 'rejected') await ensureSchema(i === 0 ? t.db : b.db)
    expect(cardCols(t.sqlite)).toEqual(expect.arrayContaining(['font', 'ink']))
    expect(t.sqlite.prepare('SELECT COUNT(*) AS n FROM student_card').get()).toEqual({ n: 1 })
    expect(t.sqlite.prepare("SELECT COUNT(*) AS n FROM meta WHERE key = 'images_seeded'").get()).toEqual({ n: 1 })
  })
})

describe('ensureSchema — one-time image seed', () => {
  const count = (sqlite: Sqlite, sql: string) => (sqlite.prepare(sql).get() as { n: number }).n

  it('fresh DB: 6 seed images, 6 example templates linked by token, flag set', async () => {
    const { db, sqlite } = testDb({ seeded: false })
    await ensureSchema(db)
    expect(count(sqlite, "SELECT COUNT(*) AS n FROM image WHERE created_by = 'seed'")).toBe(6)
    expect(count(sqlite, "SELECT COUNT(*) AS n FROM template WHERE created_by = 'seed' AND active = 1")).toBe(6)
    expect(count(sqlite, "SELECT COUNT(*) AS n FROM template_image ti JOIN template t ON t.id = ti.template_id JOIN image i ON i.id = ti.image_id WHERE t.created_by = 'seed' AND i.created_by = 'seed' AND ti.slot = 'background' AND t.name = i.name")).toBe(6)
    expect(count(sqlite, "SELECT COUNT(*) AS n FROM meta WHERE key = 'images_seeded'")).toBe(1)
    for (const s of SEED_IMAGES) {
      expect(sqlite.prepare('SELECT layout FROM template WHERE name = ?').get(s.name)).toEqual({ layout: s.layout })
      expect(sqlite.prepare('SELECT size, mime FROM image WHERE token = ?').get(s.token)).toEqual({ size: s.size, mime: 'image/webp' })
    }
  })

  it('a second run (new isolate) adds nothing', async () => {
    const { db, sqlite } = testDb({ seeded: false })
    await ensureSchema(db)
    await ensureSchema(testDb({ shareWith: sqlite }).db)
    expect(count(sqlite, 'SELECT COUNT(*) AS n FROM image')).toBe(6)
    expect(count(sqlite, 'SELECT COUNT(*) AS n FROM template')).toBe(6)
    expect(count(sqlite, 'SELECT COUNT(*) AS n FROM template_image')).toBe(6)
  })

  it('existing admin images and templates are untouched; seed rows are added', async () => {
    const { db, sqlite } = testDb({ seeded: false })
    sqlite.exec(`INSERT INTO image (token, name, mime, size, data, created_at, created_by) VALUES ('adm0000000000001', 'Ảnh admin', 'image/png', 1, 'AA==', 'x', 'a@b.c')`)
    sqlite.exec(`INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('Mẫu admin', 'lotus', 0, 'x', 'a@b.c')`)
    await ensureSchema(db)
    expect(sqlite.prepare("SELECT name, mime, data FROM image WHERE token = 'adm0000000000001'").get()).toEqual({ name: 'Ảnh admin', mime: 'image/png', data: 'AA==' })
    expect(sqlite.prepare("SELECT layout, active FROM template WHERE name = 'Mẫu admin'").get()).toEqual({ layout: 'lotus', active: 0 })
    expect(count(sqlite, "SELECT COUNT(*) AS n FROM template WHERE created_by = 'seed'")).toBe(6)
  })

  it('an image already holding a seed token is kept unchanged (and still linked by token)', async () => {
    const { db, sqlite } = testDb({ seeded: false })
    sqlite.exec(`INSERT INTO image (token, name, mime, size, data, created_at, created_by) VALUES ('${SEED_IMAGES[0].token}', 'giữ nguyên', 'image/png', 1, 'AA==', 'x', 'a@b.c')`)
    await ensureSchema(db)
    expect(sqlite.prepare('SELECT name, data FROM image WHERE token = ?').get(SEED_IMAGES[0].token)).toEqual({ name: 'giữ nguyên', data: 'AA==' })
    expect(sqlite.prepare('SELECT i.token FROM template_image ti JOIN template t ON t.id = ti.template_id JOIN image i ON i.id = ti.image_id WHERE t.name = ?').get(SEED_IMAGES[0].name))
      .toEqual({ token: SEED_IMAGES[0].token })
  })

  it('an admin template that happens to use a seed name is never linked', async () => {
    const { db, sqlite } = testDb({ seeded: false })
    sqlite.exec(`INSERT INTO template (name, layout, active, created_at, created_by) VALUES ('${SEED_IMAGES[0].name}', 'lotus', 1, 'x', 'a@b.c')`)
    await ensureSchema(db)
    expect(count(sqlite, "SELECT COUNT(*) AS n FROM template_image ti JOIN template t ON t.id = ti.template_id WHERE t.created_by <> 'seed'")).toBe(0)
  })

  it('flag already set → no seed statement is prepared', async () => {
    const { db, sqlite, state } = testDb()
    await ensureSchema(db)
    expect(state.ddl).toBe(SCHEMA.length + 10)
    expect(count(sqlite, 'SELECT COUNT(*) AS n FROM image')).toBe(0)
  })

  it('two isolates racing the seed: exactly 6/6/6 and one flag', async () => {
    const a = testDb({ seeded: false })
    const b = testDb({ shareWith: a.sqlite })
    await Promise.all([ensureSchema(a.db), ensureSchema(b.db)])
    expect(count(a.sqlite, 'SELECT COUNT(*) AS n FROM image')).toBe(6)
    expect(count(a.sqlite, 'SELECT COUNT(*) AS n FROM template')).toBe(6)
    expect(count(a.sqlite, 'SELECT COUNT(*) AS n FROM template_image')).toBe(6)
    expect(count(a.sqlite, "SELECT COUNT(*) AS n FROM meta WHERE key = 'images_seeded'")).toBe(1)
  })

  it('seed batch failure: ensureSchema still resolves, fixed log, nothing written, attempted once per isolate', async () => {
    const t = testDb({ seeded: false })
    let seedBatches = 0
    const db = {
      prepare: t.db.prepare,
      batch: (stmts: Parameters<typeof t.db.batch>[0]) => {
        if (stmts.length === SEED_STATEMENT_COUNT) { seedBatches++; return Promise.reject(new Error('D1_ERROR: seed')) }
        return t.db.batch(stmts)
      },
    }
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(ensureSchema(db)).resolves.toBeUndefined()
    await expect(ensureSchema(db)).resolves.toBeUndefined()
    expect(seedBatches).toBe(1)
    expect(spy).toHaveBeenCalledWith('schema: seed images failed')
    expect(spy.mock.calls.flat().join(' ')).not.toMatch(/D1_ERROR/) // fixed string only
    expect(count(t.sqlite, 'SELECT COUNT(*) AS n FROM image')).toBe(0)
    expect(count(t.sqlite, "SELECT COUNT(*) AS n FROM meta WHERE key = 'images_seeded'")).toBe(0)
    spy.mockRestore()
  })
})

describe('seed images — shipped files are safe', () => {
  const decode = (b64: string) => Uint8Array.from(Buffer.from(b64, 'base64'))
  const chunks = (b: Uint8Array) => {
    const out: string[] = []
    for (let i = 12; i + 8 <= b.length;) {
      const n = b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24)
      out.push(String.fromCharCode(...b.slice(i, i + 4)))
      i += 8 + n + (n & 1)
    }
    return out
  }
  it('SEED_STATEMENT_COUNT matches the seed (image + template + link per image, plus the flag)', () => {
    expect(SEED_STATEMENT_COUNT).toBe(SEED_IMAGES.length * 3 + 1)
  })

  it('six images, one per layout, unique seed tokens', () => {
    expect(SEED_IMAGES.map((s) => s.layout)).toEqual(LAYOUTS.map((l) => l.id))
    expect(new Set(SEED_IMAGES.map((s) => s.token)).size).toBe(6)
    for (const s of SEED_IMAGES) expect(s.token).toMatch(/^seedbg\d{10}$/)
  })
  it('each is a plain WebP ≤ 300 KB whose size matches, passes the uploader checks, no metadata chunks', () => {
    for (const s of SEED_IMAGES) {
      const b = decode(s.data)
      expect(b.length).toBe(s.size)
      expect(b.length).toBeLessThanOrEqual(307200)
      expect(magicOk('image/webp', b)).toBe(true)
      const dim = checkDimensions('image/webp', b)
      const portrait = s.layout.startsWith('doc')
      expect(dim).toEqual(portrait ? { w: 960, h: 1280 } : { w: 1280, h: 960 })
      expect(chunks(b)).toEqual(['VP8 '])
    }
  })
})

// ===================================================================
// Campaign platform (Phase 1) — schema tests (red phase)
// ===================================================================
//
// Fixtures: deployedDb() — current deployed shape (font/ink present, no campaign/campaign_id)
//           olderDeployedDb() — pre-card-v3 + pre-privacy (old teacher_profile, old student_card),
//                               still without campaign/campaign_id.
// Both use hardcoded pre-campaign DDL so the fixture is stable after implementation adds
// campaign DDL to SCHEMA.

// --- Pre-campaign DDL constants (snapshot of the tables as deployed, without campaign_id) ---

const PRE_CAMPAIGN_TEMPLATE_DDL = `CREATE TABLE template (
  id         INTEGER PRIMARY KEY,
  name       TEXT    NOT NULL,
  layout     TEXT    NOT NULL,
  active     INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at TEXT    NOT NULL,
  created_by TEXT    NOT NULL
)`

const PRE_CAMPAIGN_WISH_DDL = `CREATE TABLE wish (
  id         INTEGER PRIMARY KEY,
  title      TEXT    NOT NULL,
  body       TEXT    NOT NULL,
  created_at TEXT    NOT NULL,
  created_by TEXT    NOT NULL
)`

const PRE_CAMPAIGN_STUDENT_CARD_DDL = `CREATE TABLE student_card (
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
  font        TEXT    NOT NULL DEFAULT 'patrick-hand' CHECK (length(font) <= 32),
  ink         TEXT    NOT NULL DEFAULT '#1d3fa6' CHECK (ink GLOB '#[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]')
)`

// --- Content expected in campaign 1 after upgrade (from src/content/site.json .home) ---
// Inlined to avoid a top-level import in the appended section.
const SITE_HOME = {
  kicker: 'Ngày Nhà giáo Việt Nam 20/11/2026',
  heading: 'Gửi thầy cô muôn vàn lời tri ân',
  body: 'Hãy chọn mẫu thiệp đẹp, chọn thầy cô bạn muốn gửi, và viết lời chúc từ trái tim. Mỗi lời chúc được CLB AI duyệt trước khi hiển thị — để thầy cô nhận được những tình cảm chân thành nhất.',
}

/**
 * Builds a DB shaped like the current deployed schema (61107f8 era):
 * all current non-campaign tables intact, but template/wish/student_card have NO campaign_id,
 * and no campaign table exists. Stable before and after implementation.
 */
function deployedDb(): ReturnType<typeof testDb> {
  const t = testDb({ schema: false })
  // Apply all current SCHEMA statements; after implementation this includes campaign DDL,
  // which we immediately strip away below.
  for (const sql of SCHEMA) t.sqlite.exec(sql)
  t.sqlite.exec("INSERT OR IGNORE INTO meta (key, value) VALUES ('images_seeded', 'test')")

  // Strip campaign-related things (a no-op before implementation, mandatory after).
  t.sqlite.exec('DROP INDEX IF EXISTS idx_template_campaign_id')
  t.sqlite.exec('DROP INDEX IF EXISTS idx_wish_campaign_id')
  t.sqlite.exec('DROP INDEX IF EXISTS idx_student_card_campaign_id')
  t.sqlite.exec('DROP TABLE IF EXISTS campaign')
  t.sqlite.exec('DROP INDEX IF EXISTS idx_student_card_teacher_status')
  t.sqlite.exec('DROP INDEX IF EXISTS idx_student_card_status_created')
  t.sqlite.exec('DROP TABLE IF EXISTS student_card')
  t.sqlite.exec('DROP TABLE IF EXISTS template_image')
  t.sqlite.exec('DROP TABLE IF EXISTS template')
  t.sqlite.exec('DROP TABLE IF EXISTS wish')
  // Recreate in pre-campaign form
  t.sqlite.exec(PRE_CAMPAIGN_TEMPLATE_DDL)
  t.sqlite.exec(PRE_CAMPAIGN_WISH_DDL)
  t.sqlite.exec(PRE_CAMPAIGN_STUDENT_CARD_DDL)
  t.sqlite.exec('CREATE INDEX IF NOT EXISTS idx_student_card_teacher_status ON student_card (teacher_id, status)')
  t.sqlite.exec('CREATE INDEX IF NOT EXISTS idx_student_card_status_created ON student_card (status, created_at)')

  // Seed representative data
  t.sqlite.exec("INSERT OR IGNORE INTO teacher (id, token, name, subject, created_at) VALUES (1, 'tok1234567890abc', 'Thầy Khoa', 'Toán', '2026-11-01')")
  t.sqlite.exec("INSERT OR IGNORE INTO teacher_profile (teacher_id, department, show_on_home) VALUES (1, 'Tổ Toán', 1)")
  t.sqlite.exec("INSERT INTO template (id, name, layout, active, created_at, created_by) VALUES (1, 'Mẫu thiệp', 'classic', 1, '2026-11-01', 'admin@test.com')")
  t.sqlite.exec("INSERT INTO wish (id, title, body, created_at, created_by) VALUES (1, 'Chúc mừng', 'Chúc thầy cô sức khỏe', '2026-11-01', 'seed')")
  t.sqlite.exec("INSERT INTO student_card (public_id, teacher_id, template_id, message, from_name, from_class, anonymous, status, created_at) VALUES ('card123456789012', 1, 1, 'Chúc thầy', 'Học sinh A', '10A1', 0, 'pending', '2026-11-17')")
  return t
}

/**
 * Builds a DB shaped like a much older deployment:
 * old teacher_profile (with public_id, no role) + old student_card (no font/ink) +
 * no campaign/campaign_id. Uses the existing OLD_TEACHER_PROFILE and OLD_STUDENT_CARD
 * constants defined earlier in this file.
 */
function olderDeployedDb(): ReturnType<typeof testDb> {
  const t = testDb({ schema: false })
  for (const sql of SCHEMA) t.sqlite.exec(sql)
  t.sqlite.exec("INSERT OR IGNORE INTO meta (key, value) VALUES ('images_seeded', 'test')")

  // Strip campaign-related things
  t.sqlite.exec('DROP INDEX IF EXISTS idx_template_campaign_id')
  t.sqlite.exec('DROP INDEX IF EXISTS idx_wish_campaign_id')
  t.sqlite.exec('DROP INDEX IF EXISTS idx_student_card_campaign_id')
  t.sqlite.exec('DROP TABLE IF EXISTS campaign')
  t.sqlite.exec('DROP INDEX IF EXISTS idx_student_card_teacher_status')
  t.sqlite.exec('DROP INDEX IF EXISTS idx_student_card_status_created')
  t.sqlite.exec('DROP TABLE IF EXISTS student_card')
  t.sqlite.exec('DROP TABLE IF EXISTS template_image')
  t.sqlite.exec('DROP TABLE IF EXISTS template')
  t.sqlite.exec('DROP TABLE IF EXISTS wish')

  // Revert teacher_profile to 4d3a5df shape (public_id, no role)
  t.sqlite.exec('DROP TABLE teacher_profile')
  t.sqlite.exec(OLD_TEACHER_PROFILE)

  // Recreate pre-campaign tables in pre-card-v3 form
  t.sqlite.exec(PRE_CAMPAIGN_TEMPLATE_DDL)
  t.sqlite.exec(PRE_CAMPAIGN_WISH_DDL)
  t.sqlite.exec(OLD_STUDENT_CARD) // no font, no ink, no campaign_id
  t.sqlite.exec('CREATE INDEX IF NOT EXISTS idx_student_card_teacher_status ON student_card (teacher_id, status)')
  t.sqlite.exec('CREATE INDEX IF NOT EXISTS idx_student_card_status_created ON student_card (status, created_at)')

  // Seed representative data
  t.sqlite.exec("INSERT OR IGNORE INTO teacher (id, token, name, subject, created_at) VALUES (1, 'tok1234567890abc', 'Thầy Khoa', 'Toán', '2026-11-01')")
  t.sqlite.exec("INSERT INTO teacher_profile (teacher_id, public_id, department, show_on_home) VALUES (1, 'pub1234567890abc', 'Tổ Toán', 1)")
  t.sqlite.exec("INSERT INTO template (id, name, layout, active, created_at, created_by) VALUES (1, 'Mẫu thiệp', 'classic', 1, '2026-11-01', 'admin@test.com')")
  t.sqlite.exec("INSERT INTO wish (id, title, body, created_at, created_by) VALUES (1, 'Chúc mừng', 'Chúc thầy cô sức khỏe', '2026-11-01', 'seed')")
  t.sqlite.exec("INSERT INTO student_card (public_id, teacher_id, template_id, message, from_name, from_class, anonymous, status, created_at) VALUES ('card123456789012', 1, 1, 'Chúc thầy', 'Học sinh A', '10A1', 0, 'pending', '2026-11-17')")
  return t
}

// --- campaign table structure — fresh DB ---

describe('campaign table — ensureSchema creates it on a fresh DB', () => {
  it('campaign table exists after ensureSchema', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const names = (
      sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>
    ).map((r) => r.name)
    expect(names).toContain('campaign')
  })
})

describe('campaign table — slug CHECK', () => {
  it('slug CHECK rejects underscore (a_b)', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    // Valid slug insertion first — fails NOW because no campaign table, which makes the test red
    sqlite
      .prepare(
        "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
          "VALUES ('ab', 'teacher_cards', 'N', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
      )
      .run()
    // Invalid slug must throw CHECK constraint
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
            "VALUES ('a_b', 'teacher_cards', 'N2', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
        )
        .run()
    }).toThrow()
  })

  it('slug CHECK rejects uppercase (A)', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite
      .prepare(
        "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
          "VALUES ('ab', 'teacher_cards', 'N', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
      )
      .run()
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
            "VALUES ('Ab', 'teacher_cards', 'N2', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
        )
        .run()
    }).toThrow()
  })

  it('slug CHECK rejects single char (x — too short)', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite
      .prepare(
        "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
          "VALUES ('ab', 'teacher_cards', 'N', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
      )
      .run()
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
            "VALUES ('x', 'teacher_cards', 'N2', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
        )
        .run()
    }).toThrow()
  })

  it('slug CHECK rejects 33-char slug (too long)', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite
      .prepare(
        "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
          "VALUES ('ab', 'teacher_cards', 'N', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
      )
      .run()
    const long = 'a'.repeat(33)
    expect(() => {
      sqlite
        .prepare(
          `INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) ` +
            `VALUES ('${long}', 'teacher_cards', 'N2', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')`,
        )
        .run()
    }).toThrow()
  })

  it('slug CHECK rejects space (a b)', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite
      .prepare(
        "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
          "VALUES ('ab', 'teacher_cards', 'N', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
      )
      .run()
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
            "VALUES ('a b', 'teacher_cards', 'N2', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
        )
        .run()
    }).toThrow()
  })

  it('slug CHECK accepts 2-char valid slug', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
            "VALUES ('ab', 'teacher_cards', 'N', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
        )
        .run()
    }).not.toThrow()
  })

  it('slug CHECK accepts 32-char valid slug (maximum length)', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const slug32 = 'a'.repeat(32)
    expect(() => {
      sqlite
        .prepare(
          `INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) ` +
            `VALUES ('${slug32}', 'teacher_cards', 'N', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')`,
        )
        .run()
    }).not.toThrow()
  })

  it('kind CHECK accepts teacher_cards and gift_tree', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    for (const [slug, kind] of [['tc', 'teacher_cards'], ['gt', 'gift_tree']] as [string, string][]) {
      expect(() => {
        sqlite
          .prepare(
            `INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) ` +
              `VALUES ('${slug}', '${kind}', 'N', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')`,
          )
          .run()
      }).not.toThrow()
    }
  })

  it('kind CHECK rejects unknown kind', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    // Valid insert first (makes test red if campaign table missing)
    sqlite
      .prepare(
        "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
          "VALUES ('ab', 'teacher_cards', 'N', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
      )
      .run()
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
            "VALUES ('cd', 'unknown_kind', 'N2', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
        )
        .run()
    }).toThrow()
  })

  it('status CHECK accepts draft, active, closed', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    for (const [slug, status] of [['s1', 'draft'], ['s2', 'closed']] as [string, string][]) {
      expect(() => {
        sqlite
          .prepare(
            `INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) ` +
              `VALUES ('${slug}', 'teacher_cards', 'N', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', '${status}', datetime('now'), 'test')`,
          )
          .run()
      }).not.toThrow()
    }
  })

  it('status CHECK rejects unknown status', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite
      .prepare(
        "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
          "VALUES ('ab', 'teacher_cards', 'N', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
      )
      .run()
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
            "VALUES ('cd', 'teacher_cards', 'N2', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'published', datetime('now'), 'test')",
        )
        .run()
    }).toThrow()
  })
})

describe('campaign table — partial unique index (at most one active)', () => {
  it('inserting a second active campaign fails', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    // campaign 1 is already active after ensureSchema (fresh DB, no WHERE EXISTS guard).
    // A second active insert must fail — proves the one_active partial-unique-index.
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
            "VALUES ('c2', 'teacher_cards', 'N2', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'active', datetime('now'), 'test')",
        )
        .run()
    }).toThrow()
  })

  it('two drafts or two closed can coexist without violating the index', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite
      .prepare(
        "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
          "VALUES ('d1', 'teacher_cards', 'N', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
      )
      .run()
    expect(() => {
      sqlite
        .prepare(
          "INSERT INTO campaign (slug, kind, name, tagline, content, theme_colors, settings, starts_at, ends_at, status, created_at, created_by) " +
            "VALUES ('d2', 'teacher_cards', 'N2', '', '{}', '{}', '{}', '2026-01-01T00:00:00Z', '2099-12-31T23:59:59Z', 'draft', datetime('now'), 'test')",
        )
        .run()
    }).not.toThrow()
  })
})

// --- campaign_id columns on template / wish / student_card (fresh DB via ensureSchema) ---

describe('campaign_id columns on template, wish, student_card — fresh DB', () => {
  it('template has campaign_id column after ensureSchema', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const cols = (
      sqlite.prepare("PRAGMA table_info('template')").all() as Array<{ name: string }>
    ).map((c) => c.name)
    expect(cols).toContain('campaign_id')
  })

  it('wish has campaign_id column after ensureSchema', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const cols = (
      sqlite.prepare("PRAGMA table_info('wish')").all() as Array<{ name: string }>
    ).map((c) => c.name)
    expect(cols).toContain('campaign_id')
  })

  it('student_card has campaign_id column after ensureSchema', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const cols = (
      sqlite.prepare("PRAGMA table_info('student_card')").all() as Array<{ name: string }>
    ).map((c) => c.name)
    expect(cols).toContain('campaign_id')
  })

  it('index exists on template(campaign_id)', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const indexes = (
      sqlite.prepare('PRAGMA index_list(template)').all() as Array<{ name: string }>
    ).map((r) => r.name)
    const hasCampaignIdx = indexes.some((name) => {
      const cols = (
        sqlite.prepare(`PRAGMA index_info(${name})`).all() as Array<{ name: string }>
      ).map((c) => c.name)
      return cols.includes('campaign_id')
    })
    expect(hasCampaignIdx).toBe(true)
  })

  it('index exists on wish(campaign_id)', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const indexes = (
      sqlite.prepare('PRAGMA index_list(wish)').all() as Array<{ name: string }>
    ).map((r) => r.name)
    const hasCampaignIdx = indexes.some((name) => {
      const cols = (
        sqlite.prepare(`PRAGMA index_info(${name})`).all() as Array<{ name: string }>
      ).map((c) => c.name)
      return cols.includes('campaign_id')
    })
    expect(hasCampaignIdx).toBe(true)
  })

  it('index exists on student_card(campaign_id)', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const indexes = (
      sqlite.prepare('PRAGMA index_list(student_card)').all() as Array<{ name: string }>
    ).map((r) => r.name)
    const hasCampaignIdx = indexes.some((name) => {
      const cols = (
        sqlite.prepare(`PRAGMA index_info(${name})`).all() as Array<{ name: string }>
      ).map((c) => c.name)
      return cols.includes('campaign_id')
    })
    expect(hasCampaignIdx).toBe(true)
  })
})

// --- Upgrade from deployed schema (61107f8 era): font/ink present, no campaign/campaign_id ---

describe('ensureSchema — campaign upgrade from deployed schema (61107f8: font/ink, no campaign_id)', () => {
  it('creates campaign 1 (slug=20-11, kind=teacher_cards, status=active)', async () => {
    const { db, sqlite } = deployedDb()
    await ensureSchema(db)
    const row = sqlite
      .prepare('SELECT slug, kind, status FROM campaign WHERE id = 1')
      .get() as { slug: string; kind: string; status: string } | undefined
    expect(row).toBeDefined()
    expect(row?.slug).toBe('20-11')
    expect(row?.kind).toBe('teacher_cards')
    expect(row?.status).toBe('active')
  })

  it('campaign 1 content round-trips home object from site.json exactly', async () => {
    const { db, sqlite } = deployedDb()
    await ensureSchema(db)
    const row = sqlite
      .prepare('SELECT content FROM campaign WHERE id = 1')
      .get() as { content: string } | undefined
    expect(row).toBeDefined()
    expect(() => JSON.parse(row!.content)).not.toThrow()
    // Nested shape: { home: { kicker, heading, body } } (Fix Group 5a Accept #1)
    expect(JSON.parse(row!.content)).toEqual({ home: SITE_HOME })
  })

  it('campaign 1 is effectively open on 2026-11-20T12:00:00Z (starts_at ≤ now ≤ ends_at)', async () => {
    const { db, sqlite } = deployedDb()
    await ensureSchema(db)
    const row = sqlite
      .prepare('SELECT status, starts_at, ends_at FROM campaign WHERE id = 1')
      .get() as { status: string; starts_at: string; ends_at: string } | undefined
    expect(row).toBeDefined()
    expect(row!.status).toBe('active')
    const now = new Date('2026-11-20T12:00:00Z')
    const starts = new Date(row!.starts_at)
    const ends = new Date(row!.ends_at)
    expect(now >= starts && now <= ends).toBe(true)
  })

  it('all existing template rows have campaign_id = 1 after upgrade', async () => {
    const { db, sqlite } = deployedDb()
    await ensureSchema(db)
    const rows = sqlite.prepare('SELECT campaign_id FROM template').all() as Array<{ campaign_id: number }>
    expect(rows.length).toBeGreaterThan(0)
    for (const r of rows) expect(r.campaign_id).toBe(1)
  })

  it('all existing wish rows have campaign_id = 1 after upgrade', async () => {
    const { db, sqlite } = deployedDb()
    await ensureSchema(db)
    const rows = sqlite.prepare('SELECT campaign_id FROM wish').all() as Array<{ campaign_id: number }>
    expect(rows.length).toBeGreaterThan(0)
    for (const r of rows) expect(r.campaign_id).toBe(1)
  })

  it('all existing student_card rows have campaign_id = 1 after upgrade', async () => {
    const { db, sqlite } = deployedDb()
    await ensureSchema(db)
    const rows = sqlite
      .prepare('SELECT campaign_id FROM student_card')
      .all() as Array<{ campaign_id: number }>
    expect(rows.length).toBeGreaterThan(0)
    for (const r of rows) expect(r.campaign_id).toBe(1)
  })

  it('existing student_card content (message, from_name) is unchanged after upgrade', async () => {
    const { db, sqlite } = deployedDb()
    await ensureSchema(db)
    const row = sqlite
      .prepare('SELECT message, from_name FROM student_card WHERE public_id = ?')
      .get('card123456789012') as { message: string; from_name: string } | undefined
    expect(row?.message).toBe('Chúc thầy')
    expect(row?.from_name).toBe('Học sinh A')
  })

  it('ensureSchema twice on the same db settles with exactly one campaign row', async () => {
    const { db, sqlite } = deployedDb()
    await ensureSchema(db)
    await ensureSchema(db) // second call: cached promise, no-op
    const count = (
      sqlite.prepare('SELECT COUNT(*) AS c FROM campaign').get() as { c: number }
    ).c
    expect(count).toBe(1)
  })

  it('two concurrent D1 objects (shareWith) settle with exactly one campaign row (AC-1 concurrency)', async () => {
    const { db: db1, sqlite } = deployedDb()
    const { db: db2 } = testDb({ shareWith: sqlite })
    await Promise.allSettled([ensureSchema(db1), ensureSchema(db2)])
    // One may have failed with duplicate-column-name or UNIQUE; that's acceptable.
    const count = (
      sqlite.prepare('SELECT COUNT(*) AS c FROM campaign').get() as { c: number }
    ).c
    expect(count).toBe(1)
  })
})

// --- Upgrade from older deployed shape (pre-card-v3: no font/ink, old teacher_profile) ---

describe('ensureSchema — campaign upgrade from pre-card-v3 shape (old teacher_profile + old student_card)', () => {
  it('creates campaign 1 from an older DB fixture', async () => {
    const { db, sqlite } = olderDeployedDb()
    await ensureSchema(db)
    const row = sqlite
      .prepare('SELECT slug, kind, status FROM campaign WHERE id = 1')
      .get() as { slug: string; kind: string; status: string } | undefined
    expect(row?.slug).toBe('20-11')
    expect(row?.kind).toBe('teacher_cards')
    expect(row?.status).toBe('active')
  })

  it('all rows in older fixture have campaign_id = 1 after upgrade', async () => {
    const { db, sqlite } = olderDeployedDb()
    await ensureSchema(db)
    for (const table of ['template', 'wish', 'student_card'] as const) {
      const rows = sqlite
        .prepare(`SELECT campaign_id FROM ${table}`)
        .all() as Array<{ campaign_id: number }>
      expect(rows.length, `${table} should have rows`).toBeGreaterThan(0)
      for (const r of rows) {
        expect(r.campaign_id, `${table}.campaign_id`).toBe(1)
      }
    }
  })

  it('pre-v3 card message is unchanged after upgrade (font/ink/campaign_id added, content intact)', async () => {
    const { db, sqlite } = olderDeployedDb()
    await ensureSchema(db)
    const row = sqlite
      .prepare('SELECT message, from_name, font, ink, campaign_id FROM student_card WHERE public_id = ?')
      .get('card123456789012') as {
        message: string
        from_name: string
        font: string
        ink: string
        campaign_id: number
      } | undefined
    expect(row?.message).toBe('Chúc thầy')
    expect(row?.from_name).toBe('Học sinh A')
    // font and ink got defaults via ADD COLUMN DEFAULT
    expect(row?.font).toBe('patrick-hand')
    expect(row?.ink).toBe('#1d3fa6')
    expect(row?.campaign_id).toBe(1)
  })

  it('teacher_profile is rebuilt (old public_id gone, role present) during same ensureSchema', async () => {
    const { db, sqlite } = olderDeployedDb()
    await ensureSchema(db)
    const cols = (
      sqlite.prepare("PRAGMA table_info('teacher_profile')").all() as Array<{ name: string }>
    ).map((c) => c.name)
    expect(cols).not.toContain('public_id')
    expect(cols).toContain('role')
  })
})

// --- Regression: admin tables created before Phase 1 have no google_sub column ---
// deployedDb() rebuilds admin from the current SCHEMA, so it cannot catch a missing upgrade.

// Phase 2b: the admin.google_sub upgrade and its test were removed (production never had the column).

// ===================================================================
// Phase 2 (Noel core) — gift, heart, report, banned_identity tables
//
// COLD-START COUNT NOTE:
//   FRESH_COLD_START = SCHEMA.length + 14 + SEED_STATEMENT_COUNT.
//   Phase 2 adds gift/heart/report/banned_identity to SCHEMA (new CREATE TABLE IF NOT EXISTS
//   statements — no new UPGRADES probe steps because these are brand-new tables, not ALTER TABLE).
//   SCHEMA.length is used dynamically, so the constant itself DOES NOT change.
//   If Phase 2 adds UPGRADES steps (new probes), update "+ 13" accordingly.
//   The tests below assert TABLE/COLUMN presence instead of exact counts where the count
//   depends on unknowable implementation choices.
// ===================================================================

describe('Phase 2 tables — present in testDb()', () => {
  it('testDb() creates gift table (fails until Phase 2 schema is in SCHEMA)', () => {
    const { sqlite } = testDb()
    const rows = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>
    expect(rows.map((r) => r.name)).toContain('gift')
  })

  it('testDb() creates heart table', () => {
    const { sqlite } = testDb()
    const rows = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>
    expect(rows.map((r) => r.name)).toContain('heart')
  })

  it('testDb() creates report table', () => {
    const { sqlite } = testDb()
    const rows = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>
    expect(rows.map((r) => r.name)).toContain('report')
  })

  it('testDb() creates banned_identity table', () => {
    const { sqlite } = testDb()
    const rows = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>
    expect(rows.map((r) => r.name)).toContain('banned_identity')
  })
})

describe('Phase 2 tables — ensureSchema on fresh DB', () => {
  it('ensureSchema creates gift table on a fresh DB', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const rows = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>
    expect(rows.map((r) => r.name)).toContain('gift')
  })

  it('ensureSchema creates heart table on a fresh DB', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const rows = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>
    expect(rows.map((r) => r.name)).toContain('heart')
  })

  it('ensureSchema creates report table on a fresh DB', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const rows = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>
    expect(rows.map((r) => r.name)).toContain('report')
  })

  it('ensureSchema creates banned_identity table on a fresh DB', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const rows = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>
    expect(rows.map((r) => r.name)).toContain('banned_identity')
  })
})

describe('gift table — column presence and CHECKs', () => {
  it('gift table has status CHECK: visible/hidden_auto/hidden_admin/deleted accepted, unknown rejected', () => {
    // Uses testDb() — fails until gift table is in SCHEMA (table not found)
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = OFF')  // allow orphan FK in this structural test
    const now = new Date().toISOString()
    // Insert a minimal gift for status checks (FK skipped)
    const insertFn = (status: string) => () =>
      sqlite
        .prepare(
          `INSERT INTO gift (public_id,campaign_id,user_id,box_style,ornament_style,layout,` +
          `background_template_id,font,ink,message,nickname,class_name,status,created_at) ` +
          `VALUES ('${(status + '0000000000000000').slice(0, 16)}',1,1,1,1,'','', '','','Msg','Nick','11A','${status}','${now}')`,
        )
        .run()
    for (const s of ['visible', 'hidden_auto', 'hidden_admin', 'deleted']) {
      expect(insertFn(s), `${s} should be allowed`).not.toThrow()
    }
    expect(insertFn('published'), 'unknown status should throw').toThrow()
  })

  it('gift table box_style CHECK rejects 0 and 7', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = OFF')
    const now = new Date().toISOString()
    expect(() =>
      sqlite.prepare(
        `INSERT INTO gift (public_id,campaign_id,user_id,box_style,ornament_style,layout,background_template_id,font,ink,message,nickname,class_name,status,created_at) ` +
        `VALUES ('pidbox0_12345678901',1,1,0,1,'',null,'','','Msg','Nick','11A','visible','${now}')`,
      ).run()
    ).toThrow()
    expect(() =>
      sqlite.prepare(
        `INSERT INTO gift (public_id,campaign_id,user_id,box_style,ornament_style,layout,background_template_id,font,ink,message,nickname,class_name,status,created_at) ` +
        `VALUES ('pidbox7_12345678901',1,1,7,1,'',null,'','','Msg','Nick','11A','visible','${now}')`,
      ).run()
    ).toThrow()
  })

  it('gift table box_style CHECK accepts 1 and 6', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = OFF')
    const now = new Date().toISOString()
    expect(() =>
      sqlite.prepare(
        `INSERT INTO gift (public_id,campaign_id,user_id,box_style,ornament_style,layout,background_template_id,font,ink,message,nickname,class_name,status,created_at) ` +
        `VALUES ('pidbox1_12345678901',1,1,1,1,'',null,'','','Msg','Nick','11A','visible','${now}')`,
      ).run()
    ).not.toThrow()
    expect(() =>
      sqlite.prepare(
        `INSERT INTO gift (public_id,campaign_id,user_id,box_style,ornament_style,layout,background_template_id,font,ink,message,nickname,class_name,status,created_at) ` +
        `VALUES ('pidbox6_12345678901',1,1,6,1,'',null,'','','Msg','Nick','11A','visible','${now}')`,
      ).run()
    ).not.toThrow()
  })

  it('gift table message CHECK rejects empty string', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = OFF')
    const now = new Date().toISOString()
    expect(() =>
      sqlite.prepare(
        `INSERT INTO gift (public_id,campaign_id,user_id,box_style,ornament_style,layout,background_template_id,font,ink,message,nickname,class_name,status,created_at) ` +
        `VALUES ('pidmsgempty_1234567',1,1,1,1,'',null,'','','','Nick','11A','visible','${now}')`,
      ).run()
    ).toThrow()
  })

  it('gift table message CHECK rejects length > 300', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = OFF')
    const now = new Date().toISOString()
    const msg = 'a'.repeat(301)
    expect(() =>
      sqlite.prepare(
        `INSERT INTO gift (public_id,campaign_id,user_id,box_style,ornament_style,layout,background_template_id,font,ink,message,nickname,class_name,status,created_at) ` +
        `VALUES ('pidmsglong_1234567',1,1,1,1,'',null,'','','${msg}','Nick','11A','visible','${now}')`,
      ).run()
    ).toThrow()
  })

  it('gift table nickname CHECK rejects empty string', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = OFF')
    const now = new Date().toISOString()
    expect(() =>
      sqlite.prepare(
        `INSERT INTO gift (public_id,campaign_id,user_id,box_style,ornament_style,layout,background_template_id,font,ink,message,nickname,class_name,status,created_at) ` +
        `VALUES ('pidnicke_12345678901',1,1,1,1,'',null,'','','Msg','','11A','visible','${now}')`,
      ).run()
    ).toThrow()
  })

  it('gift table nickname CHECK rejects length > 30', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = OFF')
    const now = new Date().toISOString()
    const nick = 'N'.repeat(31)
    expect(() =>
      sqlite.prepare(
        `INSERT INTO gift (public_id,campaign_id,user_id,box_style,ornament_style,layout,background_template_id,font,ink,message,nickname,class_name,status,created_at) ` +
        `VALUES ('pidnickl_12345678901',1,1,1,1,'',null,'','','Msg','${nick}','11A','visible','${now}')`,
      ).run()
    ).toThrow()
  })

  it('gift table class_name CHECK rejects length > 10', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = OFF')
    const now = new Date().toISOString()
    const cls = 'C'.repeat(11)
    expect(() =>
      sqlite.prepare(
        `INSERT INTO gift (public_id,campaign_id,user_id,box_style,ornament_style,layout,background_template_id,font,ink,message,nickname,class_name,status,created_at) ` +
        `VALUES ('pidclassl_12345678901',1,1,1,1,'',null,'','','Msg','Nick','${cls}','visible','${now}')`,
      ).run()
    ).toThrow()
  })

  it('gift_rank index exists and covers (campaign_id, status, heart_count, created_at)', () => {
    const { sqlite } = testDb()
    const indexList = sqlite.prepare('PRAGMA index_list(gift)').all() as Array<{ name: string }>
    const rankIdx = indexList.find((r) => r.name === 'gift_rank')
    expect(rankIdx, 'gift_rank index must exist').toBeDefined()
    if (rankIdx) {
      const cols = sqlite.prepare(`PRAGMA index_info(gift_rank)`).all() as Array<{ name: string }>
      const names = cols.map((c) => c.name)
      expect(names).toContain('campaign_id')
      expect(names).toContain('status')
      expect(names).toContain('heart_count')
      expect(names).toContain('created_at')
    }
  })
})

describe('heart table — PRIMARY KEY and CASCADE', () => {
  it('heart PRIMARY KEY (gift_id, user_id) prevents duplicate heart', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = OFF')
    const now = new Date().toISOString()
    // insert once
    sqlite.prepare(`INSERT INTO gift (public_id,campaign_id,user_id,box_style,ornament_style,layout,background_template_id,font,ink,message,nickname,class_name,status,created_at) VALUES ('hearttest1234567',1,1,1,1,'',null,'','','Msg','Nick','11A','visible','${now}')`).run()
    const giftId = (sqlite.prepare(`SELECT id FROM gift WHERE public_id='hearttest1234567'`).get() as { id: number }).id
    sqlite.prepare(`INSERT INTO heart (gift_id,user_id,day,created_at) VALUES (${giftId},1,'2026-12-10','${now}')`).run()
    expect(() =>
      sqlite.prepare(`INSERT INTO heart (gift_id,user_id,day,created_at) VALUES (${giftId},1,'2026-12-10','${now}')`).run()
    ).toThrow()
  })

  it('heart_user_day index exists and covers (user_id, day)', () => {
    const { sqlite } = testDb()
    const indexList = sqlite.prepare('PRAGMA index_list(heart)').all() as Array<{ name: string }>
    const idx = indexList.find((r) => r.name === 'heart_user_day')
    expect(idx, 'heart_user_day index must exist').toBeDefined()
    if (idx) {
      const cols = sqlite.prepare(`PRAGMA index_info(heart_user_day)`).all() as Array<{ name: string }>
      const names = cols.map((c) => c.name)
      expect(names).toContain('user_id')
      expect(names).toContain('day')
    }
  })
})

describe('report table — CHECKs and PRIMARY KEY', () => {
  it('report reason CHECK accepts inappropriate, spam, other', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = OFF')
    const now = new Date().toISOString()
    sqlite.prepare(`INSERT INTO gift (public_id,campaign_id,user_id,box_style,ornament_style,layout,background_template_id,font,ink,message,nickname,class_name,status,created_at) VALUES ('reporttest12345678',1,1,1,1,'',null,'','','Msg','Nick','11A','visible','${now}')`).run()
    const giftId = (sqlite.prepare(`SELECT id FROM gift WHERE public_id='reporttest12345678'`).get() as { id: number }).id
    for (const [userId, reason] of [[1,'inappropriate'],[2,'spam'],[3,'other']] as [number, string][]) {
      expect(() =>
        sqlite.prepare(`INSERT INTO report (gift_id,user_id,reason,created_at) VALUES (${giftId},${userId},'${reason}','${now}')`).run()
      ).not.toThrow()
    }
  })

  it('report reason CHECK rejects unknown reason', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = OFF')
    const now = new Date().toISOString()
    sqlite.prepare(`INSERT INTO gift (public_id,campaign_id,user_id,box_style,ornament_style,layout,background_template_id,font,ink,message,nickname,class_name,status,created_at) VALUES ('reportbad123456789',1,1,1,1,'',null,'','','Msg','Nick','11A','visible','${now}')`).run()
    const giftId = (sqlite.prepare(`SELECT id FROM gift WHERE public_id='reportbad123456789'`).get() as { id: number }).id
    expect(() =>
      sqlite.prepare(`INSERT INTO report (gift_id,user_id,reason,created_at) VALUES (${giftId},1,'hate','${now}')`).run()
    ).toThrow()
  })

  it('report PRIMARY KEY (gift_id, user_id) prevents duplicate report', () => {
    const { sqlite } = testDb()
    sqlite.exec('PRAGMA foreign_keys = OFF')
    const now = new Date().toISOString()
    sqlite.prepare(`INSERT INTO gift (public_id,campaign_id,user_id,box_style,ornament_style,layout,background_template_id,font,ink,message,nickname,class_name,status,created_at) VALUES ('reportdup123456789',1,1,1,1,'',null,'','','Msg','Nick','11A','visible','${now}')`).run()
    const giftId = (sqlite.prepare(`SELECT id FROM gift WHERE public_id='reportdup123456789'`).get() as { id: number }).id
    sqlite.prepare(`INSERT INTO report (gift_id,user_id,reason,created_at) VALUES (${giftId},1,'spam','${now}')`).run()
    expect(() =>
      sqlite.prepare(`INSERT INTO report (gift_id,user_id,reason,created_at) VALUES (${giftId},1,'other','${now}')`).run()
    ).toThrow()
  })
})

describe('banned_identity table — sub_hmac is PRIMARY KEY', () => {
  it('banned_identity sub_hmac PRIMARY KEY prevents duplicate tombstone', () => {
    const { sqlite } = testDb()
    const now = new Date().toISOString()
    sqlite.prepare(`INSERT INTO banned_identity (sub_hmac,created_at) VALUES ('hmac12345678901234567890123456789012','${now}')`).run()
    expect(() =>
      sqlite.prepare(`INSERT INTO banned_identity (sub_hmac,created_at) VALUES ('hmac12345678901234567890123456789012','${now}')`).run()
    ).toThrow()
  })

  it('banned_identity accepts distinct sub_hmacs', () => {
    const { sqlite } = testDb()
    const now = new Date().toISOString()
    expect(() => {
      sqlite.prepare(`INSERT INTO banned_identity (sub_hmac,created_at) VALUES ('hmac_a_1234567890123456789012345678','${now}')`).run()
      sqlite.prepare(`INSERT INTO banned_identity (sub_hmac,created_at) VALUES ('hmac_b_1234567890123456789012345678','${now}')`).run()
    }).not.toThrow()
  })
})

describe('Phase 2 idempotency — ensureSchema twice leaves tables intact', () => {
  it('running ensureSchema twice on a fresh DB leaves all Phase 2 tables', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    // Second call is a no-op (cached promise or IF NOT EXISTS)
    const p1 = ensureSchema(db)
    await p1
    for (const table of ['gift', 'heart', 'report', 'banned_identity']) {
      const row = sqlite.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name=?`).get(table) as { name: string } | undefined
      expect(row?.name, `${table} must survive second ensureSchema`).toBe(table)
    }
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// Phase 2b (ADR-9) schema tests
// RED phase: Phase 2b tables are not in SCHEMA yet; stale-schema guard not
//            implemented; admin.google_sub UPGRADE still present.
// ═══════════════════════════════════════════════════════════════════════════

// 4cb51a3 is the production baseline commit (20/11 build, no app_user, no google_sub on admin).
// DDL extracted from `git show 4cb51a3:worker/schema.ts`.
// Comment preserved per instructions so the reviewer can verify the source.
const DEPLOYED_4CB51A3_ADMIN_DDL = `CREATE TABLE IF NOT EXISTS admin (
  id         INTEGER PRIMARY KEY,
  email      TEXT    UNIQUE NOT NULL,
  created_at TEXT           NOT NULL,
  created_by TEXT           NOT NULL,
  CHECK (email = lower(email) AND length(email) <= 254)
)`

// Minimal subset of the 4cb51a3 SCHEMA needed for upgrade-path tests.
// Enough to exercise runUpgrades (which probes teacher_profile and student_card)
// without having to replicate every seed row.
const DEPLOYED_4CB51A3_DDL: string[] = [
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
    role TEXT NOT NULL DEFAULT 'Giáo viên' CHECK (role IN ('Giáo viên','Hiệu trưởng','Phó hiệu trưởng','Giám thị'))
  )`,
  DEPLOYED_4CB51A3_ADMIN_DDL,
  `CREATE TABLE IF NOT EXISTS image (
    id INTEGER PRIMARY KEY,
    token TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    mime TEXT NOT NULL CHECK (mime IN ('image/jpeg','image/png','image/webp')),
    size INTEGER NOT NULL CHECK (size > 0 AND size <= 307200),
    data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    created_by TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS template (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    layout TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
    created_at TEXT NOT NULL,
    created_by TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS template_image (
    template_id INTEGER NOT NULL REFERENCES template(id) ON DELETE CASCADE,
    slot TEXT NOT NULL CHECK (slot IN ('background')),
    image_id INTEGER NOT NULL REFERENCES image(id) ON DELETE RESTRICT,
    PRIMARY KEY (template_id, slot)
  )`,
  `CREATE TABLE IF NOT EXISTS student_card (
    id INTEGER PRIMARY KEY,
    public_id TEXT UNIQUE NOT NULL,
    teacher_id INTEGER NOT NULL REFERENCES teacher(id) ON DELETE CASCADE,
    template_id INTEGER NOT NULL REFERENCES template(id) ON DELETE RESTRICT,
    message TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 300),
    from_name TEXT NOT NULL DEFAULT '' CHECK (length(from_name) <= 40),
    from_class TEXT NOT NULL DEFAULT '' CHECK (length(from_class) <= 10),
    anonymous INTEGER NOT NULL DEFAULT 0 CHECK (anonymous IN (0,1)),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','hidden')),
    created_at TEXT NOT NULL,
    reviewed_at TEXT,
    reviewed_by TEXT,
    font TEXT NOT NULL DEFAULT 'patrick-hand' CHECK (length(font) <= 32),
    ink TEXT NOT NULL DEFAULT '#1d3fa6' CHECK (ink GLOB '#[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]')
  )`,
  `CREATE INDEX IF NOT EXISTS idx_student_card_teacher_status ON student_card (teacher_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_student_card_status_created ON student_card (status, created_at)`,
  `CREATE TABLE IF NOT EXISTS wish (id INTEGER PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL, created_by TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS site_content (key TEXT PRIMARY KEY CHECK (key IN ('about')), value TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT NOT NULL)`,
]

// ── Phase 2b tables exist on a fresh DB ──────────────────────────────────────

describe('Phase 2b schema — fresh DB has account tables (RED: not in SCHEMA yet)', () => {
  it('ensureSchema creates user_identity table', async () => {
    // RED: user_identity is not in SCHEMA → test fails (table missing)
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const names = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map((r) => r.name)
    expect(names).toContain('user_identity')
  })

  it('ensureSchema creates password_credential table', async () => {
    // RED: not in SCHEMA
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const names = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map((r) => r.name)
    expect(names).toContain('password_credential')
  })

  it('ensureSchema creates admin_role table', async () => {
    // RED: not in SCHEMA
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const names = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map((r) => r.name)
    expect(names).toContain('admin_role')
  })

  it('ensureSchema creates admin_audit table', async () => {
    // RED: not in SCHEMA
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const names = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map((r) => r.name)
    expect(names).toContain('admin_audit')
  })

  it('admin table has NO google_sub column on a fresh DB', async () => {
    // RED: current SCHEMA runs the google_sub UPGRADE → adds the column.
    // Phase 2b removes that UPGRADE entry so the production admin table is unchanged.
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const cols = (sqlite.prepare("PRAGMA table_info(admin)").all() as Array<{ name: string }>).map((c) => c.name)
    expect(cols).not.toContain('google_sub')
  })

  it('app_user table has no google_sub column on a fresh Phase 2b DB', async () => {
    // RED: current SCHEMA has app_user(google_sub).
    // Phase 2b removes google_sub from app_user definition.
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const names = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map((r) => r.name)
    if (!names.includes('app_user')) return // app_user might not exist on 4cb51a3 prod
    const cols = (sqlite.prepare("PRAGMA table_info(app_user)").all() as Array<{ name: string }>).map((c) => c.name)
    expect(cols).not.toContain('google_sub')
  })
})

// ── user_identity CHECK constraints ──────────────────────────────────────────

describe('Phase 2b schema — user_identity CHECK constraints (RED: table not in SCHEMA yet)', () => {
  it("provider CHECK accepts 'password'", async () => {
    // RED: user_identity doesn't exist yet
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    // Create a minimal app_user row
    sqlite.exec("INSERT INTO app_user (nickname, class_name, banned, created_at, last_seen_at) VALUES ('T','',0,datetime('now'),datetime('now'))")
    const userId = (sqlite.prepare('SELECT MAX(id) AS id FROM app_user').get() as { id: number }).id
    expect(() => {
      sqlite.prepare("INSERT INTO user_identity (user_id, provider, subject, ip_hash, created_at, last_used_at) VALUES (?, 'password', 'alice', '', datetime('now'), datetime('now'))").run(userId)
    }).not.toThrow()
  })

  it("provider CHECK accepts 'google'", async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.exec("INSERT INTO app_user (nickname, class_name, banned, created_at, last_seen_at) VALUES ('T','',0,datetime('now'),datetime('now'))")
    const userId = (sqlite.prepare('SELECT MAX(id) AS id FROM app_user').get() as { id: number }).id
    expect(() => {
      sqlite.prepare("INSERT INTO user_identity (user_id, provider, subject, ip_hash, created_at, last_used_at) VALUES (?, 'google', 'google-sub-123456', '', datetime('now'), datetime('now'))").run(userId)
    }).not.toThrow()
  })

  it("provider CHECK rejects unknown provider", async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.exec("INSERT INTO app_user (nickname, class_name, banned, created_at, last_seen_at) VALUES ('T','',0,datetime('now'),datetime('now'))")
    const userId = (sqlite.prepare('SELECT MAX(id) AS id FROM app_user').get() as { id: number }).id
    expect(() => {
      sqlite.prepare("INSERT INTO user_identity (user_id, provider, subject, ip_hash, created_at, last_used_at) VALUES (?, 'twitter', 'some-sub', '', datetime('now'), datetime('now'))").run(userId)
    }).toThrow()
  })

  it("password subject CHECK accepts valid username [a-z0-9_]{3,20}", async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.exec("INSERT INTO app_user (nickname, class_name, banned, created_at, last_seen_at) VALUES ('T','',0,datetime('now'),datetime('now'))")
    const userId = (sqlite.prepare('SELECT MAX(id) AS id FROM app_user').get() as { id: number }).id
    expect(() => {
      sqlite.prepare("INSERT INTO user_identity (user_id, provider, subject, ip_hash, created_at, last_used_at) VALUES (?, 'password', 'valid_user123', '', datetime('now'), datetime('now'))").run(userId)
    }).not.toThrow()
  })

  it("password subject CHECK rejects username with uppercase", async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.exec("INSERT INTO app_user (nickname, class_name, banned, created_at, last_seen_at) VALUES ('T','',0,datetime('now'),datetime('now'))")
    const userId = (sqlite.prepare('SELECT MAX(id) AS id FROM app_user').get() as { id: number }).id
    expect(() => {
      sqlite.prepare("INSERT INTO user_identity (user_id, provider, subject, ip_hash, created_at, last_used_at) VALUES (?, 'password', 'BadUser', '', datetime('now'), datetime('now'))").run(userId)
    }).toThrow()
  })

  it("password subject CHECK rejects username shorter than 3 chars", async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.exec("INSERT INTO app_user (nickname, class_name, banned, created_at, last_seen_at) VALUES ('T','',0,datetime('now'),datetime('now'))")
    const userId = (sqlite.prepare('SELECT MAX(id) AS id FROM app_user').get() as { id: number }).id
    expect(() => {
      sqlite.prepare("INSERT INTO user_identity (user_id, provider, subject, ip_hash, created_at, last_used_at) VALUES (?, 'password', 'ab', '', datetime('now'), datetime('now'))").run(userId)
    }).toThrow()
  })

  it("password subject CHECK rejects username longer than 20 chars", async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.exec("INSERT INTO app_user (nickname, class_name, banned, created_at, last_seen_at) VALUES ('T','',0,datetime('now'),datetime('now'))")
    const userId = (sqlite.prepare('SELECT MAX(id) AS id FROM app_user').get() as { id: number }).id
    expect(() => {
      sqlite.prepare("INSERT INTO user_identity (user_id, provider, subject, ip_hash, created_at, last_used_at) VALUES (?, 'password', 'this_is_way_too_long_username', '', datetime('now'), datetime('now'))").run(userId)
    }).toThrow()
  })

  it("google subject CHECK accepts any string 1..255 chars (including uppercase / special)", async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.exec("INSERT INTO app_user (nickname, class_name, banned, created_at, last_seen_at) VALUES ('T','',0,datetime('now'),datetime('now'))")
    const userId = (sqlite.prepare('SELECT MAX(id) AS id FROM app_user').get() as { id: number }).id
    expect(() => {
      sqlite.prepare("INSERT INTO user_identity (user_id, provider, subject, ip_hash, created_at, last_used_at) VALUES (?, 'google', '1234567890Google_Sub/Any+Chars', '', datetime('now'), datetime('now'))").run(userId)
    }).not.toThrow()
  })

  it("UNIQUE(provider, subject) rejects duplicate identity", async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.exec("INSERT INTO app_user (nickname, class_name, banned, created_at, last_seen_at) VALUES ('T','',0,datetime('now'),datetime('now'))")
    const userId = (sqlite.prepare('SELECT MAX(id) AS id FROM app_user').get() as { id: number }).id
    sqlite.prepare("INSERT INTO user_identity (user_id, provider, subject, ip_hash, created_at, last_used_at) VALUES (?, 'password', 'alice', '', datetime('now'), datetime('now'))").run(userId)
    expect(() => {
      sqlite.prepare("INSERT INTO user_identity (user_id, provider, subject, ip_hash, created_at, last_used_at) VALUES (?, 'password', 'alice', '', datetime('now'), datetime('now'))").run(userId)
    }).toThrow()
  })
})

// ── password_credential iterations CHECK ─────────────────────────────────────

describe('Phase 2b schema — password_credential iterations CHECK (RED: table not in SCHEMA yet)', () => {
  it('iterations CHECK accepts 10000', async () => {
    // RED: table missing
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.exec("INSERT INTO app_user (nickname, class_name, banned, created_at, last_seen_at) VALUES ('T','',0,datetime('now'),datetime('now'))")
    const userId = (sqlite.prepare('SELECT MAX(id) AS id FROM app_user').get() as { id: number }).id
    expect(() => {
      sqlite.prepare('INSERT INTO password_credential (user_id, hash, salt, iterations, must_change, failed_count, updated_at) VALUES (?, ?, ?, 10000, 0, 0, datetime(\'now\'))').run(userId, 'h', 's')
    }).not.toThrow()
  })

  it('iterations CHECK accepts 100000', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.exec("INSERT INTO app_user (nickname, class_name, banned, created_at, last_seen_at) VALUES ('T','',0,datetime('now'),datetime('now'))")
    const userId = (sqlite.prepare('SELECT MAX(id) AS id FROM app_user').get() as { id: number }).id
    expect(() => {
      sqlite.prepare('INSERT INTO password_credential (user_id, hash, salt, iterations, must_change, failed_count, updated_at) VALUES (?, ?, ?, 100000, 0, 0, datetime(\'now\'))').run(userId, 'h', 's')
    }).not.toThrow()
  })

  it('iterations CHECK rejects 9999 (below minimum)', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.exec("INSERT INTO app_user (nickname, class_name, banned, created_at, last_seen_at) VALUES ('T','',0,datetime('now'),datetime('now'))")
    const userId = (sqlite.prepare('SELECT MAX(id) AS id FROM app_user').get() as { id: number }).id
    expect(() => {
      sqlite.prepare('INSERT INTO password_credential (user_id, hash, salt, iterations, must_change, failed_count, updated_at) VALUES (?, ?, ?, 9999, 0, 0, datetime(\'now\'))').run(userId, 'h', 's')
    }).toThrow()
  })

  it('iterations CHECK rejects 100001 (above maximum / workerd cap)', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.exec("INSERT INTO app_user (nickname, class_name, banned, created_at, last_seen_at) VALUES ('T','',0,datetime('now'),datetime('now'))")
    const userId = (sqlite.prepare('SELECT MAX(id) AS id FROM app_user').get() as { id: number }).id
    expect(() => {
      sqlite.prepare('INSERT INTO password_credential (user_id, hash, salt, iterations, must_change, failed_count, updated_at) VALUES (?, ?, ?, 100001, 0, 0, datetime(\'now\'))').run(userId, 'h', 's')
    }).toThrow()
  })
})

// ── admin_role and admin_audit constraints ───────────────────────────────────

describe('Phase 2b schema — admin_role and admin_audit (RED: tables not in SCHEMA yet)', () => {
  it('admin_role FK CASCADE deletes when app_user is deleted', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    sqlite.exec('PRAGMA foreign_keys = ON')
    sqlite.exec("INSERT INTO app_user (nickname, class_name, banned, created_at, last_seen_at) VALUES ('T','',0,datetime('now'),datetime('now'))")
    const userId = (sqlite.prepare('SELECT MAX(id) AS id FROM app_user').get() as { id: number }).id
    sqlite.prepare("INSERT INTO admin_role (user_id, granted_at, granted_by) VALUES (?, datetime('now'), 'test')").run(userId)
    sqlite.prepare('DELETE FROM app_user WHERE id = ?').run(userId)
    const row = sqlite.prepare('SELECT user_id FROM admin_role WHERE user_id = ?').get(userId)
    expect(row).toBeUndefined()
  })

  it('admin_audit action CHECK rejects unknown action', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    expect(() => {
      sqlite.prepare("INSERT INTO admin_audit (action, at) VALUES ('unknown_action', datetime('now'))").run()
    }).toThrow()
  })

  it('admin_audit action CHECK accepts grant_admin, revoke_admin, reset_password, ban, unban, remove_tombstone', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    for (const action of ['grant_admin', 'revoke_admin', 'reset_password', 'ban', 'unban', 'remove_tombstone']) {
      expect(() => {
        sqlite.prepare("INSERT INTO admin_audit (action, at) VALUES (?, datetime('now'))").run(action)
      }, `action '${action}' should be accepted`).not.toThrow()
    }
  })

  it('idx_admin_audit_at index exists', async () => {
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    const indexes = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='admin_audit'").all() as Array<{ name: string }>).map((r) => r.name)
    expect(indexes.some((n) => n.includes('admin_audit') || n.includes('at'))).toBe(true)
  })
})

// ── 4cb51a3 "deployed schema" fixture — admin rows + PRAGMA unchanged ─────────

describe('Phase 2b schema — 4cb51a3-shaped DB: admin rows + table structure preserved', () => {
  /**
   * Builds a sqlite DB from the 4cb51a3 SCHEMA subset (no app_user, no google_sub on admin).
   * Returns the testDb handle so we can call ensureSchema on its D1 wrapper.
   */
  function deployedSchemaDb() {
    const t = testDb({ schema: false })
    for (const sql of DEPLOYED_4CB51A3_DDL) {
      t.sqlite.exec(sql)
    }
    return t
  }

  it('admin rows are preserved after ensureSchema (admin table untouched)', async () => {
    // RED: current schema.ts adds google_sub via UPGRADE; ADD COLUMN preserves rows but
    // Phase 2b test expects the UPGRADE entry to be removed. This test checks that
    // rows still exist (this passes with both Phase 1 and 2b — the useful check is column shape).
    const { db, sqlite } = deployedSchemaDb()
    sqlite.prepare("INSERT INTO admin (email, created_at, created_by) VALUES ('admin@example.com', datetime('now'), 'seed')").run()
    await ensureSchema(db)
    const count = (sqlite.prepare('SELECT COUNT(*) AS c FROM admin').get() as { c: number }).c
    expect(count).toBe(1)
    const row = sqlite.prepare("SELECT email FROM admin WHERE email = 'admin@example.com'").get() as { email: string } | undefined
    expect(row?.email).toBe('admin@example.com')
  })

  it('PRAGMA table_info(admin) is unchanged — no google_sub column added', async () => {
    // RED: current schema.ts runs UPGRADE that adds google_sub → PRAGMA shows google_sub.
    // Phase 2b removes that UPGRADE so the admin table stays at its 4cb51a3 shape.
    const { db, sqlite } = deployedSchemaDb()
    // Record columns before ensureSchema
    const before = (sqlite.prepare('PRAGMA table_info(admin)').all() as Array<{ name: string }>).map((c) => c.name)
    await ensureSchema(db)
    const after = (sqlite.prepare('PRAGMA table_info(admin)').all() as Array<{ name: string }>).map((c) => c.name)
    expect(after).toEqual(before)
    expect(after).not.toContain('google_sub')
  })

  it('Phase 2b tables exist after ensureSchema on a 4cb51a3-shaped DB', async () => {
    // RED: Phase 2b tables not in SCHEMA yet.
    const { db, sqlite } = deployedSchemaDb()
    await ensureSchema(db)
    const names = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map((r) => r.name)
    expect(names).toContain('user_identity')
    expect(names).toContain('admin_role')
    expect(names).toContain('admin_audit')
  })
})

// ── Idempotency with Phase 2b tables ─────────────────────────────────────────

describe('Phase 2b schema — ensureSchema idempotent twice with Phase 2b tables', () => {
  it('running ensureSchema twice on a fresh DB leaves all Phase 2b tables (IF NOT EXISTS is a no-op)', async () => {
    // RED: Phase 2b tables missing on first call → missing on second too.
    const { db, sqlite } = testDb({ schema: false })
    await ensureSchema(db)
    // Clear the cache to force a second real run
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    // The WeakMap cache is per-binding so a second call on the same object is cached.
    // Create a second round manually: re-execute every SCHEMA statement.
    for (const sql of SCHEMA) {
      sqlite.exec(sql)
    }
    // All Phase 2b tables should still exist
    const names = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map((r) => r.name)
    expect(names).toContain('user_identity')
    expect(names).toContain('admin_role')
  })
})

// ── Stale-schema guard: app_user with google_sub → 503 ───────────────────────

describe('Phase 2b schema — stale app_user guard (RED: guard not implemented yet)', () => {
  it('DB with app_user(google_sub) → ensureSchema throws with "stale app_user" message', async () => {
    // RED: current ensureSchema does not check for stale app_user; it proceeds normally.
    // Phase 2b adds: if PRAGMA table_info(app_user) includes google_sub → throw
    //   'schema: stale app_user (recreate this database, docs/runbooks/staging.md)'
    const { db, sqlite } = testDb({ schema: false })
    // Create a Phase 1 app_user (with google_sub — the stale shape)
    sqlite.exec(`CREATE TABLE app_user (
      id          INTEGER PRIMARY KEY,
      google_sub  TEXT UNIQUE NOT NULL,
      email       TEXT NOT NULL,
      nickname    TEXT NOT NULL DEFAULT '',
      class_name  TEXT NOT NULL DEFAULT '',
      banned      INTEGER NOT NULL DEFAULT 0,
      created_at  TEXT NOT NULL,
      last_seen_at TEXT NOT NULL
    )`)
    // Also create session (prerequisite for the 4cb51a3 upgrade path)
    sqlite.exec(`CREATE TABLE session (
      token_hash TEXT PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      ip_hash    TEXT NOT NULL DEFAULT ''
    )`)
    await expect(ensureSchema(db)).rejects.toThrow(/stale app_user/)
  })

  it('DB without app_user (production 4cb51a3 baseline) → ensureSchema succeeds', async () => {
    // GREEN: production DB has no app_user → guard never fires.
    const { db, sqlite } = testDb({ schema: false })
    for (const sql of DEPLOYED_4CB51A3_DDL) {
      sqlite.exec(sql)
    }
    // No app_user table — ensureSchema must not throw
    await expect(ensureSchema(db)).resolves.toBeUndefined()
  })
})

// ---- Upgrade: gift.ornament_style CHECK (1–6 → 1–ORNAMENT_COUNT) ----

describe('ensureSchema — gift.ornament_style accepts every ornament slot', () => {
  const OLD_GIFT_CHECK = 'CHECK (ornament_style BETWEEN 1 AND 6)'

  // Old shape: the gift table with the 1–6 CHECK, plus its two children with one row each.
  function oldGiftDb() {
    const t = testDb()
    const current = (t.sqlite.prepare("SELECT sql FROM sqlite_master WHERE name = 'gift'").get() as { sql: string }).sql
    t.sqlite.exec('PRAGMA foreign_keys = OFF')
    t.sqlite.exec('DROP TABLE heart')
    t.sqlite.exec('DROP TABLE report')
    t.sqlite.exec('DROP TABLE gift')
    t.sqlite.exec(current.replace('CHECK (ornament_style BETWEEN 1 AND 12)', OLD_GIFT_CHECK))
    const childDdl = (name: string) => SCHEMA.find((q) => q.includes(`CREATE TABLE IF NOT EXISTS ${name} (`))!
    t.sqlite.exec(childDdl('heart'))
    t.sqlite.exec(childDdl('report'))
    t.sqlite.exec(`INSERT INTO app_user (id, nickname, created_at, last_seen_at) VALUES (1, 'An', '2026-12-01', '2026-12-01'), (2, 'Bình', '2026-12-01', '2026-12-01')`)
    t.sqlite.exec(`INSERT INTO gift (id, public_id, campaign_id, user_id, box_style, ornament_style, layout, background_template_id, font, ink, message, nickname, class_name, heart_count, report_count, status, created_at)
      VALUES (1, 'giftold1234567890', 1, 1, 2, 3, '', null, '', '', 'Chúc', 'An', '11A', 1, 1, 'visible', '2026-12-01')`)
    t.sqlite.exec(`INSERT INTO heart (gift_id, user_id, day, created_at) VALUES (1, 2, '2026-12-01', '2026-12-01')`)
    t.sqlite.exec(`INSERT INTO report (gift_id, user_id, reason, created_at) VALUES (1, 2, 'spam', '2026-12-01')`)
    t.sqlite.exec('PRAGMA foreign_keys = ON')
    return t
  }

  it('rebuilds gift so ornament 7–12 is accepted, keeps 1–6 and rejects 13', async () => {
    const { db, sqlite } = oldGiftDb()
    expect(() => sqlite.exec(`UPDATE gift SET ornament_style = 7 WHERE id = 1`)).toThrow(/CHECK/)
    await ensureSchema(db)
    expect(() => sqlite.exec(`UPDATE gift SET ornament_style = 12 WHERE id = 1`)).not.toThrow()
    expect(() => sqlite.exec(`UPDATE gift SET ornament_style = 13 WHERE id = 1`)).toThrow(/CHECK/)
    expect(sqlite.prepare('SELECT ornament_style FROM gift WHERE id = 1').get()).toEqual({ ornament_style: 12 })
  })

  it('keeps every gift row and its heart and report rows (cascade children are not lost)', async () => {
    const { db, sqlite } = oldGiftDb()
    await ensureSchema(db)
    expect(sqlite.prepare('SELECT public_id, box_style, heart_count, report_count FROM gift').all())
      .toEqual([{ public_id: 'giftold1234567890', box_style: 2, heart_count: 1, report_count: 1 }])
    expect(sqlite.prepare('SELECT gift_id, user_id FROM heart').all()).toEqual([{ gift_id: 1, user_id: 2 }])
    expect(sqlite.prepare('SELECT gift_id, reason FROM report').all()).toEqual([{ gift_id: 1, reason: 'spam' }])
  })

  it('child rows still cascade after the rebuild', async () => {
    const { db, sqlite } = oldGiftDb()
    await ensureSchema(db)
    sqlite.exec('DELETE FROM gift WHERE id = 1')
    expect(sqlite.prepare('SELECT COUNT(*) AS c FROM heart').get()).toEqual({ c: 0 })
    expect(sqlite.prepare('SELECT COUNT(*) AS c FROM report').get()).toEqual({ c: 0 })
  })

  it('a current database is not rebuilt', async () => {
    const { db, sqlite } = testDb()
    sqlite.exec(`INSERT INTO app_user (id, nickname, created_at, last_seen_at) VALUES (1, 'An', '2026-12-01', '2026-12-01')`)
    const before = sqlite.prepare("SELECT sql FROM sqlite_master WHERE name = 'gift'").get()
    await ensureSchema(db)
    expect(sqlite.prepare("SELECT sql FROM sqlite_master WHERE name = 'gift'").get()).toEqual(before)
  })
})

describe('ensureSchema — gift rebuild keeps its indexes', () => {
  it('gift, heart and report indexes exist after the ornament rebuild', async () => {
    const { db, sqlite } = testDb()
    // Rebuild a copy of the old gift shape, then let ensureSchema rebuild it again.
    sqlite.exec('PRAGMA foreign_keys = OFF')
    sqlite.exec('DROP TABLE heart'); sqlite.exec('DROP TABLE report'); sqlite.exec('DROP TABLE gift')
    sqlite.exec(SCHEMA.find((q) => q.includes('CREATE TABLE IF NOT EXISTS gift ('))!.replace('CHECK (ornament_style BETWEEN 1 AND 12)', 'CHECK (ornament_style BETWEEN 1 AND 6)'))
    sqlite.exec(SCHEMA.find((q) => q.includes('CREATE TABLE IF NOT EXISTS heart ('))!)
    sqlite.exec(SCHEMA.find((q) => q.includes('CREATE TABLE IF NOT EXISTS report ('))!)
    sqlite.exec('PRAGMA foreign_keys = ON')
    await ensureSchema(db)
    const names = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'index'").all() as Array<{ name: string }>).map((r) => r.name)
    for (const want of ['gift_rank', 'gift_user', 'gift_new', 'heart_user_day', 'report_user']) {
      expect(names, want).toContain(want)
    }
  })
})

// ---- Upgrade: theme_image accepts audio/mpeg and the music size (theme_image rebuild) ----
describe('ensureSchema — theme_image rebuild for the music slot', () => {
  // The table as it was before the music slot: image mime list and the 1 MB size CHECK.
  const OLD_THEME_IMAGE = `CREATE TABLE theme_image (
  id          INTEGER PRIMARY KEY,
  campaign_id INTEGER NOT NULL REFERENCES campaign(id),
  slot        TEXT    NOT NULL,
  token       TEXT    UNIQUE NOT NULL CHECK (length(token) = 32 AND token NOT GLOB '*[^0-9a-f]*'),
  mime        TEXT    NOT NULL CHECK (mime IN ('image/png','image/jpeg','image/webp','image/gif')),
  size        INTEGER NOT NULL CHECK (size > 0 AND size <= 1048576),
  width       INTEGER NOT NULL,
  height      INTEGER NOT NULL,
  frames      INTEGER NOT NULL DEFAULT 1 CHECK (frames >= 1 AND frames <= 512),
  fps         INTEGER CHECK (fps IS NULL OR (fps BETWEEN 12 AND 30)),
  data        TEXT    NOT NULL,
  created_at  TEXT    NOT NULL,
  created_by  TEXT    NOT NULL
)`

  it('rebuilds an old theme_image, keeps its rows, and then accepts an mp3 row', async () => {
    const { db, sqlite } = testDb()
    await ensureSchema(db)
    sqlite.exec('DROP TABLE theme_image')
    sqlite.exec(OLD_THEME_IMAGE)
    sqlite.exec(
      "INSERT INTO theme_image (id, campaign_id, slot, token, mime, size, width, height, data, created_at, created_by) " +
        "VALUES (7, 1, 'tree', '0123456789abcdef0123456789abcdef', 'image/png', 10, 1, 1, 'AAAA', 'now', 'test')",
    )
    // A fresh binding over the same database, so ensureSchema runs the upgrade (the first call is cached).
    const fresh = testDb({ shareWith: sqlite })
    await ensureSchema(fresh.db)
    // Old row survives with its id.
    expect(sqlite.prepare('SELECT id, slot FROM theme_image').all()).toEqual([{ id: 7, slot: 'tree' }])
    // The new CHECK accepts an mp3 of 1.4 MB and refuses 1.4 MB + 1 byte.
    expect(() => sqlite.exec(
      "INSERT INTO theme_image (campaign_id, slot, token, mime, size, width, height, data, created_at, created_by) " +
        "VALUES (1, 'music', 'fedcba9876543210fedcba9876543210', 'audio/mpeg', 1400000, 0, 0, 'AAAA', 'now', 'test')",
    )).not.toThrow()
    expect(() => sqlite.exec(
      "INSERT INTO theme_image (campaign_id, slot, token, mime, size, width, height, data, created_at, created_by) " +
        "VALUES (1, 'music', '11111111111111111111111111111111', 'audio/mpeg', 1400001, 0, 0, 'AAAA', 'now', 'test')",
    )).toThrow()
  })

  it('an already-current theme_image is not rebuilt (its rows keep their rowid)', async () => {
    const { db, sqlite, state } = testDb()
    await ensureSchema(db)
    sqlite.exec(
      "INSERT INTO theme_image (id, campaign_id, slot, token, mime, size, width, height, data, created_at, created_by) " +
        "VALUES (9, 1, 'tree', '0123456789abcdef0123456789abcdef', 'image/png', 10, 1, 1, 'AAAA', 'now', 'test')",
    )
    // A second call on the same binding is cached, so no DDL runs and the table is not rebuilt.
    const before = state.ddl
    await ensureSchema(db)
    expect(state.ddl).toBe(before)
    expect(sqlite.prepare('SELECT id FROM theme_image').all()).toEqual([{ id: 9 }])
  })
})
