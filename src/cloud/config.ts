/**
 * Cloud (Wherewent account) configuration, from build-time env vars.
 * With any of these missing, the build is local-only: no sign-in UI, no
 * network code paths, and the manifest CSP keeps connect-src 'none'.
 */
export interface CloudConfig {
  /** https://<ref>.supabase.co */
  supabaseUrl: string
  /** The project's public anon key (safe to ship; RLS protects the data). */
  anonKey: string
  /** https://app.wherewent.site, the web app that hosts sign-in, team and reports. */
  webAppUrl: string
}

function read(): CloudConfig | null {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {}
  const supabaseUrl = env.VITE_SUPABASE_URL?.replace(/\/$/, '')
  const anonKey = env.VITE_SUPABASE_ANON_KEY
  const webAppUrl = env.VITE_WEB_APP_URL?.replace(/\/$/, '')
  return supabaseUrl && anonKey && webAppUrl ? { supabaseUrl, anonKey, webAppUrl } : null
}

export const cloudConfig: CloudConfig | null = read()
export const cloudEnabled = cloudConfig !== null

export function webAppLink(path: string): string | null {
  return cloudConfig ? `${cloudConfig.webAppUrl}${path.startsWith('/') ? path : `/${path}`}` : null
}
