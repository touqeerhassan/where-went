import { useEffect, useMemo, useRef, useState } from 'react'
import { DownloadSimpleIcon } from '@phosphor-icons/react'
import { Button, cx, projectColorVar } from '../../../src/extension/ui'
import { addDays } from '../../../src/lib/time'
import type { ProjectColor } from '../../../src/types'
import { supabase } from '../supabase'
import { ErrorLine, Header, PersonAvatar } from '../ui'
import { useWorkspace } from '../workspace'
import { computeRange, toReportCSV, totals, withNow, type AwayRow, type DateRange, type Lookups, type Person, type ReportRow } from '../reports/data'
import { MultiSelect, RangePicker, type Option } from '../reports/Filters'
import { ByPerson, ByProject, Entries, Kpis, Summary, Timeline } from '../reports/Views'

const TABS = [
  ['summary', 'Summary'],
  ['person', 'By person'],
  ['project', 'By project'],
  ['timeline', 'Timeline'],
  ['entries', 'Entries'],
] as const
type Tab = (typeof TABS)[number][0]

interface Filters {
  tab: Tab
  range: DateRange
  projects: string[] | null
  people: string[] | null
  tasks: string[] | null
}

/* The filters live in the URL, so a report can be bookmarked or sent to someone on the team. */
const ymd = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const parseYmd = (s: string | null) => {
  const m = s?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : null
}
const ids = (s: string | null) => {
  const v = (s ?? '').split(',').filter((x) => /^[0-9a-f-]{36}$/i.test(x))
  return v.length ? v : null
}

function readUrl(): Filters {
  const q = new URLSearchParams(location.search)
  const now = Date.now()
  const kind = (['day', 'week', 'month', 'last30', 'custom'] as const).find((k) => k === q.get('range')) ?? 'week'
  const from = parseYmd(q.get('from'))
  const to = parseYmd(q.get('to'))
  const range = kind === 'custom' ? computeRange('custom', 0, now, { from: from ?? now, to: to ?? from ?? now }) : computeRange(kind, from ?? now, now)
  return {
    tab: TABS.find(([k]) => k === q.get('tab'))?.[0] ?? 'summary',
    range,
    projects: ids(q.get('projects')),
    people: ids(q.get('people')),
    tasks: ids(q.get('tasks')),
  }
}

function writeUrl(f: Filters) {
  const q = new URLSearchParams()
  if (f.tab !== 'summary') q.set('tab', f.tab)
  if (f.range.kind !== 'week' || f.range.from !== computeRange('week', Date.now(), Date.now()).from) q.set('range', f.range.kind)
  if (f.range.kind === 'custom') {
    q.set('from', ymd(f.range.from))
    q.set('to', ymd(addDays(f.range.to, -1)))
  } else if (f.range.kind !== 'last30' && q.has('range')) q.set('from', ymd(f.range.from))
  if (f.projects) q.set('projects', f.projects.join(','))
  if (f.people) q.set('people', f.people.join(','))
  if (f.tasks) q.set('tasks', f.tasks.join(','))
  const s = q.toString()
  history.replaceState(null, '', `/reports${s ? `?${s}` : ''}`)
}

/**
 * Supabase's API returns at most 1,000 rows per request (its "max rows"
 * setting), so a busy month would be cut short without a word. Page until a
 * short page comes back. The functions order their rows stably for this.
 */
const PAGE_ROWS = 1000
async function allRows<T>(fn: 'report_entries' | 'report_away', args: Record<string, unknown>): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += PAGE_ROWS) {
    const { data, error } = await supabase!.rpc(fn, args).range(from, from + PAGE_ROWS - 1)
    if (error) throw new Error(error.message)
    out.push(...((data ?? []) as T[]))
    if (!data || data.length < PAGE_ROWS) return out
  }
}

interface Data {
  rows: ReportRow[]
  away: AwayRow[]
}

