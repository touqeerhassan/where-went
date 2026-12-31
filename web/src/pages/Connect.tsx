import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { CheckIcon, PuzzlePieceIcon } from '@phosphor-icons/react'
import { Button, Wordmark } from '../../../src/extension/ui'
import { EXTENSION_IDS } from '../env'
import { findExtension, sendToExtension } from '../ext'
import { navigate } from '../router'
import { supabase } from '../supabase'
import { Card, Centered } from '../ui'

export function Connect({ session }: { session: Session }) {
  const asked = new URLSearchParams(location.search).get('ext')
  const [ext, setExt] = useState<string | null | undefined>(undefined)
  const [phase, setPhase] = useState<'idle' | 'busy' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  const untrusted = asked !== null && !EXTENSION_IDS.includes(asked)

  // Find the installed extension: the one named in the link if it is ours, else any of ours that answers.
  useEffect(() => {
    if (untrusted) return setExt(null)
    let cancelled = false
    findExtension(asked).then((id) => !cancelled && setExt(id))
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

