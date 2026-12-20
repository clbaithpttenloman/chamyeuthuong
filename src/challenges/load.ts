/**
 * Challenge data loader for the MVP (MVP-FR-3, MVP-FR-17).
 *
 * Reads public/challenges/index.json. A response that is not JSON of the expected shape
 * (including the SPA HTML fallback sent with status 200) is treated as "no data".
 * Pure helpers are exported for tests.
 */

export type ChallengeSummary = {
  id: string
  kind: 'quiz' | 'detective'
  title: string
  minutes: number
  /** ISO time with offset, e.g. 2026-12-20T00:00:00+07:00 */
  opensAt: string
  closesAt: string
}

export type ChallengeIndex = { challenges: ChallengeSummary[] }

const KINDS = new Set(['quiz', 'detective'])

/** Returns the index when the value has the expected shape, otherwise null. */
export function parseChallengeIndex(value: unknown): ChallengeIndex | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const list = (value as Record<string, unknown>).challenges
  if (!Array.isArray(list)) return null
  const out: ChallengeSummary[] = []
  for (const c of list) {
    if (!c || typeof c !== 'object') return null
    const r = c as Record<string, unknown>
    if (typeof r.id !== 'string' || !r.id) return null
    if (typeof r.kind !== 'string' || !KINDS.has(r.kind)) return null
    if (typeof r.title !== 'string' || !r.title) return null
    if (typeof r.minutes !== 'number' || !Number.isFinite(r.minutes)) return null
    if (typeof r.opensAt !== 'string' || Number.isNaN(Date.parse(r.opensAt))) return null
    if (typeof r.closesAt !== 'string' || Number.isNaN(Date.parse(r.closesAt))) return null
    out.push({
      id: r.id,
      kind: r.kind as ChallengeSummary['kind'],
      title: r.title,
      minutes: r.minutes,
      opensAt: r.opensAt,
      closesAt: r.closesAt,
    })
  }
  return { challenges: out }
}

/** Splits challenges into open now and closed, open ones sorted by close time. */
export function splitByWindow(list: ChallengeSummary[], now: number) {
  const open = list
    .filter((c) => Date.parse(c.opensAt) <= now && now < Date.parse(c.closesAt))
    .sort((a, b) => Date.parse(a.closesAt) - Date.parse(b.closesAt))
  const closed = list.filter((c) => !open.includes(c))
  return { open, closed }
}

/** Loads the index. Returns null on any failure (network, non-JSON, wrong shape). */
export async function loadChallengeIndex(): Promise<ChallengeIndex | null> {
  try {
    const res = await fetch('/challenges/index.json', { cache: 'no-cache' })
    if (!res.ok) return null
    return parseChallengeIndex(await res.json())
  } catch {
    return null
  }
}
