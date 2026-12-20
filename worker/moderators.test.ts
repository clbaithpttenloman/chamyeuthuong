// @vitest-environment node
/**
 * worker/moderators.test.ts — campaign moderator assignment (ADR 0003, spec T-002).
 * Admin-only. Covers AC-1..AC-4 and the audit rows.
 */
import { describe, it, expect } from 'vitest'
import { handleModerators } from './moderators.ts'
import { testDb } from './testDb.ts'
import {
  seedAdminEmail,
  seedUser,
  seedSession,
  pinAdminSub,
  makeRawToken,
  TEST_EMAIL as ADMIN_EMAIL,
  TEST_SUB as ADMIN_SUB,
} from './testGoogle.ts'
import { createGiftTables, seedGiftCampaign, sessionReq } from './testGift.ts'

async function setup() {
  const t = testDb()
  createGiftTables(t.sqlite)
  await seedAdminEmail(t.db, ADMIN_EMAIL)
  const adminId = await seedUser(t.db, { sub: ADMIN_SUB, email: ADMIN_EMAIL })
  await pinAdminSub(t.db, ADMIN_EMAIL, ADMIN_SUB)
  const adminTok = makeRawToken()
  await seedSession(t.db, adminId, adminTok)
  const campaignId = await seedGiftCampaign(t.db)
  const userId = await seedUser(t.db, { sub: 'sub-binh-moderator', nickname: 'Bình' })
  const env = { DB: t.db, ADMIN_FAIL_LIMIT: { limit: async () => ({ success: true }) } }
  const call = (path: string, method: 'GET' | 'POST' | 'DELETE', body?: unknown) =>
    handleModerators(sessionReq(adminTok, path, method, body), env as never, {
      userId: adminId,
      actor: `user#${adminId}`,
    })
  return { t, campaignId, userId, adminId, adminTok, env, call }
}

describe('moderators — assign (AC-1, AC-2)', () => {
  it('admin assigns a user to a campaign: 200 and one row', async () => {
    const { t, campaignId, userId, call } = await setup()
    const r = await call(`/api/admin/campaigns/${campaignId}/moderators`, 'POST', { userId })
    expect(r!.status).toBe(200)
    const n = t.sqlite.prepare('SELECT COUNT(*) AS n FROM campaign_moderator').get() as { n: number }
    expect(n.n).toBe(1)
  })

  it('assigning the same user twice is still 200, keeps one row, and audits once', async () => {
    const { t, campaignId, userId, call } = await setup()
    await call(`/api/admin/campaigns/${campaignId}/moderators`, 'POST', { userId })
    const r = await call(`/api/admin/campaigns/${campaignId}/moderators`, 'POST', { userId })
    expect(r!.status).toBe(200)
    expect((t.sqlite.prepare('SELECT COUNT(*) AS n FROM campaign_moderator').get() as { n: number }).n).toBe(1)
    const a = t.sqlite.prepare("SELECT COUNT(*) AS n FROM admin_audit WHERE action = 'assign_moderator'").get() as { n: number }
    expect(a.n).toBe(1)
  })

  it('rejects a missing or malformed userId with 400', async () => {
    const { campaignId, call } = await setup()
    expect((await call(`/api/admin/campaigns/${campaignId}/moderators`, 'POST', {}))!.status).toBe(400)
    expect((await call(`/api/admin/campaigns/${campaignId}/moderators`, 'POST', { userId: 'x' }))!.status).toBe(400)
  })

  it('unknown user → 404, unknown campaign → 404', async () => {
    const { campaignId, userId, call } = await setup()
    expect((await call(`/api/admin/campaigns/${campaignId}/moderators`, 'POST', { userId: 99999 }))!.status).toBe(404)
    expect((await call(`/api/admin/campaigns/99999/moderators`, 'POST', { userId }))!.status).toBe(404)
  })

  it('refuses to assign a banned user (409)', async () => {
    const { t, campaignId, call } = await setup()
    const banned = await seedUser(t.db, { sub: 'sub-banned-moderator', nickname: 'Xấu', banned: true })
    const r = await call(`/api/admin/campaigns/${campaignId}/moderators`, 'POST', { userId: banned })
    expect(r!.status).toBe(409)
  })
})

describe('moderators — revoke (AC-3)', () => {
  it('admin revokes: 200, row removed, audit written', async () => {
    const { t, campaignId, userId, call } = await setup()
    await call(`/api/admin/campaigns/${campaignId}/moderators`, 'POST', { userId })
    const r = await call(`/api/admin/campaigns/${campaignId}/moderators/${userId}`, 'DELETE')
    expect(r!.status).toBe(200)
    expect((t.sqlite.prepare('SELECT COUNT(*) AS n FROM campaign_moderator').get() as { n: number }).n).toBe(0)
    const a = t.sqlite.prepare("SELECT COUNT(*) AS n FROM admin_audit WHERE action = 'revoke_moderator'").get() as { n: number }
    expect(a.n).toBe(1)
  })

  it('revoking a non-moderator is 200 and writes no audit', async () => {
    const { t, campaignId, userId, call } = await setup()
    const r = await call(`/api/admin/campaigns/${campaignId}/moderators/${userId}`, 'DELETE')
    expect(r!.status).toBe(200)
    const a = t.sqlite.prepare("SELECT COUNT(*) AS n FROM admin_audit WHERE action = 'revoke_moderator'").get() as { n: number }
    expect(a.n).toBe(0)
  })
})

describe('moderators — list', () => {
  it('lists moderators of one campaign with nickname', async () => {
    const { campaignId, userId, call } = await setup()
    await call(`/api/admin/campaigns/${campaignId}/moderators`, 'POST', { userId })
    const r = await call(`/api/admin/campaigns/${campaignId}/moderators`, 'GET')
    expect(r!.status).toBe(200)
    const rows = await r!.json() as Array<{ userId: number; nickname: string }>
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ userId, nickname: 'Bình' })
  })
})
