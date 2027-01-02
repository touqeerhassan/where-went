/**
 * Live end-to-end test of Milestone 3 (reports) against the real Supabase
 * project, through the real web app and the real extension.
 *
 *   npm run build:cloud && E2E_PASSWORD=... npm run e2e:reports
 *
 * Needs migration 20270102000006_reports.sql applied, and the two test users
 * from e2e/cloud.mjs (create fresh ones, delete them afterwards).
 *
 * 1. Setup through the API, as each user would: the member joins the
 *    owner's workspace by invite, the owner creates two projects and
 *    assigns one, and both seed entries on fixed December days with known
 *    activity. Checks the server-side rules live: activity is capped at the
 *    entry length, dropped on manual entries, and can't be changed later.
 * 2. The owner's Reports page shows the exact totals for a custom range,
 *    and for the People and Projects filters, renders every tab, and
 *    exports a CSV that adds up.
 * 3. The member's Reports page shows only their own time, with no People
 *    filter, and the database refuses to return anyone else's rows.
 * 4. The member tracks with the real extension while real input happens;
 *    the owner's report shows the timer running live, then the finished
 *    entry with its activity measured by the extension.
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
const { chromium } = createRequire(import.meta.url)('playwright')
const env = loadEnv('cloud', root, 'VITE_')
const PW = process.env.E2E_PASSWORD
if (!PW) throw new Error('E2E_PASSWORD is required')
const xpoke = join(here, 'xpoke')
if (!existsSync(xpoke)) execFileSync('gcc', [join(here, 'xpoke.c'), '-o', xpoke, '/usr/lib/x86_64-linux-gnu/libXtst.so.6', '/usr/lib/x86_64-linux-gnu/libX11.so.6'])
const poke = () => execFileSync(xpoke)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const RUN = Date.now().toString(36).slice(-4)
const P1 = `Reports client ${RUN}`
const P2 = `Reports internal ${RUN}`

let failures = 0
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`)
  if (!cond) failures++
}
const waitFor = async (fn, label, timeout = 30_000) => {
  const t0 = Date.now()
  while (Date.now() - t0 < timeout) {
    const v = await fn().catch(() => null)
    if (v) return v
    await sleep(500)
  }
  throw new Error(`Timed out waiting for: ${label}`)
}
const SHOTS = process.env.E2E_SHOTS
const fail = async (e) => {
  console.error('Error', e?.message ?? e)
  if (SHOTS) for (const [i, p] of [...(globalThis.__pages?.() ?? [])].entries()) await p.screenshot({ path: `${SHOTS}/fail-${i}.png`, fullPage: true }).catch(() => {})
  process.exit(1)
}
process.on('unhandledRejection', fail)
process.on('uncaughtException', fail)

/* ------------------------------------------------------------- API helpers */

