# Publishing to the Chrome Web Store

Nothing has been submitted. This is the checklist and the copy to paste when you do. Chrome Web Store requirements change. Recheck the dashboard's own hints when you fill it in, and treat the sizes below as accurate when this was written.

## 1. Register as a developer (one time)

1. Sign in at the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) with the Google account that should own the listing. Use a shared company account, not a personal one, so the listing outlives any one person.
2. Turn on 2-Step Verification for that account. It is required to publish.
3. Accept the developer agreement and pay the one-time registration fee (US$5).
4. Complete the account settings:
   - **Publisher name:** this is shown on the listing.
   - **Contact email:** must be verified.
   - **Trader / non-trader declaration:** this is required for EU distribution. A company selling services is usually a trader, and traders must show an address and phone number.

## 2. Build the package

```bash
npm run check
```

```bash
npm run zip
```

Upload `wherewent-<version>.zip`. `manifest.json` sits at the root of the zip, and sourcemaps are excluded. Bump `version` in `package.json` for every upload, because the manifest version is taken from it. Never upload a `build:dev` zip. Its name ends in "(dev)" and it includes the 15 s test option.

## 3. Store listing

| Field | Value |
|---|---|
| Name | Wherewent |
| Summary (132 chars max) | Time tracker for people juggling many projects. Stops when you go idle, asks or resumes when you return. No account needed. |
| Category | Productivity / Tools (pick the closest one offered) |
| Language | English |

**Description (suggested):**

> Wherewent is a time tracker in your toolbar for people running several projects at once.
>
> Start a project and task in one click, or restart one of your last three. Switching closes the current entry and opens the next.
>
> When you step away, the timer stops itself after 2 minutes without keyboard or mouse input (adjustable). The entry ends when you actually stopped, and time away is never counted.
>
> When you come back, choose what happens: "Ask me" shows a small window with Resume as the default, and "Auto-resume" restarts the same task and tells you.
>
> The dashboard shows time per project by day, week, month or six months, plus a timeline with your away gaps. You can edit, delete or add entries, manage projects and tasks, and export to CSV or JSON.
>
> No account needed: on your own, your data stays in your browser and entries older than 6 months are deleted automatically.
>
> Working in a team? Sign in with Google to sync your time to your team's workspace. The owner invites people by link and assigns projects, and the owner and admins see everyone's time on the web app. Wherewent never records screenshots, keystrokes, websites or app names, and has no analytics.

### Graphics

Everything below is already made and sized in [`assets/store/`](./assets/store/README.md), with a table of which file goes in which field. Regenerate with `npm run store-assets`.

| Asset | Size | Notes |
|---|---|---|
| Store icon | 128 × 128 PNG | `assets/store/icon/store-icon-128x128.png`: 96 × 96 artwork with 16 px transparent padding, per Google's guidance. The extension's own `public/icons/128.png` uses the same file. |
| Screenshots | **1280 × 800** (preferred) or 640 × 400, PNG or JPEG, 1 to 5 of them | Square corners, no padding. Suggested set: the popup running, the return prompt, the dashboard overview, the dashboard timeline with away gaps, and Settings. Take them with `npm run build`, real (fake-name) projects, and the browser zoom at 100%. |
| Small promo tile | 440 × 280 PNG or JPEG | Required for the listing. |
| Marquee promo tile | 1400 × 560 PNG or JPEG | Optional. Only used if Google features the extension. |

## 4. Privacy practices tab

**Single purpose description:**

> Wherewent tracks how much time the user spends on their own projects and tasks. It runs a timer the user starts, stops it automatically when the user goes idle, and lets them resume or switch when they return, with data stored on their device, or synced to their team's workspace if they choose to sign in.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `storage` | Saves the user's projects, tasks, time entries and settings locally in `chrome.storage.local`. This is the extension's only data store. |
| `unlimitedStorage` | Up to six months of time entries are kept on the device. Without it, the default storage quota could be reached and new entries would fail to save, losing tracked time. |
| `idle` | Detects when the user stops using the computer (no input for their chosen threshold, or a locked screen), so the running timer stops and idle time is not counted. That is the extension's core feature. Once a minute while a timer runs it also asks whether there was input in the last minute, which gives the entry's activity level in team reports. It reads only active, idle or locked, and nothing about what the user is doing. |
| `alarms` | A one-minute heartbeat records when the browser was last running, so time is not over-counted after sleep or after Chrome was closed. When signed in, the same heartbeat sends pending changes. A daily alarm deletes entries older than six months for people who aren't signed in. |
| `notifications` | When the user returns from idle, a notification lets them resume their previous task or choose another. With Auto-resume on, it tells them the timer resumed and offers a Switch button. |
| Host permissions | None requested. |
| Remote code | **No.** All code is in the package, and the CSP blocks remote scripts. Network connections are allowed only to the Wherewent sync server (`connect-src https://wfwehitpxzdzsyobifac.supabase.co`), and the extension only makes them once the user signs in. |
| `externally_connectable` | Only `https://app.wherewent.site/*`, so the Wherewent web app can hand the extension a single-use sign-in code, and switch its workspace after the user joins a team. |

**Data usage:** tick these categories. They apply only when the user signs in:

- **Personally identifiable information:** name and email address, from Google sign-in.
- **Authentication information:** the sign-in session the extension keeps after the user connects it.
- **User activity:** time entries, away periods, the running timer, and per entry the number of tracked minutes that had any keyboard or mouse input (from `chrome.idle.queryState(60)`, a yes or no per minute). No clicks, keystroke counts, key contents or browsing.

Leave health, financial, personal communications, location, web history and website content unticked. Then certify all three statements:

- [x] I do not sell or transfer user data to third parties, apart from the approved use cases.
- [x] I do not use or transfer user data for purposes unrelated to my item's single purpose.
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:** `https://wherewent.site/privacy.html` (the landing page, built with `npm run build:landing:prod`). See section 5.

## 5. Privacy policy

The policy is `src/landing/privacy.html`, published at `https://wherewent.site/privacy.html`. Use that URL for the store's privacy policy field and for the Google OAuth consent screen. Don't keep a second copy of the text here. If what the extension collects changes, update that page first.

## 6. Distribution

- **Visibility:** to test with the team first, publish as **Unlisted** (anyone with the link can install) or **Private** (limited to listed testers or your Google Workspace domain), then switch to Public.
- **Regions:** all.
- **Pricing:** free. The store has no paid-extension option, so charge outside it if ever needed.

## 7. Before you click Submit

- [ ] `npm run check` passes, and `npm run e2e` passes on Linux.
- [ ] The manual checklist in [TESTING.md](./TESTING.md) has been run on macOS and Windows with a production build.
- [ ] `package.json` version has been bumped.
- [ ] The privacy policy is live at its URL and has a real contact email.
- [ ] Screenshots show no real client names.
- [ ] Expect review to take from a day to a few weeks. Narrow permissions and no host access help.
