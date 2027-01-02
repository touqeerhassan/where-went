import { describe, expect, it, vi } from 'vitest'
import * as E from '../core/engine'
import type { State } from '../types'
import { ApiError, createApi, type Session } from './api'
import { diffOps, enqueue, flush, mergePull, type Op, type Snapshot } from './sync'

const ctx = { userId: 'u1', workspaceId: 'w1' }
const T0 = new Date('2026-12-28T09:00:00Z').getTime()
const MIN = 60_000

function signedIn(over: Partial<State> = {}): State {
  return {
    ...E.emptyState(),
    onboarded: true,
    projects: [{ id: 'p1', name: 'Northwind', color: 'pine', archived: false, createdAt: 0 }],
    account: { userId: 'u1', email: 'a@b.co', name: 'A', workspaceId: 'w1', workspaceName: 'Studio', role: 'member', workspaces: [], localEntries: 0 },
    ...over,
  }
}

describe('diffOps', () => {
  it('a start, then an idle stop, become an active-timer write, then an entry plus timer clear', () => {
    const s0 = signedIn()
    const s1 = E.start(s0, { projectId: 'p1', taskName: 'QA pass' }, T0).state
    const ops1 = diffOps(s0, s1, ctx)
    expect(ops1.map((o) => o.t)).toEqual(['task-insert', 'active'])
    expect(ops1[1]).toMatchObject({ row: { user_id: 'u1', workspace_id: 'w1', project_id: 'p1', started_at: new Date(T0).toISOString() } })

    const s2 = E.idle({ ...s1, lastSeen: T0 + 30 * MIN }, T0 + 30 * MIN).state
    const ops2 = diffOps(s1, s2, ctx)
    expect(ops2.map((o) => o.t)).toEqual(['entry', 'active'])
    expect(ops2[0]).toMatchObject({ row: { project_id: 'p1', ended_by: 'idle', started_at: new Date(T0).toISOString(), ended_at: new Date(T0 + 28 * MIN).toISOString(), active_minutes: 0 } })
    expect(ops2[1]).toMatchObject({ row: null })
  })

  it('activity: counted minutes travel with the entry; manual entries send none', () => {
    let s = E.start(signedIn(), { projectId: 'p1' }, T0).state
    for (let i = 1; i <= 5; i++) s = E.heartbeat(s, T0 + i * MIN, i !== 2).state
    const stopped = E.stop(s, T0 + 5 * MIN).state
    expect(diffOps(s, stopped, ctx).find((o) => o.t === 'entry')).toMatchObject({ row: { active_minutes: 4 } })
    const manual = E.addEntry(stopped, { projectId: 'p1', taskId: null, start: T0 + 60 * MIN, end: T0 + 120 * MIN }).state
    expect(diffOps(stopped, manual, ctx).find((o) => o.t === 'entry')).toMatchObject({ row: { source: 'manual', active_minutes: null } })
    // Heartbeats change only the local count, so they don't rewrite the server's running timer every minute.
    expect(diffOps(E.heartbeat(s, T0 + 6 * MIN, false).state, E.heartbeat(s, T0 + 6 * MIN, true).state, ctx)).toEqual([])
  })

  it('returning adds the away period; editing and deleting entries are captured', () => {
    let s = E.start(signedIn(), { projectId: 'p1' }, T0).state
    s = E.idle({ ...s, lastSeen: T0 + 20 * MIN }, T0 + 20 * MIN).state
    const back = E.active(s, T0 + 40 * MIN).state
    expect(diffOps(s, back, ctx).map((o) => o.t)).toEqual(['away'])
    const id = back.entries[0].id
    const edited = E.updateEntry(back, id, { end: back.entries[0].end + MIN })
    expect(diffOps(back, edited, ctx)).toMatchObject([{ t: 'entry', id }])
    const gone = E.deleteEntry(edited, id).state
    expect(diffOps(edited, gone, ctx)).toMatchObject([{ t: 'entry-delete', id }])
  })

  it('the 6-month local cleanup never deletes server history', () => {
    const old = T0 - 200 * 24 * 60 * MIN
    const s = signedIn({ entries: [{ id: 'old', projectId: 'p1', taskId: null, start: old, end: old + MIN, source: 'timer', endedBy: 'stop' }] })
    const after = E.startup(s, T0).state
    expect(after.entries).toHaveLength(1)
    expect(diffOps(s, after, ctx).filter((o) => o.t === 'entry-delete')).toEqual([])
  })

  it('a heartbeat (lastSeen only) makes no ops', () => {
    const s = E.start(signedIn(), { projectId: 'p1' }, T0).state
    expect(diffOps(s, E.heartbeat(s, T0 + MIN).state, ctx)).toEqual([])
  })

  it('signing in, out or switching workspace is never uploaded', () => {
    const local = { ...signedIn(), account: null }
    expect(diffOps(local, signedIn(), ctx)).toEqual([])
    expect(diffOps(signedIn(), { ...signedIn(), account: { ...signedIn().account!, workspaceId: 'w2' } }, ctx)).toEqual([])
  })
})

