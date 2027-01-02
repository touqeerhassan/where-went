/** The five Reports tabs. Each gets the same filtered rows and shows them a different way. */
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { CaretDownIcon, CaretRightIcon, CaretUpIcon } from '@phosphor-icons/react'
import { cx, projectColorVar } from '../../../src/extension/ui'
import { HOUR, formatDay, formatDayLong, formatDuration, formatTime, startOfDay } from '../../../src/lib/time'
import { Empty, Panel, PersonAvatar } from '../ui'
import { bucketsFor, daysIn, formatPercent, groupBy, matrix, splitByDay, type AwayRow, type DateRange, type Lookups, type ReportRow, type Totals } from './data'

export interface ViewProps {
  rows: ReportRow[]
  away: AwayRow[]
  range: DateRange
  look: Lookups
  manager: boolean
  /** Narrow the report to one person (from a click in a view). */
  onPerson?: (id: string) => void
}

const ms = (r: { seconds: number }) => r.seconds * 1000
const name = (look: Lookups, id: string) => look.people.get(id)?.name ?? 'Former member'
const projectName = (look: Lookups, id: string | null) => (id ? (look.projects.get(id)?.name ?? '(deleted project)') : 'No project')
const projectColor = (look: Lookups, id: string | null) => projectColorVar(id ? (look.projects.get(id)?.color ?? 'slate') : 'slate')
const taskName = (look: Lookups, id: string | null) => (id ? (look.tasks.get(id)?.name ?? '(deleted task)') : 'No task')

function Dot({ color }: { color: string }) {
  return <span className="inline-block size-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />
}

function Who({ look, id, size = 24 }: { look: Lookups; id: string; size?: number }) {
  const p = look.people.get(id)
  return (
    <span className="flex min-w-0 items-center gap-2">
      <PersonAvatar id={id} name={p?.name ?? null} email={p?.email ?? '?'} size={size} />
      <span className="min-w-0">
        <span className="block truncate font-medium">{name(look, id)}</span>
        {p && !p.current && <span className="block text-2xs text-ink-3">Former member</span>}
      </span>
    </span>
  )
}

/* ---------------------------------------------------------------- KPIs */

