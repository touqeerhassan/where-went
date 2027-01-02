/**
 * Offline-first sync, as pure functions plus one network step.
 *
 * The idle engine keeps running entirely on the device. After every committed
 * change the background diffs the old and new state into outbox operations,
 * which are idempotent (ids are made on the device), so the outbox can be
 * flushed, retried and flushed again without duplicates. Pulls refresh the
 * local cache from the server without generating operations.
 */
import type { Account, Entry, MemberRole, Project, ProjectColor, State, Task } from '../types'
import { ApiError, type Api } from './api'

export interface SyncContext {
  userId: string
  workspaceId: string
}

const iso = (t: number) => new Date(t).toISOString()
const ms = (s: string) => new Date(s).getTime()

export type Op =
  | { t: 'project-insert'; id: string; row: Record<string, unknown> }
  | { t: 'project-patch'; id: string; row: Record<string, unknown> }
  | { t: 'task-insert'; id: string; row: Record<string, unknown> }
  | { t: 'task-patch'; id: string; row: Record<string, unknown> }
  | { t: 'entry'; id: string; row: Record<string, unknown> }
  | { t: 'entry-delete'; id: string; at: string }
  | { t: 'away'; id: string; row: Record<string, unknown> }
  | { t: 'active'; id: string; row: Record<string, unknown> | null }

/** Server writes happen in this order, so foreign keys always exist first. */
const ORDER: Op['t'][] = ['project-insert', 'project-patch', 'task-insert', 'task-patch', 'entry', 'entry-delete', 'away', 'active']

export function entryRow(e: Entry, ctx: SyncContext) {
  return {
    id: e.id,
    workspace_id: ctx.workspaceId,
    user_id: ctx.userId,
    project_id: e.projectId,
    task_id: e.taskId,
    started_at: iso(e.start),
    ended_at: iso(e.end),
    source: e.source,
    ended_by: e.endedBy,
    active_minutes: e.activeMinutes ?? null,
    deleted_at: null,
  }
}

const byId = <T extends { id: string }>(xs: T[]) => new Map(xs.map((x) => [x.id, x]))

/** What changed between two states, as server operations. */
export function diffOps(prev: State, next: State, ctx: SyncContext): Op[] {
  // Signing in, out or switching workspace is not a change to upload.
  if (!next.account || !prev.account || prev.account.workspaceId !== next.account.workspaceId) return []
  const ops: Op[] = []

  const pp = byId(prev.projects)
  for (const p of next.projects) {
    const old = pp.get(p.id)
    if (!old) {
      ops.push({ t: 'project-insert', id: p.id, row: { id: p.id, workspace_id: ctx.workspaceId, name: p.name, color: p.color, archived: p.archived, created_by: ctx.userId } })
    } else if (old !== p && (old.name !== p.name || old.color !== p.color || old.archived !== p.archived)) {
      ops.push({ t: 'project-patch', id: p.id, row: { name: p.name, color: p.color, archived: p.archived } })
    }
  }

  const pt = byId(prev.tasks)
  for (const t of next.tasks) {
    const old = pt.get(t.id)
    if (!old) {
      ops.push({ t: 'task-insert', id: t.id, row: { id: t.id, project_id: t.projectId, workspace_id: ctx.workspaceId, name: t.name, archived: t.archived, created_by: ctx.userId } })
    } else if (old !== t && (old.name !== t.name || old.archived !== t.archived)) {
      ops.push({ t: 'task-patch', id: t.id, row: { name: t.name, archived: t.archived } })
    }
  }

  const pe = byId(prev.entries)
  const ne = byId(next.entries)
  for (const e of next.entries) {
    const old = pe.get(e.id)
    if (!old || (old !== e && (old.start !== e.start || old.end !== e.end || old.projectId !== e.projectId || old.taskId !== e.taskId))) {
      ops.push({ t: 'entry', id: e.id, row: entryRow(e, ctx) })
    }
  }
  for (const e of prev.entries) if (!ne.has(e.id)) ops.push({ t: 'entry-delete', id: e.id, at: iso(Date.now()) })

  const pa = new Set(prev.away.map((a) => a.id))
  for (const a of next.away) {
    if (!pa.has(a.id)) ops.push({ t: 'away', id: a.id, row: { id: a.id, workspace_id: ctx.workspaceId, user_id: ctx.userId, started_at: iso(a.start), ended_at: iso(a.end) } })
  }

  const a0 = prev.active
  const a1 = next.active
  if (a0 !== a1 && (a0?.startedAt !== a1?.startedAt || a0?.projectId !== a1?.projectId || a0?.taskId !== a1?.taskId)) {
    ops.push({
      t: 'active',
      id: ctx.userId,
      row: a1 ? { user_id: ctx.userId, workspace_id: ctx.workspaceId, project_id: a1.projectId, task_id: a1.taskId, started_at: iso(a1.startedAt) } : null,
    })
  }
  return ops
}

