/**
 * Account pieces of the popup (cloud mode): the sign-in view, the signed-in
 * account view, the local-history prompt, web-app links and sync status.
 * They only appear in builds with cloud config; local builds never show them.
 */
import { useState } from 'react'
import { ArrowLeftIcon, ArrowSquareOutIcon, CloudArrowUpIcon } from '@phosphor-icons/react'
import { useWherewent } from '../store'
import type { State } from '../types'
import { formatTime } from '../lib/time'
import { Button, Eyebrow, cx } from './ui'

export interface CloudLinks {
  /** Open the web app's sign-in / connect page. */
  signIn(): void
  /** Open a web app page (Reports, Team, Projects...). */
  open(path: string): void
}

export function initials(name: string | null, email: string) {
  const src = (name ?? email.split('@')[0]).trim()
  const parts = src.split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase()
}

export function Avatar({ name, email, size = 24 }: { name: string | null; email: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-on-primary"
      style={{ width: size, height: size }}
    >
      {initials(name, email)}
    </span>
  )
}

/** Signed out: why you'd sign in, and the way back. */
export function SignInView({ links, onBack, localEntries }: { links: CloudLinks; onBack: () => void; localEntries: number }) {
  return (
    <div className="flex h-full flex-col gap-3.5 px-5 pt-5 pb-4">
      <Button variant="ghost" size="sm" className="-ml-2 self-start" onClick={onBack}>
        <ArrowLeftIcon size={14} aria-hidden="true" /> Back
      </Button>
      <Eyebrow>Account</Eyebrow>
      <h1 className="font-display text-[26px] leading-tight font-semibold">Track with your team</h1>
      <p className="text-sm leading-relaxed text-ink-2">
        Sign in to sync your time and share it with your team. You don't need to: without an account Wherewent works as it does now, and nothing
        leaves this browser.
      </p>
      <Button variant="primary" size="lg" className="w-full" onClick={links.signIn}>
        Sign in or create an account <ArrowSquareOutIcon size={16} aria-hidden="true" />
      </Button>
      <p className="-mt-1 text-[12px] text-ink-3">Continue with Google in the web app, then click Connect. You come straight back here, signed in.</p>
      {localEntries > 0 && (
        <div className="rounded-lg border border-line bg-bg p-3">
          <p className="text-[13px] font-semibold">You have local entries</p>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-2">
            After signing in you'll choose whether to upload your <span className="tnum">{localEntries}</span> local entries to your workspace or keep them on
            this device.
          </p>
        </div>
      )}
      <Button variant="ghost" className="mt-auto" onClick={onBack}>
        Not now, keep using it locally
      </Button>
    </div>
  )
}

/** Signed in: who and where, and sign out. */
export function AccountView({ onBack }: { onBack: () => void }) {
  const [state, store] = useWherewent()
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [switchingTo, setSwitchingTo] = useState<string | null>(null)
  const a = state.account
  if (!a) return null
  const pending = state.sync.pending
  return (
    <div className="flex h-full flex-col gap-3 px-5 pt-5 pb-4">
      <Button variant="ghost" size="sm" className="-ml-2 self-start" onClick={onBack}>
        <ArrowLeftIcon size={14} aria-hidden="true" /> Back
      </Button>
      <Eyebrow>Account</Eyebrow>
      <div className="flex items-center gap-3">
        <Avatar name={a.name} email={a.email} size={40} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{a.name ?? a.email}</p>
          <p className="truncate text-[12px] text-ink-3">{a.email}</p>
        </div>
      </div>
      {a.workspaces.length > 1 ? (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1 text-[12px] font-medium text-ink-2">Track in</legend>
          {a.workspaces.map((w) => (
            <label
              key={w.id}
              className={cx(
                'flex items-center gap-2.5 rounded-lg border p-2.5 text-[13px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring',
                w.id === (switchingTo ?? a.workspaceId) ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:border-line-strong',
              )}
            >
              <input
                type="radio"
                name="workspace"
                checked={w.id === (switchingTo ?? a.workspaceId)}
                disabled={busy}
                onChange={async () => {
                  setBusy(true)
                  setSwitchingTo(w.id)
                  setError(null)
                  try {
                    await store.cloud?.switchWorkspace(w.id)
                  } catch (e) {
                    setError(e instanceof Error ? e.message : String(e))
                  } finally {
                    setBusy(false)
                    setSwitchingTo(null)
                  }
                }}
                className="size-4 accent-[var(--ww-primary)]"
              />
              <span className="min-w-0 flex-1 truncate font-medium">{w.name}</span>
              <span className="text-[12px] text-ink-3 capitalize">{switchingTo === w.id ? 'Switching…' : w.role}</span>
            </label>
          ))}
          {state.active && <p className="text-[12px] text-ink-3">Switching stops the running timer first.</p>}
          {error && <p role="alert" className="text-[12px] text-danger">{error}</p>}
        </fieldset>
      ) : (
        <div className="rounded-lg border border-line bg-surface p-3 text-[13px]">
          <p className="font-semibold">{a.workspaceName}</p>
          <p className="text-[12px] text-ink-3 capitalize">{a.role}</p>
        </div>
      )}
      <SyncLine state={state} long />
      <div className="mt-auto flex flex-col gap-2">
        {confirm && pending > 0 && (
          <p role="alert" className="text-[12px] text-away">
            <span className="tnum">{pending}</span> change{pending > 1 ? 's have' : ' has'} not reached the server yet. Signing out now loses
            {pending > 1 ? ' them' : ' it'}.
          </p>
        )}
        <Button
          disabled={busy}
          onClick={async () => {
            if (pending > 0 && !confirm) return setConfirm(true)
            setBusy(true)
            await store.cloud?.signOut()
          }}
        >
          {confirm && pending > 0 ? 'Sign out anyway' : 'Sign out'}
        </Button>
        <p className="text-[12px] text-ink-3">Signing out brings back the local data you had before you signed in.</p>
      </div>
    </div>
  )
}