describe('enqueue', () => {
  it('keeps only the latest op per record and folds patches into pending inserts', () => {
    const a: Op = { t: 'entry', id: 'e1', row: { v: 1 } }
    const b: Op = { t: 'entry', id: 'e1', row: { v: 2 } }
    const del: Op = { t: 'entry-delete', id: 'e1', at: 'x' }
    expect(enqueue([a], [b])).toEqual([b])
    expect(enqueue([a, b], [del])).toEqual([del])
    const ins: Op = { t: 'task-insert', id: 't1', row: { id: 't1', name: 'Old', archived: false } }
    const patch: Op = { t: 'task-patch', id: 't1', row: { name: 'New' } }
    expect(enqueue([ins], [patch])).toEqual([{ ...ins, row: { id: 't1', name: 'New', archived: false } }])
  })
})

function fakeApi(fail: (table: string, rows: unknown[]) => ApiError | null = () => null) {
  const calls: { table: string; rows: unknown[] }[] = []
  const hit = async (table: string, rows: unknown[]) => {
    const err = fail(table, rows)
    if (err) throw err
    calls.push({ table, rows })
  }
  return {
    calls,
    api: {
      upsert: (t: string, r: unknown[]) => hit(t, r),
      upsertIgnore: (t: string, r: unknown[]) => hit(t, r),
      patch: (t: string, _f: string, v: unknown) => hit(t, [v]),
      remove: (t: string) => hit(t, []),
    } as unknown as Parameters<typeof flush>[0],
  }
}

describe('flush', () => {
  const ops: Op[] = [
    { t: 'entry', id: 'e1', row: { id: 'e1' } },
    { t: 'task-insert', id: 't1', row: { id: 't1' } },
    { t: 'entry', id: 'e2', row: { id: 'e2' } },
  ]

  it('sends tasks before entries, and entries in one batch', async () => {
    const { api, calls } = fakeApi()
    const r = await flush(api, ops)
    expect(r.outbox).toEqual([])
    expect(calls.map((c) => [c.table, c.rows.length])).toEqual([
      ['tasks', 1],
      ['time_entries', 2],
    ])
  })

  it('offline keeps everything not yet sent, in order', async () => {
    const { api } = fakeApi((t) => (t === 'time_entries' ? new ApiError('Offline', 0, true) : null))
    const r = await flush(api, ops)
    expect(r.offline).toBe(true)
    expect(r.outbox.map((o) => o.id)).toEqual(['e1', 'e2'])
  })

  it('a row the server rejects is dropped and reported; the rest still go', async () => {
    const { api, calls } = fakeApi((t, rows) => (t === 'time_entries' && (rows as { id: string }[]).some((x) => x.id === 'e1') ? new ApiError('new row violates row-level security policy', 403, false) : null))
    const r = await flush(api, ops)
    expect(r.outbox).toEqual([])
    expect(r.rejected.map((x) => x.op.id)).toEqual(['e1'])
    expect(calls.some((c) => c.table === 'time_entries' && (c.rows as { id: string }[])[0].id === 'e2')).toBe(true)
  })
})

