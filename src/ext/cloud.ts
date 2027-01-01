/**
 * Cloud mode in the service worker: session, outbox, flush, pull, sign-in via
 * a code from the web app, uploading local history, and sign-out.
 *
 * Nothing here runs unless the build has cloud config AND the user signed in.
 * Like the rest of the worker it keeps no state in memory between events: the
 * session, the outbox and the pre-sign-in local data live in chrome.storage.
 */
import type { Controller } from '../core/controller'
import * as E from '../core/engine'
import type { Account, Entry, MemberRole, Project, State, Task } from '../types'
import { ApiError, createApi, type Session } from '../cloud/api'
import type { CloudConfig } from '../cloud/config'
import { diffOps, enqueue, entryRow, flush, mergePull, pull, type Op } from '../cloud/sync'
import { PROJECT_COLORS } from '../types'

type Queued = Op & { n: number }

const K = { session: 'cloudSession', outbox: 'outbox', backup: 'localBackup', lastPull: 'cloudLastPull' } as const
const PULL_WINDOW_MS = 14 * 24 * 60 * 60 * 1000
const PULL_EVERY_MS = 5 * 60 * 1000

export interface LocalBackup {
  projects: Project[]
  tasks: Task[]
  entries: Entry[]
  away: State['away']
  uploaded: boolean
}

export interface CloudArea {
  get(keys: string[]): Promise<Record<string, unknown>>
  set(items: Record<string, unknown>): Promise<void>
  remove(keys: string[]): Promise<void>
}

