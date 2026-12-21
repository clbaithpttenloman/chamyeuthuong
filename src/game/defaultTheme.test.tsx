/**
 * Tests for mergeThemeUrls: uploaded ornament slots beyond the bundled defaults must apply.
 */
import { describe, it, expect } from 'vitest'
import { mergeThemeUrls, DEFAULT_THEME_URLS } from './defaultTheme.ts'
import type { ThemeAsset } from '../../shared/themeSlots.ts'

const asset = (url: string) => ({ url }) as ThemeAsset

describe('mergeThemeUrls', () => {
  it('uses the uploaded ornament_7 when it has no bundled default', () => {
    expect(mergeThemeUrls({ ornament_7: asset('/uploads/o7.webp') })['ornament_7']).toBe('/uploads/o7.webp')
  })

  it('uses the uploaded ornament_12 too', () => {
    expect(mergeThemeUrls({ ornament_12: asset('/uploads/o12.webp') })['ornament_12']).toBe('/uploads/o12.webp')
  })

  it('still replaces a bundled slot such as ornament_1', () => {
    expect(mergeThemeUrls({ ornament_1: asset('/uploads/o1.webp') })['ornament_1']).toBe('/uploads/o1.webp')
  })

  it('ignores non-theme slots and keeps defaults when nothing is uploaded', () => {
    const out = mergeThemeUrls({ layer_far: asset('/uploads/far.webp') })
    expect(out).not.toHaveProperty('layer_far')
    expect(out.tree).toBe(DEFAULT_THEME_URLS.tree)
    expect(out['ornament_7']).toBeUndefined()
  })
})
