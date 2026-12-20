/**
 * This week — `/this-week` (MVP-FR-3, W3).
 * Lists challenges open now under "Đang mở" and the rest under "Đã đóng, vẫn chơi được".
 * Reads public/challenges/index.json; if it cannot be read, shows the empty state.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadChallengeIndex, splitByWindow, type ChallengeSummary } from '../challenges/load.ts'

const KIND_LABEL = { quiz: 'Quiz', detective: 'Detective' } as const

function fmtVN(iso: string): string {
  return new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' })
}

function Row({ c, open }: { c: ChallengeSummary; open: boolean }) {
  return (
    <li className="challenge-row">
      <span className="kind">{KIND_LABEL[c.kind]}</span>
      <strong>{c.title}</strong>
      <span>{c.minutes} phút · {open ? `đóng ${fmtVN(c.closesAt)}` : 'đã đóng'}</span>
      <Link to={`/challenge/${c.id}`} className="btn-primary-link">Chơi</Link>
    </li>
  )
}

export default function ThisWeek() {
  const [list, setList] = useState<ChallengeSummary[] | null>(null)

  useEffect(() => {
    let cancelled = false
    loadChallengeIndex().then((idx) => { if (!cancelled) setList(idx?.challenges ?? []) })
    return () => { cancelled = true }
  }, [])

  if (list === null) return <section className="hero"><p className="admin-loading">Đang tải…</p></section>

  const { open, closed } = splitByWindow(list, Date.now())

  return (
    <section className="this-week">
      <h1>Tuần này</h1>
      <p className="lead">Chơi không cần đăng ký. Kết quả chỉ lưu trên máy bạn.</p>

      <h2>Đang mở</h2>
      {open.length > 0 ? (
        <ul>{open.map((c) => <Row key={c.id} c={c} open />)}</ul>
      ) : (
        <p>Tuần này chưa có thử thách mới. Chơi lại các thử thách đã đóng ở bên dưới.</p>
      )}

      {closed.length > 0 && (
        <>
          <h2>Đã đóng, vẫn chơi được</h2>
          <ul>{closed.map((c) => <Row key={c.id} c={c} open={false} />)}</ul>
        </>
      )}
    </section>
  )
}
