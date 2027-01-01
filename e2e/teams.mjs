/**
 * Live end-to-end test of Milestone 2 (teams) through the real web app UI
 * and the real extension, against the real Supabase project.
 *
 *   npm run build:cloud && E2E_PASSWORD=... npm run e2e:teams
 *
 * Two browsers: the owner uses the web app only; the member has the
 * extension installed. Same two test users as e2e/cloud.mjs (fresh ones:
 * delete them afterwards, which removes all their data).
 *
 * Covers: rename workspace, create projects and a task, invite by link from
 * the Invite dialog, join from the link (preview before sign-in), connect the
 * extension, "no projects assigned yet", assigning a project in the Projects
 * page, the member's popup showing only that project, Tracking now updating
 * live for the owner, the week total, switching workspace in the extension,
 * revoking the link, and removing the member (their extension falls back to
 * their own workspace).
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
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
// Unique per run, so the test can run again on the same accounts.
const RUN = Date.now().toString(36).slice(-4)
const NW = `Northwind Clinic portal ${RUN}`
const HC = `Halden Coffee Shopify ${RUN}`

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
process.on('unhandledRejection', async (e) => {
  console.error('Error', e?.message ?? e)
  if (SHOTS) for (const [i, p] of [...(globalThis.__pages?.() ?? [])].entries()) await p.screenshot({ path: `${SHOTS}/fail-${i}.png` }).catch(() => {})
  process.exit(1)
})
// ---- Reset from earlier runs, the normal way: the owner removes the member.
{
  const SB = env.VITE_SUPABASE_URL
  const KEY = env.VITE_SUPABASE_ANON_KEY
  const login = async (email) => {
    const r = await fetch(`${SB}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: PW }) })
    const j = await r.json()
    if (!j.access_token) throw new Error(`login ${email} failed`)
    return j
  }
  const o = await login('e2e-owner@wherewent.test')
  const mem = await login('e2e-member@wherewent.test')
  const h = { apikey: KEY, Authorization: `Bearer ${o.access_token}`, 'Content-Type': 'application/json' }
  const [{ workspace_id: ws }] = await (await fetch(`${SB}/rest/v1/memberships?select=workspace_id&user_id=eq.${o.user.id}&role=eq.owner`, { headers: h })).json()
  await fetch(`${SB}/rest/v1/rpc/remove_member`, { method: 'POST', headers: h, body: JSON.stringify({ ws, member: mem.user.id }) })
}

const web = await createServer({ configFile: join(root, 'vite.web.config.ts'), mode: 'cloud', logLevel: 'error' })
await web.listen()
const WEB = env.VITE_WEB_APP_URL
const errors = []
const watch = (p, who) => p.on('pageerror', (e) => errors.push(`${who} ${p.url()}: ${e.message}`))

async function signIn(page, email, next = '/') {
  await page.goto(`${WEB}/login?next=${encodeURIComponent(next)}`)
  await page.getByPlaceholder('Email').fill(email)
  await page.getByPlaceholder('Password').fill(PW)
  await page.getByRole('button', { name: 'Sign in with password' }).click()
}

// ---- Owner: plain browser, web app only
const ownerBrowser = await chromium.launch()
const owner = await ownerBrowser.newPage({ viewport: { width: 1280, height: 900 } })
watch(owner, 'owner')
console.log('\n# Owner sets up the team')
await signIn(owner, 'e2e-owner@wherewent.test')
await owner.getByRole('heading', { name: 'My time' }).waitFor()
await owner.getByRole('link', { name: 'Team' }).click()
await owner.getByRole('button', { name: 'Rename workspace' }).click()
await owner.getByLabel('Workspace name').fill('Brightwork Studio')
await owner.getByRole('button', { name: 'Save' }).click()
await owner.getByText('Brightwork Studio').first().waitFor()
check(true, 'owner renamed the workspace')

await owner.getByRole('link', { name: 'Projects' }).click()
for (const name of [NW, HC]) {
  await owner.getByLabel('New project name').fill(name)
  await owner.getByRole('button', { name: 'Add', exact: true }).first().click()
  await owner.getByRole('button', { name, exact: true }).first().waitFor()
}
await owner.getByRole('button', { name: NW, exact: true }).click()
await owner.getByLabel('New task').fill('Appointment booking flow')
await owner.getByRole('button', { name: 'Add', exact: true }).last().click()
await owner.getByText('Appointment booking flow').waitFor()
check(true, 'owner created two projects and a task')

await owner.getByRole('link', { name: 'Team' }).click()
await owner.getByRole('button', { name: 'Invite people' }).click()
await owner.getByRole('button', { name: 'Create link' }).click()
if (SHOTS) await owner.screenshot({ path: `${SHOTS}/invite.png` })
const link = await owner.getByLabel('Invite link').inputValue()
check(/\/join\/[0-9a-f]{64}$/.test(link), 'Invite dialog produced a join link')
await owner.getByRole('button', { name: 'Done' }).click()
check(await owner.getByText(/Open invite links\s*·\s*[1-9]/).waitFor({ timeout: 10_000 }).then(() => true, () => false), 'link listed under open invite links')

// ---- Member: persistent profile with the extension
console.log('\n# Member joins by link')
const ctx = await chromium.launchPersistentContext('', { headless: false, viewport: null, args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`] })
ctx.on('page', (p) => watch(p, 'member'))
let [sw] = ctx.serviceWorkers()
if (!sw) sw = await ctx.waitForEvent('serviceworker')
const id = sw.url().split('/')[2]
const ext = (p) => `chrome-extension://${id}/${p}`
const worker = async () => ctx.serviceWorkers().find((w) => w.url().includes(id)) ?? (await ctx.waitForEvent('serviceworker'))
const storage = async () => (await worker()).evaluate(() => chrome.storage.local.get(null))
// Messages must come from an extension page: a service worker never receives its own messages.
const extPage = () => ctx.pages().find((p) => !p.isClosed() && p.url().startsWith(`chrome-extension://${id}/`))
const cloud = async (action, workspaceId) => extPage().evaluate(([a, w]) => chrome.runtime.sendMessage({ wwCloud: { action: a, workspaceId: w } }), [action, workspaceId])

globalThis.__pages = () => [owner, ...ctx.pages()]
const m = await ctx.newPage()
await m.goto(link)
await m.getByRole('heading', { name: 'Brightwork Studio' }).waitFor()
check(await m.getByText('Touqeer Owner invited you to join').isVisible(), 'link preview names the inviter and team before sign-in')
check(await m.getByText(/Never screenshots, keystrokes/).isVisible(), 'join page discloses what the owner will see')
if (SHOTS) await m.screenshot({ path: `${SHOTS}/join.png` })
await m.getByRole('link', { name: /Test account\? Sign in with a password/ }).click()
await m.getByPlaceholder('Email').fill('e2e-member@wherewent.test')
await m.getByPlaceholder('Password').fill(PW)
await m.getByRole('button', { name: 'Sign in with password' }).click()
await m.getByRole('button', { name: 'Join Brightwork Studio' }).click()
await m.getByRole('heading', { name: "You're on Brightwork Studio" }).waitFor()
await m.getByRole('button', { name: 'Connect the extension' }).click()
await m.getByRole('button', { name: 'Connect' }).click()
await m.getByRole('heading', { name: 'Extension connected' }).waitFor({ timeout: 20_000 })
const s1 = await waitFor(async () => ((await storage()).account ? storage() : null), 'member signed in')
check(s1.account.workspaceName === 'Brightwork Studio' && s1.account.role === 'member', 'extension tracks in Brightwork Studio as a member')

const popup = await ctx.newPage()
await popup.setViewportSize({ width: 380, height: 560 })
await popup.goto(ext('popup.html'))
check(await popup.getByText('No projects assigned yet').waitFor({ timeout: 10_000 }).then(() => true, () => false), 'before assignment: "No projects assigned yet"')

console.log('\n# Owner assigns one project')
await owner.reload()
check(await owner.getByText('Daniel Ortiz').first().waitFor({ timeout: 10_000 }).then(() => true, () => false), 'member appears on the owner\u2019s Team page')
await owner.getByRole('link', { name: 'Projects' }).click()
await owner.getByRole('button', { name: NW, exact: true }).click()
await owner.getByRole('checkbox', { name: /Daniel Ortiz/ }).waitFor({ timeout: 10_000 }).catch(async (e) => {
  if (SHOTS) await owner.screenshot({ path: `${SHOTS}/projects.png`, fullPage: true })
  throw e
})
await owner.getByRole('checkbox', { name: /Daniel Ortiz/ }).check()
await sleep(1000)
await cloud('syncNow')
const s2 = await waitFor(async () => {
  const s = await storage()
  return s.projects?.length ? s : null
}, 'assigned project reaches the extension')
check(s2.projects.map((p) => p.name).join() === NW, 'member extension has only the assigned project')
check(s2.tasks.some((t) => t.name === 'Appointment booking flow'), 'and its task')
await popup.goto(ext('popup.html'))
check((await popup.getByText(NW).first().waitFor({ timeout: 10_000 }).then(() => true, () => false)) && !(await popup.getByText(HC).count()), 'popup shows Northwind, not Halden')
if (SHOTS) {
  await owner.screenshot({ path: `${SHOTS}/projects.png` })
  await popup.screenshot({ path: `${SHOTS}/member-popup.png` })
}

console.log('\n# Member tracks; owner sees it live')
await owner.getByRole('link', { name: 'Team' }).click()
await owner.getByText('Tracking now').first().waitFor()
await popup.getByLabel('Task').fill('Appointment booking flow')
poke()
await popup.getByRole('button', { name: /^Start · / }).click()
await popup.getByText('Tracking', { exact: true }).waitFor()
await owner.getByText(`${NW} / Appointment booking flow`).waitFor({ timeout: 20_000 })
check(true, 'owner\u2019s Tracking now shows the member live, with project and task')
if (SHOTS) await owner.screenshot({ path: `${SHOTS}/team.png` })
await sleep(4000)
poke()
await extPage().evaluate(() => chrome.runtime.sendMessage({ ww: { cmd: 'stop' } }))
await waitFor(async () => !(await owner.getByText(`${NW} / Appointment booking flow`).count()), 'tracking now clears', 20_000)
check(true, 'Tracking now clears when the member stops')
await owner.reload()
const row = owner.getByRole('row', { name: /Daniel Ortiz/ })
await row.waitFor()
check(!(await row.getByText('0m').count()), 'member\u2019s week total is above zero on the Team page')

console.log('\n# Workspace switch in the extension')
await popup.goto(ext('popup.html'))
await popup.getByRole('button', { name: 'Account' }).click()
await popup.getByRole('radio', { name: /Daniel Ortiz's workspace/ }).check({ force: true })
await waitFor(async () => ((await storage()).account.workspaceName === "Daniel Ortiz's workspace" ? true : null), 'switched to own workspace')
check(true, 'switched to the personal workspace from the Account view')
await popup.getByRole('radio', { name: /Brightwork Studio/ }).check({ force: true })
const s3 = await waitFor(async () => {
  const s = await storage()
  return s.account.workspaceName === 'Brightwork Studio' && s.projects.length ? s : null
}, 'switched back')
check(s3.projects.map((p) => p.name).join() === NW, 'switched back, still only the assigned project')

console.log('\n# Revoke and remove')
while (await owner.getByRole('button', { name: 'Revoke' }).count()) {
  await owner.getByRole('button', { name: 'Revoke' }).first().click()
  await sleep(700)
}
await owner.getByText(/Open invite links\s*·\s*0/).waitFor()
const anon = await ownerBrowser.newPage()
await anon.goto(link)
check(await anon.getByRole('heading', { name: /invite link doesn't work/ }).isVisible({ timeout: 10_000 }).catch(() => false) || (await anon.getByRole('heading', { name: /invite link doesn't work/ }).waitFor({ timeout: 10_000 }).then(() => true, () => false)), 'a revoked link stops working')
await owner.getByRole('row', { name: /Daniel Ortiz/ }).getByRole('button', { name: 'Remove' }).click()
await owner.getByRole('dialog').getByRole('button', { name: 'Remove' }).click()
await waitFor(async () => !(await owner.getByRole('row', { name: /Daniel Ortiz/ }).count()), 'member gone from the table')
check(true, 'owner removed the member')
await cloud('syncNow')
const s4 = await waitFor(async () => {
  const s = await storage()
  return s.account?.workspaceName === "Daniel Ortiz's workspace" ? s : null
}, 'extension falls back after removal')
check(!s4.projects.some((p) => p.name === NW), 'removed member\u2019s extension falls back to their own workspace')

check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`)
await ctx.close()
await ownerBrowser.close()
await web.close()
console.log(failures ? `\n${failures} check(s) failed` : '\nAll team end-to-end checks passed')
process.exit(failures ? 1 : 0)
