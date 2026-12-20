/**
 * worker/resources.ts — editable site resources.
 *
 * Public:  GET /api/resources/<key>        — PUBLIC_IP_LIMIT; falls back to RESOURCE_SEED
 * Admin:   GET /api/admin/resources/<key>  — stored value or seed
 *          PUT /api/admin/resources/<key>  — validate, store in site_content, return stored value
 *
 * Storage: site_content row `resource:<key>` (JSON). A corrupt or wrong-shaped row serves the seed.
 */
import { error, json } from './http.ts'
import { ensureSchema } from './schema.ts'
import { RESOURCE_SEED } from './resourceSeed.ts'
import {
  RESOURCE_BODY_MAX,
  isValidResourceKey,
  resourceStorageKey,
  validateResource,
  type StaticResourceKey,
} from '../shared/resources.ts'
import type { Env } from './types.ts'

/** Seed for a key. Challenge items (challenge:<id>) have no seed and return null. */
function seedFor(key: string): unknown {
  if (key in RESOURCE_SEED) return RESOURCE_SEED[key as StaticResourceKey]
  return null
}

/** Reads and re-validates a stored value. Falls back to the seed when absent or invalid. */
async function readResource(db: Env['DB'], key: string): Promise<unknown> {
  await ensureSchema(db)
  const row = await db
    .prepare('SELECT value FROM site_content WHERE key = ?')
    .bind(resourceStorageKey(key))
    .first<{ value: string }>()
  if (!row) return seedFor(key)
  try {
    return validateResource(key, JSON.parse(row.value))
  } catch {
    return seedFor(key)
  }
}

/** The key segment after /api/resources/ or /api/admin/resources/. */
function keyFromPath(pathname: string, prefix: string): string | null {
  const key = pathname.slice(prefix.length)
  return isValidResourceKey(key) ? key : null
}

/** GET /api/resources/<key> — public, rate-limited. */
export async function handlePublicResource(request: Request, env: Env, pathname: string): Promise<Response> {
  if (request.method !== 'GET') return error('method')
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown'
  const { success } = await env.PUBLIC_IP_LIMIT.limit({ key: ip })
  if (!success) return error('rate_limited')
  const key = keyFromPath(pathname, '/api/resources/')
  if (!key) return error('not_found')
  const value = await readResource(env.DB, key)
  if (value === null) return error('not_found')
  return json(value)
}

/** GET/PUT /api/admin/resources/<key> — caller already authenticated as a full admin. */
export async function handleAdminResource(request: Request, env: Env, email: string, pathname: string): Promise<Response> {
  const key = keyFromPath(pathname, '/api/admin/resources/')
  if (!key) return error('not_found')

  if (request.method === 'GET') {
    const value = await readResource(env.DB, key)
    if (value === null) return error('not_found')
    return json(value)
  }
  if (request.method !== 'PUT') return error('method')

  const cl = request.headers.get('Content-Length')
  if (cl !== null && parseInt(cl, 10) > RESOURCE_BODY_MAX) return error('bad_request')
  const bodyText = await request.text().catch(() => '')
  if (new TextEncoder().encode(bodyText).length > RESOURCE_BODY_MAX) return error('bad_request')

  let value: unknown
  try {
    value = validateResource(key, JSON.parse(bodyText))
  } catch {
    return error('bad_request')
  }

  await ensureSchema(env.DB)
  await env.DB
    .prepare(
      'INSERT INTO site_content (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ' +
      'ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by',
    )
    .bind(resourceStorageKey(key), JSON.stringify(value), new Date().toISOString(), email)
    .run()
  return json(value)
}
