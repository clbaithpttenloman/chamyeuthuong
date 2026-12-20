import { describe, it, expect } from 'vitest'
import { parseChallengeIndex, splitByWindow, type ChallengeSummary } from './load.ts'

const base = { kind: 'quiz' as const, title: 't', minutes: 3 }
const open: ChallengeSummary = { id: 'a', ...base, opensAt: '2026-12-01T00:00:00+07:00', closesAt: '2026-12-31T23:59:00+07:00' }
const past: ChallengeSummary = { id: 'b', ...base, opensAt: '2026-11-01T00:00:00+07:00', closesAt: '2026-11-30T23:59:00+07:00' }

describe('parseChallengeIndex', () => {
  it('accepts an empty index', () => {
    expect(parseChallengeIndex({ challenges: [] })).toEqual({ challenges: [] })
  })
  it('rejects the SPA HTML fallback (not an object with challenges)', () => {
    expect(parseChallengeIndex('<!doctype html>')).toBeNull()
    expect(parseChallengeIndex(null)).toBeNull()
  })
  it('rejects an unknown kind', () => {
    expect(parseChallengeIndex({ challenges: [{ ...open, kind: 'art' }] })).toBeNull()
  })
  it('rejects a bad date', () => {
    expect(parseChallengeIndex({ challenges: [{ ...open, closesAt: 'soon' }] })).toBeNull()
  })
})

describe('splitByWindow', () => {
  it('puts a challenge in open only between opensAt and closesAt', () => {
    const now = Date.parse('2026-12-20T10:00:00+07:00')
    const r = splitByWindow([open, past], now)
    expect(r.open.map((c) => c.id)).toEqual(['a'])
    expect(r.closed.map((c) => c.id)).toEqual(['b'])
  })
  it('returns no open challenges when none is in its window', () => {
    const r = splitByWindow([past], Date.parse('2026-12-20T10:00:00+07:00'))
    expect(r.open).toEqual([])
  })
})
