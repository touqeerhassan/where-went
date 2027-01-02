/**
 * Report functions, run against the real migrations in PGlite.
 * The central check: for every combination of date range, projects, people
 * and tasks, report_entries() returns exactly the time an independent
 * brute-force calculation over the raw entries gives.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { createDb, type Db } from './harness'

let db: Db
let owner: string, admin: string, member: string, outsider: string, ws: string
let projects: string[], tasks: string[]
interface Raw {
  id: string
  user: string
  project: string
  task: string | null
  start: number
  end: number
  deleted: boolean
  source: 'timer' | 'manual'
  endedBy: string
  active: number | null
}
const raws: Raw[] = []
const H = 3600_000
const T0 = Date.parse('2026-12-07T00:00:00Z') // a Monday
const iso = (t: number) => new Date(t).toISOString()

// Small deterministic PRNG, so a failure is reproducible.
let seed = 42
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)]

beforeAll(async () => {
  db = await createDb()
  owner = await db.signup('Owner')
  admin = await db.signup('Admin')
  member = await db.signup('Member')
  outsider = await db.signup('Outsider')
  ws = (await db.sql<{ id: string }>('select id from workspaces where owner_id = $1', [owner]))[0].id
  for (const [u, role] of [[admin, 'admin'], [member, 'member']] as const) {
    const [{ t }] = await db.as<{ t: string }>(owner, `select create_invite($1, $2) as t`, [ws, role])
    await db.as(u, 'select accept_invite($1)', [t])
  }
  projects = []
  for (const name of ['Northwind', 'Halden', 'Ledgerly']) {
    projects.push((await db.sql<{ id: string }>(`insert into projects (workspace_id, name, created_by) values ($1, $2, $3) returning id`, [ws, name, owner]))[0].id)
  }
  await db.sql('insert into project_members (project_id, user_id, workspace_id) values ($1, $2, $3)', [projects[0], member, ws])
  tasks = []
  for (const [i, name] of ['Booking', 'API', 'Checkout', 'QA'].entries()) {
    tasks.push((await db.sql<{ id: string }>(`insert into tasks (project_id, workspace_id, name) values ($1, $2, $3) returning id`, [projects[i % 3], ws, name]))[0].id)
  }
  const taskProject = (t: string) => projects[tasks.indexOf(t) % 3]
  // 150 entries over 12 days, some crossing midnight and the range edges, some deleted.
  for (let i = 0; i < 150; i++) {
    const user = pick([owner, admin, member])
    const task = rnd() < 0.25 ? null : pick(tasks)
    const project = task ? taskProject(task) : pick(projects)
    const start = T0 - 2 * 24 * H + Math.floor(rnd() * 12 * 24) * H / 1 + Math.floor(rnd() * 59) * 60_000
    const end = start + Math.floor(rnd() * 5 * H + 30_000)
    const source = rnd() < 0.15 ? 'manual' : 'timer'
    const r: Raw = { id: crypto.randomUUID(), user, project, task, start, end, deleted: rnd() < 0.08, source, endedBy: source === 'manual' ? 'manual' : pick(['stop', 'idle', 'switch', 'pause']), active: source === 'manual' ? null : Math.floor(((end - start) / 60_000) * (0.7 + rnd() * 0.3)) }
    raws.push(r)
    await db.sql(
      `insert into time_entries (id, workspace_id, user_id, project_id, task_id, started_at, ended_at, source, ended_by, active_minutes, deleted_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [r.id, ws, user, project, task, iso(start), iso(end), source, r.endedBy, r.active, r.deleted ? iso(end) : null],
    )
  }
})

/** The independent calculation: filter raw entries and clip them in JS. */
function expected(from: number, to: number, p: string[] | null, u: string[] | null, t: string[] | null, viewer: string | null) {
  let seconds = 0
  let n = 0
  for (const r of raws) {
    if (r.deleted || r.start >= to || r.end <= from) continue
    if (p && !p.includes(r.project)) continue
    if (u && !u.includes(r.user)) continue
    if (t && (!r.task || !t.includes(r.task))) continue
    if (viewer && r.user !== viewer) continue
    seconds += (Math.min(r.end, to) - Math.max(r.start, from)) / 1000
    n++
  }
  return { seconds: Math.round(seconds), n }
}

