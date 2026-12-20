/**
 * Top-right profile widget: "Xin chào, <nickname>" + logout when signed in,
 * "Xin chào, khách" + login link when not. Uses GET /api/me (via useMe) and POST /api/auth/logout.
 */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { logout } from '../api.ts'
import { useMe } from '../auth/useMe.ts'
import { notifyAuthChanged } from '../auth/authEvents.ts'

export default function ProfileWidget() {
  const { user, loading, refresh } = useMe()
  const [error, setError] = useState<string | null>(null)

  if (loading) return <span className="profile-widget" aria-live="polite">…</span>

  if (!user) {
    return (
      <span className="profile-widget">
        Xin chào, khách · <Link to="/dang-nhap">Đăng nhập</Link>
      </span>
    )
  }

  async function onLogout() {
    setError(null)
    try {
      await logout()
      notifyAuthChanged()
      refresh()
    } catch {
      setError('Đăng xuất thất bại. Thử lại.')
    }
  }

  return (
    <span className="profile-widget">
      Xin chào, {user.nickname} · <button type="button" onClick={onLogout}>Đăng xuất</button>
      {error && <span role="alert"> {error}</span>}
    </span>
  )
}