export function Reports() {
  const { ws: current, manager } = useWorkspace()
  const ws = current!
  const [f, setF] = useState<Filters>(readUrl)
  const [data, setData] = useState<Data | null>(null)
  const [look, setLook] = useState<Lookups>({ people: new Map(), projects: new Map(), tasks: new Map() })
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now())
  const seq = useRef(0)

  // Members only ever see their own time (the database enforces it); don't offer a People filter.
  const people = manager ? f.people : null
  const key = JSON.stringify([ws.id, f.range.from, f.range.to, f.projects, people, f.tasks])

  useEffect(() => writeUrl(f), [f])

  // Names, colours and the filter options.
  useEffect(() => {
    void Promise.all([
      supabase!.from('memberships').select('user_id, role, status, profiles(full_name, email)').eq('workspace_id', ws.id),
      supabase!.from('projects').select('id, name, color, archived').eq('workspace_id', ws.id).order('name'),
      supabase!.from('tasks').select('id, project_id, name').eq('workspace_id', ws.id).order('name'),
    ]).then(([m, p, t]) => {
      const err = m.error ?? p.error ?? t.error
      if (err) return setError(err.message)
      const ppl = new Map<string, Person>()
      for (const r of (m.data ?? []) as unknown as { user_id: string; role: string; status: string; profiles: { full_name: string | null; email: string } | null }[]) {
        ppl.set(r.user_id, { id: r.user_id, name: r.profiles?.full_name || r.profiles?.email || 'Former member', email: r.profiles?.email ?? '', role: r.role, current: r.status === 'active' })
      }
      setLook({
        people: ppl,
        projects: new Map(((p.data ?? []) as { id: string; name: string; color: ProjectColor; archived: boolean }[]).map((x) => [x.id, x])),
        tasks: new Map(((t.data ?? []) as { id: string; project_id: string; name: string }[]).map((x) => [x.id, x])),
      })
    })
  }, [ws.id])

  // The report rows, reloaded when filters change and, live, when anyone's entries or timers change.
  useEffect(() => {
    const args = { ws: ws.id, from_ts: new Date(f.range.from).toISOString(), to_ts: new Date(f.range.to).toISOString(), project_ids: f.projects, user_ids: people, task_ids: f.tasks }
    const load = async () => {
      const mine = ++seq.current
      try {
        const [rows, away] = await Promise.all([allRows<ReportRow>('report_entries', args), allRows<AwayRow>('report_away', args)])
        if (mine !== seq.current) return // a newer request is on its way
        setError(null)
        setNow(Date.now())
        setData({ rows, away })
      } catch (e) {
        if (mine === seq.current) setError((e as Error).message)
      }
    }
    setData(null)
    void load()
    let t: ReturnType<typeof setTimeout> | undefined
    const soon = () => {
      clearTimeout(t)
      t = setTimeout(() => void load(), 500) // a sync often lands several rows at once
    }
    const ch = supabase!.channel(`reports-${ws.id}-${Math.random().toString(36).slice(2)}`)
    for (const table of ['time_entries', 'active_timers']) ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: `workspace_id=eq.${ws.id}` }, soon)
    ch.subscribe()
    return () => {
      clearTimeout(t)
      void supabase!.removeChannel(ch)
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  // Running timers keep counting.
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(i)
  }, [])

  const rows = useMemo(() => (data ? withNow(data.rows, f.range, now) : []), [data, f.range, now])
  const away = data?.away ?? []
  const t = useMemo(() => totals(rows, away, f.range), [rows, away, f.range])

  const projectOptions: Option[] = [...look.projects.values()]
    .sort((a, b) => Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name))
    .map((p) => ({ id: p.id, label: p.name, hint: p.archived ? 'archived' : undefined, lead: <span className="size-2 shrink-0 rounded-full" style={{ background: projectColorVar(p.color) }} /> }))
  const peopleOptions: Option[] = [...look.people.values()]
    .sort((a, b) => Number(b.current) - Number(a.current) || a.name.localeCompare(b.name))
    .map((p) => ({ id: p.id, label: p.name, hint: p.current ? undefined : 'former', lead: <PersonAvatar id={p.id} name={p.name} email={p.email} size={20} /> }))
  const taskOptions: Option[] = [...look.tasks.values()]
    .filter((x) => !f.projects || f.projects.includes(x.project_id))
    .map((x) => ({ id: x.id, label: x.name, hint: f.projects?.length === 1 ? undefined : look.projects.get(x.project_id)?.name }))

  const set = (patch: Partial<Filters>) => setF((old) => ({ ...old, ...patch }))
  const setProjects = (projects: string[] | null) => {
    // Drop chosen tasks that no longer belong to a chosen project.
    const tasks = projects && f.tasks ? f.tasks.filter((id) => projects.includes(look.tasks.get(id)?.project_id ?? '')) : f.tasks
    set({ projects, tasks: tasks?.length ? tasks : null })
  }

  const exportCsv = () => {
    const blob = new Blob(['\ufeff', toReportCSV(rows, look)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const slug = ws.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'workspace'
    a.href = url
    a.download = `wherewent-${slug}-${ymd(f.range.from)}-to-${ymd(addDays(f.range.to, -1))}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const viewProps = {
    rows,
    away,
    range: f.range,
    look,
    manager,
    onPerson: manager ? (id: string) => set({ people: [id], tab: 'timeline' }) : undefined,
  }
  const filtered = !!(f.projects || people || f.tasks)

  return (
    <>
      <Header title="Reports">
        <span className="text-[12px] text-ink-3">{manager ? 'Everyone in this workspace' : 'Only your own time'}</span>
        <Button size="sm" onClick={exportCsv} disabled={!data || rows.length === 0}>
          <DownloadSimpleIcon size={14} /> Export CSV
        </Button>
      </Header>
      <div className="flex flex-col gap-3 border-b border-line bg-surface px-4 py-3 md:px-6">
        <RangePicker range={f.range} onChange={(range) => set({ range })} />
        <div className="flex flex-wrap items-center gap-2">
          <MultiSelect label="Projects" options={projectOptions} value={f.projects} onChange={setProjects} />
          {manager && <MultiSelect label="People" options={peopleOptions} value={f.people} onChange={(v) => set({ people: v })} />}
          <MultiSelect label="Tasks" options={taskOptions} value={f.tasks} onChange={(v) => set({ tasks: v })} />
          {filtered && (
            <button type="button" onClick={() => set({ projects: null, people: null, tasks: null })} className="rounded px-2 py-1 text-[12px] text-ink-2 underline-offset-2 hover:underline">
              Clear filters
            </button>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <div role="tablist" aria-label="Report view" className="-mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:px-0">
          {TABS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              id={`tab-${k}`}
              aria-selected={f.tab === k}
              aria-controls="report-panel"
              onClick={() => set({ tab: k })}
              onKeyDown={(e) => {
                const i = TABS.findIndex(([x]) => x === f.tab)
                const j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null
                if (j == null) return
                const next = TABS[(j + TABS.length) % TABS.length][0]
                set({ tab: next })
                document.getElementById(`tab-${next}`)?.focus()
              }}
              tabIndex={f.tab === k ? 0 : -1}
              className={cx('h-8 shrink-0 rounded-md px-3 text-[13px] font-medium whitespace-nowrap', f.tab === k ? 'bg-primary-soft text-primary-ink' : 'text-ink-2 hover:bg-surface-2 hover:text-ink')}
            >
              {label}
            </button>
          ))}
        </div>
        <ErrorLine error={error} />
        <Kpis t={t} />
        <div id="report-panel" role="tabpanel" aria-labelledby={`tab-${f.tab}`} aria-busy={!data}>
          {!data ? (
            <p className="text-sm text-ink-3">Loading…</p>
          ) : f.tab === 'summary' ? (
            <Summary {...viewProps} />
          ) : f.tab === 'person' ? (
            <ByPerson {...viewProps} />
          ) : f.tab === 'project' ? (
            <ByProject {...viewProps} />
          ) : f.tab === 'timeline' ? (
            <Timeline key={(people ?? []).join()} {...viewProps} />
          ) : (
            <Entries {...viewProps} />
          )}
        </div>
        <p className="text-[12px] text-ink-3">
          Activity is the share of tracked minutes with any keyboard or mouse input. {manager ? 'Members see their own numbers.' : 'Your owner and admins see the same numbers for you.'} Screenshots, keystrokes and websites are never recorded.
        </p>
      </div>
    </>
  )
}

