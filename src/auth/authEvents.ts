/**
 * Cross-component auth change signal. Login, register, password change and logout dispatch
 * this event so every mounted useMe() (e.g. the header profile widget) re-reads /api/me.
 */
export const AUTH_CHANGED = 'auth-changed'

export function notifyAuthChanged(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(AUTH_CHANGED))
}
