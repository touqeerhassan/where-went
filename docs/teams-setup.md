# Wherewent Teams: setup (Milestone 1)

This sets up the cloud side: a Supabase project, Google sign-in, the web app, and a cloud-enabled extension build. Without it, everything builds and runs exactly as before, local only.

## What's in Milestone 1

| Piece | Where |
|---|---|
| Schema, row-level security, invite and sign-in RPCs | `supabase/migrations/20261229000001_teams_foundation.sql` |
| Database security tests: every role tries what it must and must not do | `supabase/tests/rls.test.ts` (`npm run test:db`, runs offline in PGlite) |
| Edge function that gives the extension its own session | `supabase/functions/extension-login/index.ts` |
| Web app: sign-in (Google, plus optional test passwords), connect the extension, My time | `web/` (`npm run dev:web`, `npm run build:web` → `dist-web/`) |
| Extension cloud mode: Account view, sync, upload of local history, links to the web app | `src/ext/cloud.ts`, `src/cloud/*`, `src/extension/Account.tsx` |

The extension stays light. Sign-in happens in the web app, which hands the extension a single-use code. The extension swaps that code for its own session, so the two never share refresh tokens, which Supabase would treat as token reuse and use to sign both out.

## 1. Supabase project

The project could not be created from this session: the "FeedbackPop" organization is administered by another account, and that account is at its free-project limit. Pick one:

- Upgrade that organization to Pro (about $25 a month, which you need before real customers anyway).
- Create your own organization in the Supabase dashboard (New organization, Free plan). You get your own free-project allowance, and the connector can create the project there.

Once the project exists, I apply the migration and deploy the function through the Supabase connector. To do it by hand instead:

```bash
npx supabase link --project-ref <ref>
```

```bash
npx supabase db push
```

```bash
npx supabase functions deploy extension-login --no-verify-jwt
```

`--no-verify-jwt` is required: the function is called with a single-use code, not a user token.

## 2. Google sign-in

1. In Google Cloud Console, open APIs & Services → Credentials → Create credentials → OAuth client ID, type **Web application**.
2. Under Authorized redirect URIs, add `https://<ref>.supabase.co/auth/v1/callback`.
3. In Supabase, open Authentication → Sign In / Providers → Google, turn it on and paste the client ID and secret.
4. In Supabase, open Authentication → URL Configuration:
   - **Site URL:** `https://app.wherewent.app` (or `http://localhost:5174` while developing).
   - **Redirect URLs:** `http://localhost:5174/**` and `https://app.wherewent.app/**`.
5. The OAuth consent screen only asks for name, email and profile picture, so Google needs no app verification. To show the Wherewent name and logo on the consent screen, submit brand verification, which takes a few days.

No email provider is needed. Google confirms the address, invites are links, and the extension's session is minted server-side without sending an email.

## 3. Environment

Copy the values into `.env` (see `.env.example` for every variable):

```
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon / publishable key>
VITE_WEB_APP_URL=http://localhost:5174
VITE_EXTENSION_IDS=ndapdlfpehlggnbcfcoljpingdmeageb
```

The anon key is public by design. Row-level security is what protects the data, and the tests cover it.

`VITE_EXTENSION_KEY` in `.env` pins the development extension ID to `ndapdlfpehlggnbcfcoljpingdmeageb`, so the web app knows which extension to talk to. It is a public key, not a secret. After the first Chrome Web Store upload, add the store's ID to `VITE_EXTENSION_IDS`, and optionally swap in the store's public key (Developer Dashboard → Package → View public key) so unpacked and store builds share one ID.

## 4. Run it

```bash
npm run dev:web
```

This starts the web app at http://localhost:5174.

```bash
npm run build
```

With the cloud variables set, this builds the extension with Account → Sign in. Load `dist/` unpacked. Then:

1. Click the toolbar icon, then Account → Sign in or create an account. The web app opens.
2. Continue with Google, then click **Connect**.
3. The popup now shows your workspace, your projects and the sync status. Track as usual.
4. Entries appear on the web app's **My time** page within seconds.

### Test accounts without Google

Set `VITE_ENABLE_PASSWORD_LOGIN=true` for development, and create users in the Supabase dashboard (Authentication → Users → Add user, "Auto confirm"). The signup trigger gives each one a profile and a workspace.

## Security notes for review

- Every rule is in Postgres. Helpers are `SECURITY DEFINER` with an empty `search_path`, and column-level grants stop people changing their email, their plan, or moving rows between workspaces.
- The server enforces `time_entries.edited`, so clients can't clear it.
- Invite and extension codes are 244-bit random tokens. Only their SHA-256 hash is stored.
- The web app sends a code only to extension IDs in `VITE_EXTENSION_IDS`, never to an ID taken from the URL alone. The extension accepts external messages only from the web app's origin, which the manifest's `externally_connectable` enforces and the service worker checks again.
- Local-only builds keep `connect-src 'none'` and have no `externally_connectable`. Cloud builds allow exactly the Supabase project origin.
