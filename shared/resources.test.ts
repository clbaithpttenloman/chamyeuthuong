import { describe, it, expect } from 'vitest'
import { isValidResourceKey, resourceStorageKey, validateResource } from './resources.ts'

describe('isValidResourceKey', () => {
  it.each(['club', 'teachers', 'contact', 'challenges', 'challenge:q1'])('accepts %s', (k) => {
    expect(isValidResourceKey(k)).toBe(true)
  })
  it.each(['about', 'challenge:', 'challenge:Bad!', 'admin', '../x'])('rejects %s', (k) => {
    expect(isValidResourceKey(k)).toBe(false)
  })
})

describe('resourceStorageKey', () => {
  it('prefixes resource:', () => {
    expect(resourceStorageKey('club')).toBe('resource:club')
  })
})

describe('validateResource', () => {
  it('accepts a valid contact with no href', () => {
    const v = validateResource('contact', { intro: 'Hỏi nhé', channels: [{ label: 'Email', value: 'a@b.c' }] })
    expect(v).toEqual({ intro: 'Hỏi nhé', channels: [{ label: 'Email', value: 'a@b.c' }] })
  })
  it('rejects a javascript: href', () => {
    expect(() => validateResource('contact', { intro: 'x', channels: [{ label: 'a', value: 'b', href: 'javascript:alert(1)' }] })).toThrow(/href/)
  })
  it('rejects a quiz answer outside its options', () => {
    const c = { id: 'q1', title: 'T', items: [{ kind: 'quiz', text: 'Q', options: ['a', 'b'], answer: 2, explanation: '' }] }
    expect(() => validateResource('challenge:q1', c)).toThrow(/answer/)
  })
  it('rejects a challenge whose close is not after open', () => {
    const idx = { challenges: [{ id: 'q1', kind: 'quiz', title: 'T', minutes: 3, opensAt: '2026-12-02T00:00:00+07:00', closesAt: '2026-12-01T00:00:00+07:00' }] }
    expect(() => validateResource('challenges', idx)).toThrow(/closesAt/)
  })
  it('rejects a detective image outside /challenges/img/', () => {
    const c = { id: 'd1', title: 'T', items: [{ kind: 'detective', text: 'Q', image: '/etc/x.webp', alt: 'a', real: true, clues: [], source: '' }] }
    expect(() => validateResource('challenge:d1', c)).toThrow(/image/)
  })
  it('rejects an unknown key', () => {
    expect(() => validateResource('about', {})).toThrow(/unknown/)
  })
})
