// @vitest-environment node
import { describe, it, expect, beforeEach } from 'vitest'
import { handlePublicResource, handleAdminResource } from './resources.ts'
import { RESOURCE_SEED } from './resourceSeed.ts'
import { testDb, type D1 } from './testDb.ts'

function env(db: D1) {
  return {
    DB: db,
    PUBLIC_IP_LIMIT: { limit: async () => ({ success: true }) },
  } as never
}
const get = (db: D1, key: string) => handlePublicResource(new Request(`https://x/api/resources/${key}`), env(db), `/api/resources/${key}`)
const put = (db: D1, key: string, body: unknown) =>
  handleAdminResource(
    new Request(`https://x/api/admin/resources/${key}`, { method: 'PUT', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
    env(db), 'admin@test.com', `/api/admin/resources/${key}`,
  )

describe('public GET /api/resources/<key>', () => {
  let db: D1
  beforeEach(() => { ({ db } = testDb()) })

  it('serves the seed when nothing is stored', async () => {
    const r = await get(db, 'club')
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual(RESOURCE_SEED.club)
  })

  it('404s for an unknown key', async () => {
    expect((await get(db, 'about')).status).toBe(404)
  })

  it('404s for a challenge with no stored value (no seed)', async () => {
    expect((await get(db, 'challenge:q1')).status).toBe(404)
  })
})

describe('admin PUT then public GET', () => {
  let db: D1
  beforeEach(() => { ({ db } = testDb()) })

  it('stores a valid contact and the public read returns it', async () => {
    const value = { intro: 'Hỏi nhé', channels: [{ label: 'Email', value: 'clb@example.com', href: 'mailto:clb@example.com' }] }
    const w = await put(db, 'contact', value)
    expect(w.status).toBe(200)
    expect(await (await get(db, 'contact')).json()).toEqual(value)
  })

  it('rejects an invalid value with 400 and stores nothing', async () => {
    const w = await put(db, 'contact', { intro: 'x', channels: [{ label: 'a', value: 'b', href: 'javascript:alert(1)' }] })
    expect(w.status).toBe(400)
    expect(await (await get(db, 'contact')).json()).toEqual(RESOURCE_SEED.contact)
  })

  it('rejects malformed JSON with 400', async () => {
    const r = await handleAdminResource(
      new Request('https://x/api/admin/resources/club', { method: 'PUT', body: '{nope' }),
      env(db), 'admin@test.com', '/api/admin/resources/club',
    )
    expect(r.status).toBe(400)
  })

  it('falls back to the seed when the stored row is corrupt', async () => {
    await db.prepare("INSERT INTO site_content (key, value, updated_at, updated_by) VALUES ('resource:club', '{\"bad\":1}', 'x', 'x')").run()
    expect(await (await get(db, 'club')).json()).toEqual(RESOURCE_SEED.club)
  })
})