/** Add ops to the outbox, keeping only the latest op per record. */
export function enqueue(outbox: Op[], ops: Op[]): Op[] {
  if (!ops.length) return outbox
  const key = (o: Op) => (o.t === 'entry' || o.t === 'entry-delete' ? `entry:${o.id}` : `${o.t}:${o.id}`)
  let out = [...outbox]
  for (const op of ops) {
    if (op.t === 'project-patch' || op.t === 'task-patch') {
      // A patch to a row not yet inserted just updates the pending insert.
      const insertKind = op.t === 'project-patch' ? 'project-insert' : 'task-insert'
      const i = out.findIndex((o) => o.t === insertKind && o.id === op.id)
      if (i >= 0) {
        const ins = out[i] as Extract<Op, { t: 'project-insert' | 'task-insert' }>
        out[i] = { ...ins, row: { ...ins.row, ...op.row } }
        continue
      }
    }
    const k = key(op)
    out = out.filter((o) => key(o) !== k)
    out.push(op)
  }
  return out
}

export interface FlushResult {
  outbox: Op[]
  /** Something was rejected by the server and dropped (permission, validation). */
  rejected: { op: Op; message: string }[]
  offline: boolean
  error: string | null
}

async function send(api: Api, kind: Op['t'], ops: Op[]) {
  switch (kind) {
    case 'project-insert':
      return api.upsertIgnore('projects', ops.map((o) => (o as { row: object }).row))
    case 'task-insert':
      return api.upsertIgnore('tasks', ops.map((o) => (o as { row: object }).row))
    case 'away':
      return api.upsertIgnore('away_periods', ops.map((o) => (o as { row: object }).row))
    case 'entry':
      return api.upsert('time_entries', ops.map((o) => (o as { row: object }).row))
    case 'project-patch':
      for (const o of ops) await api.patch('projects', `id=eq.${o.id}`, (o as { row: object }).row)
      return
    case 'task-patch':
      for (const o of ops) await api.patch('tasks', `id=eq.${o.id}`, (o as { row: object }).row)
      return
    case 'entry-delete':
      for (const o of ops) await api.patch('time_entries', `id=eq.${o.id}`, { deleted_at: (o as { at: string }).at })
      return
    case 'active':
      for (const o of ops) {
        const row = (o as { row: object | null }).row
        if (row) await api.upsert('active_timers', [row], 'user_id')
        else await api.remove('active_timers', `user_id=eq.${o.id}`)
      }
  }
}

/**
 * Push the outbox. Stops at the first retryable failure (offline, 5xx) and
 * keeps the rest for later; drops only ops the server rejects for good.
 */
export async function flush(api: Api, outbox: Op[]): Promise<FlushResult> {
  let remaining = [...outbox]
  const rejected: FlushResult['rejected'] = []
  for (const kind of ORDER) {
    const batch = remaining.filter((o) => o.t === kind)
    if (!batch.length) continue
    try {
      await send(api, kind, batch)
      remaining = remaining.filter((o) => !batch.includes(o))
    } catch (e) {
      if (!(e instanceof ApiError) || e.retryable || e.status === 401) {
        return { outbox: remaining, rejected, offline: e instanceof ApiError && e.status === 0, error: e instanceof ApiError && e.status !== 0 ? e.message : null }
      }
      // One bad row must not block the rest: retry one by one, drop the rejects.
      for (const op of batch) {
        try {
          await send(api, kind, [op])
        } catch (e2) {
          if (e2 instanceof ApiError && !e2.retryable && e2.status !== 401) rejected.push({ op, message: e2.message })
          else return { outbox: remaining, rejected, offline: e2 instanceof ApiError && e2.status === 0, error: null }
        }
        remaining = remaining.filter((o) => o !== op)
      }
    }
  }
  return { outbox: remaining, rejected, offline: false, error: rejected.length ? rejected[0].message : null }
}

