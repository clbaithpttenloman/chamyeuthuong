/**
 * useResource(key, fallback): loads an editable site resource from GET /api/resources/<key>.
 *
 * Returns the fallback (bundled default) until the request succeeds, and keeps it on error,
 * so a page never shows an empty or broken layout while loading or offline.
 */
import { useEffect, useState } from 'react'

export function useResource<T>(key: string, fallback: T): T {
  const [value, setValue] = useState<T>(fallback)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/resources/${encodeURIComponent(key)}`, { headers: { 'X-Requested-With': 'fetch' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: T) => { if (!cancelled) setValue(data) })
      .catch(() => { /* keep fallback */ })
    return () => { cancelled = true }
  }, [key])

  return value
}
