/**
 * Background music for the Noel campaign page. The admin uploads one mp3 (theme slot `music`); the
 * page loops it. Browsers block audio until the visitor interacts with the page, so playback starts
 * on the first pointer or key press. A button lets the visitor pause it. Renders nothing when no
 * music is uploaded.
 */
import { useEffect, useRef, useState } from 'react'
import { useThemeAsset } from './defaultTheme.ts'

export default function NoelMusic() {
  const music = useThemeAsset('music')
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [paused, setPaused] = useState(true)
  const url = music?.url ?? null

  // Start on the first gesture (autoplay policy). A refused play() is ignored; the button still works.
  useEffect(() => {
    if (!url) return
    const start = () => {
      audioRef.current?.play().then(() => setPaused(false)).catch(() => {})
      window.removeEventListener('pointerdown', start)
      window.removeEventListener('keydown', start)
    }
    window.addEventListener('pointerdown', start)
    window.addEventListener('keydown', start)
    return () => {
      window.removeEventListener('pointerdown', start)
      window.removeEventListener('keydown', start)
    }
  }, [url])

  if (!url) return null

  function toggle() {
    const a = audioRef.current
    if (!a) return
    if (a.paused) {
      a.play().then(() => setPaused(false)).catch(() => {})
    } else {
      a.pause()
      setPaused(true)
    }
  }

  return (
    <>
      <audio ref={audioRef} src={url} loop preload="auto" />
      <button
        type="button"
        className="noel-music-toggle"
        aria-pressed={!paused}
        aria-label={paused ? 'Bật nhạc nền' : 'Tắt nhạc nền'}
        onClick={toggle}
      >
        {paused ? '🔇' : '🔊'}
      </button>
    </>
  )
}
