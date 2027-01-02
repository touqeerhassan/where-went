/** Web app configuration, from build-time env vars (see .env.example). */
const env = import.meta.env as Record<string, string | undefined>

export const SUPABASE_URL = env.VITE_SUPABASE_URL ?? ''
export const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY ?? ''
/** Extension IDs this web app may hand a sign-in code to. Never trust an ID from the URL alone. */
export const EXTENSION_IDS = (env.VITE_EXTENSION_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean)
/** Email + password sign-in for test accounts. Off in production. */
export const PASSWORD_LOGIN = env.VITE_ENABLE_PASSWORD_LOGIN === 'true'
export const configured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
/** The public website, where the privacy policy lives. */
export const PRIVACY_URL = `${(env.VITE_SITE_URL || 'https://wherewent.site').replace(/\/$/, '')}/privacy.html`
