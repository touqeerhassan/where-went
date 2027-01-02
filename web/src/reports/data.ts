/**
 * Reports: the pure part. Date ranges, the shape of rows the report
 * functions return, every aggregate the Reports tabs show, and the CSV.
 * No React and no network, so all of it is unit-tested.
 */
import { DAY, addDays, startOfDay, startOfWeek } from '../../../src/lib/time'
import type { ProjectColor } from '../../../src/types'

/* ------------------------------------------------------------ ranges */

export type RangeKind = 'day' | 'week' | 'month' | 'last30' | 'custom'

export interface DateRange {
  kind: RangeKind
  from: number
  /** Exclusive. */
  to: number
  label: string
}

const md = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const mdy = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const monthLong = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' })
const full = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' })

const startOfMonth = (t: number) => {
  const d = new Date(t)
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime()
}
const addMonths = (t: number, n: number) => {
  const d = new Date(t)
  return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime()
}

/** `anchor` is any moment inside the range; for custom, `from` and `to` are local day starts (to inclusive). */
export function computeRange(kind: RangeKind, anchor: number, now: number, custom?: { from: number; to: number }): DateRange {
  switch (kind) {
    case 'day': {
      const from = startOfDay(anchor)
      return { kind, from, to: addDays(from, 1), label: from === startOfDay(now) ? `Today, ${md.format(from)}` : full.format(from) }
    }
    case 'week': {
      const from = startOfWeek(anchor)
      const to = addDays(from, 7)
      return { kind, from, to, label: `${md.format(from)} – ${md.format(addDays(to, -1))}` }
    }
    case 'month': {
      const from = startOfMonth(anchor)
      return { kind, from, to: addMonths(from, 1), label: monthLong.format(from) }
    }
    case 'last30': {
      const to = addDays(startOfDay(now), 1)
      const from = addDays(to, -30)
      return { kind, from, to, label: `Last 30 days · ${md.format(from)} – ${md.format(addDays(to, -1))}` }
    }
    case 'custom': {
      const a = startOfDay(custom?.from ?? now)
      const b = startOfDay(custom?.to ?? now)
      const from = Math.min(a, b)
      const to = addDays(Math.max(a, b), 1)
      return { kind, from, to, label: from === addDays(to, -1) ? full.format(from) : `${mdy.format(from)} – ${mdy.format(addDays(to, -1))}` }
    }
  }
}

export function shiftRange(r: DateRange, dir: -1 | 1): DateRange {
  switch (r.kind) {
    case 'day':
      return computeRange('day', addDays(r.from, dir), Date.now())
    case 'week':
      return computeRange('week', addDays(r.from, 7 * dir), Date.now())
    case 'month':
      return computeRange('month', addMonths(r.from, dir), Date.now())
    case 'last30':
    case 'custom': {
      const days = Math.round((r.to - r.from) / DAY)
      return computeRange('custom', 0, Date.now(), { from: addDays(r.from, days * dir), to: addDays(r.to, days * dir - 1) })
    }
  }
}

/** Local day starts covered by the range. */
export function daysIn(r: Pick<DateRange, 'from' | 'to'>): number[] {
  const out: number[] = []
  for (let t = startOfDay(r.from); t < r.to; t = addDays(t, 1)) out.push(t)
  return out
}

/** Chart buckets: days up to about two months, then weeks. */
export function bucketsFor(r: Pick<DateRange, 'from' | 'to'>): { from: number; to: number; label: string; short: string }[] {
  const days = daysIn(r)
  if (days.length <= 62) {
    const wd = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
    return days.map((d) => ({ from: d, to: addDays(d, 1), label: full.format(d), short: days.length <= 7 ? wd.format(d) : String(new Date(d).getDate()) }))
  }
  const out: { from: number; to: number; label: string; short: string }[] = []
  for (let w = startOfWeek(r.from); w < r.to; w = addDays(w, 7)) {
    out.push({ from: Math.max(w, r.from), to: Math.min(addDays(w, 7), r.to), label: `Week of ${md.format(w)}`, short: md.format(w) })
  }
  return out
}

/* -------------------------------------------------------------- rows */

