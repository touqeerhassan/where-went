import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { MemberRole } from '../../src/types'
import { supabase } from './supabase'

export interface Workspace {
  id: string
  name: string
  role: MemberRole
  ownerId: string
}

interface Ctx {
  session: Session
  list: Workspace[] | null
  ws: Workspace | null
  choose(id: string): void
  reload(): Promise<void>
  /** Owner or admin of the current workspace. */
  manager: boolean
}

const WorkspaceContext = createContext<Ctx | null>(null)

export function WorkspaceProvider({ session, children }: { session: Session; children: ReactNode }) {
  const [list, setList] = useState<Workspace[] | null>(null)
  const [current, setCurrent] = useState<string | null>(() => {
    try {
      return localStorage.getItem('ww-workspace')
    } catch {
      return null
    }
  })
  const reload = async () => {
    const { data } = await supabase!
      .from('memberships')
      .select('role, joined_at, workspace_id, workspaces(name, owner_id)')
      .eq('user_id', session.user.id)
      .eq('status', 'active')
      .order('joined_at', { ascending: false })
    setList(
      (data ?? []).map((m) => {
        const w = m.workspaces as unknown as { name: string; owner_id: string } | null
        return { id: m.workspace_id as string, role: m.role as MemberRole, name: w?.name ?? 'Workspace', ownerId: w?.owner_id ?? '' }
      }),
    )
  }
  useEffect(() => {
    void reload()
  }, [session.user.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const ws = list?.find((w) => w.id === current) ?? list?.[0] ?? null
  const choose = (id: string) => {
    setCurrent(id)
    try {
      localStorage.setItem('ww-workspace', id)
    } catch {
      /* private mode */
    }
  }
  return <WorkspaceContext.Provider value={{ session, list, ws, choose, reload, manager: ws?.role === 'owner' || ws?.role === 'admin' }}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace(): Ctx {
  const c = useContext(WorkspaceContext)
  if (!c) throw new Error('useWorkspace() needs a WorkspaceProvider')
  return c
}

/** Monday 00:00 local of the current week, as ISO. */
export function weekStartIso(now = new Date()): string {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.toISOString()
}

/** Re-run `load` now, and whenever rows change in any of `tables` for this workspace. */
export function useLive(load: () => Promise<void>, wsId: string | undefined, tables: string[], deps: unknown[] = []) {
  useEffect(() => {
    if (!wsId) return
    void load()
    const ch = supabase!.channel(`live-${tables.join('-')}-${wsId}-${Math.random().toString(36).slice(2)}`)
    for (const t of tables) ch.on('postgres_changes', { event: '*', schema: 'public', table: t, filter: `workspace_id=eq.${wsId}` }, () => void load())
    ch.subscribe()
    return () => void supabase!.removeChannel(ch)
  }, [wsId, ...deps]) // eslint-disable-line react-hooks/exhaustive-deps
}
