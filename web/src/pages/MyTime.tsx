import { useEffect, useMemo, useState } from 'react'
import { Eyebrow, projectColorVar } from '../../../src/extension/ui'
import { formatDay, formatDuration, formatTime, startOfDay } from '../../../src/lib/time'
import type { ProjectColor } from '../../../src/types'
import { supabase } from '../supabase'
import { Header } from '../ui'
import { useWorkspace } from '../workspace'

interface Row {
  id: string
  started_at: string
  ended_at: string
  source: 'timer' | 'manual'
  edited: boolean
  projects: { name: string; color: ProjectColor } | null
  tasks: { name: string } | null
}

export function MyTime() {
  const { session, ws: current } = useWorkspace()
  const ws = current!
  const userId = session.user.id
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    setRows(null)
    const since = new Date(startOfDay(Date.now()) - 6 * 864e5).toISOString()
    const load = () =>
      supabase!
        .from('time_entries')
        .select('id, started_at, ended_at, source, edited, projects(name, color), tasks(name)')
        .eq('user_id', userId)
        .eq('workspace_id', ws.id)
        .is('deleted_at', null)
        .gte('started_at', since)
        .order('started_at', { ascending: false })
        .then(({ data, error }) => (error ? setError(error.message) : setRows((data ?? []) as unknown as Row[])))
    void load()
    // Live: new entries from the extension appear without a reload.
    const ch = supabase!
      .channel(`my-time-${ws.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'time_entries', filter: `user_id=eq.${userId}` }, () => void load())
      .subscribe()
    return () => void supabase!.removeChannel(ch)
  }, [userId, ws.id])

  const days = useMemo(() => {
    const m = new Map<number, Row[]>()
    for (const r of rows ?? []) {
      const d = startOfDay(new Date(r.started_at).getTime())
      m.set(d, [...(m.get(d) ?? []), r])
    }
    return [...m.entries()]
  }, [rows])
  const dur = (r: Row) => new Date(r.ended_at).getTime() - new Date(r.started_at).getTime()
  const total = (rows ?? []).reduce((s, r) => s + dur(r), 0)

  return (
    <>
      <Header title="My time">
        <span className="text-[13px] text-ink-2">Last 7 days · <span className="tnum font-semibold text-ink">{formatDuration(total)}</span></span>
      </Header>
      <div className="flex flex-col gap-4 p-4 md:p-6">
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {rows === null ? (
          <p className="text-sm text-ink-3">Loading…</p>
        ) : rows.length === 0 ? (
          <div className="max-w-lg rounded-lg border border-dashed border-line-strong p-6">
            <Eyebrow>Nothing yet</Eyebrow>
            <p className="mt-2 text-sm text-ink-2">Start a timer from the Wherewent extension. Entries appear here within seconds. Not connected yet? Open the extension and choose Account → Sign in.</p>
          </div>
        ) : (
          days.map(([day, list]) => (
            <section key={day} className="overflow-hidden rounded-lg border border-line bg-surface" aria-label={formatDay(day)}>
              <h2 className="flex justify-between border-b border-line bg-surface-2/60 px-4 py-2 text-[12px] font-semibold text-ink-2">
                {formatDay(day)} <span className="tnum font-normal text-ink-3">{formatDuration(list.reduce((s, r) => s + dur(r), 0))}</span>
              </h2>
              <ul>
                {list.map((r) => (
                  <li key={r.id} className="grid grid-cols-[minmax(0,9rem)_4.5rem_minmax(0,1fr)] items-center gap-3 border-b border-line px-4 py-2 text-[13px] last:border-b-0 sm:grid-cols-[10rem_5rem_minmax(0,1fr)_minmax(0,1fr)]">
                    <span className="tnum text-ink-2">{formatTime(new Date(r.started_at).getTime())} – {formatTime(new Date(r.ended_at).getTime())}</span>
                    <span className="tnum text-right font-semibold">{formatDuration(dur(r))}</span>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: projectColorVar(r.projects?.color ?? 'slate') }} aria-hidden="true" />
                      <span className="truncate">{r.projects?.name}</span>
                    </span>
                    <span className="hidden min-w-0 items-center gap-2 truncate text-ink-2 sm:flex">
                      {r.tasks?.name ?? <span className="text-ink-3">No task</span>}
                      {r.source === 'manual' && <span className="rounded-sm border border-line px-1 text-2xs text-ink-3">manual</span>}
                      {r.edited && <span className="rounded-sm bg-away-soft px-1 text-2xs text-away">edited</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </>
  )
}
