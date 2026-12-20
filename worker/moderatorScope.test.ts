// @vitest-environment node
/**
 * worker/moderatorScope.test.ts — per-campaign moderators (ADR 0003, spec T-003..T-005).
 * A moderator sees and acts on gifts only in campaigns they hold a row for; admin-only
 * routes refuse them; a revoked moderator loses access on the next request.
 */
import { describe, it, expect } from 'vitest'
import { handleGiftModeration } from './giftModeration.ts'
import { testDb } from './testDb.ts'
import { seedUser, seedSession, makeRawToken } from './testGoogle.ts'
import {
  createGiftTables,
  giftModerationEnv,
  seedGiftCampaign,
  seedTemplate,
  seedGift,
  sessionReq,
} from './testGift.ts'

async function setup() {
  const t = testDb()
  createGiftTables(t.sqlite)
  const env = giftModerationEnv(t.db)
  const campA = await seedGiftCampaign(t.db, { id: 1 })
  // Second campaign: closed, because only one campaign may be active (unique index).
  const campB = await seedGiftCampaign(t.db, { id: 2, slug: 'campaign-b', status: 'closed' })
  const tmpl = await seedTemplate(t.db, campA)
  const author = await seedUser(t.db, { sub: 'sub-author', nickname: 'Tác giả' })
  const giftA = await seedGift(t.db, author, campA, tmpl, { publicId: 'gA0000000000001' })
  const giftB = await seedGift(t.db, author, campB, tmpl, { publicId: 'gB0000000000001' })
  const modId = await seedUser(t.db, { sub: 'sub-mod', nickname: 'Kiểm duyệt' })
  const tok = makeRawToken()
  await seedSession(t.db, modId, tok)
  const grant = (campaignId: number) =>
    t.db.prepare('INSERT INTO campaign_moderator (campaign_id, user_id, granted_at, granted_by) VALUES (?, ?, ?, ?)')
      .bind(campaignId, modId, 'x', 'admin').run()
  const revoke = (campaignId: number) =>
    t.db.prepare('DELETE FROM campaign_moderator WHERE campaign_id = ? AND user_id = ?').bind(campaignId, modId).run()
  const req = (path: string, method: 'GET' | 'PATCH' | 'POST' | 'DELETE', body?: unknown) =>
    handleGiftModeration(sessionReq(tok, path, method, body), env)
  return { t, env, campA, campB, giftA, giftB, author, modId, tok, grant, revoke, req }
}

describe('moderator — gift list scope (AC-6)', () => {
  it('sees only gifts from the campaigns they moderate', async () => {
    const { grant, campA, req, giftA, giftB } = await setup()
    await grant(campA)
    const r = await req('/api/admin/gifts?status=all', 'GET')
    expect(r.status).toBe(200)
    const pids = (await r.json() as Array<{ publicId: string }>).map((g) => g.publicId)
    expect(pids).toContain(giftA.publicId)
    expect(pids).not.toContain(giftB.publicId)
  })

  it('a user with no moderator rows is refused on the gift list (403)', async () => {
    const { req } = await setup()
    const r = await req('/api/admin/gifts?status=all', 'GET')
    expect(r.status).toBe(403)
  })
})

describe('moderator — gift actions (AC-7, AC-8)', () => {
  it('can hide a gift in an assigned campaign', async () => {
    const { grant, campA, req, giftA, t } = await setup()
    await grant(campA)
    const r = await req(`/api/admin/gifts/${giftA.id}`, 'PATCH', { status: 'hidden_admin' })
    expect(r.status).toBe(200)
    const row = t.sqlite.prepare('SELECT status FROM gift WHERE id = ?').get(giftA.id) as { status: string }
    expect(row.status).toBe('hidden_admin')
  })

  it('can delete a gift in an assigned campaign and the audit row names the moderator', async () => {
    const { grant, campA, req, giftA, t, modId } = await setup()
    await grant(campA)
    const r = await req(`/api/admin/gifts/${giftA.id}`, 'PATCH', { status: 'deleted' })
    expect(r.status).toBe(200)
    const a = t.sqlite.prepare("SELECT actor_user_id FROM admin_audit WHERE action = 'delete_gift'").get() as { actor_user_id: number }
    expect(a.actor_user_id).toBe(modId)
  })

  it('gets 403 (not 404) on a gift in a campaign they do not moderate, and nothing changes', async () => {
    const { grant, campA, req, giftB, t } = await setup()
    await grant(campA)
    const r = await req(`/api/admin/gifts/${giftB.id}`, 'PATCH', { status: 'deleted' })
    expect(r.status).toBe(403)
    const row = t.sqlite.prepare('SELECT status FROM gift WHERE id = ?').get(giftB.id) as { status: string }
    expect(row.status).toBe('visible')
  })

  it('a missing gift id is still 404 for a moderator', async () => {
    const { grant, campA, req } = await setup()
    await grant(campA)
    const r = await req('/api/admin/gifts/99999', 'PATCH', { status: 'deleted' })
    expect(r.status).toBe(404)
  })
})

describe('moderator — admin-only routes (AC-9)', () => {
  it('cannot ban or unban a user (403)', async () => {
    const { grant, campA, req, author } = await setup()
    await grant(campA)
    const r = await req(`/api/admin/users/${author}`, 'PATCH', { banned: true })
    expect(r.status).toBe(403)
  })

  it('cannot list tombstones (403)', async () => {
    const { grant, campA, req } = await setup()
    await grant(campA)
    const r = await req('/api/admin/tombstones', 'GET')
    expect(r.status).toBe(403)
  })
})

describe('moderator — revoke takes effect at once (AC-3)', () => {
  it('after revoke the same token is refused on the gift list', async () => {
    const { grant, revoke, campA, req } = await setup()
    await grant(campA)
    expect((await req('/api/admin/gifts?status=all', 'GET')).status).toBe(200)
    await revoke(campA)
    expect((await req('/api/admin/gifts?status=all', 'GET')).status).toBe(403)
  })
})