export function createCloud(config: CloudConfig, area: CloudArea, getController: () => Controller, now: () => number = Date.now) {
  const loadSession = async () => ((await area.get([K.session]))[K.session] as Session | undefined) ?? null
  const api = createApi({
    supabaseUrl: config.supabaseUrl,
    anonKey: config.anonKey,
    loadSession,
    saveSession: async (s) => (s ? area.set({ [K.session]: s }) : area.remove([K.session])),
    now,
  })
  const loadOutbox = async () => ((await area.get([K.outbox]))[K.outbox] as Queued[] | undefined) ?? []
  let seq = now()
  let flushing: Promise<void> | null = null

  async function setSync(patch: Partial<State['sync']>) {
    await getController().mutate((s) => ({ ...s, sync: { ...s.sync, ...patch } }))
  }

  /** Called inside the controller's commit: queue what changed. Never touches the network. */
  async function afterCommit(prev: State, next: State) {
    const acct = next.account
    if (!acct) return
    const ops = diffOps(prev, next, { userId: acct.userId, workspaceId: acct.workspaceId }).map((o) => ({ ...o, n: ++seq }))
    if (!ops.length) return
    const outbox = enqueue(await loadOutbox(), ops) as Queued[]
    await area.set({ [K.outbox]: outbox, sync: { ...next.sync, pending: outbox.length } })
    void flushSoon()
  }

  function flushSoon(): Promise<void> {
    flushing ??= (async () => {
      try {
        await flushNow()
      } finally {
        flushing = null
      }
    })()
    return flushing
  }

  async function flushNow() {
    if (!(await loadSession())) return
    const outbox = await loadOutbox()
    if (!outbox.length) return
    const r = await flush(api, outbox)
    const sent = new Set(outbox.filter((o) => !r.outbox.includes(o)).map((o) => o.n))
    // Ops queued while we were sending stay; only the ones that went are removed.
    const remaining = (await loadOutbox()).filter((o) => !sent.has(o.n))
    await area.set({ [K.outbox]: remaining })
    await setSync({
      pending: remaining.length,
      offline: r.offline,
      error: r.rejected.length ? `Couldn't save ${r.rejected.length} change${r.rejected.length > 1 ? 's' : ''}: ${r.rejected[0].message}` : r.error,
      ...(r.offline || r.error ? {} : { lastSyncedAt: now() }),
    })
  }

  async function pullNow() {
    const session = await loadSession()
    const state = await currentState()
    if (!session || !state.account) return
    try {
      const snap = await pull(api, { userId: state.account.userId, workspaceId: state.account.workspaceId }, now() - PULL_WINDOW_MS)
      if (!snap.workspaces.some((w) => w.id === state.account!.workspaceId)) {
        // Removed from this workspace: fall back to another one (everyone keeps their own).
        const fallback = snap.workspaces[0]
        if (!fallback) return signOut()
        await getController().mutate((s) => (s.account ? { ...s, account: { ...s.account, workspaceId: fallback.id, workspaceName: fallback.name, role: fallback.role, workspaces: snap.workspaces }, projects: [], tasks: [], entries: [], active: null, paused: null } : s))
        return pullNow()
      }
      const outbox = await loadOutbox()
      await getController().mutate((s) => mergePull(s, snap, outbox))
      await area.set({ [K.lastPull]: now() })
      await setSync({ offline: false, lastSyncedAt: now(), error: null })
    } catch (e) {
      if (e instanceof ApiError && e.status === 401 && !(await loadSession())) return signedOutByServer()
      await setSync({ offline: e instanceof ApiError && e.status === 0 })
    }
  }

  async function currentState(): Promise<State> {
    let out: State | null = null
    await getController().mutate((s) => (out = s))
    return out!
  }

  /** The web app sent a single-use code: get our own session and enter cloud mode. */
  async function signInWithCode(code: string) {
    const session = await api.exchangeCode(code)
    const rows = await api.select<{ role: MemberRole; joined_at: string; workspace_id: string; workspaces: { name: string } | null }>(
      'memberships',
      `select=role,joined_at,workspace_id,workspaces(name)&user_id=eq.${session.user.id}&status=eq.active&order=joined_at.desc`,
    )
    const profile = (await api.select<{ full_name: string | null }>('profiles', `select=full_name&id=eq.${session.user.id}`))[0]
    if (!rows.length) throw new Error('This account has no workspace yet')
    // The most recently joined workspace: right after accepting an invite, that's the team.
    const ws = rows[0]
    const account: Account = {
      userId: session.user.id,
      email: session.user.email,
      name: profile?.full_name ?? null,
      workspaceId: ws.workspace_id,
      workspaceName: ws.workspaces?.name ?? 'Workspace',
      role: ws.role,
      workspaces: rows.map((r) => ({ id: r.workspace_id, name: r.workspaces?.name ?? 'Workspace', role: r.role })),
      localEntries: 0,
    }
    // A timer running locally is closed into the local history first, then the
    // local data is kept exactly as it is, for "upload" and for sign-out.
    await getController().mutate((s, t) => (s.active ? E.stop(s, t).state : s))
    await snapshotLocal()
    const backup = (await area.get([K.backup]))[K.backup] as LocalBackup
    await getController().mutate((s) => {
      return {
        ...s,
        account: { ...account, localEntries: backup.uploaded ? 0 : backup.entries.length },
        projects: [],
        tasks: [],
        entries: [],
        away: [],
        active: null,
        paused: null,
        pendingResume: null,
        autoResumed: null,
        sync: { pending: 0, lastSyncedAt: null, error: null, offline: false },
        onboarded: true,
      }
    })
    await area.set({ [K.outbox]: [] })
    await pullNow()
  }

  /** Upload (or keep) the local history from before sign-in. */
  async function decideLocal(choice: 'upload' | 'keep') {
    const backup = (await area.get([K.backup]))[K.backup] as LocalBackup | undefined
    if (choice === 'keep' || !backup) {
      await getController().mutate((s) => (s.account ? { ...s, account: { ...s.account, localEntries: 0 } } : s))
      return { uploaded: 0, skipped: 0 }
    }
    let uploaded = 0
    let skipped = 0
    const ops: Queued[] = []
    await getController().mutate((s) => {
      const acct = s.account
      if (!acct) return s
      const ctx = { userId: acct.userId, workspaceId: acct.workspaceId }
      const manager = acct.role !== 'member'
      const projects = [...s.projects]
      const tasks = [...s.tasks]
      const projectFor = new Map<string, string | null>()
      const findProject = (local: Project) => {
        if (projectFor.has(local.id)) return projectFor.get(local.id)!
        let p = projects.find((x) => !x.archived && x.name.trim().toLowerCase() === local.name.trim().toLowerCase())
        if (!p && manager) {
          p = { id: crypto.randomUUID(), name: local.name, color: PROJECT_COLORS.includes(local.color) ? local.color : 'pine', archived: false, createdAt: now() }
          projects.push(p)
          ops.push({ t: 'project-insert', id: p.id, row: { id: p.id, workspace_id: ctx.workspaceId, name: p.name, color: p.color, archived: false, created_by: ctx.userId }, n: ++seq })
        }
        projectFor.set(local.id, p?.id ?? null)
        return p?.id ?? null
      }
      const taskFor = (localTaskId: string | null, projectId: string) => {
        const lt = backup.tasks.find((t) => t.id === localTaskId)
        if (!lt) return null
        let t = tasks.find((x) => x.projectId === projectId && x.name.toLowerCase() === lt.name.toLowerCase())
        if (!t) {
          t = { id: crypto.randomUUID(), projectId, name: lt.name, archived: false }
          tasks.push(t)
          ops.push({ t: 'task-insert', id: t.id, row: { id: t.id, project_id: projectId, workspace_id: ctx.workspaceId, name: t.name, archived: false, created_by: ctx.userId }, n: ++seq })
        }
        return t.id
      }
      const entries = [...s.entries]
      for (const e of backup.entries) {
        const lp = backup.projects.find((p) => p.id === e.projectId)
        const pid = lp ? findProject(lp) : null
        if (!pid || e.end - e.start > 24 * 60 * 60 * 1000 || e.end < e.start) {
          skipped++
          continue
        }
        const ne: Entry = { ...e, id: crypto.randomUUID(), projectId: pid, taskId: taskFor(e.taskId, pid) }
        ops.push({ t: 'entry', id: ne.id, row: entryRow(ne, ctx), n: ++seq })
        if (ne.end >= now() - PULL_WINDOW_MS) entries.push(ne)
        uploaded++
      }
      return { ...s, projects, tasks, entries: entries.sort((a, b) => a.start - b.start), account: { ...acct, localEntries: 0 } }
    })
    const outbox = enqueue(await loadOutbox(), ops) as Queued[]
    await area.set({ [K.outbox]: outbox, [K.backup]: { ...backup, uploaded: true } })
    await setSync({ pending: outbox.length })
    void flushSoon()
    return { uploaded, skipped }
  }

  /**
   * Move the extension to another workspace the user belongs to. A running
   * timer is stopped (and synced) in the old one first; the local cache is
   * then rebuilt from the new workspace.
   */
  async function switchWorkspace(workspaceId: string, expectedUserId?: string) {
    const session = await loadSession()
    const s0 = await currentState()
    if (!session || !s0.account) throw new Error('Not signed in')
    if (expectedUserId && expectedUserId !== s0.account.userId) throw new Error('The extension is signed in to a different account')
    if (s0.account.workspaceId === workspaceId) return
    const rows = await api.select<{ role: MemberRole; workspace_id: string; workspaces: { name: string } | null }>(
      'memberships',
      `select=role,workspace_id,workspaces(name)&user_id=eq.${session.user.id}&status=eq.active&order=joined_at.desc`,
    )
    const target = rows.find((r) => r.workspace_id === workspaceId)
    if (!target) throw new Error('You are not a member of that workspace')
    await getController().mutate((s, t) => (s.active ? E.stop(s, t).state : s), { sync: true })
    await flushSoon()
    await getController().mutate((s) =>
      s.account
        ? {
            ...s,
            account: {
              ...s.account,
              workspaceId,
              workspaceName: target.workspaces?.name ?? 'Workspace',
              role: target.role,
              workspaces: rows.map((r) => ({ id: r.workspace_id, name: r.workspaces?.name ?? 'Workspace', role: r.role })),
            },
            projects: [],
            tasks: [],
            entries: [],
            away: [],
            active: null,
            paused: null,
            pendingResume: null,
            autoResumed: null,
          }
        : s,
    )
    await area.remove([K.lastPull])
    await pullNow()
  }

  async function signOut() {
    // Try once to send what's waiting; whatever can't go is dropped with the session.
    await flushNow().catch(() => undefined)
    await api.signOut()
    await signedOutByServer()
  }

  /** Back to local mode with the local data from before sign-in. */
  async function signedOutByServer() {
    const backup = (await area.get([K.backup]))[K.backup] as LocalBackup | undefined
    await getController().mutate((s0, t) => {
      const s = s0.active ? E.stop(s0, t).state : s0
      return {
        ...s,
        account: null,
        sync: { pending: 0, lastSyncedAt: null, error: null, offline: false },
        projects: backup?.projects ?? [],
        tasks: backup?.tasks ?? [],
        entries: backup?.entries ?? [],
        away: backup?.away ?? [],
        active: null,
        paused: null,
        pendingResume: null,
        autoResumed: null,
      }
    })
    await area.remove([K.outbox, K.backup, K.session, K.lastPull])
  }

  /** Before entering cloud mode, remember the local data as it is (once). */
  async function snapshotLocal() {
      const cur = (await area.get([K.backup]))[K.backup]
      if (cur) return
      const rec = await area.get(['projects', 'tasks', 'entries', 'away'])
      const backup: LocalBackup = {
        projects: (rec.projects as Project[]) ?? [],
        tasks: (rec.tasks as Task[]) ?? [],
        entries: (rec.entries as Entry[]) ?? [],
        away: (rec.away as State['away']) ?? [],
        uploaded: false,
      }
      await area.set({ [K.backup]: backup })
  }

  return {
    hooks: { afterCommit },
    signInWithCode,
    switchWorkspace,
    decideLocal,
    signOut,
    flushSoon,
    pullNow,
    /** Heartbeat: retry the outbox; pull every few minutes. */
    async tick() {
      if (!(await loadSession())) return
      await flushSoon()
      const last = ((await area.get([K.lastPull]))[K.lastPull] as number | undefined) ?? 0
      if (now() - last > PULL_EVERY_MS) await pullNow()
    },
    /** A page opened: pull unless we just did. */
    async onPageOpen() {
      if (!(await loadSession())) return
      const last = ((await area.get([K.lastPull]))[K.lastPull] as number | undefined) ?? 0
      // Opening the popup should show changes made in the web app (new assignments, renamed projects).
      if (now() - last > 3_000) await pullNow()
      await flushSoon()
    },
  }
}

export type Cloud = ReturnType<typeof createCloud>
