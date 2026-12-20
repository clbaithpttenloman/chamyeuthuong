/**
 * Editable site resources (admin-managed, stored in site_content as `resource:<key>`).
 *
 * Keys: club | teachers | contact | challenges | challenge:<id>
 * Each value is JSON. Validation here is shared by the worker (PUT) and the admin editor.
 * Pure functions only; no I/O.
 */

export const RESOURCE_BODY_MAX = 64 * 1024

const STATIC_KEYS = ['club', 'teachers', 'contact', 'challenges'] as const
export type StaticResourceKey = (typeof STATIC_KEYS)[number]

const CHALLENGE_ID = /^[a-z0-9-]{2,40}$/

/** True for a resource key this app accepts. */
export function isValidResourceKey(key: string): boolean {
  if ((STATIC_KEYS as readonly string[]).includes(key)) return true
  if (key.startsWith('challenge:')) return CHALLENGE_ID.test(key.slice('challenge:'.length))
  return false
}

/** Storage key in site_content. */
export function resourceStorageKey(key: string): string {
  return `resource:${key}`
}

/**
 * Validates a resource value for its key. Returns the normalised value, or throws
 * an Error with a short message (shown to the admin, never to the public).
 */
export function validateResource(key: string, value: unknown): unknown {
  if (!isValidResourceKey(key)) throw new Error('unknown resource')
  if (key === 'challenges') return validateChallengeIndex(value)
  if (key.startsWith('challenge:')) return validateChallenge(value)
  if (key === 'club') return validateClub(value)
  if (key === 'teachers') return validateTeachers(value)
  return validateContact(value)
}

function obj(v: unknown, what: string): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error(`${what}: expected object`)
  return v as Record<string, unknown>
}
function str(v: unknown, what: string, max: number, allowEmpty = false): string {
  if (typeof v !== 'string') throw new Error(`${what}: expected text`)
  const t = v.trim()
  if (!t && !allowEmpty) throw new Error(`${what}: required`)
  if (t.length > max) throw new Error(`${what}: too long (max ${max})`)
  return t
}
function arr(v: unknown, what: string, max: number): unknown[] {
  if (!Array.isArray(v)) throw new Error(`${what}: expected list`)
  if (v.length > max) throw new Error(`${what}: too many (max ${max})`)
  return v
}

const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/

function validateClub(v: unknown) {
  const o = obj(v, 'club')
  return {
    promise: str(o.promise, 'promise', 160),
    intro: str(o.intro, 'intro', 600),
    pillars: arr(o.pillars, 'pillars', 3).map((p, i) => {
      const r = obj(p, `pillar ${i + 1}`)
      return { title: str(r.title, 'pillar title', 40), text: str(r.text, 'pillar text', 120) }
    }),
    roles: arr(o.roles, 'roles', 12).map((r, i) => str(r, `role ${i + 1}`, 40)),
    teacherLine: str(o.teacherLine, 'teacherLine', 160),
    safetyNote: str(o.safetyNote, 'safetyNote', 240),
  }
}

function validateTeachers(v: unknown) {
  const o = obj(v, 'teachers')
  return {
    headline: str(o.headline, 'headline', 120),
    intro: str(o.intro, 'intro', 300),
    benefits: arr(o.benefits, 'benefits', 8).map((b, i) => str(b, `benefit ${i + 1}`, 160)),
    ways: arr(o.ways, 'ways', 6).map((w, i) => {
      const r = obj(w, `way ${i + 1}`)
      return { title: str(r.title, 'way title', 60), text: str(r.text, 'way text', 240) }
    }),
    classExamples: arr(o.classExamples, 'classExamples', 8).map((e, i) => str(e, `example ${i + 1}`, 240)),
    contact: str(o.contact, 'contact', 160, true),
  }
}

function validateContact(v: unknown) {
  const o = obj(v, 'contact')
  return {
    intro: str(o.intro, 'intro', 300),
    channels: arr(o.channels, 'channels', 6).map((c, i) => {
      const r = obj(c, `channel ${i + 1}`)
      const href = r.href === undefined || r.href === '' ? undefined : str(r.href, 'href', 300)
      if (href !== undefined && !/^(https?:\/\/|mailto:|tel:)/.test(href)) throw new Error('href: must start with https://, mailto: or tel:')
      return { label: str(r.label, 'label', 60), value: str(r.value, 'value', 160), ...(href ? { href } : {}) }
    }),
  }
}

function validateChallengeIndex(v: unknown) {
  const o = obj(v, 'challenges')
  return {
    challenges: arr(o.challenges, 'challenges', 50).map((c, i) => {
      const r = obj(c, `challenge ${i + 1}`)
      if (typeof r.id !== 'string' || !CHALLENGE_ID.test(r.id)) throw new Error('challenge id: lowercase letters, digits, dashes')
      if (r.kind !== 'quiz' && r.kind !== 'detective') throw new Error('challenge kind: quiz or detective')
      if (typeof r.minutes !== 'number' || !Number.isInteger(r.minutes) || r.minutes < 1 || r.minutes > 60) throw new Error('minutes: whole number 1–60')
      for (const f of ['opensAt', 'closesAt'] as const) {
        if (typeof r[f] !== 'string' || !ISO_WITH_OFFSET.test(r[f] as string) || Number.isNaN(Date.parse(r[f] as string))) {
          throw new Error(`${f}: ISO time with offset, e.g. 2026-12-01T00:00:00+07:00`)
        }
      }
      if (Date.parse(r.closesAt as string) <= Date.parse(r.opensAt as string)) throw new Error('closesAt must be after opensAt')
      return {
        id: r.id,
        kind: r.kind,
        title: str(r.title, 'title', 120),
        minutes: r.minutes,
        opensAt: r.opensAt,
        closesAt: r.closesAt,
      }
    }),
  }
}

function validateChallenge(v: unknown) {
  const o = obj(v, 'challenge')
  const items = arr(o.items, 'items', 30).map((it, i) => {
    const r = obj(it, `item ${i + 1}`)
    const text = str(r.text, 'item text', 400)
    if (r.kind === 'quiz') {
      const options = arr(r.options, 'options', 6).map((x, j) => str(x, `option ${j + 1}`, 160))
      if (options.length < 2) throw new Error('quiz: at least 2 options')
      if (typeof r.answer !== 'number' || !Number.isInteger(r.answer) || r.answer < 0 || r.answer >= options.length) {
        throw new Error('quiz: answer must be an option index')
      }
      return { kind: 'quiz' as const, text, options, answer: r.answer, explanation: str(r.explanation, 'explanation', 400, true) }
    }
    if (r.kind === 'detective') {
      const image = str(r.image, 'image', 300)
      if (!image.startsWith('/challenges/img/')) throw new Error('detective image: must be under /challenges/img/')
      return {
        kind: 'detective' as const,
        text,
        image,
        alt: str(r.alt, 'alt text', 240),
        real: r.real === true,
        clues: arr(r.clues, 'clues', 6).map((c, j) => str(c, `clue ${j + 1}`, 240)),
        source: str(r.source, 'source', 240, true),
      }
    }
    throw new Error('item kind: quiz or detective')
  })
  if (items.length < 1) throw new Error('items: at least 1')
  return { id: str(o.id, 'id', 40), title: str(o.title, 'title', 120), items }
}