/** Shown once after sign-in when there is local history to decide about. */
export function LocalHistoryBanner({ state }: { state: State }) {
  const [, store] = useWherewent()
  const [busy, setBusy] = useState<null | 'upload' | 'keep'>(null)
  const a = state.account
  if (!a || a.localEntries <= 0) return null
  return (
    <div role="status" className="flex flex-col gap-2 rounded-lg border border-primary/40 bg-primary-soft p-3">
      <p className="flex items-start gap-2 text-[13px] text-ink">
        <CloudArrowUpIcon size={18} className="mt-0.5 shrink-0 text-primary-ink" aria-hidden="true" />
        <span>
          <span className="font-semibold">
            Upload your <span className="tnum">{a.localEntries}</span> local entries to {a.workspaceName}?
          </span>{' '}
          <span className="text-ink-2">
            Projects are matched by name{a.role === 'member' ? '; entries for projects you are not on stay local.' : ', and missing ones are created.'}
          </span>
        </span>
      </p>
      <div className="flex gap-1.5">
        <Button size="sm" variant="primary" disabled={!!busy} onClick={async () => (setBusy('upload'), await store.cloud?.decideLocal('upload'))}>
          {busy === 'upload' ? 'Uploading…' : 'Upload'}
        </Button>
        <Button size="sm" variant="ghost" disabled={!!busy} onClick={async () => (setBusy('keep'), await store.cloud?.decideLocal('keep'))}>
          Keep on this device
        </Button>
      </div>
    </div>
  )
}

export function WebLinks({ links }: { links: CloudLinks }) {
  return (
    <nav aria-label="Web app" className="flex gap-1.5 px-3 pb-3">
      {[
        ['Reports', '/reports'],
        ['Team', '/team'],
        ['Projects', '/projects'],
      ].map(([label, path]) => (
        <Button key={path} size="sm" className="flex-1" onClick={() => links.open(path)}>
          {label} <ArrowSquareOutIcon size={12} aria-hidden="true" />
        </Button>
      ))}
    </nav>
  )
}

export function SyncLine({ state, long = false }: { state: State; long?: boolean }) {
  const s = state.sync
  const text = s.error
    ? long
      ? s.error
      : 'Sync problem'
    : s.offline
      ? s.pending
        ? `Offline, ${s.pending} waiting`
        : 'Offline'
      : s.pending
        ? `Syncing ${s.pending}…`
        : s.lastSyncedAt
          ? long
            ? `Synced at ${formatTime(s.lastSyncedAt)}`
            : 'Synced'
          : 'Not synced yet'
  const tone = s.error ? 'text-danger' : s.offline || s.pending ? 'text-away' : 'text-primary-ink'
  return (
    <span className={cx('inline-flex items-center gap-1', tone)} title={s.error ?? undefined}>
      <span aria-hidden="true">●</span>
      <span className={long ? 'text-[12px]' : ''}>{text}</span>
    </span>
  )
}