export function Kpis({ t }: { t: Totals }) {
  const items: [string, ReactNode, string?][] = [
    ['Tracked', formatDuration(t.ms)],
    ['Avg activity', formatPercent(t.activity), t.activity == null ? 'Not measured for this time' : `Input in ${formatPercent(t.activity)} of measured minutes`],
    ['Away while tracking', <span className="text-away">{formatDuration(t.awayMs)}</span>, 'Time between an idle stop and the return. Never counted as work.'],
    ['Idle stops', String(t.idleStops), 'Times a timer stopped itself after no input'],
  ]
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4">
      {items.map(([k, v, hint]) => (
        <div key={k} className="bg-surface px-4 py-3" title={hint}>
          <dt className="text-[12px] text-ink-2">{k}</dt>
          <dd className="tnum mt-0.5 text-[22px] font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/* ------------------------------------------------------------- Summary */

export function Summary({ rows, away, range, look }: ViewProps) {
  const buckets = useMemo(() => bucketsFor(range), [range])
  const cols = useMemo(() => {
    const split = rows.flatMap(splitByDay)
    return buckets.map((b) => {
      const parts = new Map<string, number>()
      for (const r of split) {
        const s = Date.parse(r.started_at)
        if (s >= b.from && s < b.to) parts.set(r.project_id, (parts.get(r.project_id) ?? 0) + ms(r))
      }
      return { ...b, parts: [...parts.entries()].sort((a, b) => b[1] - a[1]), total: [...parts.values()].reduce((a, b) => a + b, 0) }
    })
  }, [rows, buckets])
  const byProject = useMemo(() => [...groupBy('project', rows, away, range).entries()].sort((a, b) => b[1].ms - a[1].ms), [rows, away, range])
  const byTask = useMemo(() => [...matrix('project', 'task', rows).entries()].flatMap(([p, m]) => [...m.entries()].map(([t, v]) => ({ p, t, v }))).sort((a, b) => b.v - a.v).slice(0, 8), [rows])
  const sum = byProject.reduce((s, [, t]) => s + t.ms, 0)
  const max = Math.max(...cols.map((c) => c.total), HOUR)
  const stepH = [1, 2, 4, 5, 10, 20, 50, 100].find((s) => Math.ceil(max / HOUR / s) <= 5) ?? 200
  const top = Math.ceil(max / HOUR / stepH) * stepH
  const labelEvery = cols.length > 20 ? Math.ceil(cols.length / 12) : 1

  if (rows.length === 0) return <Empty>No time tracked for these filters.</Empty>
  return (
    <div className="flex flex-col gap-4">
      {buckets.length > 1 && (
        <Panel title={buckets.length > 62 ? 'Weekly totals' : 'Daily totals'}>
          <figure className="p-4">
            <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-2">
              <div className="relative h-44 text-right text-2xs text-ink-3 tnum" aria-hidden="true">
                {Array.from({ length: top / stepH + 1 }, (_, i) => (
                  <span key={i} className="absolute right-0 -translate-y-1/2" style={{ bottom: `calc(${((i * stepH) / top) * 100}% - 0.5em)` }}>
                    {i * stepH}h
                  </span>
                ))}
              </div>
              <div className="relative h-44 border-b border-line">
                {Array.from({ length: top / stepH }, (_, i) => (
                  <span key={i} className="absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${(((i + 1) * stepH) / top) * 100}%` }} aria-hidden="true" />
                ))}
                <ol className="relative flex h-full items-end gap-[2px] sm:gap-1">
                  {cols.map((c) => (
                    <li key={c.from} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${c.label}: ${formatDuration(c.total)}`}>
                      <span className="sr-only">
                        {c.label}: {formatDuration(c.total)}
                      </span>
                      <span className="flex w-full flex-col-reverse overflow-hidden rounded-t-[3px]" style={{ height: `${(c.total / (top * HOUR)) * 100}%` }} aria-hidden="true">
                        {c.parts.map(([p, v]) => (
                          <span key={p} style={{ height: `${(v / c.total) * 100}%`, background: projectColor(look, p) }} />
                        ))}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
              <span />
              <div className="flex gap-[2px] text-center text-2xs text-ink-3 sm:gap-1" aria-hidden="true">
                {cols.map((c, i) => (
                  <span key={c.from} className="min-w-0 flex-1 truncate">
                    {i % labelEvery === 0 ? c.short : ''}
                  </span>
                ))}
              </div>
            </div>
          </figure>
        </Panel>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="By project">
          <ul className="flex flex-col gap-2.5 p-4">
            {byProject.map(([p, t]) => (
              <li key={p} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_4.5rem_2.5rem] items-center gap-3 text-[13px]">
                <span className="flex min-w-0 items-center gap-2" title={projectName(look, p)}>
                  <Dot color={projectColor(look, p)} />
                  <span className="truncate">{projectName(look, p)}</span>
                </span>
                <span className="h-3 overflow-hidden rounded-sm bg-surface-2" aria-hidden="true">
                  <span className="block h-full rounded-sm" style={{ width: `${(t.ms / byProject[0][1].ms) * 100}%`, background: projectColor(look, p) }} />
                </span>
                <span className="tnum text-right font-semibold">{formatDuration(t.ms)}</span>
                <span className="tnum text-right text-[12px] text-ink-3">{sum ? Math.round((t.ms / sum) * 100) : 0}%</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Top tasks">
          <ul className="divide-y divide-line">
            {byTask.map(({ p, t, v }) => (
              <li key={`${p}/${t}`} className="flex items-center gap-3 px-4 py-2 text-[13px]">
                <Dot color={projectColor(look, p)} />
                <span className="min-w-0 flex-1">
                  <span className={cx('block truncate', !t && 'text-ink-3')}>{taskName(look, t || null)}</span>
                  <span className="block truncate text-2xs text-ink-3">{projectName(look, p)}</span>
                </span>
                <span className="tnum font-semibold">{formatDuration(v)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  )
}

/* ----------------------------------------------------------- By person */

export function ByPerson({ rows, away, range, look, onPerson }: ViewProps) {
  const people = useMemo(() => [...groupBy('person', rows, away, range).entries()].sort((a, b) => b[1].ms - a[1].ms), [rows, away, range])
  const m = useMemo(() => matrix('person', 'project', rows), [rows])
  const projectOrder = useMemo(() => [...groupBy('project', rows, [], range).entries()].sort((a, b) => b[1].ms - a[1].ms).map(([p]) => p), [rows, range])
  if (people.length === 0) return <Empty>No time tracked for these filters.</Empty>
  const maxMs = people[0][1].ms
  return (
    <div className="flex flex-col gap-4">
      <Panel
        title="Hours per person, by project"
        actions={
          <span className="flex flex-wrap gap-x-3 gap-y-1 text-2xs text-ink-3">
            {projectOrder.slice(0, 6).map((p) => (
              <span key={p} className="flex items-center gap-1">
                <Dot color={projectColor(look, p)} /> {projectName(look, p)}
              </span>
            ))}
          </span>
        }
      >
        <ul className="flex flex-col gap-3 p-4">
          {people.map(([u, t]) => {
            const parts = [...(m.get(u) ?? new Map()).entries()].sort((a, b) => projectOrder.indexOf(a[0]) - projectOrder.indexOf(b[0]))
            return (
              <li key={u} className="grid grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-x-3 gap-y-1 text-[13px] sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_4.5rem]">
                <button type="button" onClick={() => onPerson?.(u)} className="min-w-0 rounded text-left hover:underline" title="Show only this person">
                  <Who look={look} id={u} />
                </button>
                <span className="order-3 col-span-2 flex h-3.5 overflow-hidden rounded-sm bg-surface-2 sm:order-none sm:col-span-1" role="img" aria-label={parts.map(([p, v]) => `${projectName(look, p)} ${formatDuration(v)}`).join(', ')}>
                  <span className="flex h-full" style={{ width: `${(t.ms / maxMs) * 100}%` }}>
                    {parts.map(([p, v]) => (
                      <span key={p} title={`${projectName(look, p)}: ${formatDuration(v)}`} style={{ flex: v, background: projectColor(look, p) }} />
                    ))}
                  </span>
                </span>
                <span className="tnum text-right font-semibold">{formatDuration(t.ms)}</span>
              </li>
            )
          })}
        </ul>
      </Panel>
      <Panel title="Person × project">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-[13px]">
            <thead>
              <tr className="border-b border-line text-left text-2xs tracking-wide text-ink-3 uppercase">
                <th scope="col" className="sticky left-0 bg-surface px-4 py-2 font-semibold">Person</th>
                {projectOrder.map((p) => (
                  <th key={p} scope="col" className="px-3 py-2 text-right font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <Dot color={projectColor(look, p)} />
                      <span className="max-w-[8rem] truncate normal-case">{projectName(look, p)}</span>
                    </span>
                  </th>
                ))}
                <th scope="col" className="px-3 py-2 text-right font-semibold">Total</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Activity</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Away</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold">Idle stops</th>
              </tr>
            </thead>
            <tbody>
              {people.map(([u, t]) => (
                <tr key={u} className="border-b border-line last:border-b-0">
                  <th scope="row" className="sticky left-0 bg-surface px-4 py-2 text-left font-normal">
                    <Who look={look} id={u} size={20} />
                  </th>
                  {projectOrder.map((p) => {
                    const v = m.get(u)?.get(p)
                    return (
                      <td key={p} className="tnum px-3 py-2 text-right">
                        {v ? formatDuration(v) : <span className="text-ink-3">–</span>}
                      </td>
                    )
                  })}
                  <td className="tnum px-3 py-2 text-right whitespace-nowrap font-semibold">{formatDuration(t.ms)}</td>
                  <td className="tnum px-3 py-2 text-right whitespace-nowrap">{formatPercent(t.activity)}</td>
                  <td className="tnum px-3 py-2 text-right whitespace-nowrap text-away">{t.awayMs ? formatDuration(t.awayMs) : <span className="text-ink-3">–</span>}</td>
                  <td className="tnum px-4 py-2 text-right whitespace-nowrap">{t.idleStops}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}

/* ---------------------------------------------------------- By project */

export function ByProject({ rows, away, range, look, manager }: ViewProps) {
  const projects = useMemo(() => [...groupBy('project', rows, away, range).entries()].sort((a, b) => b[1].ms - a[1].ms), [rows, away, range])
  const tasksBy = useMemo(() => matrix('project', 'task', rows), [rows])
  const peopleBy = useMemo(() => matrix('project', 'person', rows), [rows])
  const [open, setOpen] = useState<Set<string> | null>(null)
  if (projects.length === 0) return <Empty>No time tracked for these filters.</Empty>
  const isOpen = (p: string) => (open ? open.has(p) : projects.length <= 4)
  const toggle = (p: string) => {
    const base = open ?? new Set(projects.length <= 4 ? projects.map(([k]) => k) : [])
    const next = new Set(base)
    if (next.has(p)) next.delete(p)
    else next.add(p)
    setOpen(next)
  }
  const sum = projects.reduce((s, [, t]) => s + t.ms, 0)
  return (
    <Panel title="Projects and their tasks">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-[13px]">
          <thead>
            <tr className="border-b border-line text-left text-2xs tracking-wide text-ink-3 uppercase">
              <th scope="col" className="px-4 py-2 font-semibold">Project / task</th>
              {manager && <th scope="col" className="px-3 py-2 font-semibold">People</th>}
              <th scope="col" className="px-3 py-2 text-right font-semibold">Tracked</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">Share</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">Activity</th>
              <th scope="col" className="px-4 py-2 text-right font-semibold">Away</th>
            </tr>
          </thead>
          <tbody>
            {projects.map(([p, t]) => {
              const tasks = [...(tasksBy.get(p) ?? new Map<string, number>()).entries()].sort((a, b) => b[1] - a[1])
              const taskTotals = groupBy('task', t.rows, [], range)
              const people = [...(peopleBy.get(p) ?? new Map<string, number>()).entries()].sort((a, b) => b[1] - a[1])
              return (
                <Fragment key={p}>
                  <tr className="border-b border-line bg-surface-2/40">
                    <th scope="row" className="px-4 py-2 text-left font-semibold">
                      <button type="button" aria-expanded={isOpen(p)} onClick={() => toggle(p)} className="flex min-w-0 items-center gap-2 rounded text-left">
                        {isOpen(p) ? <CaretDownIcon size={12} className="shrink-0 text-ink-3" /> : <CaretRightIcon size={12} className="shrink-0 text-ink-3" />}
                        <Dot color={projectColor(look, p)} />
                        <span className="truncate">{projectName(look, p)}</span>
                        {look.projects.get(p)?.archived && <span className="rounded-sm border border-line px-1 text-2xs font-normal text-ink-3">archived</span>}
                        <span className="text-2xs font-normal text-ink-3">{tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}</span>
                      </button>
                    </th>
                    {manager && (
                      <td className="px-3 py-2">
                        <span className="flex -space-x-1" title={people.map(([u, v]) => `${name(look, u)}: ${formatDuration(v)}`).join('\n')}>
                          {people.slice(0, 5).map(([u]) => (
                            <span key={u} className="rounded-full ring-2 ring-surface">
                              <PersonAvatar id={u} name={look.people.get(u)?.name ?? null} email={look.people.get(u)?.email ?? '?'} size={22} />
                            </span>
                          ))}
                          {people.length > 5 && <span className="pl-2.5 text-2xs text-ink-3">+{people.length - 5}</span>}
                        </span>
                      </td>
                    )}
                    <td className="tnum px-3 py-2 text-right whitespace-nowrap font-semibold">{formatDuration(t.ms)}</td>
                    <td className="tnum px-3 py-2 text-right whitespace-nowrap text-ink-2">{sum ? Math.round((t.ms / sum) * 100) : 0}%</td>
                    <td className="tnum px-3 py-2 text-right whitespace-nowrap">{formatPercent(t.activity)}</td>
                    <td className="tnum px-4 py-2 text-right whitespace-nowrap text-away">{t.awayMs ? formatDuration(t.awayMs) : <span className="text-ink-3">–</span>}</td>
                  </tr>
                  {isOpen(p) &&
                    tasks.map(([task, v]) => (
                      <tr key={`${p}/${task}`} className="border-b border-line">
                        <td className={cx('py-1.5 pr-4 pl-12', !task && 'text-ink-3')}>{taskName(look, task || null)}</td>
                        {manager && <td />}
                        <td className="tnum px-3 py-1.5 text-right">{formatDuration(v)}</td>
                        <td className="tnum px-3 py-1.5 text-right text-ink-3">{t.ms ? Math.round((v / t.ms) * 100) : 0}%</td>
                        <td className="tnum px-3 py-1.5 text-right text-ink-2">{formatPercent(taskTotals.get(task)?.activity ?? null)}</td>
                        <td />
                      </tr>
                    ))}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}

/* ------------------------------------------------------------ Timeline */

const MAX_TIMELINE_DAYS = 31

export function Timeline({ rows, away, range, look, manager }: ViewProps) {
  const people = useMemo(() => [...groupBy('person', rows, away, range).entries()].sort((a, b) => b[1].ms - a[1].ms).map(([u]) => u), [rows, away, range])
  const [chosen, setChosen] = useState<string | null>(null)
  const person = chosen && people.includes(chosen) ? chosen : (people[0] ?? null)
  const allDays = daysIn(range)
  const days = allDays.slice(-MAX_TIMELINE_DAYS)
  const mine = useMemo(() => rows.filter((r) => r.user_id === person).flatMap(splitByDay), [rows, person])
  const myAway = useMemo(() => away.filter((a) => a.user_id === person).flatMap(splitByDay), [away, person])
  const [picked, setPicked] = useState<number | null>(null)
  if (!person) return <Empty>No time tracked for these filters.</Empty>

  const hourOf = (t: number) => (t - startOfDay(t)) / HOUR
  const spans = [...mine, ...myAway].map((x) => [hourOf(Date.parse(x.started_at)), hourOf(Date.parse(x.ended_at) - 1) + 1 / 3600])
  const h0 = Math.max(0, Math.min(8, ...spans.map((s) => Math.floor(s[0]))))
  const h1 = Math.min(24, Math.max(18, ...spans.map((s) => Math.ceil(s[1]))))
  const x = (t: number) => ((hourOf(t) - h0) / (h1 - h0)) * 100
  const w = (s: number, e: number) => Math.max(0.4, ((e - s) / HOUR / (h1 - h0)) * 100)
  const ticks = Array.from({ length: h1 - h0 + 1 }, (_, i) => h0 + i).filter((h) => (h1 - h0 > 12 ? h % 3 === 0 : h % 2 === 0))
  const hourLabel = (h: number) => formatTime(new Date(2000, 0, 1, h % 24).getTime()).replace(':00', '')
  const dayRows = (d: number) => mine.filter((r) => startOfDay(Date.parse(r.started_at)) === d)
  const day = picked != null && days.includes(picked) ? picked : ([...days].reverse().find((d) => dayRows(d).length > 0) ?? days[days.length - 1])
  const entries = dayRows(day).sort((a, b) => a.started_at.localeCompare(b.started_at))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Who look={look} id={person} size={32} />
        {manager && people.length > 1 && (
          <label className="ml-auto flex items-center gap-2 text-[13px] text-ink-2">
            Person
            <select value={person} onChange={(e) => setChosen(e.target.value)} className="h-8 rounded-md border border-line-strong bg-surface px-2 text-ink">
              {people.map((u) => (
                <option key={u} value={u}>
                  {name(look, u)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <Panel
        title={allDays.length > MAX_TIMELINE_DAYS ? `Timeline, last ${MAX_TIMELINE_DAYS} days of the range` : 'Timeline'}
        actions={
          <span className="flex items-center gap-1.5 text-2xs text-ink-3">
            <span className="hatch-away inline-block h-2.5 w-4 rounded-[2px]" aria-hidden="true" /> away, not tracked
          </span>
        }
      >
        <div className="flex flex-col gap-1.5 p-4">
          {days.map((d) => {
            const rs = dayRows(d)
            const as = myAway.filter((a) => startOfDay(Date.parse(a.started_at)) === d)
            const total = rs.reduce((s, r) => s + ms(r), 0)
            return (
              <div key={d} className="grid grid-cols-[3.25rem_minmax(0,1fr)_3.75rem] items-center gap-2 sm:grid-cols-[6.5rem_minmax(0,1fr)_4.5rem] sm:gap-3">
                <button type="button" onClick={() => setPicked(d)} aria-pressed={d === day} className={cx('truncate rounded text-left text-[12px]', d === day ? 'font-semibold text-ink' : 'text-ink-2 hover:text-ink')}>
                  <span className="sm:hidden">{new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric' }).format(d)}</span>
                  <span className="hidden sm:inline">{formatDay(d)}</span>
                </button>
                <div className={cx('relative h-7 rounded-[5px] border bg-surface-2', d === day ? 'border-line-strong' : 'border-line')}>
                  {as.map((a) => (
                    <span key={a.id + a.started_at} className="hatch-away absolute inset-y-1 rounded-[3px]" style={{ left: `${x(Date.parse(a.started_at))}%`, width: `${w(Date.parse(a.started_at), Date.parse(a.ended_at))}%` }} title={`Away ${formatTime(Date.parse(a.started_at))} – ${formatTime(Date.parse(a.ended_at))}`} />
                  ))}
                  {rs.map((r) => (
                    <button
                      type="button"
                      key={r.id + r.started_at}
                      onClick={() => setPicked(d)}
                      className={cx('absolute inset-y-1 rounded-[3px]', r.running && 'animate-pulse')}
                      style={{ left: `${x(Date.parse(r.started_at))}%`, width: `${w(Date.parse(r.started_at), Date.parse(r.ended_at))}%`, background: projectColor(look, r.project_id) }}
                      title={`${projectName(look, r.project_id)}${r.task_id ? ` / ${taskName(look, r.task_id)}` : ''}\n${formatTime(Date.parse(r.started_at))} – ${r.running ? 'now' : formatTime(Date.parse(r.ended_at))} · ${formatDuration(ms(r))}`}
                      aria-label={`${projectName(look, r.project_id)}, ${formatTime(Date.parse(r.started_at))} to ${formatTime(Date.parse(r.ended_at))}`}
                    />
                  ))}
                </div>
                <span className="tnum text-right text-[13px] font-semibold">{total ? formatDuration(total) : <span className="font-normal text-ink-3">–</span>}</span>
              </div>
            )
          })}
          <div className="grid grid-cols-[3.25rem_minmax(0,1fr)_3.75rem] gap-2 sm:grid-cols-[6.5rem_minmax(0,1fr)_4.5rem] sm:gap-3" aria-hidden="true">
            <span />
            <div className="relative h-4 text-2xs text-ink-3">
              {ticks.map((h, i) => (
                // Phones get every other label, or they run into each other.
                <span key={h} className={cx('absolute -translate-x-1/2 whitespace-nowrap first:translate-x-0 last:-translate-x-full', i > 0 && i < ticks.length - 1 && (i % 2 === 1 || i === ticks.length - 2) && 'hidden sm:inline')} style={{ left: `${((h - h0) / (h1 - h0)) * 100}%` }}>
                  {hourLabel(h)}
                </span>
              ))}
            </div>
          </div>
        </div>
      </Panel>
      <Panel title={`${formatDayLong(day)} · entries`}>
        {entries.length === 0 ? <p className="px-4 py-3 text-[13px] text-ink-3">Nothing tracked this day.</p> : <EntryList rows={entries} look={look} showPerson={false} />}
      </Panel>
    </div>
  )
}

/* ------------------------------------------------------------- Entries */

type SortKey = 'start' | 'duration' | 'person' | 'project' | 'activity'
const PAGE = 50

export function Entries({ rows, look, manager }: ViewProps) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'start', dir: -1 })
  const [limit, setLimit] = useState(PAGE)
  const sorted = useMemo(() => {
    const val = (r: ReportRow): string | number => {
      switch (sort.key) {
        case 'start':
          return r.started_at
        case 'duration':
          return r.seconds
        case 'person':
          return name(look, r.user_id).toLowerCase()
        case 'project':
          return projectName(look, r.project_id).toLowerCase()
        case 'activity':
          return r.activity ?? -1
      }
    }
    return [...rows].sort((a, b) => {
      const va = val(a)
      const vb = val(b)
      return (va < vb ? -1 : va > vb ? 1 : a.started_at.localeCompare(b.started_at)) * sort.dir
    })
  }, [rows, sort, look])
  if (rows.length === 0) return <Empty>No entries for these filters.</Empty>
  const head = (key: SortKey, label: string, right = false) => (
    <th scope="col" aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'} className={cx('px-3 py-2 font-semibold first:pl-4 last:pr-4', right && 'text-right')}>
      <button type="button" onClick={() => setSort((s) => ({ key, dir: s.key === key ? ((-s.dir) as 1 | -1) : key === 'start' || key === 'duration' ? -1 : 1 }))} className={cx('inline-flex items-center gap-1 uppercase', right && 'flex-row-reverse')}>
        {label}
        {sort.key === key && (sort.dir === 1 ? <CaretUpIcon size={10} /> : <CaretDownIcon size={10} />)}
      </button>
    </th>
  )
  return (
    <Panel title={`${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}`} actions={<span className="text-2xs text-ink-3">Times are clipped to the date range</span>}>
      <div className="hidden md:block">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-line text-left text-2xs tracking-wide text-ink-3">
              {head('start', 'When')}
              {head('duration', 'Duration', true)}
              {manager && head('person', 'Person')}
              {head('project', 'Project')}
              <th scope="col" className="px-3 py-2 font-semibold uppercase">Task</th>
              {head('activity', 'Activity', true)}
              <th scope="col" className="px-3 py-2 pr-4"><span className="sr-only">Flags</span></th>
            </tr>
          </thead>
          <tbody>
            {sorted.slice(0, limit).map((r) => (
              <tr key={r.id + r.started_at} className="border-b border-line last:border-b-0">
                <td className="tnum px-3 py-2 pl-4 whitespace-nowrap text-ink-2">
                  {formatDay(Date.parse(r.started_at))}, {formatTime(Date.parse(r.started_at))} – {r.running ? 'now' : formatTime(Date.parse(r.ended_at))}
                </td>
                <td className="tnum px-3 py-2 text-right whitespace-nowrap font-semibold">{formatDuration(ms(r))}</td>
                {manager && (
                  <td className="max-w-[12rem] px-3 py-2">
                    <Who look={look} id={r.user_id} size={20} />
                  </td>
                )}
                <td className="max-w-[14rem] px-3 py-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <Dot color={projectColor(look, r.project_id)} />
                    <span className="truncate">{projectName(look, r.project_id)}</span>
                  </span>
                </td>
                <td className={cx('max-w-[14rem] truncate px-3 py-2', !r.task_id && 'text-ink-3')}>{taskName(look, r.task_id)}</td>
                <td className="tnum px-3 py-2 text-right whitespace-nowrap">{formatPercent(r.activity)}</td>
                <td className="px-3 py-2 pr-4">
                  <Flags r={r} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="md:hidden">
        <EntryList rows={sorted.slice(0, limit)} look={look} showPerson={manager} withDay />
      </div>
      {sorted.length > limit && (
        <div className="border-t border-line p-3 text-center">
          <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="rounded-md px-3 py-1.5 text-[13px] font-medium text-primary-ink hover:bg-surface-2">
            Show {Math.min(PAGE, sorted.length - limit)} more of {sorted.length - limit}
          </button>
        </div>
      )}
    </Panel>
  )
}

function Flags({ r }: { r: ReportRow }) {
  return (
    <span className="flex flex-wrap justify-end gap-1">
      {r.running && <span className="rounded-sm bg-primary-soft px-1 text-2xs text-primary-ink">running</span>}
      {r.source === 'manual' && <span className="rounded-sm border border-line px-1 text-2xs text-ink-3">manual</span>}
      {r.edited && <span className="rounded-sm bg-away-soft px-1 text-2xs text-away">edited</span>}
    </span>
  )
}

/** Compact list used on phones and under the timeline. */
function EntryList({ rows, look, showPerson, withDay = false }: { rows: ReportRow[]; look: Lookups; showPerson: boolean; withDay?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map((r) => (
        <li key={r.id + r.started_at} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 px-4 py-2.5 text-[13px]">
          <span className="flex min-w-0 items-center gap-2">
            <Dot color={projectColor(look, r.project_id)} />
            <span className="truncate font-medium">{projectName(look, r.project_id)}</span>
            <span className={cx('truncate', r.task_id ? 'text-ink-2' : 'text-ink-3')}>· {taskName(look, r.task_id)}</span>
          </span>
          <span className="tnum text-right font-semibold">{formatDuration(ms(r))}</span>
          <span className="tnum truncate text-[12px] text-ink-2">
            {withDay && `${formatDay(Date.parse(r.started_at))}, `}
            {formatTime(Date.parse(r.started_at))} – {r.running ? 'now' : formatTime(Date.parse(r.ended_at))}
            {showPerson && ` · ${name(look, r.user_id)}`}
          </span>
          <span className="flex items-center justify-end gap-1.5 text-[12px] text-ink-2">
            <span className="tnum" title="Activity">{r.activity == null ? '' : formatPercent(r.activity)}</span>
            <Flags r={r} />
          </span>
        </li>
      ))}
    </ul>
  )
}

