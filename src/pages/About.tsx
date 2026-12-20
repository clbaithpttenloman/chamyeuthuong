/**
 * About page — `/about` (alias `/ve-clb-ai`), laid out as W7 in docs/design/ai-club-mvp.
 *
 * Data:
 *   - GET /api/about (admin-editable): heading, intro, stats, steps, members.
 *   - src/content/club.json (static, placeholder until the club confirms): who may join,
 *     weekly time, schedule, FAQ, safety rules, and the two actions.
 * Sections with no content are hidden, never shown empty.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { AboutContent } from '../../shared/api.ts'
import { getAbout } from '../api'
import club from '../content/club.json'

type AboutPlaceholder = {
  primaryAction: string
  secondaryAction: string
  whoCanJoin: string
  weeklyTime: string
  schedule: Array<{ kind: string; when: string; where: string }>
  faq: Array<{ q: string; a: string }>
  safetyRules: string[]
}

type State =
  | { status: 'loading' }
  | { status: 'ok'; data: AboutContent }
  | { status: 'error' }

export default function About() {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    getAbout()
      .then((data) => setState({ status: 'ok', data }))
      .catch(() => setState({ status: 'error' }))
  }, [])

  if (state.status === 'loading') {
    return <section className="hero"><p className="admin-loading">Đang tải...</p></section>
  }

  if (state.status === 'error') {
    return <section className="hero"><p>Không thể tải nội dung. Vui lòng tải lại trang.</p></section>
  }

  const about = state.data
  const a: AboutPlaceholder = club.about

  return (
    <div className="club">
      <section className="hero">
        <h1>{about.heading}</h1>
        <p className="lead" style={{ whiteSpace: 'pre-line' }}>{about.intro}</p>
        <div className="home-actions">
          <Link to="/join" className="btn-primary-link">{a.primaryAction}</Link>
          <Link to="/send-card" className="btn-secondary-link">{a.secondaryAction}</Link>
        </div>
      </section>

      <section>
        <h2>Ai vào được</h2>
        <p>{a.whoCanJoin}</p>
        {a.weeklyTime && <p>{a.weeklyTime}</p>}
        {about.stats.length > 0 && (
          <div className="stats">
            {about.stats.map((s, i) => (
              <div key={i}><strong>{s.value}</strong><span>{s.label}</span></div>
            ))}
          </div>
        )}
      </section>

      {a.schedule.length > 0 && (
        <section>
          <h2>Lịch</h2>
          <table>
            <thead><tr><th>Loại</th><th>Khi nào</th><th>Ở đâu</th></tr></thead>
            <tbody>
              {a.schedule.map((r, i) => (
                <tr key={i}><td>{r.kind}</td><td>{r.when || 'Chưa có lịch'}</td><td>{r.where || '—'}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {about.steps.length > 0 && (
        <section>
          <h2>{about.stepsHeading}</h2>
          <ol className="timeline">
            {about.steps.map((s, i) => (
              <li key={i}>
                <span className="when">{s.when}</span>
                <h3>{s.title}</h3>
                {s.text && <p style={{ whiteSpace: 'pre-line' }}>{s.text}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}

      {about.members.length > 0 && (
        <section>
          <h2>{about.membersHeading}</h2>
          <p className="lead">Chỉ hiện người đã đồng ý.</p>
          <div className="grid">
            {about.members.map((m, i) => (
              <div className="tile member" key={i}>
                <div className="avatar" aria-hidden="true">{m.name.charAt(0)}</div>
                <h3>{m.name}</h3>
                <p>{m.role}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {a.faq.length > 0 && (
        <section>
          <h2>Câu hỏi thường gặp</h2>
          {a.faq.map((f, i) => (
            <details key={i}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </section>
      )}

      <section id="safety" className="box">
        <h2>Quy tắc dùng AI an toàn</h2>
        <ol>
          {a.safetyRules.map((r, i) => <li key={i}>{r}</li>)}
        </ol>
      </section>
    </div>
  )
}
