// Exchange a single-use code (made by the web app for a signed-in user) for a
// NEW, independent session for the browser extension.
//
// Why not hand the web app's own session to the extension? Supabase rotates
// refresh tokens; two clients refreshing the same session would trip reuse
// detection and sign both out. A separate session avoids that.
//
// How: the code is spent with the service role (consume_extension_code), then
// an admin magic-link token is generated and verified server-side. No email is
// sent. The code is 244 random bits, valid for 2 minutes, usable once.
//
// Deployed with verify_jwt = false: the code itself is the credential.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, content-type, authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (req.method !== 'POST') return json({ message: 'Method not allowed' }, 405)

  let code: unknown
  try {
    ;({ code } = await req.json())
  } catch {
    return json({ message: 'Expected JSON' }, 400)
  }
  if (typeof code !== 'string' || !/^[0-9a-f]{64}$/.test(code)) return json({ message: 'Invalid code' }, 400)

  const url = Deno.env.get('SUPABASE_URL')!
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })

  const { data: email, error: codeError } = await admin.rpc('consume_extension_code', { code })
  if (codeError || typeof email !== 'string') return json({ message: 'This sign-in code is invalid or has expired' }, 400)

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (linkError || !link?.properties?.hashed_token) return json({ message: 'Could not start a session' }, 500)

  const anon = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: verified, error: verifyError } = await anon.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: 'magiclink' })
  const s = verified?.session
  if (verifyError || !s) return json({ message: 'Could not start a session' }, 500)

  return json({
    access_token: s.access_token,
    refresh_token: s.refresh_token,
    expires_at: s.expires_at,
    user: { id: s.user.id, email: s.user.email },
  })
})
