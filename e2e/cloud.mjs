/**
 * Live end-to-end test of cloud mode against a real Supabase project.
 *
 *   npm run build:cloud && E2E_PASSWORD=... npm run e2e:cloud
 *
 * Needs two confirmed email/password test users (see docs/teams-setup.md):
 *   e2e-owner@wherewent.test, e2e-member@wherewent.test
 * Linux only (Xvfb + XTEST input, like e2e/run.mjs). It writes real rows to
 * the project; clean up afterwards by deleting the two test users.
 *
 * Covers: local use, then sign-in through the web app, the code handoff to
 * the extension, uploading local history, a timer through a real idle and
 * return (Ask me), sync of entries / tasks / away periods / active timer,
 * live update of the web app, sign-out restoring local data, and a member who
 * joins by invite and sees only the project they are assigned to.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { createServer, loadEnv } from 'vite'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const dist = join(root, 'dist')
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const env = loadEnv('cloud', root, 'VITE_')
const SB = env.VITE_SUPABASE_URL
const KEY = env.VITE_SUPABASE_ANON_KEY
const PW = process.env.E2E_PASSWORD
if (!SB || !KEY || !PW) {
  console.error('Needs .env.cloud and E2E_PASSWORD')
  process.exit(2)
}
const manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'))
if (!manifest.externally_connectable) {
  console.error('dist/ is not a cloud build. Run `npm run build:cloud` first.')
  process.exit(2)
}
const xpoke = join(here, 'xpoke')
if (!existsSync(xpoke)) execFileSync('gcc', [join(here, 'xpoke.c'), '-o', xpoke, '/usr/lib/x86_64-linux-gnu/libXtst.so.6', '/usr/lib/x86_64-linux-gnu/libX11.so.6'])
const poke = () => execFileSync(xpoke)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let failures = 0
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`)
  if (!cond) failures++
}
const waitFor = async (fn, label, timeout = 45_000) => {
  const t0 = Date.now()
  while (Date.now() - t0 < timeout) {
    const v = await fn().catch(() => null)
    if (v) return v
    await sleep(500)
  }
  throw new Error(`Timed out waiting for: ${label}`)
}

// ---- Direct REST, as each test user, to check what the server really has
async function login(email) {
  const r = await fetch(`${SB}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: PW }) })
  const j = await r.json()
  if (!j.access_token) throw new Error(`login ${email}: ${JSON.stringify(j)}`)
  return { token: j.access_token, id: j.user.id }
}
const rest = (who) => async (path, init = {}) => {
  const r = await fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${who.token}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) } })
  const text = await r.text()
  if (!r.ok) throw new Error(`${path}: ${r.status} ${text}`)
  return text ? JSON.parse(text) : null
}

const owner = await login('e2e-owner@wherewent.test')
const member = await login('e2e-member@wherewent.test')
const asOwner = rest(owner)
const asMember = rest(member)
const ownerWs = (await asOwner(`memberships?select=workspace_id&user_id=eq.${owner.id}&role=eq.owner`))[0].workspace_id

// ---- Web app dev server (cloud mode)
const web = await createServer({ configFile: join(root, 'vite.web.config.ts'), mode: 'cloud', logLevel: 'error' })
await web.listen()
const WEB = env.VITE_WEB_APP_URL

const ctx = await chromium.launchPersistentContext('', { headless: false, viewport: null, args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`] })
const external = new Set()
ctx.on('request', (r) => {
  const u = new URL(r.url())
  if (!['chrome-extension:', 'data:', 'blob:'].includes(u.protocol) && u.origin !== new URL(WEB).origin) external.add(u.host)
})
const errors = []
ctx.on('page', (p) => p.on('pageerror', (e) => errors.push(`${p.url()}: ${e.message}`)))
let [sw] = ctx.serviceWorkers()
if (!sw) sw = await ctx.waitForEvent('serviceworker')
const id = sw.url().split('/')[2]
check(id === env.VITE_EXTENSION_IDS.split(',')[0], `extension ID is pinned (${id})`)
const ext = (p) => `chrome-extension://${id}/${p}`
const worker = async () => ctx.serviceWorkers().find((w) => w.url().includes(id)) ?? (await ctx.waitForEvent('serviceworker'))
const storage = async () => (await worker()).evaluate(() => chrome.storage.local.get(null))

const popup = await ctx.newPage()
await popup.setViewportSize({ width: 380, height: 560 })
// The popup closes itself when it opens a web app tab (as it does for real), so
// commands go through whichever extension page is still open.
const send = async (c) => {
  const page = ctx.pages().find((p) => !p.isClosed() && p.url().startsWith(`chrome-extension://${id}/`))
  return page.evaluate((c) => chrome.runtime.sendMessage({ ww: c }), c)
}

// ---- 1. Local use first
console.log('\n# Local use before signing in')
await popup.goto(ext('popup.html'))
await popup.getByRole('button', { name: 'Set up projects' }).click()
await popup.getByRole('textbox', { name: 'Project 1' }).fill('Halden Coffee Shopify')
await popup.getByRole('button', { name: /Continue with 1 project/ }).click()
await popup.getByRole('button', { name: 'Start tracking' }).click()
const localProject = (await storage()).projects[0]
await send({ cmd: 'addEntry', entry: { projectId: localProject.id, taskId: null, start: Date.now() - 3 * 3600e3, end: Date.now() - 2 * 3600e3 } })
check((await storage()).entries.length === 1, 'a local entry exists')

// ---- 2. Sign in through the web app
console.log('\n# Sign in and connect')
await popup.goto(ext('popup.html'))
await popup.getByRole('button', { name: 'Account' }).click()
const webTab = ctx.waitForEvent('page', { predicate: (p) => p.url().startsWith(WEB) })
await popup.getByRole('button', { name: /Sign in or create an account/ }).click()
const site = await webTab
await site.waitForURL(/\/login/)
await site.getByPlaceholder('Email').fill('e2e-owner@wherewent.test')
await site.getByPlaceholder('Password').fill(PW)
await site.getByRole('button', { name: 'Sign in with password' }).click()
await site.getByRole('button', { name: 'Connect' }).waitFor({ timeout: 20_000 })
await site.getByRole('button', { name: 'Connect' }).click()
await site.getByRole('heading', { name: 'Extension connected' }).waitFor({ timeout: 20_000 })
const s1 = await waitFor(async () => {
  const s = await storage()
  return s.account ? s : null
}, 'account in extension storage')
check(s1.account.workspaceId === ownerWs && s1.account.role === 'owner', `extension signed in to ${s1.account.workspaceName} as owner`)
check(!!s1.cloudSession?.refresh_token, 'extension holds its own session')
check(s1.account.localEntries === 1, 'extension offers to upload 1 local entry')

// ---- 3. Upload local history
console.log('\n# Upload local history')
const popup2 = await ctx.newPage()
await popup2.setViewportSize({ width: 380, height: 560 })
await popup2.goto(ext('popup.html'))
const before = new Set((await asOwner(`time_entries?select=id&user_id=eq.${owner.id}`)).map((r) => r.id))
await popup2.getByRole('button', { name: 'Upload' }).click()
const uploaded = await waitFor(async () => {
  const rows = await asOwner(`time_entries?select=id,source,projects(name)&user_id=eq.${owner.id}&deleted_at=is.null`)
  const fresh = rows.filter((r) => !before.has(r.id))
  return fresh.length ? fresh : null
}, 'uploaded entry on the server')
check(uploaded.length === 1 && uploaded[0].projects?.name === 'Halden Coffee Shopify' && uploaded[0].source === 'manual', 'local project and entry now in the workspace')

// ---- 4. Track: start, real idle, return, resume, stop
console.log('\n# Track through idle and return')
await send({ cmd: 'updateSettings', patch: { idleThresholdSec: 15 } })
await popup2.goto(ext('popup.html'))
await popup2.getByLabel('Task').fill('Checkout fixes')
poke()
await popup2.getByRole('button', { name: /^Start · / }).click()
await popup2.getByText('Tracking', { exact: true }).waitFor()
const active = await waitFor(async () => (await asOwner(`active_timers?select=project_id,task_id&user_id=eq.${owner.id}`))[0], 'active timer on server')
check(!!active.task_id, 'Tracking now: active timer synced with its new task')
for (let i = 0; i < 4; i++) {
  await sleep(2000)
  poke()
}
await waitFor(async () => {
  const s = await storage()
  return s.pendingResume && !s.active
}, 'real idle stop')
const prompt = ctx.waitForEvent('page', { predicate: (p) => p.url().includes('prompt.html'), timeout: 20_000 })
await sleep(3000)
poke()
const pw = await prompt
await pw.getByRole('heading', { name: /You were away/ }).waitFor()
await pw.keyboard.press('Enter')
await waitFor(async () => (await storage()).active, 'resumed')
await sleep(5000)
await send({ cmd: 'stop' })
const server = await waitFor(async () => {
  const rows = (await asOwner(`time_entries?select=id,ended_by,tasks(name)&user_id=eq.${owner.id}&deleted_at=is.null&order=started_at`)).filter((r) => !before.has(r.id))
  return rows.length >= 3 ? rows : null
}, 'timer entries on server')
check(server.some((r) => r.ended_by === 'idle' && r.tasks?.name === 'Checkout fixes'), 'idle-stopped entry synced with its task')
check(server.filter((r) => r.tasks?.name === 'Checkout fixes').length >= 2, 'resumed entry synced as a separate entry')
check((await asOwner(`away_periods?select=id&user_id=eq.${owner.id}`)).length >= 1, 'away period synced')
check((await asOwner(`active_timers?select=user_id&user_id=eq.${owner.id}`)).length === 0, 'active timer cleared on stop')
const st = await storage()
check(st.outbox?.length === 0 && st.sync.pending === 0 && !st.sync.error, 'outbox empty, no sync error')

// ---- 5. Web app shows it live
console.log('\n# Web app')
await site.goto(`${WEB}/`)
await site.getByText('Checkout fixes').first().waitFor({ timeout: 15_000 })
check(true, 'My time lists the synced entries')

// ---- 6. Sign out restores local data
console.log('\n# Sign out')
await popup2.goto(ext('popup.html'))
await popup2.getByRole('button', { name: 'Account' }).click()
await popup2.getByRole('button', { name: 'Sign out' }).click()
const s6 = await waitFor(async () => {
  const s = await storage()
  return !s.account ? s : null
}, 'signed out')
check(!s6.cloudSession && s6.entries.length === 1 && s6.projects[0]?.name === 'Halden Coffee Shopify', 'local data from before sign-in is back')

// ---- 7. A member joins by invite and sees only the assigned project
console.log('\n# Member')
const [assigned] = await asOwner('projects', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ workspace_id: ownerWs, name: 'Northwind Clinic portal', created_by: owner.id }) })
await asOwner('projects', { method: 'POST', body: JSON.stringify({ workspace_id: ownerWs, name: 'Secret internal', created_by: owner.id }) })
const token = await asOwner('rpc/create_invite', { method: 'POST', body: JSON.stringify({ ws: ownerWs, project_ids: [assigned.id] }) })
await asMember('rpc/accept_invite', { method: 'POST', body: JSON.stringify({ token }) })
await site.evaluate(() => localStorage.clear())
await site.goto(`${WEB}/login`)
await site.getByPlaceholder('Email').fill('e2e-member@wherewent.test')
await site.getByPlaceholder('Password').fill(PW)
await site.getByRole('button', { name: 'Sign in with password' }).click()
await site.waitForURL(`${WEB}/`)
await site.goto(`${WEB}/connect?ext=${id}`)
await site.getByRole('button', { name: 'Connect' }).click()
await site.getByRole('heading', { name: 'Extension connected' }).waitFor({ timeout: 20_000 })
const s7 = await waitFor(async () => {
  const s = await storage()
  return s.account && s.projects.length ? s : null
}, 'member signed in with projects')
check(s7.account.workspaceId === ownerWs && s7.account.role === 'member', 'member lands in the team workspace (most recently joined)')
check(s7.projects.map((p) => p.name).join() === 'Northwind Clinic portal', 'member sees only the assigned project')
await popup2.goto(ext('popup.html'))
check(await popup2.getByText('Northwind Clinic portal').first().isVisible(), 'popup shows the assigned project')
check(!(await popup2.getByText('Secret internal').count()), 'popup does not show the unassigned one')

check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`)
const allowed = new URL(SB).host
const extra = [...external].filter((h) => h !== allowed && !/(^|\.)google(apis)?\.com$|gstatic\.com$/.test(h))
check(extra.length === 0, `extension and web app talk only to ${allowed}${extra.length ? ` (also: ${extra.join(', ')})` : ''}`)

await ctx.close()
await web.close()
console.log(failures ? `\n${failures} check(s) failed` : '\nAll cloud end-to-end checks passed')
process.exit(failures ? 1 : 0)
