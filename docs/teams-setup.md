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

The project is **Where Went Prod** (ref `wfwehitpxzdzsyobifac`, us-east-2), in the "Where Went" organization. Already done through the Supabase connector:

- Migrations `20261229000001` to `20261229000003` are applied: the schema, Realtime for time entries and active timers, and function privileges.
- The `extension-login` function is deployed with JWT verification off. It is called with a single-use code, not a user token.
- The security advisor's remaining notes are intentional. `invite_preview` is callable without signing in, for the join page. Signed-in users can call the helpers, which row-level security needs, and the RPCs, each of which checks the caller's role. `extension_login_codes` has no policies on purpose, so no client can reach it.

To redo it by hand on another project:

```bash
npx supabase link --project-ref <ref>
```

```bash
npx supabase db push
```

```bash
npx supabase functions deploy extension-login --no-verify-jwt
```

## 2. Google sign-in

1. In Google Cloud Console, open APIs & Services → Credentials → Create credentials → OAuth client ID, type **Web application**.
2. Under Authorized redirect URIs, add `https://<ref>.supabase.co/auth/v1/callback`.
3. In Supabase, open Authentication → Sign In / Providers → Google, turn it on and paste the client ID and secret.
4. In Supabase, open Authentication → URL Configuration:
   - **Site URL:** `https://app.wherewent.site` (or `http://localhost:5174` while developing).
   - **Redirect URLs:** `http://localhost:5174/**` and `https://app.wherewent.site/**`.
5. The OAuth consent screen only asks for name, email and profile picture, so Google needs no app verification. To show the Wherewent name and logo on the consent screen, submit brand verification, which takes a few days.

No email provider is needed. Google confirms the address, invites are links, and the extension's session is minted server-side without sending an email.

## 3. Environment

`.env` stays local-only, so `npm run build` still makes the extension with no network access. Cloud settings live in `.env.cloud` and are used by the `cloud` mode scripts:

| Script | What |
|---|---|
| `npm run build:cloud` | The extension with Account → Sign in, written to `dist/` |
| `npm run dev:web` | The web app at http://localhost:5174 |
| `npm run build:web` | The web app against the test settings, written to `dist-web/` |
| `npm run build:web:prod` | The production web app (`.env.prod`), as Cloudflare Pages builds it. See [deploy.md](deploy.md) |
| `npm run build:prod` | The extension pointing at `https://app.wherewent.site` |
| `npm run e2e:cloud` | The live end-to-end test (see below) |

Everything in `.env.cloud` and `.env.prod` is public by design. The publishable key only grants what row-level security allows. `.env.prod` already points at `https://app.wherewent.site` and turns password login off.

**Do not** turn off Supabase's **Allow new users to sign up**. That switch is global, so it blocks new Google users too. Leave the Email provider on as well: the extension's sign-in handoff mints its session through a one-time email-type token. It never sends an email, but it may need the provider enabled. With **Confirm email** on (the current setting), an account made through the API is unusable until someone clicks a confirmation link sent to a real inbox. Milestone 4 closes this off fully, with a before-user-created hook that only accepts Google sign-ups.

`VITE_EXTENSION_KEY` in `.env` pins the development extension ID to `ndapdlfpehlggnbcfcoljpingdmeageb`, so the web app knows which extension to talk to. It is a public key, not a secret. After the first Chrome Web Store upload, add the store's ID to `VITE_EXTENSION_IDS`.

## 4. Run it

```bash
npm run dev:web
```

```bash
npm run build:cloud
```

Load `dist/` unpacked. Then:

1. Click the toolbar icon, then Account → Sign in or create an account. The web app opens.
2. Continue with Google (or use a test password), then click **Connect**.
3. The popup shows your workspace, projects and sync status. Track as usual.
4. Entries appear on the web app's **My time** page within seconds.

### Test accounts and the live end-to-end test

Create confirmed email/password users in the Supabase dashboard (Authentication → Users → Add user, "Auto confirm user"). The signup trigger gives each one a profile and a workspace.

`npm run e2e:cloud` (Linux, Xvfb) drives the whole milestone against the real project with two such users, `e2e-owner@wherewent.test` and `e2e-member@wherewent.test`, sharing one password passed in `E2E_PASSWORD`:

```bash
E2E_PASSWORD='...' npm run e2e:cloud
```

It covers local use, sign-in through the web app, the code handoff, uploading local history, a real idle stop and return, sync of entries, tasks, away periods and the active timer, the web app updating live, sign-out restoring local data, and a member who joins by invite and sees only the assigned project. Delete the two users afterwards; their workspaces and data go with them.

## Milestone 2: teams

The web app gains three pages, and the extension can switch workspaces:

| Page | What it does |
|---|---|
| `/join/<token>` | The page an invite link opens. It works before sign-in: it shows who invited you, the team and role, and what the owner will see. Then Continue with Google → Join. If the extension is installed and signed in to the same account, it switches to the team; otherwise it offers to connect it. |
| `/team` | **Tracking now** (live), members with role, projects, this week's hours and last active. Owners and admins can change roles (member ↔ admin), remove people, make invite links (role, expiry, use limit, preset projects) and revoke open links. The owner can rename the workspace. Members see a short note instead of the controls. |
| `/projects` | Create, rename, recolour and archive projects. Tick who works on each one; members only ever see ticked projects. Add and archive tasks. Members see the projects they're assigned to, read-only. |

