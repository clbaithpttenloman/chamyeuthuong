/**
 * Home page — `/`
 *
 * A landing page, not a campaign. It never renders a campaign itself:
 *   - club intro from src/content/site.json (static, no flash);
 *   - one card for the active campaign (name, tagline) linking to /<slug>, when one is active;
 *   - links to the club pages (/send-card, /about).
 *
 * Data source: GET /api/campaigns/active (only for the card). If it fails or nothing is
 * active, the card is hidden and the page still works.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getActiveCampaign } from '../api'
import type { CampaignData } from '../api'
import site from '../content/site.json'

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

  const intro: HomeContent = site.home

  return (
    <section className="wall-hero">
      <p className="kicker">{intro.kicker}</p>
      <h1>{intro.heading}</h1>
      <p className="lead">{intro.body}</p>

      {active && (
        <div className="home-campaign">
          <p className="kicker">Đang diễn ra</p>
          <h2>{active.name}</h2>
          {active.tagline && <p className="lead">{active.tagline}</p>}
          <Link to={`/${active.slug}`} className="btn-primary-link">
            Vào chiến dịch
          </Link>
        </div>
      )}

      <nav className="home-links">
        <Link to="/send-card">✍ Gửi thiệp</Link>
        <Link to="/about">Về CLB AI</Link>
      </nav>
    </section>
  )
}