const SB = env.VITE_SUPABASE_URL
const KEY = env.VITE_SUPABASE_ANON_KEY
async function login(email) {
  const r = await fetch(`${SB}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: PW }) })
  const j = await r.json()
  if (!j.access_token) throw new Error(`login ${email} failed`)
  const h = { apikey: KEY, Authorization: `Bearer ${j.access_token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }
  const api = async (method, path, body) => {
    const res = await fetch(`${SB}/rest/v1/${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) })
    const text = await res.text()
    const data = text ? JSON.parse(text) : null
    if (!res.ok) throw Object.assign(new Error(`${method} ${path}: ${res.status} ${text}`), { status: res.status, data })
    return data
  }
  return { id: j.user.id, api }
}
const o = await login('e2e-owner@wherewent.test')
const m = await login('e2e-member@wherewent.test')

console.log('# Setup through the API')
const [{ workspace_id: ws }] = await o.api('GET', `memberships?select=workspace_id&user_id=eq.${o.id}&role=eq.owner`)
await o.api('PATCH', `workspaces?id=eq.${ws}`, { name: 'Brightwork Studio' })
await o.api('POST', 'rpc/remove_member', { ws, member: m.id }).catch(() => null) // reset from an earlier run
const token = await o.api('POST', 'rpc/create_invite', { ws, invite_role: 'member' })
await m.api('POST', 'rpc/accept_invite', { token })
const [p1] = await o.api('POST', 'projects', { workspace_id: ws, name: P1, color: 'pine', created_by: o.id })
const [p2] = await o.api('POST', 'projects', { workspace_id: ws, name: P2, color: 'cobalt', created_by: o.id })
await o.api('POST', 'project_members', { project_id: p1.id, user_id: m.id, workspace_id: ws })
const [task] = await m.api('POST', 'tasks', { project_id: p1.id, workspace_id: ws, name: `Checkout ${RUN}`, created_by: m.id })
check(true, 'member joined, two projects, one assigned, member added a task')

// Fixed December days, in this machine's (and the browser's) local time.
const at = (d, h, min = 0) => new Date(2026, 11, d, h, min).toISOString()
const FROM = '2026-12-07'
const TO = '2026-12-09'
// Clear what earlier runs seeded in that window.
for (const u of [o, m]) await u.api('PATCH', `time_entries?user_id=eq.${u.id}&workspace_id=eq.${ws}&started_at=gte.${at(6, 0)}&started_at=lt.${at(11, 0)}&deleted_at=is.null`, { deleted_at: new Date().toISOString() })
// Away periods can't be deleted through the API, so the away total assumes fresh test users.

const entry = (u, project, t, s, e, source, ended_by, active) => ({ id: crypto.randomUUID(), workspace_id: ws, user_id: u.id, project_id: project, task_id: t, started_at: s, ended_at: e, source, ended_by, active_minutes: active })
const e1 = entry(m, p1.id, task.id, at(7, 9), at(7, 11), 'timer', 'idle', 108) // 2h, 90%
const e2 = entry(m, p1.id, null, at(7, 13), at(7, 14), 'timer', 'stop', 999) // 1h, capped to 60 = 100%
const e3 = entry(m, p1.id, task.id, at(8, 10), at(8, 11, 30), 'manual', 'manual', 50) // 1.5h, manual: not measured
await m.api('POST', 'time_entries', [e1, e2, e3])
await m.api('POST', 'away_periods', { id: crypto.randomUUID(), workspace_id: ws, user_id: m.id, started_at: at(7, 11), ended_at: at(7, 11, 20) })
const o1 = entry(o, p1.id, null, at(8, 9), at(8, 10), 'timer', 'stop', 48) // 1h, 80%
const o2 = entry(o, p2.id, null, at(9, 15), at(9, 15, 30), 'timer', 'switch', 30) // 0.5h, 100%
await o.api('POST', 'time_entries', [o1, o2])

const stored = await m.api('GET', `time_entries?select=id,active_minutes&id=in.(${e1.id},${e2.id},${e3.id})`)
const am = Object.fromEntries(stored.map((r) => [r.id, r.active_minutes]))
check(am[e1.id] === 108 && am[e2.id] === 60 && am[e3.id] === null, 'server caps activity at the entry length and drops it on manual entries')
await m.api('PATCH', `time_entries?id=eq.${e1.id}`, { active_minutes: 120 })
const [after] = await m.api('GET', `time_entries?select=active_minutes,edited&id=eq.${e1.id}`)
check(after.active_minutes === 108, 'activity cannot be changed after the entry is saved')
const sneaky = await m.api('POST', 'rpc/report_entries', { ws, from_ts: at(1, 0), to_ts: at(31, 0), user_ids: [o.id] })
check(Array.isArray(sneaky) && sneaky.length === 0, 'a member asking report_entries for the owner gets nothing')
const mineApi = await m.api('POST', 'rpc/report_entries', { ws, from_ts: at(7, 0), to_ts: at(10, 0) })
check(mineApi.length === 3 && mineApi.every((r) => r.user_id === m.id), 'a member gets exactly their own three rows')

/* ----------------------------------------------------------- owner, web */

const web = await createServer({ configFile: join(root, 'vite.web.config.ts'), mode: 'cloud', logLevel: 'error' })
await web.listen()
const WEB = env.VITE_WEB_APP_URL
const errors = []
const watch = (p, who) => {
  p.on('pageerror', (e) => errors.push(`${who} ${p.url()}: ${e.message}`))
  p.on('console', (msg) => msg.type() === 'error' && !/websocket|realtime|favicon|Failed to load resource/i.test(msg.text()) && errors.push(`${who} console: ${msg.text()}`))
}
async function signIn(page, email, next) {
  await page.goto(`${WEB}/login?next=${encodeURIComponent(next)}`)
  await page.getByPlaceholder('Email').fill(email)
  await page.getByPlaceholder('Password').fill(PW)
  await page.getByRole('button', { name: 'Sign in with password' }).click()
}
const kpi = async (page, label) => (await page.locator('dl div', { hasText: label }).locator('dd').textContent())?.trim()
const reportReady = (page) => page.locator('#report-panel[aria-busy="false"]').waitFor({ timeout: 20_000 })

const ownerBrowser = await chromium.launch()
const owner = await ownerBrowser.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })
watch(owner, 'owner')
globalThis.__pages = () => [owner]

console.log('\n# Owner: totals, filters, tabs, CSV')
const range = `range=custom&from=${FROM}&to=${TO}`
await signIn(owner, 'e2e-owner@wherewent.test', `/reports?${range}`)
await owner.getByRole('heading', { name: 'Reports' }).waitFor()
await reportReady(owner)
const k = { tracked: await kpi(owner, 'Tracked'), activity: await kpi(owner, 'Avg activity'), away: await kpi(owner, 'Away while tracking'), idle: await kpi(owner, 'Idle stops') }
// 2h + 1h + 1.5h + 1h + 0.5h = 6h; activity (2×0.9 + 1×1 + 1×0.8 + 0.5×1) / 4.5 = 91%
check(k.tracked === '6h 00m' && k.activity === '91%' && k.away === '20m' && k.idle === '1', `owner KPIs for Dec 7 to 9 are exact (${JSON.stringify(k)})`)
if (SHOTS) await owner.screenshot({ path: `${SHOTS}/owner-summary.png`, fullPage: true })

await owner.getByRole('button', { name: /^People:/ }).click()
await owner.getByRole('checkbox', { name: 'Daniel Ortiz' }).check()
await owner.keyboard.press('Escape')
await reportReady(owner)
await waitFor(async () => ((await kpi(owner, 'Tracked')) === '4h 30m' ? true : null), 'people filter applied', 15_000).catch(() => null)
check((await kpi(owner, 'Tracked')) === '4h 30m' && (await kpi(owner, 'Avg activity')) === '93%', 'People filter: the member alone is 4h 30m at 93%')
check(owner.url().includes(`people=${m.id}`), 'the filter is in the URL')
await owner.getByRole('button', { name: 'Clear people filter' }).click()

await owner.getByRole('button', { name: /^Projects:/ }).click()
await owner.getByRole('checkbox', { name: P1 }).check()
await owner.keyboard.press('Escape')
await waitFor(async () => ((await kpi(owner, 'Tracked')) === '5h 30m' ? true : null), 'project filter applied', 15_000).catch(() => null)
check((await kpi(owner, 'Tracked')) === '5h 30m' && (await kpi(owner, 'Avg activity')) === '90%', `Projects filter: ${P1} is 5h 30m at 90%`)
await owner.getByRole('button', { name: 'Clear projects filter' }).click()
await waitFor(async () => ((await kpi(owner, 'Tracked')) === '6h 00m' ? true : null), 'filters cleared', 15_000)

for (const [tab, expect] of [
  ['By person', 'Person × project'],
  ['By project', 'Projects and their tasks'],
  ['Timeline', 'entries'],
  ['Entries', '5 entries'],
]) {
  await owner.getByRole('tab', { name: tab }).click()
  check(await owner.getByRole('tabpanel').getByText(expect).first().waitFor({ timeout: 10_000 }).then(() => true, () => false), `${tab} tab renders`)
  if (SHOTS) await owner.screenshot({ path: `${SHOTS}/owner-${tab.replace(' ', '-').toLowerCase()}.png`, fullPage: true })
}
const entriesPanel = owner.getByRole('tabpanel')
// The phone list is in the page too (hidden on desktop), so count in the table only.
check((await entriesPanel.locator('table').getByText('manual', { exact: true }).count()) === 1, 'Entries marks the one manual entry')

const [dl] = await Promise.all([owner.waitForEvent('download'), owner.getByRole('button', { name: 'Export CSV' }).click()])
const csv = readFileSync(await dl.path(), 'utf8').replace(/^\ufeff/, '').trim().split('\r\n')
const cols = csv[0].split(',')
const minutes = csv.slice(1).reduce((s, l) => s + Number(l.split(',')[cols.indexOf('duration_minutes')]), 0)
check(csv.length === 6 && minutes === 360, `CSV has the 5 entries and adds up to 360 minutes (${csv.length - 1} rows, ${minutes} min)`)
check(dl.suggestedFilename() === `wherewent-brightwork-studio-${FROM}-to-${TO}.csv`, 'CSV is named after the workspace and range')

/* ---------------------------------------------------------- member, web */

console.log('\n# Member: only their own time')
const ctx = await chromium.launchPersistentContext('', { headless: false, viewport: null, args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`], acceptDownloads: true })
ctx.on('page', (p) => watch(p, 'member'))
globalThis.__pages = () => [owner, ...ctx.pages()]
let [sw] = ctx.serviceWorkers()
if (!sw) sw = await ctx.waitForEvent('serviceworker')
const id = sw.url().split('/')[2]
const ext = (p) => `chrome-extension://${id}/${p}`
const worker = async () => ctx.serviceWorkers().find((w) => w.url().includes(id)) ?? (await ctx.waitForEvent('serviceworker'))
const storage = async () => (await worker()).evaluate(() => chrome.storage.local.get(null))

const mw = await ctx.newPage()
await signIn(mw, 'e2e-member@wherewent.test', `/reports?${range}`)
await mw.getByRole('heading', { name: 'Reports' }).waitFor()
await reportReady(mw)
await waitFor(async () => ((await kpi(mw, 'Tracked')) === '4h 30m' ? true : null), 'member totals', 15_000).catch(() => null)
check((await kpi(mw, 'Tracked')) === '4h 30m' && (await kpi(mw, 'Avg activity')) === '93%', 'member sees their own 4h 30m at 93%, not the owner\u2019s time')
check((await mw.getByRole('button', { name: /^People:/ }).count()) === 0 && (await mw.getByText('Only your own time').isVisible()), 'member gets no People filter and is told it is their own time')
await mw.getByRole('tab', { name: 'Entries' }).click()
check(await mw.getByRole('tabpanel').getByText('3 entries').waitFor({ timeout: 10_000 }).then(() => true, () => false), 'member Entries lists their 3 entries')
if (SHOTS) await mw.screenshot({ path: `${SHOTS}/member-entries.png`, fullPage: true })

/* ------------------------------------------------------ member, extension */

console.log('\n# Member tracks with the extension; the owner sees it live')
await mw.goto(`${WEB}/connect`)
await mw.getByRole('button', { name: 'Connect', exact: true }).click()
await mw.getByRole('heading', { name: 'Extension connected' }).waitFor({ timeout: 20_000 })
await waitFor(async () => ((await storage()).account ? true : null), 'extension signed in')
const popup = await ctx.newPage()
await popup.setViewportSize({ width: 380, height: 560 })
const extPage = () => popup
await popup.goto(ext('popup.html'))
if ((await storage()).account.workspaceId !== ws) {
  await popup.evaluate((w) => chrome.runtime.sendMessage({ wwCloud: { action: 'switchWorkspace', workspaceId: w } }), ws)
}
await waitFor(async () => {
  const s = await storage()
  return s.account.workspaceId === ws && s.projects.some((p) => p.id === p1.id) ? s : null
}, 'extension in Brightwork Studio with the assigned project')
await popup.goto(ext('popup.html'))
await popup.getByText(P1).first().waitFor({ timeout: 10_000 })

await owner.goto(`${WEB}/reports?range=day&tab=entries`)
await reportReady(owner)
poke()
await popup.getByRole('button', { name: /^Start · / }).click()
await popup.getByText('Tracking', { exact: true }).waitFor()
// Scoped to the table: the phone list (hidden here) has the same badge.
const live = await owner.getByRole('tabpanel').locator('table').getByText('running', { exact: true }).waitFor({ timeout: 20_000 }).then(() => true, () => false)
if (!live) {
  // Tell apart "no data" from "no live update".
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const rows = await o.api('POST', 'rpc/report_entries', { ws, from_ts: today.toISOString(), to_ts: new Date(+today + 864e5).toISOString() })
  const timers = await o.api('GET', `active_timers?select=user_id,started_at&workspace_id=eq.${ws}`)
  console.log('  debug: report rows', JSON.stringify(rows.map((r) => [r.running, r.seconds])), 'timers', JSON.stringify(timers))
  if (SHOTS) await owner.screenshot({ path: `${SHOTS}/owner-not-live.png`, fullPage: true })
  await owner.reload()
  console.log('  debug: after reload, running shown:', await owner.getByRole('tabpanel').locator('table').getByText('running', { exact: true }).waitFor({ timeout: 10_000 }).then(() => true, () => false))
}
check(live, 'owner\u2019s report for today shows the member\u2019s timer running, live')
if (SHOTS) await owner.screenshot({ path: `${SHOTS}/owner-running.png`, fullPage: true })

// Keep real input going until the one-minute heartbeat has counted an active minute.
const counted = await waitFor(async () => {
  poke()
  const s = await storage()
  return s.active?.activeMinutes >= 1 ? s.active.activeMinutes : null
}, 'the heartbeat to count an active minute', 150_000)
check(counted >= 1, `the extension counted ${counted} active minute(s) from real input`)
// Reports leave entries under a minute unmeasured, so keep going past one minute.
await waitFor(async () => {
  poke()
  const s = await storage()
  return s.active && Date.now() - s.active.startedAt > 65_000 ? true : null
}, 'the timer to pass one minute', 90_000)
poke()
await extPage().evaluate(() => chrome.runtime.sendMessage({ ww: { cmd: 'stop' } }))
const synced = await waitFor(async () => {
  const rows = await m.api('GET', `time_entries?select=id,active_minutes,started_at,ended_at&user_id=eq.${m.id}&workspace_id=eq.${ws}&source=eq.timer&started_at=gte.${new Date(Date.now() - 10 * 60_000).toISOString()}&deleted_at=is.null`)
  return rows.length ? rows[0] : null
}, 'the entry to sync', 30_000)
const mins = Math.ceil((Date.parse(synced.ended_at) - Date.parse(synced.started_at)) / 60_000)
check(synced.active_minutes >= 1 && synced.active_minutes <= mins, `synced entry carries its activity (${synced.active_minutes} of ${mins} min)`)
await waitFor(async () => ((await owner.getByRole('tabpanel').getByText('running', { exact: true }).count()) === 0 ? true : null), 'running badge clears', 20_000)
const pct = await owner.getByRole('tabpanel').getByRole('row').nth(1).locator('td').nth(5).textContent()
check(/^\d+%$/.test(pct?.trim() ?? ''), `owner sees the finished entry with its activity (${pct?.trim()})`)
if (SHOTS) await owner.screenshot({ path: `${SHOTS}/owner-finished.png`, fullPage: true })

check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`)
await ctx.close()
await ownerBrowser.close()
await web.close()
console.log(failures ? `\n${failures} check(s) failed` : '\nAll reports end-to-end checks passed')
process.exit(failures ? 1 : 0)
