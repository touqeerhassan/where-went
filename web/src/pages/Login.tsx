import { useState, type FormEvent } from 'react'
import { Button, Wordmark } from '../../../src/extension/ui'
import { PASSWORD_LOGIN, PRIVACY_URL } from '../env'
import { supabase } from '../supabase'
import { Card, Centered } from '../ui'

export function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

export function Login() {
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
        <p className="mt-5 text-center text-[12px] text-ink-3">
          <a href={PRIVACY_URL} className="underline underline-offset-2 hover:text-ink">Privacy policy</a>
        </p>
      </Card>
    </Centered>
  )
}

