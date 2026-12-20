import { describe, expect, it } from 'vitest'
import { hexToRgb, hsvToRgb, rgbToHex, rgbToHsv } from './InkPicker.tsx'

describe('InkPicker colour maths', () => {
  it('hex ↔ rgb round trips', () => {
    expect(hexToRgb('#1d3fa6')).toEqual([29, 63, 166])
    expect(rgbToHex([29, 63, 166])).toBe('#1d3fa6')
    expect(rgbToHex([0, 0, 0])).toBe('#000000')
    expect(rgbToHex([255, 255, 255])).toBe('#ffffff')
  })
  it('hsv ↔ rgb round trips for a sample of colours', () => {
    for (const hex of ['#ff0000', '#00ff00', '#0000ff', '#6b21a8', '#c2410c', '#808080']) {
      expect(rgbToHex(hsvToRgb(rgbToHsv(hexToRgb(hex))).map(Math.round) as [number, number, number])).toBe(hex)
    }
  })
  it('pure red has hue 0 and full saturation/value', () => {
    expect(rgbToHsv([255, 0, 0])).toEqual([0, 1, 1])
  })
})
