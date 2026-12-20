/**
 * Home page — `/` (MVP-FR-2, MVP-FR-2a).
 *
 * Order: promise + two actions · three pillars · active campaign card (MVP-FR-2a, only
 * `/api/*` call here) · roles · teacher strip · safety note.
 * Content is static from src/content/club.json (placeholder until the club confirms).
 * Sections with no content are hidden, never shown empty.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getActiveCampaign } from '../api'
import type { CampaignData } from '../api'
import club from '../content/club.json'

type HomeContent = { kicker: string; heading: string; body: string }

/**
 * Extract home display fields from campaign.content (seeded from site.json).
 * Expects shape `{"home":{"kicker":…,"heading":…,"body":…}}`.
 * Exported for unit testing.
 */
export function extractHomeContent(content: unknown): HomeContent | null {
  if (!content || typeof content !== 'object' || Array.isArray(content)) return null
  const c = content as Record<string, unknown>
  const home = c.home as Record<string, unknown> | undefined
  if (!home || typeof home !== 'object') return null
  const { kicker, heading, body } = home
  if (typeof kicker !== 'string' || typeof heading !== 'string' || typeof body !== 'string') return null
  return { kicker, heading, body }
}

export default function Home() {
  const [active, setActive] = useState<CampaignData | null>(null)

  useEffect(() => {
    let cancelled = false
    getActiveCampaign()
      .then((c) => { if (!cancelled) setActive(c) })
      .catch(() => { if (!cancelled) setActive(null) })
    return () => { cancelled = true }
  }, [])

  return (
    <section className="home">
      <h1>{club.promise}</h1>
      <p className="lead">{club.intro}</p>
      <div className="home-actions">
        {active && <Link to={`/${active.slug}`} className="btn-primary-link">Thử ngay</Link>}
        <Link to="/about" className="btn-secondary-link">Xem CLB làm gì</Link>
      </div>

      <h2>Ở CLB bạn làm gì</h2>
      <ul className="home-pillars">
        {club.pillars.map((p) => (
          <li key={p.title}><strong>{p.title}</strong> {p.text}</li>
        ))}
      </ul>

      {active && (
        <div className="home-campaign">
          <p className="kicker">Đang diễn ra</p>
          <h2>{active.name}</h2>
          {active.tagline && <p className="lead">{active.tagline}</p>}
          <Link to={`/${active.slug}`} className="btn-primary-link">Vào chiến dịch</Link>
        </div>
      )}

      {club.roles.length > 0 && (
        <>
          <h2>CLB có chỗ cho bạn</h2>
          <p className="home-roles">{club.roles.join(' · ')}</p>
        </>
      )}

      <p className="home-teacher">
        <Link to="/send-card">{club.teacherLine}</Link>
      </p>

      <p className="home-safety">{club.safetyNote}</p>
    </section>
  )
}