/** One row of report_entries(), already clipped to the range by the database. */
export interface ReportRow {
  id: string
  user_id: string
  project_id: string
  task_id: string | null
  started_at: string
  ended_at: string
  entry_started_at: string
  entry_ended_at: string
  seconds: number
  /** 0..1, or null when not measured. */
  activity: number | null
  source: 'timer' | 'manual'
  ended_by: 'stop' | 'pause' | 'switch' | 'idle' | 'manual' | null
  edited: boolean
  running: boolean
}

export interface AwayRow {
  id: string
  user_id: string
  project_id: string | null
  task_id: string | null
  started_at: string
  ended_at: string
  seconds: number
}

export interface Person {
  id: string
  name: string
  email: string
  role: string | null
  /** False for someone who has left the workspace but still has time in it. */
  current: boolean
}
export interface ProjectInfo {
  id: string
  name: string
  color: ProjectColor
  archived: boolean
}
export interface TaskInfo {
  id: string
  project_id: string
  name: string
}

export interface Lookups {
  people: Map<string, Person>
  projects: Map<string, ProjectInfo>
  tasks: Map<string, TaskInfo>
}

/** Running timers grow while the page is open: recompute their clipped length at `now`. */
export function withNow(rows: ReportRow[], range: Pick<DateRange, 'from' | 'to'>, now: number): ReportRow[] {
  return rows.map((r) => {
    if (!r.running) return r
    const start = Math.max(Date.parse(r.entry_started_at), range.from)
    const end = Math.min(Math.max(now, start), range.to)
    return { ...r, ended_at: new Date(end).toISOString(), entry_ended_at: new Date(Math.max(now, start)).toISOString(), seconds: (end - start) / 1000 }
  })
}

/* -------------------------------------------------------- aggregates */

export interface Totals {
  ms: number
  /** Time-weighted share of measured minutes with input, or null if none were measured. */
  activity: number | null
  /** Tracked time that had an activity measurement. */
  measuredMs: number
  awayMs: number
  idleStops: number
  entries: number
}

/** Idle stops count once, in the range where the entry ended. */
const isIdleStopIn = (r: ReportRow, range: Pick<DateRange, 'from' | 'to'>) => {
  if (r.ended_by !== 'idle' || r.running) return false
  const end = Date.parse(r.entry_ended_at)
  return end > range.from && end <= range.to
}

export function totals(rows: ReportRow[], away: AwayRow[], range: Pick<DateRange, 'from' | 'to'>): Totals {
  let ms = 0
  let measuredMs = 0
  let weighted = 0
  let idleStops = 0
  for (const r of rows) {
    const d = r.seconds * 1000
    ms += d
    if (r.activity != null) {
      measuredMs += d
      weighted += d * r.activity
    }
    if (isIdleStopIn(r, range)) idleStops++
  }
  return {
    ms,
    measuredMs,
    activity: measuredMs > 0 ? weighted / measuredMs : null,
    awayMs: away.reduce((s, a) => s + a.seconds * 1000, 0),
    idleStops,
    entries: rows.length,
  }
}

export type Dim = 'person' | 'project' | 'task' | 'day'

export const keyOf = (dim: Dim, r: { user_id: string; project_id: string | null; task_id: string | null; started_at: string }) =>
  dim === 'person' ? r.user_id : dim === 'project' ? (r.project_id ?? '') : dim === 'task' ? (r.task_id ?? '') : String(startOfDay(Date.parse(r.started_at)))

/**
 * Group rows by one dimension (rows and away time alike). Entries that
 * cross midnight are split across days, so day groups add up exactly.
 */
export function groupBy(dim: Dim, rows: ReportRow[], away: AwayRow[], range: Pick<DateRange, 'from' | 'to'>): Map<string, Totals & { rows: ReportRow[] }> {
  const splitRows = dim === 'day' ? rows.flatMap(splitByDay) : rows
  const splitAway = dim === 'day' ? away.flatMap(splitByDay) : away
  const rowsBy = new Map<string, ReportRow[]>()
  for (const r of splitRows) rowsBy.set(keyOf(dim, r), [...(rowsBy.get(keyOf(dim, r)) ?? []), r])
  const awayBy = new Map<string, AwayRow[]>()
  for (const a of splitAway) awayBy.set(keyOf(dim, a), [...(awayBy.get(keyOf(dim, a)) ?? []), a])
  const out = new Map<string, Totals & { rows: ReportRow[] }>()
  for (const k of new Set([...rowsBy.keys(), ...awayBy.keys()])) {
    const rs = rowsBy.get(k) ?? []
    const t = totals(rs, awayBy.get(k) ?? [], range)
    // Day groups: an idle stop counts on the day its entry ended, i.e. only on the entry's last piece.
    if (dim === 'day') t.idleStops = rs.filter((r) => Date.parse(r.ended_at) === Date.parse(r.entry_ended_at) && isIdleStopIn(r, range)).length
    out.set(k, { ...t, rows: rs })
  }
  return out
}