- **Extension switching:** Account view → "Track in" lists your workspaces. Switching stops a running timer in the old workspace first. A member who is removed falls back to their own workspace on the next sync.
- **Faster sync:** the extension now refreshes from the server every time the popup opens (debounced to 3 seconds), so a project assigned in the web app shows up right away.
- **Migration:** `20261231000004_team_totals.sql` adds `member_totals` and `project_totals`, which are `SECURITY INVOKER`, so row-level security limits a member to their own row. It is already applied to the live project.

### Live test

```bash
npm run build:cloud && E2E_PASSWORD='...' npm run e2e:teams
```

The test runs in two browsers: the owner in the web app, and the member with the extension. It goes through the real UI: rename the workspace, create projects and a task, invite by link, join from the link, connect, "No projects assigned yet", assign one project, the member sees only that project, Tracking now updates live, week totals, switching workspace, revoking the link, and removing the member. It resets itself at the start by removing the member through the normal owner action, so it can run again on the same test accounts.

## Milestone 3: reports

`/reports` replaces the placeholder. Everything on it follows one set of filters, kept in the URL so a report can be bookmarked or shared with someone on the team:

- **Dates:** Day, Week (Monday start), Month, Last 30 days, Custom, with previous and next. All in the viewer's local time.
- **Projects, People, Tasks:** multi-select, combinable. Members get no People filter: the database only returns their own rows.
- **Five tabs:** Summary (KPIs, daily or weekly stacked totals, projects, top tasks), By person (stacked bars and a person × project table with activity, away and idle stops), By project (projects with their tasks), Timeline (one person, a row per day, tracked blocks and hatched away time, the chosen day's entries), Entries (every row, sortable, with running, manual and edited badges).
- **KPIs:** Tracked, Avg activity, Away while tracking, Idle stops. Entries that overlap the range are clipped to it. Running timers count up to now and keep counting while the page is open. The page reloads live when anyone's entries or timers change.
- **Export CSV:** exactly the rows the filters show, clipped to the range, with person, email, project, task, flags and activity %. Names starting with `=`, `+`, `-` or `@` are prefixed with `'` so a spreadsheet treats them as text.
- **Phones:** filters and tabs wrap or scroll, tables scroll sideways with the name column pinned, and Entries becomes a list.

**Activity.** On every one-minute heartbeat while a timer runs, the extension asks `chrome.idle.queryState(60)` whether there was input in the last minute, and counts a yes on the running timer. The count is saved on the entry as `activeMinutes` and syncs as `time_entries.active_minutes`. Activity % is active minutes ÷ whole tracked minutes, weighted by time across entries. Manual entries, entries from before this release and entries under a minute are "not measured" and left out of the average, not counted as 0%. Because the timer already stops after the idle threshold, expect 80 to 98%.

**Migration** `20270102000006_reports.sql` (applied to the live project on January 2, 2027):

- `time_entries.active_minutes` becomes nullable with no default, and existing zeros become NULL (they were a placeholder, never a measurement).
- A trigger caps it at the entry's length in minutes, drops it on manual entries, and makes it write-once, so editing an entry can't raise its activity.
- `report_entries(ws, from_ts, to_ts, project_ids, user_ids, task_ids)` and `report_away(...)` return the rows behind every view, clipped to the range, with running timers included. Both are `SECURITY INVOKER`, so row-level security decides who sees what. A NULL filter means all. Away periods are tied to the entry that stopped for idle right before them, so project and task filters apply to away time too.
- Tests: `supabase/tests/reports.test.ts` checks totals against a brute-force sum of raw entries for 144 combinations of range, projects, people and tasks, plus member and outsider access, running timers, clamping and away attribution. `web/src/reports/data.test.ts` covers the ranges, grouping (including entries across midnight), activity weighting and the CSV.

### Live test

```bash
npm run build:cloud && E2E_PASSWORD='...' npm run e2e:reports
```

Use fresh test users (away periods can't be deleted through the API, so a rerun on the same users doubles the away total), and delete them afterwards. It checks, against the real project:

- **Server rules:** activity is capped at the entry length, dropped on manual entries and can't be changed later, and a member asking `report_entries` for someone else gets nothing.
- **Owner's Reports page:** exact KPIs for a custom range and for the People and Projects filters, every tab, the manual badge, and a CSV that adds up.
- **Member's page:** only their own time, with no People filter.
- **Extension:** real input is counted as an active minute and synced, and the owner's report shows the timer running live, then the finished entry with its activity.

## Security notes for review

- Every rule is in Postgres. Helpers are `SECURITY DEFINER` with an empty `search_path`, and column-level grants stop people changing their email, their plan, or moving rows between workspaces.
- The server enforces `time_entries.edited`, so clients can't clear it.
- Invite and extension codes are 244-bit random tokens. Only their SHA-256 hash is stored.
- The web app sends a code only to extension IDs in `VITE_EXTENSION_IDS`, never to an ID taken from the URL alone. The extension accepts external messages only from the web app's origin, which the manifest's `externally_connectable` enforces and the service worker checks again.
- Local-only builds keep `connect-src 'none'` and have no `externally_connectable`. Cloud builds allow exactly the Supabase project origin.
