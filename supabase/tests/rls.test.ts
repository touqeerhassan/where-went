/**
 * Row-level security and RPC tests, run against the real migration in PGlite.
 * Every test signs in as owner, admin, member or outsider and tries the reads
 * and writes that role must and must not be able to do.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { createDb, type Db } from './harness'

let db: Db
let owner: string, admin: string, member: string, outsider: string
let ws: string, outsiderWs: string
let pAssigned: string, pOther: string

const id = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const entry = (o: Record<string, unknown>) => ({
  id: id(Math.floor(Math.random() * 1e9)),
  started_at: '2026-12-01T09:00:00Z',
  ended_at: '2026-12-01T10:00:00Z',
  source: 'timer',
  ended_by: 'stop',
  ...o,
})
async function insertEntry(uid: string, e: Record<string, unknown>) {
  const keys = Object.keys(e)
  return db.as(uid, `insert into time_entries (${keys.join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')}) returning *`, Object.values(e))
}
const denied = async (p: Promise<unknown>) => {
  await expect(p).rejects.toThrow()
}

beforeEach(async () => {
  db = await createDb()
  owner = await db.signup('Owner')
  admin = await db.signup('Admin')
  member = await db.signup('Member')
  outsider = await db.signup('Outsider')
  ws = (await db.sql<{ id: string }>('select id from workspaces where owner_id = $1', [owner]))[0].id
  outsiderWs = (await db.sql<{ id: string }>('select id from workspaces where owner_id = $1', [outsider]))[0].id
  // Owner invites admin and member through the real RPC flow.
  const [{ t: adminToken }] = await db.as<{ t: string }>(owner, `select create_invite($1, 'admin') as t`, [ws])
  await db.as(admin, 'select accept_invite($1)', [adminToken])
  const [{ t: memberToken }] = await db.as<{ t: string }>(owner, `select create_invite($1) as t`, [ws])
  await db.as(member, 'select accept_invite($1)', [memberToken])
  pAssigned = (await db.as<{ id: string }>(owner, `insert into projects (workspace_id, name, created_by) values ($1, 'Northwind', $2) returning id`, [ws, owner]))[0].id
  pOther = (await db.as<{ id: string }>(owner, `insert into projects (workspace_id, name, created_by) values ($1, 'Halden', $2) returning id`, [ws, owner]))[0].id
  await db.as(owner, 'insert into project_members (project_id, user_id, workspace_id) values ($1, $2, $3)', [pAssigned, member, ws])
})

describe('signup', () => {
  it('creates a profile, a personal workspace and an owner membership', async () => {
    const rows = await db.sql<{ role: string; name: string; full_name: string }>(
      `select m.role, w.name, p.full_name from memberships m join workspaces w on w.id = m.workspace_id join profiles p on p.id = m.user_id where m.user_id = $1`,
      [outsider],
    )
    expect(rows).toEqual([{ role: 'owner', name: "Outsider's workspace", full_name: 'Outsider' }])
  })
})

describe('workspace isolation', () => {
  it('an outsider sees nothing of another workspace', async () => {
    await insertEntry(owner, entry({ workspace_id: ws, user_id: owner, project_id: pAssigned }))
    expect(await db.as(outsider, 'select * from workspaces where id = $1', [ws])).toEqual([])
    expect(await db.as(outsider, 'select * from projects where workspace_id = $1', [ws])).toEqual([])
    expect(await db.as(outsider, 'select * from time_entries where workspace_id = $1', [ws])).toEqual([])
    expect(await db.as(outsider, 'select * from memberships where workspace_id = $1', [ws])).toEqual([])
    expect(await db.as(outsider, 'select * from profiles where id = $1', [member])).toEqual([])
  })

  it('an outsider cannot write into another workspace', async () => {
    await denied(insertEntry(outsider, entry({ workspace_id: ws, user_id: outsider, project_id: pAssigned })))
    await denied(db.as(outsider, `insert into projects (workspace_id, name, created_by) values ($1, 'x', $2)`, [ws, outsider]))
  })

  it('a project from another workspace cannot be used in mine', async () => {
    const [{ id: foreign }] = await db.as<{ id: string }>(outsider, `insert into projects (workspace_id, name, created_by) values ($1, 'Mine', $2) returning id`, [outsiderWs, outsider])
    await denied(insertEntry(owner, entry({ workspace_id: ws, user_id: owner, project_id: foreign })))
  })

  it('anon can read nothing', async () => {
    expect(await db.as(null, 'select count(*)::int as n from projects').catch(() => [{ n: 'denied' }])).toEqual([{ n: 'denied' }])
  })
})

describe('project assignment', () => {
  it('a member sees only assigned projects and their tasks', async () => {
    await db.as(owner, `insert into tasks (project_id, workspace_id, name, created_by) values ($1, $2, 'Secret task', $3)`, [pOther, ws, owner])
    const projects = await db.as<{ id: string }>(member, 'select id from projects')
    expect(projects.map((p) => p.id)).toEqual([pAssigned])
    expect(await db.as(member, 'select * from tasks where project_id = $1', [pOther])).toEqual([])
  })

  it('a member tracks only on assigned projects, and only as themselves', async () => {
    expect(await insertEntry(member, entry({ workspace_id: ws, user_id: member, project_id: pAssigned }))).toHaveLength(1)
    await denied(insertEntry(member, entry({ workspace_id: ws, user_id: member, project_id: pOther })))
    await denied(insertEntry(member, entry({ workspace_id: ws, user_id: owner, project_id: pAssigned })))
  })

  it('a member can add tasks only on assigned projects', async () => {
    expect(await db.as(member, `insert into tasks (project_id, workspace_id, name, created_by) values ($1, $2, 'QA pass', $3) returning id`, [pAssigned, ws, member])).toHaveLength(1)
    await denied(db.as(member, `insert into tasks (project_id, workspace_id, name, created_by) values ($1, $2, 'Nope', $3)`, [pOther, ws, member]))
  })

  it('a task must belong to the entry project', async () => {
    const [{ id: t }] = await db.as<{ id: string }>(owner, `insert into tasks (project_id, workspace_id, name, created_by) values ($1, $2, 'Other task', $3) returning id`, [pOther, ws, owner])
    await denied(insertEntry(member, entry({ workspace_id: ws, user_id: member, project_id: pAssigned, task_id: t })))
  })

  it('members cannot create projects or assign people', async () => {
    await denied(db.as(member, `insert into projects (workspace_id, name, created_by) values ($1, 'x', $2)`, [ws, member]))
    await denied(db.as(member, 'insert into project_members (project_id, user_id, workspace_id) values ($1, $2, $3)', [pOther, member, ws]))
  })

  it('an admin manages projects and assignments', async () => {
    expect(await db.as(admin, `insert into projects (workspace_id, name, created_by) values ($1, 'Ledgerly', $2) returning id`, [ws, admin])).toHaveLength(1)
    expect(await db.as(admin, 'insert into project_members (project_id, user_id, workspace_id) values ($1, $2, $3) returning *', [pOther, member, ws])).toHaveLength(1)
  })

  it('people outside the workspace cannot be assigned', async () => {
    await denied(db.as(owner, 'insert into project_members (project_id, user_id, workspace_id) values ($1, $2, $3)', [pAssigned, outsider, ws]))
  })
})

describe('reading time', () => {
  beforeEach(async () => {
    await insertEntry(member, entry({ workspace_id: ws, user_id: member, project_id: pAssigned }))
    await insertEntry(owner, entry({ workspace_id: ws, user_id: owner, project_id: pOther }))
  })

  it('members see only their own entries', async () => {
    const rows = await db.as<{ user_id: string }>(member, 'select user_id from time_entries')
    expect(rows.map((r) => r.user_id)).toEqual([member])
  })

  it('owner and admin see the whole workspace', async () => {
    expect(await db.as(owner, 'select id from time_entries')).toHaveLength(2)
    expect(await db.as(admin, 'select id from time_entries')).toHaveLength(2)
  })

  it('nobody edits someone else\u2019s entry, managers included', async () => {
    const res = await db.as(owner, `update time_entries set ended_at = ended_at + interval '1 hour' where user_id = $1 returning id`, [member])
    expect(res).toEqual([])
  })
})

describe('entry integrity', () => {
  it('the server sets edited=false on insert and flags later edits', async () => {
    const [e] = await insertEntry(member, entry({ workspace_id: ws, user_id: member, project_id: pAssigned, edited: true }))
    expect(e.edited).toBe(false)
    const [u] = await db.as<{ edited: boolean }>(member, `update time_entries set ended_at = '2026-12-01T10:30:00Z' where id = $1 returning edited`, [e.id])
    expect(u.edited).toBe(true)
    const [again] = await db.as<{ edited: boolean }>(member, `update time_entries set edited = false where id = $1 returning edited`, [e.id])
    expect(again.edited).toBe(true)
  })

  it('a retried identical upsert is not an edit and never duplicates', async () => {
    const e = entry({ workspace_id: ws, user_id: member, project_id: pAssigned })
    await insertEntry(member, e)
    const keys = Object.keys(e)
    const upsert = `insert into time_entries (${keys.join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')})
      on conflict (id) do update set ${keys.map((k) => `${k} = excluded.${k}`).join(', ')} returning edited`
    const [r] = await db.as<{ edited: boolean }>(member, upsert, Object.values(e))
    expect(r.edited).toBe(false)
    expect(await db.sql('select id from time_entries')).toHaveLength(1)
  })

  it('owner and workspace of an entry cannot be changed', async () => {
    const [e] = await insertEntry(member, entry({ workspace_id: ws, user_id: member, project_id: pAssigned }))
    const [u] = await db.as<{ user_id: string }>(member, 'update time_entries set user_id = $2 where id = $1 returning user_id', [e.id, owner])
    expect(u.user_id).toBe(member)
  })

  it('rejects entries over 24 hours or ending before they start', async () => {
    await denied(insertEntry(member, entry({ workspace_id: ws, user_id: member, project_id: pAssigned, ended_at: '2026-12-03T10:00:00Z' })))
    await denied(insertEntry(member, entry({ workspace_id: ws, user_id: member, project_id: pAssigned, ended_at: '2026-12-01T08:00:00Z' })))
  })

  it('people cannot change their email or their plan', async () => {
    await denied(db.as(member, `update profiles set email = 'ceo@example.com' where id = $1`, [member]))
    await denied(db.as(owner, `update workspaces set plan = 'enterprise' where id = $1`, [ws]))
    expect(await db.as(owner, `update workspaces set name = 'Brightwork Studio' where id = $1 returning name`, [ws])).toEqual([{ name: 'Brightwork Studio' }])
  })
})

describe('invites', () => {
  it('members cannot create invites; links never grant ownership', async () => {
    await denied(db.as(member, 'select create_invite($1)', [ws]))
    await denied(db.as(owner, `select create_invite($1, 'owner')`, [ws]))
  })

  it('anon can preview a valid link; a bad token reveals nothing', async () => {
    const [{ t }] = await db.as<{ t: string }>(owner, 'select create_invite($1) as t', [ws])
    const [p] = await db.as<{ workspace_name: string; inviter_name: string; valid: boolean }>(null, 'select * from invite_preview($1)', [t])
    expect(p).toMatchObject({ workspace_name: "Owner's workspace", inviter_name: 'Owner', valid: true })
    expect(await db.as(null, 'select * from invite_preview($1)', ['nope'])).toEqual([])
  })

  it('only the hash is stored', async () => {
    const [{ t }] = await db.as<{ t: string }>(owner, 'select create_invite($1) as t', [ws])
    expect(await db.sql('select 1 from invites where token_hash = $1', [t])).toEqual([])
    expect(t).toMatch(/^[0-9a-f]{64}$/)
  })

  it('accepting adds the membership and the preset projects', async () => {
    const newbie = await db.signup('Newbie')
    const [{ t }] = await db.as<{ t: string }>(owner, 'select create_invite($1, $2, 7, null, $3) as t', [ws, 'member', [pOther]])
    await db.as(newbie, 'select accept_invite($1)', [t])
    expect((await db.as<{ id: string }>(newbie, 'select id from projects')).map((p) => p.id)).toEqual([pOther])
  })

  it('expired, revoked and used-up links are refused', async () => {
    const a = await db.signup('A')
    const b = await db.signup('B')
    const [{ t: one }] = await db.as<{ t: string }>(owner, 'select create_invite($1, $2, 7, 1) as t', [ws, 'member'])
    await db.as(a, 'select accept_invite($1)', [one])
    await denied(db.as(b, 'select accept_invite($1)', [one]))

    const [{ t: revoked }] = await db.as<{ t: string }>(owner, 'select create_invite($1) as t', [ws])
    const [{ id: invId }] = await db.sql<{ id: string }>('select id from invites order by created_at desc limit 1')
    await db.as(owner, 'select revoke_invite($1)', [invId])
    await denied(db.as(b, 'select accept_invite($1)', [revoked]))

    const [{ t: old }] = await db.as<{ t: string }>(owner, 'select create_invite($1) as t', [ws])
    await db.sql(`update invites set expires_at = now() - interval '1 minute' where token_hash = hash_token($1)`, [old])
    await denied(db.as(b, 'select accept_invite($1)', [old]))
  })

  it('an existing member using a link keeps their role and burns no use', async () => {
    const [{ t }] = await db.as<{ t: string }>(owner, 'select create_invite($1, $2, 7, 1) as t', [ws, 'member'])
    await db.as(admin, 'select accept_invite($1)', [t])
    expect(await db.sql('select role from memberships where workspace_id = $1 and user_id = $2', [ws, admin])).toEqual([{ role: 'admin' }])
    expect(await db.sql('select uses from invites where token_hash = hash_token($1)', [t])).toEqual([{ uses: 0 }])
  })
})

describe('roles and removal', () => {
  it('removing a member cuts access immediately but keeps their history', async () => {
    await insertEntry(member, entry({ workspace_id: ws, user_id: member, project_id: pAssigned }))
    await db.as(owner, 'select remove_member($1, $2)', [ws, member])
    expect(await db.as(member, 'select * from projects')).toEqual([])
    await denied(insertEntry(member, entry({ workspace_id: ws, user_id: member, project_id: pAssigned })))
    expect(await db.as(owner, 'select id from time_entries where user_id = $1', [member])).toHaveLength(1)
  })

  it('the owner cannot be removed or demoted, and nobody becomes owner', async () => {
    await denied(db.as(admin, 'select remove_member($1, $2)', [ws, owner]))
    await denied(db.as(admin, `select set_member_role($1, $2, 'member')`, [ws, owner]))
    await denied(db.as(owner, `select set_member_role($1, $2, 'owner')`, [ws, member]))
    await denied(db.as(member, `select set_member_role($1, $2, 'admin')`, [ws, member]))
  })

  it('memberships cannot be written directly', async () => {
    await denied(db.as(member, `update memberships set role = 'admin' where user_id = $1`, [member]))
    await denied(db.as(outsider, `insert into memberships (workspace_id, user_id, role) values ($1, $2, 'owner')`, [ws, outsider]))
  })
})

describe('tracking now', () => {
  it('one active timer per person; managers see the team, members only themselves', async () => {
    await db.as(member, 'insert into active_timers (user_id, workspace_id, project_id, started_at) values ($1, $2, $3, now())', [member, ws, pAssigned])
    await denied(db.as(member, 'insert into active_timers (user_id, workspace_id, project_id, started_at) values ($1, $2, $3, now())', [member, ws, pAssigned]))
    await db.as(owner, 'insert into active_timers (user_id, workspace_id, project_id, started_at) values ($1, $2, $3, now())', [owner, ws, pOther])
    expect(await db.as(owner, 'select user_id from active_timers')).toHaveLength(2)
    expect((await db.as<{ user_id: string }>(member, 'select user_id from active_timers')).map((r) => r.user_id)).toEqual([member])
    await denied(db.as(member, 'insert into active_timers (user_id, workspace_id, project_id, started_at) values ($1, $2, $3, now())', [admin, ws, pAssigned]))
  })
})

describe('team totals', () => {
  it('owners get everyone, members only themselves, outsiders nothing; partial entries are clipped', async () => {
    await insertEntry(member, entry({ workspace_id: ws, user_id: member, project_id: pAssigned, started_at: '2026-12-01T09:00:00Z', ended_at: '2026-12-01T10:00:00Z' }))
    await insertEntry(owner, entry({ workspace_id: ws, user_id: owner, project_id: pOther, started_at: '2026-11-30T23:30:00Z', ended_at: '2026-12-01T00:30:00Z' }))
    const since = '2026-12-01T00:00:00Z'
    const all = await db.as<{ user_id: string; tracked_seconds: string }>(owner, 'select * from member_totals($1, $2) order by tracked_seconds', [ws, since])
    expect(all.map((r) => [r.user_id, Number(r.tracked_seconds)])).toEqual([
      [owner, 1800],
      [member, 3600],
    ])
    const mine = await db.as<{ user_id: string }>(member, 'select * from member_totals($1, $2)', [ws, since])
    expect(mine.map((r) => r.user_id)).toEqual([member])
    expect(await db.as(outsider, 'select * from member_totals($1, $2)', [ws, since])).toEqual([])
    const projects = await db.as<{ project_id: string; tracked_seconds: string }>(admin, 'select * from project_totals($1, $2) order by tracked_seconds', [ws, since])
    expect(projects.map((r) => [r.project_id, Number(r.tracked_seconds)])).toEqual([
      [pOther, 1800],
      [pAssigned, 3600],
    ])
    await expect(db.as(null, 'select * from member_totals($1, $2)', [ws, since])).rejects.toThrow(/permission denied/)
  })
})

describe('function privileges', () => {
  it('anon can only preview invites; admin RPCs and helpers are not callable', async () => {
    const [{ t }] = await db.as<{ t: string }>(owner, 'select create_invite($1) as t', [ws])
    expect(await db.as(null, 'select workspace_name from invite_preview($1)', [t])).toHaveLength(1)
    for (const q of ['select is_member($1)', 'select create_invite($1)', 'select remove_member($1, $1)']) {
      await expect(db.as(null, q, [ws])).rejects.toThrow(/permission denied/)
    }
    await expect(db.as(null, 'select create_extension_code()')).rejects.toThrow(/permission denied/)
    await expect(db.as(member, 'select handle_new_user()')).rejects.toThrow(/permission denied/)
  })
})

describe('extension sign-in codes', () => {
  it('a code is single-use, short-lived and only the service role can spend it', async () => {
    const [{ c }] = await db.as<{ c: string }>(member, 'select create_extension_code() as c')
    await denied(db.as(member, 'select consume_extension_code($1)', [c]))
    expect(await db.as(member, 'select * from extension_login_codes').catch(() => 'denied')).toBe('denied')
    expect(await db.as('service', 'select consume_extension_code($1) as email', [c])).toEqual([{ email: 'member@example.com' }])
    await denied(db.as('service', 'select consume_extension_code($1)', [c]))

    const [{ c: late }] = await db.as<{ c: string }>(member, 'select create_extension_code() as c')
    await db.sql(`update extension_login_codes set expires_at = now() - interval '1 second' where code_hash = hash_token($1)`, [late])
    await denied(db.as('service', 'select consume_extension_code($1)', [late]))
  })
})

describe('account deletion', () => {
  const left = async (uid: string) => {
    const tables = ['profiles', 'memberships', 'project_members', 'time_entries', 'away_periods', 'active_timers', 'extension_login_codes']
    const out: Record<string, number> = {}
    for (const t of tables) {
      const col = t === 'profiles' ? 'id' : 'user_id'
      out[t] = Number((await db.sql<{ n: string }>(`select count(*) as n from ${t} where ${col} = $1`, [uid]))[0].n)
    }
    out.users = Number((await db.sql<{ n: string }>('select count(*) as n from auth.users where id = $1', [uid]))[0].n)
    out.workspaces = Number((await db.sql<{ n: string }>('select count(*) as n from workspaces where owner_id = $1', [uid]))[0].n)
    return Object.values(out).reduce((a, b) => a + b, 0)
  }

  it('deletes a member everywhere and leaves the team intact', async () => {
    await insertEntry(member, entry({ workspace_id: ws, user_id: member, project_id: pAssigned }))
    await insertEntry(owner, entry({ workspace_id: ws, user_id: owner, project_id: pAssigned }))
    const [{ id: task }] = await db.as<{ id: string }>(member, `insert into tasks (project_id, workspace_id, name, created_by) values ($1, $2, 'Booking', $3) returning id`, [pAssigned, ws, member])
    await db.as(member, `insert into active_timers (user_id, workspace_id, project_id, started_at) values ($1, $2, $3, now())`, [member, ws, pAssigned])
    await db.as(member, 'select create_extension_code()')

    const [{ r }] = await db.sql<{ r: { workspaces_deleted: number; own_time_entries_deleted: number } }>(`select delete_account_by_email('MEMBER@example.com') as r`)
    expect(r.workspaces_deleted).toBe(1) // their own personal workspace
    expect(r.own_time_entries_deleted).toBe(1)
    expect(await left(member)).toBe(0)
    // The team keeps its workspace, the owner's time and the task, minus its creator.
    expect(await db.sql('select 1 from workspaces where id = $1', [ws])).toHaveLength(1)
    expect(await db.sql('select 1 from time_entries where user_id = $1', [owner])).toHaveLength(1)
    expect(await db.sql('select created_by from tasks where id = $1', [task])).toEqual([{ created_by: null }])
  })

  it('an admin\u2019s invite links are removed with them', async () => {
    await db.as(admin, `select create_invite($1) as t`, [ws])
    await db.sql(`select delete_account($1)`, [admin])
    expect(await left(admin)).toBe(0)
    expect(await db.sql('select 1 from invites where created_by = $1', [admin])).toHaveLength(0)
    expect(await db.sql('select 1 from invites where workspace_id = $1', [ws])).toHaveLength(2) // the owner's
  })

  it('refuses to delete an owner with teammates unless told to, then removes the team workspace', async () => {
    await insertEntry(member, entry({ workspace_id: ws, user_id: member, project_id: pAssigned }))
    await expect(db.sql(`select delete_account($1)`, [owner])).rejects.toThrow(/other member/)
    expect(await left(owner)).toBeGreaterThan(0) // nothing happened

    await db.sql(`select delete_account($1, delete_team_workspaces => true)`, [owner])
    expect(await left(owner)).toBe(0)
    expect(await db.sql('select 1 from workspaces where id = $1', [ws])).toHaveLength(0)
    expect(await db.sql('select 1 from time_entries where workspace_id = $1', [ws])).toHaveLength(0)
    // Teammates keep their accounts and their own workspaces.
    expect(await db.sql('select 1 from workspaces where owner_id = $1', [member])).toHaveLength(1)
    expect(await db.sql('select 1 from profiles where id = $1', [admin])).toHaveLength(1)
  })

  it('an owner whose workspace has only removed members is deleted without the flag', async () => {
    await db.as(owner, 'select remove_member($1, $2)', [ws, member])
    await db.as(owner, 'select remove_member($1, $2)', [ws, admin])
    await db.sql(`select delete_account($1)`, [owner])
    expect(await left(owner)).toBe(0)
  })

  it('a solo account goes completely, and an unknown one is an error', async () => {
    await db.sql(`select delete_account($1)`, [outsider])
    expect(await left(outsider)).toBe(0)
    await expect(db.sql(`select delete_account_by_email('nobody@example.com')`)).rejects.toThrow(/No account/)
  })

  it('only the service role can call it', async () => {
    await denied(db.as(member, 'select delete_account($1)', [member]))
    await denied(db.as(null, 'select delete_account_by_email($1)', ['member@example.com']))
    await denied(db.as(owner, 'select delete_account_by_email($1, true)', ['member@example.com']))
    await db.as('service', 'select delete_account($1)', [outsider])
    expect(await left(outsider)).toBe(0)
  })
})
