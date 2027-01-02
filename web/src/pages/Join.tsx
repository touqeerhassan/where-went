import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { CheckIcon, PuzzlePieceIcon } from '@phosphor-icons/react'
import { Button, Wordmark } from '../../../src/extension/ui'
import { PASSWORD_LOGIN, PRIVACY_URL } from '../env'
import { findExtension, sendToExtension } from '../ext'
import { Link, navigate } from '../router'
import { supabase } from '../supabase'
import { Card, Centered, ErrorLine } from '../ui'
import { GoogleMark } from './Login'

interface Preview {
  workspace_name: string
  inviter_name: string | null
  role: 'admin' | 'member'
  expires_at: string
  valid: boolean
}

const dateFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })

/** Public page an invite link opens. Works signed out (preview) and signed in (join). */
export function Join({ token, session }: { token: string; session: Session | null }) {
  const [preview, setPreview] = useState<Preview | null | undefined>(undefined)
  const [phase, setPhase] = useState<'idle' | 'joining' | 'joined'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [extension, setExtension] = useState<'unknown' | 'switched' | 'needs-connect' | 'missing'>('unknown')
  const [workspaceId, setWorkspaceId] = useState<string | null>(null)

  useEffect(() => {
    supabase!.rpc('invite_preview', { token }).then(({ data }) => setPreview(((data as Preview[] | null) ?? [])[0] ?? null))
  }, [token])

  const google = async () => {
    const { error } = await supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.href } })
    if (error) setError(error.message)
  }

  const join = async () => {
    setPhase('joining')
    setError(null)
    const { data, error } = await supabase!.rpc('accept_invite', { token })
    if (error || typeof data !== 'string') {
      setPhase('idle')
      return setError(error?.message ?? 'Could not join')
    }
    setWorkspaceId(data)
    try {
      localStorage.setItem('ww-workspace', data)
    } catch {
      /* private mode */
    }
    setPhase('joined')
    // If the extension is here and signed in to this account, move it to the team now.
    const id = await findExtension()
    if (!id) return setExtension('missing')
    const r = await sendToExtension(id, { type: 'wherewent:switch', workspaceId: data, userId: session!.user.id }, 15000)
    setExtension(r?.ok ? 'switched' : 'needs-connect')
  }

  if (preview === undefined) return <Centered><p className="text-ink-3">Loading…</p></Centered>

  if (!preview || !preview.valid) {
    return (
      <Centered>
        <Card>
          <Wordmark />
          <h1 className="mt-6 font-display text-[26px] leading-tight font-semibold">This invite link doesn't work</h1>
          <p className="mt-2 text-sm text-ink-2">
            {preview ? 'It has expired, been revoked or been used up.' : 'It may have been mistyped.'} Ask whoever sent it for a new link.
          </p>
        </Card>
      </Centered>
    )
  }

  if (phase === 'joined') {
    return (
      <Centered>
        <Card>
          <div className="inline-flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary-ink">
            <CheckIcon size={20} aria-hidden="true" />
          </div>
          <h1 className="mt-3 font-display text-2xl font-semibold">You're on {preview.workspace_name}</h1>
          <p className="mt-2 text-sm text-ink-2">Signed in as {session?.user.email}.</p>
          {extension === 'switched' ? (
            <p className="mt-4 rounded-md bg-primary-soft p-3 text-sm text-primary-ink">Wherewent in this browser now tracks in {preview.workspace_name}. Open it from the toolbar.</p>
          ) : extension === 'needs-connect' ? (
            <div className="mt-4 flex flex-col gap-2">
              <p className="text-sm text-ink-2">One more step: connect the extension to this account.</p>
              <Button variant="primary" size="lg" onClick={() => navigate('/connect')}>Connect the extension</Button>
            </div>
          ) : extension === 'missing' ? (
            <div className="mt-4 rounded-md border border-line bg-bg p-3 text-sm">
              <p className="flex items-center gap-2 font-medium"><PuzzlePieceIcon size={16} aria-hidden="true" /> Last step: add Wherewent to Chrome</p>
              <p className="mt-1 text-ink-2">Install the extension, then open it and choose Account → Sign in. It connects to this account in one click.</p>
            </div>
          ) : (
            <p className="mt-4 text-sm text-ink-3">Looking for the extension…</p>
          )}
          <p className="mt-5 text-[13px]">
            <Link href="/" className="font-medium text-primary-ink underline underline-offset-2" onClick={() => workspaceId && localStorage.setItem('ww-workspace', workspaceId)}>
              Go to My time
            </Link>
          </p>
        </Card>
      </Centered>
    )
  }

  return (
    <Centered>
      <Card>
        <Wordmark />
        <p className="mt-6 text-sm text-ink-2">{preview.inviter_name ?? 'Someone'} invited you to join</p>
        <h1 className="mt-1 font-display text-[30px] leading-tight font-semibold">{preview.workspace_name}</h1>
        <p className="mt-2 text-sm text-ink-2">
          You'll join as {preview.role === 'admin' ? 'an' : 'a'} <span className="font-semibold text-ink capitalize">{preview.role}</span>
          {preview.role === 'member' ? ' and track time on the projects you are assigned to.' : ', able to manage people and projects and see every report.'}
        </p>
        <div className="mt-4 rounded-lg border border-line bg-bg p-3 text-[13px]">
          <p className="font-semibold">What the team owner and admins will see</p>
          <ul className="mt-1.5 flex flex-col gap-1 text-ink-2">
            <li>✓ Your time entries, projects and tasks</li>
            <li>✓ Away time: when the timer stopped because you were idle</li>
            <li>✓ Activity: whether there was keyboard or mouse input in each tracked minute, shown as a %. You see yours too.</li>
            <li>✕ Never screenshots, keystrokes, websites or app names</li>
          </ul>
        </div>
        {session ? (
          <>
            <Button variant="primary" size="lg" className="mt-5 w-full" disabled={phase === 'joining'} onClick={join}>
              {phase === 'joining' ? 'Joining…' : `Join ${preview.workspace_name}`}
            </Button>
            <p className="mt-3 text-center text-[12px] text-ink-3">
              As {session.user.email} ·{' '}
              <button type="button" className="underline" onClick={() => supabase!.auth.signOut()}>
                use another account
              </button>
            </p>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={google}
              className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-line-strong bg-surface text-sm font-semibold hover:bg-surface-2"
            >
              <GoogleMark /> Continue with Google
            </button>
            {PASSWORD_LOGIN && (
              <p className="mt-3 text-center text-[12px]">
                <Link href={`/login?next=${encodeURIComponent(location.pathname)}`} className="text-ink-3 underline">
                  Test account? Sign in with a password
                </Link>
              </p>
            )}
          </>
        )}
        <div className="mt-3"><ErrorLine error={error} /></div>
        <p className="mt-4 text-center text-[12px] text-ink-3">Link expires on {dateFmt.format(new Date(preview.expires_at))} · No password, no emails</p>
        <p className="mt-5 text-center text-[12px] text-ink-3">
          <a href={PRIVACY_URL} className="underline underline-offset-2 hover:text-ink">Privacy policy</a>
        </p>
      </Card>
    </Centered>
  )
}
