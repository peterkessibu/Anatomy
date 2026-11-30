import { getKeys } from './byoKeys.ts'

type ApiTarget = {
  /** The Convex site URL, such as https://name.convex.site. */
  base: string
  /** The signed-in user's Convex Auth token, or null while signed out. */
  token: () => string | null
}

let target: ApiTarget | null = null

/** main.tsx sets this when the app runs with Convex. Otherwise /api goes to the Vite dev server. */
export function setApiTarget(next: ApiTarget) {
  target = next
}

/** The Convex HTTP site that serves /api/chat and /api/explain. */
export function convexSiteUrl(cloudUrl: string): string {
  return cloudUrl.replace(/\/+$/, '').replace(/\.convex\.cloud$/, '.convex.site')
}

export function apiFetch(path: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers)
  // The user's own Together key, if they added one. Sent per request and never stored.
  const together = getKeys().together
  if (together) headers.set('X-Together-Key', together)
  if (!target) return fetch(path, { ...init, headers })
  const token = target.token()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  return fetch(`${target.base}${path}`, { ...init, headers })
}
