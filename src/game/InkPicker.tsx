/**
 * InkPicker — pen colour picker for the card editor.
 *
 * Photoshop-style: a 2D area (saturation left→right, brightness bottom→top) on a hue bar, plus
 * R / G / B sliders, a sample swatch and a hex box. Every change emits a lowercase `#rrggbb`.
 * Hue is kept in state, so greys and blacks do not reset it.
 */
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { isInkInput, normalizeInk } from '../../shared/fonts.ts'

export type Rgb = [number, number, number]
/** h: 0–360, s and v: 0–1. */
export type Hsv = [number, number, number]

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function rgbToHex([r, g, b]: Rgb): string {
  return '#' + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')
}

export function rgbToHsv([r, g, b]: Rgb): Hsv {
  const R = r / 255, G = g / 255, B = b / 255
  const max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min
  let h = 0
  if (d) {
    if (max === R) h = ((G - B) / d) % 6
    else if (max === G) h = (B - R) / d + 2
    else h = (R - G) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return [h, max ? d / max : 0, max]
}

export function hsvToRgb([h, s, v]: Hsv): Rgb {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
    : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255]
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

const CHANNEL_LABELS = ['Đỏ (R)', 'Xanh lá (G)', 'Xanh dương (B)'] as const

export default function InkPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const [hsv, setHsv] = useState<Hsv>(() => rgbToHsv(hexToRgb(value)))
  const [text, setText] = useState(value)
  const [invalid, setInvalid] = useState(false)
  const areaRef = useRef<HTMLDivElement>(null)

  // Follow outside changes (preset buttons) only when they differ from the colour already shown.
  useEffect(() => {
    setHsv((prev) => (rgbToHex(hsvToRgb(prev)) === value ? prev : rgbToHsv(hexToRgb(value))))
    setText(value)
    setInvalid(false)
  }, [value])

  const commit = (next: Hsv) => {
    const hex = rgbToHex(hsvToRgb(next))
    setHsv(next)
    setText(hex)
    setInvalid(false)
    onChange(hex)
  }

  const [h, s, v] = hsv
  const rgb = hsvToRgb(hsv).map(Math.round) as Rgb
  const hex = rgbToHex(rgb)

  const pickArea = (e: PointerEvent<HTMLDivElement>) => {
    const r = areaRef.current?.getBoundingClientRect()
    if (!r) return
    commit([h, clamp01((e.clientX - r.left) / r.width), clamp01(1 - (e.clientY - r.top) / r.height)])
  }

  const setChannel = (index: number, n: number) => {
    const next = [...rgb] as Rgb
    next[index] = n
    const nh = rgbToHsv(next)
    // Greys have no hue: keep the hue the user last chose.
    commit([nh[1] === 0 ? h : nh[0], nh[1], nh[2]])
  }

  const applyText = (raw: string) => {
    setText(raw)
    const t = raw.trim()
    if (isInkInput(t)) commit(rgbToHsv(hexToRgb(normalizeInk(t))))
    else setInvalid(true)
  }

  return (
    <div className="ink-picker" style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10, maxWidth: 260 }}>
      <div
        ref={areaRef}
        role="group"
        aria-label="Độ bão hòa và độ sáng"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pickArea(e) }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) pickArea(e) }}
        onPointerUp={(e) => e.currentTarget.releasePointerCapture(e.pointerId)}
        style={{
          position: 'relative', height: 160, borderRadius: 6, cursor: 'crosshair', touchAction: 'none',
          background: `linear-gradient(to top, #000, rgba(0,0,0,0)), linear-gradient(to right, #fff, hsl(${h} 100% 50%))`,
        }}
      >
        <span
          aria-hidden="true"
          style={{
            position: 'absolute', left: `${s * 100}%`, top: `${(1 - v) * 100}%`, width: 14, height: 14,
            transform: 'translate(-50%, -50%)', borderRadius: '50%', border: '2px solid #fff',
            boxShadow: '0 0 0 1px #374151', pointerEvents: 'none',
          }}
        />
      </div>

      <input
        type="range"
        min={0}
        max={360}
        step={1}
        aria-label="Màu sắc (hue)"
        value={Math.round(h)}
        onChange={(e) => commit([Number(e.target.value), s, v])}
        style={{ width: '100%', background: 'linear-gradient(to right, red, yellow, lime, cyan, blue, magenta, red)', height: 10 }}
      />

      {CHANNEL_LABELS.map((label, i) => (
        <label key={label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem' }}>
          <span style={{ width: '6.5rem' }}>{label}</span>
          <input
            type="range"
            min={0}
            max={255}
            step={1}
            aria-label={label}
            value={rgb[i]}
            onChange={(e) => setChannel(i, Number(e.target.value))}
            style={{ flex: 1 }}
          />
          <span style={{ width: '2.5rem', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{rgb[i]}</span>
        </label>
      ))}

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span
          aria-label={`Mẫu màu ${hex}`}
          role="img"
          style={{ width: 44, height: 44, borderRadius: 6, background: hex, border: '1px solid #d6d3d1', flexShrink: 0 }}
        />
        <label htmlFor="create-gift-ink-hex-input" style={{ fontSize: '0.85rem' }}>Mã màu</label>
        <input
          id="create-gift-ink-hex-input"
          type="text"
          value={text}
          maxLength={7}
          placeholder="#FFFFFF"
          spellCheck={false}
          aria-invalid={invalid}
          onChange={(e) => applyText(e.target.value)}
          style={{ width: '6.5rem', fontFamily: 'monospace', borderColor: invalid ? '#b91c1c' : undefined }}
        />
        {invalid && <span role="alert" style={{ color: '#b91c1c', fontSize: '0.85rem' }}>#RRGGBB</span>}
      </div>
    </div>
  )
}
