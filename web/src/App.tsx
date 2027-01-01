import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { CheckIcon, PuzzlePieceIcon, SignOutIcon } from '@phosphor-icons/react'
import { Button, Eyebrow, Wordmark, cx, projectColorVar } from '../../src/extension/ui'
import { Avatar } from '../../src/extension/Account'
import { formatDay, formatDuration, formatTime, startOfDay } from '../../src/lib/time'
import type { MemberRole, ProjectColor } from '../../src/types'
import { EXTENSION_IDS, PASSWORD_LOGIN, configured } from './env'
import { Link, navigate, usePath } from './router'
import { supabase, useSession } from './supabase'

export function App() {
  const path = usePath()
  const session = useSession()

  if (!configured || !supabase) return <NotConfigured />
  if (session === undefined) return <Centered><p className="text-ink-3">Loading…</p></Centered>

  const here = `${location.pathname}${location.search}`
  if (!session) {
    if (path !== '/login') {
      navigate(`/login?next=${encodeURIComponent(here)}`, true)
      return null
    }
    return <Login />
  }
  if (path === '/login') {
    navigate(new URLSearchParams(location.search).get('next') || '/', true)
    return null
  }
  if (path === '/connect') return <Connect session={session} />
  return <Shell session={session} path={path} />
}

/* ---------------------------------------------------------------- layout */

function Centered({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh items-center justify-center bg-bg p-4 text-ink">{children}</div>
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('w-full max-w-[440px] rounded-[10px] border border-line bg-surface p-7', className)}>{children}</div>
}

function NotConfigured() {
  return (
    <Centered>
      <Card>
        <Wordmark />
        <h1 className="mt-5 font-display text-2xl font-semibold">Not configured</h1>
        <p className="mt-2 text-sm text-ink-2">
          Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env</code>, then restart. See docs/teams-setup.md.
        </p>
      </Card>
    </Centered>
  )
}

/* ----------------------------------------------------------------- login */

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