/* ------------------------------------------------------------------ pull */

export interface Snapshot {
  workspaces: { id: string; name: string; role: MemberRole }[]
  projects: Project[]
  tasks: Task[]
  entries: Entry[]
  since: number
}

type Row = Record<string, unknown>

export async function pull(api: Api, ctx: SyncContext, since: number): Promise<Snapshot> {
  const [ms0, ps, ts, es] = await Promise.all([
    api.select<Row>('memberships', `select=role,workspace_id,workspaces(name)&user_id=eq.${ctx.userId}&status=eq.active`),
    api.select<Row>('projects', `select=id,name,color,archived,created_at&workspace_id=eq.${ctx.workspaceId}&order=created_at`),
    api.select<Row>('tasks', `select=id,project_id,name,archived&workspace_id=eq.${ctx.workspaceId}&order=created_at`),
    api.select<Row>(
      'time_entries',
      `select=id,project_id,task_id,started_at,ended_at,source,ended_by,active_minutes&user_id=eq.${ctx.userId}&workspace_id=eq.${ctx.workspaceId}&deleted_at=is.null&ended_at=gte.${iso(since)}&order=started_at&limit=5000`,
    ),
  ])
  return {
    since,
    workspaces: ms0.map((m) => ({ id: m.workspace_id as string, name: ((m.workspaces as Row | null)?.name as string) ?? 'Workspace', role: m.role as MemberRole })),
    projects: ps.map((p) => ({ id: p.id as string, name: p.name as string, color: p.color as ProjectColor, archived: p.archived as boolean, createdAt: ms(p.created_at as string) })),
    tasks: ts.map((t) => ({ id: t.id as string, projectId: t.project_id as string, name: t.name as string, archived: t.archived as boolean })),
    entries: es.map((e) => ({
      id: e.id as string,
      projectId: e.project_id as string,
      taskId: (e.task_id as string | null) ?? null,
      start: ms(e.started_at as string),
      end: ms(e.ended_at as string),
      source: e.source as Entry['source'],
      endedBy: e.ended_by as Entry['endedBy'],
      ...(e.active_minutes == null ? {} : { activeMinutes: e.active_minutes as number }),
    })),
  }
}

/**
 * Fold a server snapshot into local state. The server wins, except for local
 * changes still waiting in the outbox, which are kept as they are.
 */
export function mergePull(s: State, snap: Snapshot, outbox: Op[]): State {
  const pending = (t: Op['t'][]) => new Set(outbox.filter((o) => t.includes(o.t)).map((o) => o.id))
  const pendingProjects = pending(['project-insert'])
  const pendingTasks = pending(['task-insert'])
  const pendingEntries = pending(['entry'])
  const deleting = pending(['entry-delete'])

  const projects = [...snap.projects, ...s.projects.filter((p) => pendingProjects.has(p.id) && !snap.projects.some((x) => x.id === p.id))]
  const tasks = [...snap.tasks, ...s.tasks.filter((t) => pendingTasks.has(t.id) && !snap.tasks.some((x) => x.id === t.id))]

  const older = s.entries.filter((e) => e.end < snap.since && !deleting.has(e.id))
  const local = new Map(s.entries.filter((e) => pendingEntries.has(e.id)).map((e) => [e.id, e]))
  const fromServer = snap.entries.filter((e) => !deleting.has(e.id)).map((e) => local.get(e.id) ?? e)
  const unsent = [...local.values()].filter((e) => !snap.entries.some((x) => x.id === e.id) && e.end >= snap.since)
  const entries = [...older.filter((e) => !snap.entries.some((x) => x.id === e.id)), ...fromServer, ...unsent].sort((a, b) => a.start - b.start)

  let account: Account | null = s.account
  if (account) {
    const current = snap.workspaces.find((w) => w.id === account!.workspaceId)
    account = { ...account, workspaces: snap.workspaces, ...(current ? { workspaceName: current.name, role: current.role } : {}) }
  }

  // The running timer's project may have been archived or unassigned: keep the
  // timer (it is the user's time) but nothing else references stale ids.
  return { ...s, projects, tasks, entries, account }
}