const call = async (as: string, from: number, to: number, p: string[] | null, u: string[] | null, t: string[] | null) =>
  db.as<{ seconds: number; running: boolean; activity: number | null; started_at: string; ended_at: string }>(
    as,
    'select * from report_entries($1, $2, $3, $4, $5, $6)',
    [ws, iso(from), iso(to), p, u, t],
  )

describe('report_entries', () => {
  it('matches the raw entries for every filter combination', async () => {
    const ranges: [number, number][] = [
      [T0, T0 + 24 * H], // one day
      [T0, T0 + 7 * 24 * H], // a week
      [T0 - 3 * 24 * H, T0 + 30 * 24 * H], // wider than the data
      [T0 + 3 * H + 17 * 60_000, T0 + 2 * 24 * H + 5 * 60_000], // odd edges
    ]
    const ps = [null, [projects[0]], [projects[1], projects[2]], []]
    const us = [null, [member], [owner, admin]]
    const ts = [null, [tasks[0]], [tasks[1], tasks[3]]]
    let checked = 0
    for (const [from, to] of ranges)
      for (const p of ps)
        for (const u of us)
          for (const t of ts) {
            const rows = (await call(owner, from, to, p, u, t)).filter((r) => !r.running)
            const want = expected(from, to, p, u, t, null)
            expect({ n: rows.length, seconds: Math.round(rows.reduce((a, r) => a + r.seconds, 0)) }, JSON.stringify({ from, to, p, u, t })).toEqual(want)
            for (const r of rows) {
              expect(Date.parse(r.started_at)).toBeGreaterThanOrEqual(from)
              expect(Date.parse(r.ended_at)).toBeLessThanOrEqual(to)
            }
            checked++
          }
    expect(checked).toBe(4 * 4 * 3 * 3)
  })

  it('a member only ever gets their own time, whatever they ask for', async () => {
    const from = T0 - 3 * 24 * H
    const to = T0 + 30 * 24 * H
    for (const u of [null, [owner], [member, admin]]) {
      const rows = await call(member, from, to, null, u, null)
      const want = expected(from, to, null, u, null, member)
      expect({ n: rows.length, seconds: Math.round(rows.reduce((a, r) => a + r.seconds, 0)) }).toEqual(want)
    }
  })

  it('outsiders get nothing and anonymous callers are refused', async () => {
    expect(await call(outsider, T0 - 30 * 24 * H, T0 + 30 * 24 * H, null, null, null)).toHaveLength(0)
    await expect(db.as(null, 'select * from report_entries($1, now() - interval \'1 year\', now())', [ws])).rejects.toThrow()
  })

  it('activity is the share of measured minutes with input; unmeasured entries have none', async () => {
    const rows = await db.as<{ id: string; activity: number | null; source: string }>(owner, 'select * from report_entries($1, $2, $3)', [ws, iso(T0 - 30 * 24 * H), iso(T0 + 30 * 24 * H)])
    for (const r of rows) {
      const raw = raws.find((x) => x.id === r.id)!
      const mins = Math.floor((raw.end - raw.start) / 60_000)
      if (raw.source === 'manual' || mins < 1) expect(r.activity).toBeNull()
      else expect(r.activity).toBeCloseTo(Math.min(1, raw.active! / mins), 6)
    }
  })

  it('a running timer counts up to now', async () => {
    const start = new Date(Date.now() - 90 * 60_000).toISOString()
    await db.as(member, `insert into active_timers (user_id, workspace_id, project_id, started_at) values ($1, $2, $3, $4)`, [member, ws, projects[0], start])
    const rows = await db.as<{ running: boolean; seconds: number; user_id: string }>(member, 'select * from report_entries($1, now() - interval \'1 day\', now() + interval \'1 day\')', [ws])
    const live = rows.filter((r) => r.running)
    expect(live).toHaveLength(1)
    expect(live[0].user_id).toBe(member)
    expect(live[0].seconds).toBeGreaterThan(89 * 60)
    expect(live[0].seconds).toBeLessThan(92 * 60)
    await db.sql('delete from active_timers where user_id = $1', [member])
  })
})

