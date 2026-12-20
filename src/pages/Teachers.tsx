/**
 * Teachers — `/teachers` (MVP-FR-11, W10). Static content from src/content/club.json.
 * Sections with no content are hidden; the contact line is shown only when a channel is set.
 */
import { Link } from 'react-router-dom'
import club from '../content/club.json'
import { useResource } from '../resources/useResource.ts'

type TeachersContent = {
  headline: string
  intro: string
  benefits: string[]
  ways: Array<{ title: string; text: string }>
  classExamples: string[]
  contact: string
}

export default function Teachers() {
  const t = useResource<TeachersContent>('teachers', club.teachers)
  return (
    <div className="teachers">
      <section className="hero">
        <h1>{t.headline}</h1>
        <p className="lead">{t.intro}</p>
        <div className="home-actions">
          <Link to="/about#safety" className="btn-primary-link">Xem quy tắc an toàn</Link>
        </div>
      </section>

      {t.benefits.length > 0 && (
        <section>
          <h2>Thầy cô nhận được gì</h2>
          <ul>{t.benefits.map((b, i) => <li key={i}>{b}</li>)}</ul>
        </section>
      )}

      {t.ways.length > 0 && (
        <section>
          <h2>Cách tham gia</h2>
          <ol>{t.ways.map((w, i) => <li key={i}><strong>{w.title}.</strong> {w.text}</li>)}</ol>
        </section>
      )}

      {t.classExamples.length > 0 && (
        <section>
          <h2>Ví dụ dùng trong lớp</h2>
          <ul>{t.classExamples.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </section>
      )}

      {t.contact && (
        <section>
          <h2>Liên hệ</h2>
          <p>{t.contact}</p>
        </section>
      )}
    </div>
  )
}