describe('mergePull', () => {
  const snap: Snapshot = {
    since: T0 - 14 * 24 * 60 * MIN,
    workspaces: [{ id: 'w1', name: 'Brightwork Studio', role: 'member' }],
    projects: [{ id: 'p1', name: 'Northwind (renamed)', color: 'pine', archived: false, createdAt: 0 }],
    tasks: [],
    entries: [{ id: 'server-e', projectId: 'p1', taskId: null, start: T0, end: T0 + 10 * MIN, source: 'timer', endedBy: 'stop' }],
  }

  it('server wins, except for local changes still in the outbox', () => {
    const local = signedIn({
      tasks: [{ id: 't-local', projectId: 'p1', name: 'Typed offline', archived: false }],
      entries: [
        { id: 'unsent', projectId: 'p1', taskId: 't-local', start: T0 + 20 * MIN, end: T0 + 30 * MIN, source: 'timer', endedBy: 'stop' },
        { id: 'stale', projectId: 'p1', taskId: null, start: T0 + 40 * MIN, end: T0 + 50 * MIN, source: 'timer', endedBy: 'stop' },
      ],
    })
    const outbox: Op[] = [
      { t: 'task-insert', id: 't-local', row: {} },
      { t: 'entry', id: 'unsent', row: {} },
    ]
    const m = mergePull(local, snap, outbox)
    expect(m.projects[0].name).toBe('Northwind (renamed)')
    expect(m.tasks.map((t) => t.id)).toEqual(['t-local'])
    expect(m.entries.map((e) => e.id)).toEqual(['server-e', 'unsent']) // 'stale' was deleted elsewhere
    expect(m.account?.workspaceName).toBe('Brightwork Studio')
  })

  it('a pending delete is not resurrected by the pull', () => {
    const m = mergePull(signedIn(), snap, [{ t: 'entry-delete', id: 'server-e', at: 'x' }])
    expect(m.entries).toEqual([])
  })
})

describe('api', () => {
  function session(expiresInSec: number): Session {
    return { access_token: 'old', refresh_token: 'r1', expires_at: Math.floor(Date.now() / 1000) + expiresInSec, user: { id: 'u1', email: 'a@b.co' } }
  }

  it('refreshes an expiring token once, even for parallel calls', async () => {
    let stored: Session | null = session(10)
    const fetch = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/auth/v1/token')) return new Response(JSON.stringify({ access_token: 'new', refresh_token: 'r2', expires_in: 3600, user: { id: 'u1', email: 'a@b.co' } }))
      expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer new')
      return new Response('[]')
    })
    const api = createApi({ supabaseUrl: 'https://x.supabase.co', anonKey: 'anon', loadSession: async () => stored, saveSession: async (s) => void (stored = s), fetch: fetch as unknown as typeof globalThis.fetch })
    await Promise.all([api.select('projects', 'select=id'), api.select('tasks', 'select=id')])
    expect(fetch.mock.calls.filter(([u]) => String(u).includes('/auth/v1/token'))).toHaveLength(1)
    expect(stored?.refresh_token).toBe('r2')
  })

  it('a rejected refresh token signs out locally', async () => {
    let stored: Session | null = session(10)
    const fetch = async () => new Response(JSON.stringify({ error_description: 'Invalid Refresh Token' }), { status: 400 })
    const api = createApi({ supabaseUrl: 'https://x.supabase.co', anonKey: 'anon', loadSession: async () => stored, saveSession: async (s) => void (stored = s), fetch: fetch as unknown as typeof globalThis.fetch })
    await expect(api.select('projects', 'select=id')).rejects.toThrow('Invalid Refresh Token')
    expect(stored).toBeNull()
  })

  it('network failure is retryable and does not sign out', async () => {
    let stored: Session | null = session(3600)
    const fetch = async () => {
      throw new TypeError('Failed to fetch')
    }
    const api = createApi({ supabaseUrl: 'https://x.supabase.co', anonKey: 'anon', loadSession: async () => stored, saveSession: async (s) => void (stored = s), fetch: fetch as unknown as typeof globalThis.fetch })
    await expect(api.select('projects', 'select=id')).rejects.toMatchObject({ retryable: true, status: 0 })
    expect(stored).not.toBeNull()
  })
})
