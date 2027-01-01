/**
 * A deliberately small Supabase client for the extension's service worker:
 * PostgREST calls plus token refresh, over fetch. The web app uses supabase-js;
 * the extension avoids it to stay light and to keep full control of when the
 * network is touched.
 */
export interface Session {
  access_token: string
  refresh_token: string
  /** Seconds since epoch. */
  expires_at: number
  user: { id: string; email: string }
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Network down, 5xx, 429: try again later. 4xx (bad data, no permission): don't. */
    readonly retryable: boolean,
  ) {
    super(message)
  }
}

export interface ApiDeps {
  supabaseUrl: string
  anonKey: string
  loadSession(): Promise<Session | null>
  saveSession(s: Session | null): Promise<void>
  fetch?: typeof fetch
  now?: () => number
}

export type Api = ReturnType<typeof createApi>

export function createApi(deps: ApiDeps) {
  const f = deps.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a))
  const now = deps.now ?? Date.now
  let refreshing: Promise<Session> | null = null

  async function raw(path: string, init: RequestInit & { token?: string } = {}) {
    const headers = new Headers(init.headers)
    headers.set('apikey', deps.anonKey)
    if (init.token) headers.set('Authorization', `Bearer ${init.token}`)
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    let res: Response
    try {
      res = await f(`${deps.supabaseUrl}${path}`, { ...init, headers })
    } catch {
      throw new ApiError('Offline', 0, true)
    }
    if (!res.ok) {
      let msg = res.statusText
      try {
        const body = (await res.json()) as { message?: string; error_description?: string; msg?: string }
        msg = body.message ?? body.error_description ?? body.msg ?? msg
      } catch {
        /* not JSON */
      }
      throw new ApiError(msg || `HTTP ${res.status}`, res.status, res.status >= 500 || res.status === 429 || res.status === 408)
    }
    return res
  }

  async function refresh(s: Session): Promise<Session> {
    refreshing ??= (async () => {
      try {
        const res = await raw('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: s.refresh_token }) })
        const body = (await res.json()) as Session & { expires_in?: number }
        const next: Session = {
          access_token: body.access_token,
          refresh_token: body.refresh_token,
          expires_at: body.expires_at ?? Math.floor(now() / 1000) + (body.expires_in ?? 3600),
          user: { id: body.user?.id ?? s.user.id, email: body.user?.email ?? s.user.email },
        }
        await deps.saveSession(next)
        return next
      } catch (e) {
        // A rejected refresh token means the session is gone: sign out locally.
        if (e instanceof ApiError && !e.retryable) await deps.saveSession(null)
        throw e
      } finally {
        refreshing = null
      }
    })()
    return refreshing
  }

  async function token(): Promise<string> {
    const s = await deps.loadSession()
    if (!s) throw new ApiError('Signed out', 401, false)
    if (s.expires_at * 1000 - now() > 60_000) return s.access_token
    return (await refresh(s)).access_token
  }

  /** Authenticated request with one retry after a refresh on 401. */
  async function authed(path: string, init: RequestInit = {}) {
    try {
      return await raw(path, { ...init, token: await token() })
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401) throw e
      const s = await deps.loadSession()
      if (!s) throw e
      return raw(path, { ...init, token: (await refresh(s)).access_token })
    }
  }

  return {
    async select<T>(table: string, query: string): Promise<T[]> {
      const res = await authed(`/rest/v1/${table}?${query}`)
      return (await res.json()) as T[]
    },
    /** Insert or update by primary key; safe to retry. */
    async upsert(table: string, rows: object[], onConflict = 'id'): Promise<void> {
      if (!rows.length) return
      await authed(`/rest/v1/${table}?on_conflict=${onConflict}`, {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(rows),
      })
    },
    /** Insert, skipping rows that already exist (ON CONFLICT DO NOTHING); safe to retry. */
    async upsertIgnore(table: string, rows: object[], onConflict = 'id'): Promise<void> {
      if (!rows.length) return
      await authed(`/rest/v1/${table}?on_conflict=${onConflict}`, {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify(rows),
      })
    },
    async patch(table: string, filter: string, values: object): Promise<void> {
      await authed(`/rest/v1/${table}?${filter}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(values) })
    },
    async remove(table: string, filter: string): Promise<void> {
      await authed(`/rest/v1/${table}?${filter}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
    },
    async rpc<T>(fn: string, args: object = {}): Promise<T> {
      const res = await authed(`/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) })
      return (await res.json()) as T
    },
    /** Exchange a single-use code from the web app for this extension's own session. */
    async exchangeCode(code: string): Promise<Session> {
      const res = await raw('/functions/v1/extension-login', { method: 'POST', body: JSON.stringify({ code }) })
      const s = (await res.json()) as Session
      await deps.saveSession(s)
      return s
    },
    async signOut(): Promise<void> {
      const s = await deps.loadSession()
      await deps.saveSession(null)
      if (s) await raw('/auth/v1/logout', { method: 'POST', token: s.access_token }).catch(() => undefined)
    },
  }
}