function Login() {
  const next = new URLSearchParams(location.search).get('next') || '/'
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const google = async () => {
    setBusy(true)
    const { error } = await supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}${next.startsWith('/') ? next : '/'}` } })
    if (error) {
      setError(error.message)
      setBusy(false)
    }
  }
  const password = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true)
    const { error } = await supabase!.auth.signInWithPassword({ email: String(f.get('email')), password: String(f.get('password')) })
    setBusy(false)
    if (error) setError(error.message)
  }
  return (
    <Centered>
      <Card>
        <Wordmark />
        <h1 className="mt-6 font-display text-[30px] leading-tight font-semibold">Sign in to Wherewent</h1>
        <p className="mt-2 text-sm text-ink-2">New here? Signing in with Google creates your account and a workspace. No password, no emails.</p>
        <button
          type="button"
          onClick={google}
          disabled={busy}
          className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-line-strong bg-surface text-sm font-semibold hover:bg-surface-2 disabled:opacity-50"
        >
          <GoogleMark /> Continue with Google
        </button>
        {PASSWORD_LOGIN && (
          <form onSubmit={password} className="mt-5 flex flex-col gap-2 border-t border-line pt-5">
            <p className="text-[12px] text-ink-3">Test accounts only (development)</p>
            <label className="sr-only" htmlFor="email">Email</label>
            <input id="email" name="email" type="email" required autoComplete="username" placeholder="Email" className="h-10 rounded-md border border-line-strong bg-surface px-3 text-base" />
            <label className="sr-only" htmlFor="password">Password</label>
            <input id="password" name="password" type="password" required autoComplete="current-password" placeholder="Password" className="h-10 rounded-md border border-line-strong bg-surface px-3 text-base" />
            <Button type="submit" disabled={busy}>Sign in with password</Button>
          </form>
        )}
        {error && <p role="alert" className="mt-4 text-sm text-danger">{error}</p>}
      </Card>
    </Centered>
  )
}

/* ------------------------------------------------------- connect extension */

type ChromeRuntime = { sendMessage(id: string, msg: unknown, cb: (r: unknown) => void): void; lastError?: { message?: string } }
const runtime = (): ChromeRuntime | undefined => (globalThis as { chrome?: { runtime?: ChromeRuntime } }).chrome?.runtime

function sendToExtension(id: string, msg: unknown, timeoutMs = 4000): Promise<{ ok: boolean; error?: string } | null> {
  const rt = runtime()
  if (!rt?.sendMessage) return Promise.resolve(null)
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), timeoutMs)
    try {
      rt.sendMessage(id, msg, (r) => {
        clearTimeout(timer)
        void rt.lastError // reading it silences "unchecked lastError"
        resolve((r as { ok: boolean; error?: string }) ?? null)
      })
    } catch {
      clearTimeout(timer)
      resolve(null)
    }
  })
}

function Connect({ session }: { session: Session }) {
  const asked = new URLSearchParams(location.search).get('ext')
  const [ext, setExt] = useState<string | null | undefined>(undefined)
  const [phase, setPhase] = useState<'idle' | 'busy' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  const untrusted = asked !== null && !EXTENSION_IDS.includes(asked)

  // Find the installed extension: the one named in the link if it is ours, else any of ours that answers.
  useEffect(() => {
    if (untrusted) return setExt(null)
    let cancelled = false
    ;(async () => {
      for (const id of asked ? [asked] : EXTENSION_IDS) {
        const r = await sendToExtension(id, { type: 'wherewent:ping' }, 1500)
        if (r?.ok) {
          if (!cancelled) setExt(id)
          return
        }
      }
      if (!cancelled) setExt(null)
    })()
    return () => {
      cancelled = true
    }
  }, [asked, untrusted])

  const connect = async () => {
    if (!ext) return
    setPhase('busy')
    setError(null)
    const { data: code, error: rpcError } = await supabase!.rpc('create_extension_code')
    if (rpcError || typeof code !== 'string') {
      setPhase('idle')
      return setError(rpcError?.message ?? 'Could not create a sign-in code')
    }
    const r = await sendToExtension(ext, { type: 'wherewent:connect', code }, 15000)
    if (r?.ok) setPhase('done')
    else {
      setPhase('idle')
      setError(r?.error ?? 'The extension did not answer. Make sure it is installed and enabled, then try again.')
    }
  }

  const email = session.user.email ?? ''
  return (
    <Centered>
      <Card>
        <Wordmark />
        {phase === 'done' ? (
          <>
            <div className="mt-6 inline-flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary-ink"><CheckIcon size={20} aria-hidden="true" /></div>
            <h1 className="mt-3 font-display text-2xl font-semibold">Extension connected</h1>
            <p className="mt-2 text-sm text-ink-2">Wherewent in this browser is signed in as {email}. You can close this tab and track from the toolbar.</p>
            <div className="mt-5 flex gap-2"><Button onClick={() => navigate('/')}>Open My time</Button></div>
          </>
        ) : (
          <>
            <h1 className="mt-6 font-display text-[28px] leading-tight font-semibold">Connect the extension</h1>
            <p className="mt-2 text-sm text-ink-2">
              The Wherewent extension in this browser will sign in as <span className="font-medium text-ink">{email}</span> and sync your time to your workspace.
            </p>
            {untrusted ? (
              <p role="alert" className="mt-5 rounded-md bg-danger-soft p-3 text-sm text-danger">This link names an extension that isn't Wherewent, so nothing was sent. Open Wherewent from your toolbar and use Account → Sign in.</p>
            ) : ext === undefined ? (
              <p className="mt-5 text-sm text-ink-3">Looking for the extension…</p>
            ) : ext === null ? (
              <div className="mt-5 rounded-md border border-line bg-bg p-3 text-sm">
                <p className="flex items-center gap-2 font-medium"><PuzzlePieceIcon size={16} aria-hidden="true" /> Extension not found in this browser</p>
                <p className="mt-1 text-ink-2">Install Wherewent in Chrome, then open it and choose Account → Sign in. This page will connect it.</p>
              </div>
            ) : (
              <Button variant="primary" size="lg" className="mt-6 w-full" disabled={phase === 'busy'} onClick={connect}>
                {phase === 'busy' ? 'Connecting…' : 'Connect'}
              </Button>
            )}
            {error && <p role="alert" className="mt-4 text-sm text-danger">{error}</p>}
            <p className="mt-5 text-[12px] text-ink-3">Not you? <button type="button" className="underline" onClick={() => supabase!.auth.signOut()}>Use another account</button></p>
          </>
        )}
      </Card>
    </Centered>
  )
}

/* ------------------------------------------------------------ app shell */

interface Workspace {
  id: string
  name: string
  role: MemberRole
}

function useWorkspaces(userId: string) {
  const [list, setList] = useState<Workspace[] | null>(null)
  const [current, setCurrent] = useState<string | null>(() => {
    try {
      return localStorage.getItem('ww-workspace')
    } catch {
      return null
    }
  })
  useEffect(() => {
    supabase!
      .from('memberships')
      .select('role, joined_at, workspace_id, workspaces(name)')
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('joined_at', { ascending: false })
      .then(({ data }) =>
        setList(
          (data ?? []).map((m) => ({
            id: m.workspace_id as string,
            role: m.role as MemberRole,
            name: ((m.workspaces as unknown as { name: string } | null)?.name as string) ?? 'Workspace',
          })),
        ),
      )
  }, [userId])
  const ws = list?.find((w) => w.id === current) ?? list?.[0] ?? null
  const choose = (id: string) => {
    setCurrent(id)
    try {
      localStorage.setItem('ww-workspace', id)
    } catch {
      /* private mode */
    }
  }
  return { list, ws, choose }
}

const NAV = [
  ['/', 'My time'],
  ['/reports', 'Reports'],
  ['/team', 'Team'],
  ['/projects', 'Projects'],
] as const

function Shell({ session, path }: { session: Session; path: string }) {
  const { list, ws, choose } = useWorkspaces(session.user.id)
  const name = (session.user.user_metadata?.full_name as string | undefined) ?? null
  const email = session.user.email ?? ''
  return (
    <div className="grid min-h-dvh grid-cols-1 bg-bg text-ink md:grid-cols-[13.5rem_minmax(0,1fr)]">
      <aside className="flex flex-col gap-1 border-b border-line bg-surface p-2 md:border-r md:border-b-0">
        <div className="flex h-12 items-center px-2"><Wordmark /></div>
        {list && list.length > 1 ? (
          <label className="mx-1 mb-2 block">
            <span className="sr-only">Workspace</span>
            <select value={ws?.id ?? ''} onChange={(e) => choose(e.target.value)} className="h-9 w-full rounded-md border border-line bg-surface px-2 text-sm font-medium">
              {list.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </label>
        ) : (
          <p className="mx-1 mb-2 truncate rounded-md border border-line px-2.5 py-2 text-sm font-medium">{ws?.name ?? '…'}</p>
        )}
        <nav aria-label="Main">
          <ul className="flex gap-1 overflow-x-auto md:flex-col">
            {NAV.map(([href, label]) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={path === href ? 'page' : undefined}
                  className={cx('flex h-9 items-center rounded-md px-2.5 text-[13px] whitespace-nowrap', path === href ? 'bg-primary-soft font-semibold text-primary-ink' : 'text-ink-2 hover:bg-surface-2 hover:text-ink')}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto hidden items-center gap-2 p-2 md:flex">
          <Avatar name={name} email={email} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-medium">{name ?? email}</p>
            <p className="truncate text-2xs text-ink-3 capitalize">{ws?.role}</p>
          </div>
          <button type="button" aria-label="Sign out" title="Sign out" onClick={() => supabase!.auth.signOut()} className="rounded-md p-1.5 text-ink-3 hover:bg-surface-2 hover:text-ink">
            <SignOutIcon size={16} />
          </button>
        </div>
      </aside>
      <main className="min-w-0">
        {!ws ? (
          <p className="p-6 text-ink-3">Loading your workspace…</p>
        ) : path === '/' ? (
          <MyTime userId={session.user.id} ws={ws} />
        ) : (
          <Soon title={NAV.find(([h]) => h === path)?.[1] ?? 'Not found'} known={NAV.some(([h]) => h === path)} />
        )}
      </main>
    </div>
  )
}

function Header({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="flex min-h-14 flex-wrap items-center gap-3 border-b border-line bg-surface px-4 py-2 md:px-6">
      <h1 className="mr-auto text-base font-semibold">{title}</h1>
      {children}
    </header>
  )
}

function Soon({ title, known }: { title: string; known: boolean }) {
  return (
    <>
      <Header title={title} />
      <div className="p-6">
        <p className="max-w-lg rounded-lg border border-dashed border-line-strong p-6 text-sm text-ink-2">
          {known ? `${title} arrives in the next milestone. Your tracked time is already syncing, so it will show up here as soon as this page lands.` : 'This page does not exist.'}
        </p>
      </div>
    </>
  )
}

/* ---------------------------------------------------------------- my time */

interface Row {
  id: string
  started_at: string
  ended_at: string
  source: 'timer' | 'manual'
  edited: boolean
  projects: { name: string; color: ProjectColor } | null
  tasks: { name: string } | null
}

function MyTime({ userId, ws }: { userId: string; ws: Workspace }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    setRows(null)
    const since = new Date(startOfDay(Date.now()) - 6 * 864e5).toISOString()
    const load = () =>
      supabase!
        .from('time_entries')
        .select('id, started_at, ended_at, source, edited, projects(name, color), tasks(name)')
        .eq('user_id', userId)
        .eq('workspace_id', ws.id)
        .is('deleted_at', null)
        .gte('started_at', since)
        .order('started_at', { ascending: false })
        .then(({ data, error }) => (error ? setError(error.message) : setRows((data ?? []) as unknown as Row[])))
    void load()
    // Live: new entries from the extension appear without a reload.
    const ch = supabase!
      .channel(`my-time-${ws.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'time_entries', filter: `user_id=eq.${userId}` }, () => void load())
      .subscribe()
    return () => void supabase!.removeChannel(ch)
  }, [userId, ws.id])

  const days = useMemo(() => {
    const m = new Map<number, Row[]>()
    for (const r of rows ?? []) {
      const d = startOfDay(new Date(r.started_at).getTime())
      m.set(d, [...(m.get(d) ?? []), r])
    }
    return [...m.entries()]
  }, [rows])
  const dur = (r: Row) => new Date(r.ended_at).getTime() - new Date(r.started_at).getTime()
  const total = (rows ?? []).reduce((s, r) => s + dur(r), 0)

  return (
    <>
      <Header title="My time">
        <span className="text-[13px] text-ink-2">Last 7 days · <span className="tnum font-semibold text-ink">{formatDuration(total)}</span></span>
      </Header>
      <div className="flex flex-col gap-4 p-4 md:p-6">
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {rows === null ? (
          <p className="text-sm text-ink-3">Loading…</p>
        ) : rows.length === 0 ? (
          <div className="max-w-lg rounded-lg border border-dashed border-line-strong p-6">
            <Eyebrow>Nothing yet</Eyebrow>
            <p className="mt-2 text-sm text-ink-2">Start a timer from the Wherewent extension. Entries appear here within seconds. Not connected yet? Open the extension and choose Account → Sign in.</p>
          </div>
        ) : (
          days.map(([day, list]) => (
            <section key={day} className="overflow-hidden rounded-lg border border-line bg-surface" aria-label={formatDay(day)}>
              <h2 className="flex justify-between border-b border-line bg-surface-2/60 px-4 py-2 text-[12px] font-semibold text-ink-2">
                {formatDay(day)} <span className="tnum font-normal text-ink-3">{formatDuration(list.reduce((s, r) => s + dur(r), 0))}</span>
              </h2>
              <ul>
                {list.map((r) => (
                  <li key={r.id} className="grid grid-cols-[minmax(0,9rem)_4.5rem_minmax(0,1fr)] items-center gap-3 border-b border-line px-4 py-2 text-[13px] last:border-b-0 sm:grid-cols-[10rem_5rem_minmax(0,1fr)_minmax(0,1fr)]">
                    <span className="tnum text-ink-2">{formatTime(new Date(r.started_at).getTime())} – {formatTime(new Date(r.ended_at).getTime())}</span>
                    <span className="tnum text-right font-semibold">{formatDuration(dur(r))}</span>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: projectColorVar(r.projects?.color ?? 'slate') }} aria-hidden="true" />
                      <span className="truncate">{r.projects?.name}</span>
                    </span>
                    <span className="hidden min-w-0 items-center gap-2 truncate text-ink-2 sm:flex">
                      {r.tasks?.name ?? <span className="text-ink-3">No task</span>}
                      {r.source === 'manual' && <span className="rounded-sm border border-line px-1 text-2xs text-ink-3">manual</span>}
                      {r.edited && <span className="rounded-sm bg-away-soft px-1 text-2xs text-away">edited</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </>
  )
}