describe('activity values', () => {
  it('are clamped to the entry length, fixed after insert, and dropped on manual entries', async () => {
    const id = crypto.randomUUID()
    const s = T0 + 40 * 24 * H
    await db.as(member, `insert into time_entries (id, workspace_id, user_id, project_id, started_at, ended_at, source, ended_by, active_minutes) values ($1,$2,$3,$4,$5,$6,'timer','stop',999)`, [id, ws, member, projects[0], iso(s), iso(s + 10 * 60_000)])
    expect((await db.sql<{ a: number }>('select active_minutes as a from time_entries where id = $1', [id]))[0].a).toBe(10)
    await db.as(member, 'update time_entries set active_minutes = 3, ended_at = $2 where id = $1', [id, iso(s + 5 * 60_000)])
    expect((await db.sql<{ a: number }>('select active_minutes as a from time_entries where id = $1', [id]))[0].a).toBe(5) // kept, then clamped to 5 min
    const m = crypto.randomUUID()
    await db.as(member, `insert into time_entries (id, workspace_id, user_id, project_id, started_at, ended_at, source, ended_by, active_minutes) values ($1,$2,$3,$4,$5,$6,'manual','manual',7)`, [m, ws, member, projects[0], iso(s), iso(s + 10 * 60_000)])
    expect((await db.sql<{ a: number | null }>('select active_minutes as a from time_entries where id = $1', [m]))[0].a).toBeNull()
    await db.sql('delete from time_entries where id = any($1)', [[id, m]])
  })
})

describe('report_away', () => {
  it('attributes away time to the entry that stopped for idle, and filters by it', async () => {
    const s = T0 + 50 * 24 * H
    const e = crypto.randomUUID()
    await db.sql(`insert into time_entries (id, workspace_id, user_id, project_id, task_id, started_at, ended_at, source, ended_by) values ($1,$2,$3,$4,$5,$6,$7,'timer','idle')`, [e, ws, member, projects[0], tasks[0], iso(s), iso(s + H)])
    const a1 = crypto.randomUUID()
    const a2 = crypto.randomUUID()
    await db.sql(`insert into away_periods (id, workspace_id, user_id, started_at, ended_at) values ($1,$2,$3,$4,$5), ($6,$2,$3,$7,$8)`, [a1, ws, member, iso(s + H), iso(s + H + 20 * 60_000), a2, iso(s + 5 * H), iso(s + 5 * H + 10 * 60_000)])
    const range = [ws, iso(s - H), iso(s + 24 * H)]
    const all = await db.as<{ id: string; project_id: string | null; seconds: number }>(owner, 'select * from report_away($1, $2, $3)', range)
    expect(all.map((r) => [r.id, r.project_id, r.seconds])).toEqual([[a1, projects[0], 1200], [a2, null, 600]])
    const byProject = await db.as<{ id: string }>(owner, 'select * from report_away($1, $2, $3, $4)', [...range, [projects[0]]])
    expect(byProject.map((r) => r.id)).toEqual([a1])
    expect(await db.as(owner, 'select * from report_away($1, $2, $3, $4)', [...range, [projects[1]]])).toHaveLength(0)
    expect(await db.as(owner, 'select * from report_away($1, $2, $3, null, null, $4)', [...range, [tasks[0]]])).toHaveLength(1)
    // Clipped to the range.
    const clipped = await db.as<{ seconds: number }>(owner, 'select * from report_away($1, $2, $3)', [ws, iso(s + H + 5 * 60_000), iso(s + 2 * H)])
    expect(clipped.map((r) => r.seconds)).toEqual([900])
    // Members see only their own; outsiders nothing.
    expect(await db.as(admin, 'select * from report_away($1, $2, $3, null, $4)', [...range, [admin]])).toHaveLength(0)
    expect(await db.as(member, 'select * from report_away($1, $2, $3)', range)).toHaveLength(2)
    expect(await db.as(outsider, 'select * from report_away($1, $2, $3)', range)).toHaveLength(0)
  })
})
