/**
 * Contact — `/contact`. Intro and channels come from src/content/club.json (static).
 * Until the club sets a channel, the page says so instead of showing an empty list.
 */
import club from '../content/club.json'
import { useResource } from '../resources/useResource.ts'

type Channel = { label: string; value: string; href?: string }
type ContactContent = { intro: string; channels: Channel[] }

export default function Contact() {
  const c = useResource<ContactContent>('contact', club.contact)
  return (
    <div className="contact">
      <section className="hero">
        <h1>Liên hệ</h1>
        <p className="lead">{c.intro}</p>
      </section>
      <section>
        {c.channels.length > 0 ? (
          <ul>
            {c.channels.map((ch, i) => (
              <li key={i}>
                {ch.href ? <a href={ch.href}>{ch.label}: {ch.value}</a> : <>{ch.label}: {ch.value}</>}
              </li>
            ))}
          </ul>
        ) : (
          <p>Chưa có kênh liên hệ. CLB sẽ cập nhật trang này.</p>
        )}
      </section>
    </div>
  )
}
