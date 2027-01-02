# Deploying the web app (Cloudflare Pages)

The web app is static files: `npm run build:web:prod` writes HTML and JavaScript to `dist-web/`, and the browser talks to Supabase directly. Cloudflare Pages builds it from this GitHub repository and serves it at `https://app.wherewent.site`.

## How it works

| What | Where |
|---|---|
| Code | GitHub, `main` branch |
| Build | Cloudflare Pages runs `npm run build:web:prod` on every push to `main` |
| Production | `https://app.wherewent.site` (also `https://wherewent-app.pages.dev`) |
| Previews | Every pull request gets its own `https://<hash>.wherewent-app.pages.dev` link, posted on the PR |
| Settings | `.env.prod` (committed, public values only). Nothing secret is needed in Cloudflare. |
| Node | `.node-version` (22) |

Paths with no file behind them, like `/join/<token>` or `/team`, get `index.html` with status 200. Cloudflare does this for any project with no top-level `404.html`, so the app needs no redirect rules.

`web/public/_headers` sets the response headers:

- A Content-Security-Policy that only allows the app's own files and this Supabase project. If the Supabase project ever changes, update `connect-src` there too.
- `Referrer-Policy: no-referrer`, because invite links carry their token in the path.
- Framing is blocked, and HSTS is on.
- Long-lived caching for the hashed files in `/assets/`.

To check a production build locally with the same headers and fallback:

```bash
npm run preview:web:prod
```

## Settings outside the repo

These are made once, in the browser:

1. **Cloudflare Pages project** `wherewent-app`, connected to this repository.
   - Framework preset: None.
   - Build command: `npm run build:web:prod`.
   - Output directory: `dist-web`.
   - Production branch: `main`.
2. **Custom domain** `app.wherewent.site` on that project. If the domain's DNS is on Cloudflare, it adds the record itself. Otherwise add `CNAME app → wherewent-app.pages.dev` at the DNS host, after adding the domain in Pages.
3. **Supabase → Authentication → URL Configuration**:
   - Site URL: `https://app.wherewent.site`.
   - Redirect URLs: `https://app.wherewent.site/**`, `http://localhost:5174/**`, and `https://*.wherewent-app.pages.dev/**` so Google sign-in also works on preview links.
4. **Supabase → Authentication → Sign In / Providers → Google**: turned on, with the Google OAuth client ID and secret.
5. **Google Cloud → OAuth client**:
   - Authorized redirect URI: `https://wfwehitpxzdzsyobifac.supabase.co/auth/v1/callback`.
   - Authorized JavaScript origin: `https://app.wherewent.site`.
   - The consent screen must be **published** (In production). While it is in Testing, only listed test users can sign in.

## Things to know

- **Previews use the live database.** There is only one Supabase project. Row-level security still applies, and a preview can't change the schema, because migrations are applied separately. A separate staging project is worth it once there are paying teams.
- **The extension only talks to production.** It accepts sign-in handoffs from `https://app.wherewent.site` only, so "Connect the extension" works on production, not on preview links.
- **The extension release build** is `npm run build:prod`. It points at `https://app.wherewent.site`. The Chrome Web Store upload, the store's extension ID, and removing the development `key` from the manifest are part of Milestone 4.

## The website and privacy policy (wherewent.site)

The landing page and the privacy policy are served by GitHub Pages from a separate repository, `touqeerhassan/wherewent-site`, with its DNS on Namecheap. It holds built files only. To update it:

1. Build: `npm run build:landing:prod` in this repo, from `main`.
2. Copy everything in `dist-landing/` to the root of `wherewent-site`, replacing `assets/`, `index.html`, `privacy.html`, `og.png` and `robots.txt`.
3. Keep `CNAME` and `.nojekyll`.
4. Open a pull request there.

The policy's source is `src/landing/privacy.html` here, so edit it here. It's served at `https://wherewent.site/privacy.html`, the URL the Google OAuth consent screen and the Chrome Web Store listing use.
