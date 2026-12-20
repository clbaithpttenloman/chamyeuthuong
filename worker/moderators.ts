/**
 * worker/moderators.ts — per-campaign gift moderators (ADR 0003, spec campaign-moderators).
 *
 * Admin-only (requireAdmin). Moderators cannot manage moderators (AC-11).
 *
 *   GET    /api/admin/campaigns/<id>/moderators              → 200 [{ userId, nickname, grantedAt, grantedBy }]
 *   POST   /api/admin/campaigns/<id>/moderators  { userId }  → 200 { ok: true }  (idempotent, AC-2)
 *   DELETE /api/admin/campaigns/<id>/moderators/<userId>     → 200 { ok: true }  (idempotent, AC-3)
 *
 * Every change is audited (assign_moderator / revoke_moderator) with the admin as actor.
 */
import { error, json, readJson } from './http.ts'
import { parseId, type AdminAuth } from './admins.ts'
import { ensureSchema } from './schema.ts'
import type { D1, Env } from './types.ts'

const ROUTE = /^\/api\/admin\/campaigns\/(\d{1,9})\/moderators(?:\/(\d{1,9}))?$/

export async function handleModerators(
  request: Request,
  env: Pick<Env, 'DB'>,
  auth: AdminAuth,
): Promise<Response | null> {
  const { pathname } = new URL(request.url)
  const m = pathname.match(ROUTE)
  if (!m) return null

  const campaignId = parseId(m[1]!)
  if (campaignId === null) return error('not_found')
  const db: D1 = env.DB
  await ensureSchema(db)

  const campaign = await db.prepare('SELECT 1 AS x FROM campaign WHERE id = ?').bind(campaignId).first()
  if (!campaign) return error('not_found')

  const now = new Date().toISOString()

  if (request.method === 'GET' && m[2] === undefined) {
    const { results } = await db
      .prepare(
        'SELECT cm.user_id AS userId, u.nickname, cm.granted_at AS grantedAt, cm.granted_by AS grantedBy ' +
          'FROM campaign_moderator cm JOIN app_user u ON u.id = cm.user_id ' +
          'WHERE cm.campaign_id = ? ORDER BY cm.granted_at ASC',
      )
      .bind(campaignId)
      .all()
    return json(results)
  }

  if (request.method === 'POST' && m[2] === undefined) {
    let body: { userId?: unknown }
    try {
      body = await readJson<{ userId?: unknown }>(request, 256)
    } catch {
      return error('bad_request')
    }
    const userId = typeof body.userId === 'number' && Number.isInteger(body.userId) && body.userId >= 1
      ? body.userId
      : null
    if (userId === null) return error('bad_request')

    const user = await db.prepare('SELECT banned FROM app_user WHERE id = ?').bind(userId).first<{ banned: number }>()
    if (!user) return error('not_found')
    if (user.banned === 1) return json({ error: 'user_banned' }, 409)

    // Audit only when a row was actually inserted (duplicate assign = no audit, still 200).
    await db.batch([
      db.prepare(
        'INSERT OR IGNORE INTO campaign_moderator (campaign_id, user_id, granted_at, granted_by) VALUES (?, ?, ?, ?)',
      ).bind(campaignId, userId, now, auth.actor),
      db.prepare(
        'INSERT INTO admin_audit (actor_user_id, action, target_user_id, at) ' +
          "SELECT ?, 'assign_moderator', ?, ? WHERE changes() = 1",
      ).bind(auth.userId, userId, now),
    ])
    return json({ ok: true })
  }

  if (request.method === 'DELETE' && m[2] !== undefined) {
    const userId = parseId(m[2])
    if (userId === null) return error('not_found')

    await db.batch([
      db.prepare('DELETE FROM campaign_moderator WHERE campaign_id = ? AND user_id = ?').bind(campaignId, userId),
      db.prepare(
        'INSERT INTO admin_audit (actor_user_id, action, target_user_id, at) ' +
          "SELECT ?, 'revoke_moderator', ?, ? WHERE changes() = 1",
      ).bind(auth.userId, userId, now),
    ])
    return json({ ok: true })
  }

  return error('method')
}