/** Sum of seconds for each (a, b) pair, e.g. person × project. */
export function matrix(a: Dim, b: Dim, rows: ReportRow[]): Map<string, Map<string, number>> {
  const split = a === 'day' || b === 'day' ? rows.flatMap(splitByDay) : rows
  const out = new Map<string, Map<string, number>>()
  for (const r of split) {
    const ka = keyOf(a, r)
    const kb = keyOf(b, r)
    const inner = out.get(ka) ?? new Map<string, number>()
    inner.set(kb, (inner.get(kb) ?? 0) + r.seconds * 1000)
    out.set(ka, inner)
  }
  return out
}

/** Split a clipped row at local midnights. */
export function splitByDay<T extends { started_at: string; ended_at: string; seconds: number }>(r: T): T[] {
  const s = Date.parse(r.started_at)
  const e = Date.parse(r.ended_at)
  if (addDays(startOfDay(s), 1) >= e) return [r]
  const out: T[] = []
  for (let a = s; a < e; ) {
    const b = Math.min(addDays(startOfDay(a), 1), e)
    out.push({ ...r, started_at: new Date(a).toISOString(), ended_at: new Date(b).toISOString(), seconds: (b - a) / 1000 })
    a = b
  }
  return out
}

/* --------------------------------------------------------------- CSV */

export const REPORT_CSV_COLUMNS = [
  'entry_id',
  'date',
  'start_local',
  'end_local',
  'start_iso',
  'end_iso',
  'duration_minutes',
  'duration_hours',
  'person',
  'email',
  'project',
  'task',
  'source',
  'ended_by',
  'edited',
  'running',
  'activity_percent',
  'clipped_to_range',
] as const

const pad = (n: number) => String(n).padStart(2, '0')
const localDate = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const localTime = (t: number) => {
  const d = new Date(t)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/**
 * Quote when needed, and neutralise spreadsheet formulas: a project or task
 * named "=HYPERLINK(...)" must stay text when a manager opens the file.
 */
export function csvCell(v: string | number | boolean | null): string {
  let s = v == null ? '' : String(v)
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Exactly the rows the current filters show, with durations clipped to the range. */
export function toReportCSV(rows: ReportRow[], look: Lookups): string {
  const out = [REPORT_CSV_COLUMNS.join(',')]
  for (const r of [...rows].sort((a, b) => a.started_at.localeCompare(b.started_at) || a.user_id.localeCompare(b.user_id))) {
    const s = Date.parse(r.started_at)
    const e = Date.parse(r.ended_at)
    const ms = e - s
    const who = look.people.get(r.user_id)
    out.push(
      [
        r.running ? '' : r.id,
        localDate(s),
        localTime(s),
        localTime(e),
        new Date(s).toISOString(),
        new Date(e).toISOString(),
        Math.round((ms / 60_000) * 100) / 100,
        Math.round((ms / 3_600_000) * 1000) / 1000,
        who?.name ?? 'Former member',
        who?.email ?? '',
        look.projects.get(r.project_id)?.name ?? '(deleted project)',
        r.task_id ? (look.tasks.get(r.task_id)?.name ?? '') : '',
        r.source,
        r.running ? 'running' : (r.ended_by ?? ''),
        r.edited,
        r.running,
        r.activity == null ? '' : Math.round(r.activity * 100),
        r.started_at !== r.entry_started_at || r.ended_at !== r.entry_ended_at,
      ]
        .map(csvCell)
        .join(','),
    )
  }
  return out.join('\r\n') + '\r\n'
}

export const formatPercent = (x: number | null) => (x == null ? '–' : `${Math.round(x * 100)}%`)
