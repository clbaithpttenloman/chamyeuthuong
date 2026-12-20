/**
 * ResourcesSection — "Nội dung" admin tab (editable site resources).
 *
 * Pick a resource, edit its JSON, save. The server validates with the same rules as the
 * client (shared/resources.ts); server messages are shown as they are so the admin knows what to fix.
 * Loads GET /api/admin/resources/<key>, saves with PUT.
 */
import { useEffect, useState } from 'react'
import { isValidResourceKey, validateResource } from '../../../shared/resources.ts'
import { getAdminResource, messageFor, putAdminResource } from '../../api'

export const RESOURCE_KEYS: Array<{ key: string; label: string }> = [
  { key: 'club', label: 'Trang chủ (lời hứa, trụ cột, vai trò)' },
  { key: 'teachers', label: 'Trang Thầy cô' },
  { key: 'contact', label: 'Trang Liên hệ' },
  { key: 'challenges', label: 'Danh sách thử thách (Tuần này)' },
]

export default function ResourcesSection({ onAccessError }: { onAccessError: (e: unknown) => boolean }) {
  const [key, setKey] = useState(RESOURCE_KEYS[0].key)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    setError(null)
    setNotice(null)
    getAdminResource(key)
      .then((v) => { if (!cancelled) setText(JSON.stringify(v, null, 2)) })
      .catch((e) => { if (!cancelled && !onAccessError(e)) setError(messageFor(e)) })
    return () => { cancelled = true }
  }, [key, onAccessError])

  async function onSave() {
    setError(null)
    setNotice(null)
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      setError('JSON không hợp lệ. Kiểm tra dấu phẩy và ngoặc.')
      return
    }
    try {
      validateResource(key, parsed)
    } catch (e) {
      setError((e as Error).message)
      return
    }
    setBusy(true)
    try {
      await putAdminResource(key, parsed)
      setNotice('Đã lưu. Trang công khai sẽ hiện nội dung mới khi tải lại.')
    } catch (e) {
      if (!onAccessError(e)) setError(messageFor(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <h2>Nội dung trang</h2>
      <label>
        Chọn nội dung{' '}
        <select value={key} onChange={(e) => setKey(e.target.value)} disabled={busy}>
          {RESOURCE_KEYS.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
        </select>
      </label>
      {isValidResourceKey(key) && (
        <textarea
          aria-label="Nội dung JSON"
          rows={24}
          value={text}
          onChange={(e) => setText(e.target.value)}
          style={{ width: '100%', fontFamily: 'monospace' }}
        />
      )}
      <p>
        <button type="button" className="btn-primary" onClick={onSave} disabled={busy}>
          {busy ? 'Đang lưu...' : 'Lưu nội dung'}
        </button>
      </p>
      {error && <p role="alert" className="admin-error">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
  )
}
