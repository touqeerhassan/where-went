import type { ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { SignOutIcon } from '@phosphor-icons/react'
import { Wordmark, cx } from '../../src/extension/ui'
import { Avatar } from '../../src/extension/Account'
import { configured } from './env'
import { Link, navigate, usePath } from './router'
import { supabase, useSession } from './supabase'
import { Card, Centered, Header } from './ui'
import { WorkspaceProvider, useWorkspace } from './workspace'
import { Connect } from './pages/Connect'
import { Join } from './pages/Join'
import { Login } from './pages/Login'
import { MyTime } from './pages/MyTime'
import { Projects } from './pages/Projects'
import { Team } from './pages/Team'

export function App() {
  const path = usePath()
  const session = useSession()

  if (!configured || !supabase) return <NotConfigured />
  if (session === undefined) return <Centered><p className="text-ink-3">Loading…</p></Centered>

  // Invite links work before sign-in: they show who invited you first.
  const join = path.match(/^\/join\/([0-9a-f]{64})$/)
  if (join) return <Join token={join[1]} session={session} />

  const here = `${location.pathname}${location.search}`
  if (!session) {
    if (path !== '/login') {
      navigate(`/login?next=${encodeURIComponent(here)}`, true)
      return null
    }
    return <Login />
  }
  if (path === '/login') {
    const next = new URLSearchParams(location.search).get('next')
    navigate(next && next.startsWith('/') && !next.startsWith('//') ? next : '/', true)
    return null
  }
  if (path === '/connect') return <Connect session={session} />
  return (
    <WorkspaceProvider session={session}>
      <Shell session={session} path={path} />
    </WorkspaceProvider>
  )
}

function NotConfigured() {
  return (
    <Centered>
      <Card>
        <Wordmark />
        <h1 className="mt-5 font-display text-2xl font-semibold">Not configured</h1>
        <p className="mt-2 text-sm text-ink-2">
          Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>, then restart. See docs/teams-setup.md.
        </p>
      </Card>
    </Centered>
  )
}

const NAV = [
  ['/', 'My time'],
  ['/reports', 'Reports'],
  ['/team', 'Team'],
  ['/projects', 'Projects'],
] as const

function Shell({ session, path }: { session: Session; path: string }) {
  const { list, ws, choose } = useWorkspace()
  const name = (session.user.user_metadata?.full_name as string | undefined) ?? null
  const email = session.user.email ?? ''
  let page: ReactNode
  if (!ws) page = <p className="p-6 text-ink-3">Loading your workspace…</p>
  else if (path === '/') page = <MyTime key={ws.id} />
  else if (path === '/team') page = <Team key={ws.id} />
  else if (path === '/projects') page = <Projects key={ws.id} />
  else if (path === '/reports') page = <Soon title="Reports" />
  else page = <Soon title="Not found" missing />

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
      <main className="min-w-0">{page}</main>
    </div>
  )
}

function Soon({ title, missing = false }: { title: string; missing?: boolean }) {
  return (
    <>
      <Header title={title} />
      <div className="p-6">
        <p className="max-w-lg rounded-lg border border-dashed border-line-strong p-6 text-sm text-ink-2">
          {missing ? 'This page does not exist.' : `${title} arrives in the next milestone. Your tracked time is already syncing, so it will show up here as soon as this page lands.`}
        </p>
      </div>
    </>
  )
}
