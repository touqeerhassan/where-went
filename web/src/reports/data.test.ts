import { describe, expect, it } from 'vitest'
import { DAY, HOUR, MIN, addDays, startOfDay } from '../../../src/lib/time'
import { REPORT_CSV_COLUMNS, bucketsFor, computeRange, csvCell, groupBy, matrix, shiftRange, splitByDay, toReportCSV, totals, withNow, type AwayRow, type Lookups, type ReportRow } from './data'

const D0 = new Date(2026, 11, 7).getTime() // Monday Dec 7 2026, local midnight
const iso = (t: number) => new Date(t).toISOString()
let n = 0
function row(p: Partial<ReportRow> & { s: number; e: number }): ReportRow {
  const { s, e, ...rest } = p
  return {
    id: `e${++n}`,
    user_id: 'u1',
    project_id: 'p1',
    task_id: null,
    started_at: iso(s),
    ended_at: iso(e),
    entry_started_at: iso(s),
    entry_ended_at: iso(e),
    seconds: (e - s) / 1000,
    activity: null,
    source: 'timer',
    ended_by: 'stop',
    edited: false,
    running: false,
    ...rest,
  }
}
const away = (s: number, e: number, extra: Partial<AwayRow> = {}): AwayRow => ({ id: `a${++n}`, user_id: 'u1', project_id: 'p1', task_id: null, started_at: iso(s), ended_at: iso(e), seconds: (e - s) / 1000, ...extra })
const range = { from: D0, to: addDays(D0, 7) }

describe('ranges', () => {
  it('week starts Monday and is 7 local days; month and last 30 days are whole days', () => {
    const w = computeRange('week', D0 + 3 * DAY + 5 * HOUR, D0)
    expect(w.from).toBe(D0)
    expect(w.to).toBe(addDays(D0, 7))
    const m = computeRange('month', D0, D0)
    expect(new Date(m.from).getDate()).toBe(1)
    expect(new Date(m.to).getMonth()).toBe(0)
    const l = computeRange('last30', 0, D0 + 10 * HOUR)
    expect(l.to).toBe(addDays(D0, 1))
    expect(l.from).toBe(addDays(D0, -29))
  })
  it('custom ranges include both end days, in any order', () => {
    const c = computeRange('custom', 0, D0, { from: addDays(D0, 3), to: D0 })
    expect([c.from, c.to]).toEqual([D0, addDays(D0, 4)])
  })
  it('shift moves by the range length', () => {
    expect(shiftRange(computeRange('week', D0, D0), -1).from).toBe(addDays(D0, -7))
    const c = shiftRange(computeRange('custom', 0, D0, { from: D0, to: addDays(D0, 2) }), 1)
    expect([c.from, c.to]).toEqual([addDays(D0, 3), addDays(D0, 6)])
  })
  it('chart buckets are days up to two months, then weeks', () => {
    expect(bucketsFor(range)).toHaveLength(7)
    expect(bucketsFor({ from: D0, to: addDays(D0, 90) }).length).toBeLessThan(15)
  })
})

describe('totals', () => {
  it('sums time, weights activity by measured time only, counts idle stops and away', () => {
    const rows = [
      row({ s: D0 + 9 * HOUR, e: D0 + 11 * HOUR, activity: 0.9, ended_by: 'idle' }),
      row({ s: D0 + 12 * HOUR, e: D0 + 13 * HOUR, activity: 0.6 }),
      row({ s: D0 + 14 * HOUR, e: D0 + 15 * HOUR, activity: null, source: 'manual', ended_by: 'manual' }),
    ]
    const t = totals(rows, [away(D0 + 11 * HOUR, D0 + 11 * HOUR + 20 * MIN)], range)
    expect(t.ms).toBe(4 * HOUR)
    expect(t.measuredMs).toBe(3 * HOUR)
    expect(t.activity).toBeCloseTo((2 * 0.9 + 0.6) / 3, 9)
    expect(t.idleStops).toBe(1)
    expect(t.awayMs).toBe(20 * MIN)
  })
  it('activity is null when nothing was measured', () => {
    expect(totals([row({ s: D0, e: D0 + HOUR })], [], range).activity).toBeNull()
  })
  it('an idle stop after the range end is not counted in it', () => {
    const r = row({ s: addDays(D0, 7) - HOUR, e: addDays(D0, 7), ended_by: 'idle' })
    r.entry_ended_at = iso(addDays(D0, 7) + HOUR)
    expect(totals([r], [], range).idleStops).toBe(0)
  })
})

describe('grouping', () => {
  it('entries across midnight split into both days and the days add up to the total', () => {
    const r = row({ s: D0 + 22 * HOUR, e: D0 + 26 * HOUR, ended_by: 'idle', activity: 0.5 })
    expect(splitByDay(r).map((x) => x.seconds)).toEqual([2 * 3600, 2 * 3600])
    const g = groupBy('day', [r, row({ s: D0 + 9 * HOUR, e: D0 + 10 * HOUR })], [], range)
    expect(g.get(String(D0))!.ms).toBe(3 * HOUR)
    expect(g.get(String(addDays(D0, 1)))!.ms).toBe(2 * HOUR)
    // The idle stop counts once, on the day the entry ended.
    expect(g.get(String(D0))!.idleStops).toBe(0)
    expect(g.get(String(addDays(D0, 1)))!.idleStops).toBe(1)
  })
  it('group totals always add up to the overall total, for every dimension', () => {
    const rows: ReportRow[] = []
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 200; i++) {
      const s = D0 + Math.floor(rnd() * 7 * 24 * 4) * 15 * MIN
      rows.push(row({ s, e: s + Math.floor(rnd() * 6 * HOUR), user_id: `u${Math.floor(rnd() * 4)}`, project_id: `p${Math.floor(rnd() * 3)}`, task_id: rnd() < 0.3 ? null : `t${Math.floor(rnd() * 5)}`, activity: rnd() < 0.2 ? null : rnd(), ended_by: rnd() < 0.3 ? 'idle' : 'stop' }))
    }
    const all = totals(rows, [], range)
    for (const dim of ['person', 'project', 'task', 'day'] as const) {
      const g = [...groupBy(dim, rows, [], range).values()]
      expect(g.reduce((s, x) => s + x.ms, 0)).toBeCloseTo(all.ms, 3)
      expect(g.reduce((s, x) => s + x.idleStops, 0)).toBe(all.idleStops)
    }
    const m = matrix('person', 'project', rows)
    expect([...m.values()].flatMap((x) => [...x.values()]).reduce((a, b) => a + b, 0)).toBeCloseTo(all.ms, 3)
  })
  it('running timers are recomputed up to now and stay inside the range', () => {
    const r = row({ s: D0 + 9 * HOUR, e: D0 + 9 * HOUR, running: true, ended_by: null })
    expect(withNow([r], range, D0 + 10 * HOUR)[0].seconds).toBe(3600)
    expect(withNow([r], { from: D0, to: D0 + 9.5 * HOUR }, D0 + 10 * HOUR)[0].seconds).toBe(1800)
  })
})

describe('CSV', () => {
  const look: Lookups = {
    people: new Map([['u1', { id: 'u1', name: 'Daniel, "Dan" Ortiz', email: 'd@x.test', role: 'member', current: true }]]),
    projects: new Map([['p1', { id: 'p1', name: '=HYPERLINK("http://evil")', color: 'pine', archived: false }]]),
    tasks: new Map([['t1', { id: 't1', project_id: 'p1', name: '-QA pass' }]]),
  }
  it('has a header, one line per row, clipped durations, and quotes safely', () => {
    const r = row({ s: D0 + 9 * HOUR, e: D0 + 10 * HOUR + 30 * MIN, task_id: 't1', activity: 0.915, edited: true })
    r.entry_started_at = iso(D0 + 8 * HOUR) // started before the range
    const csv = toReportCSV([r, row({ s: D0 + 11 * HOUR, e: D0 + 12 * HOUR, user_id: 'gone' })], look)
    const lines = csv.trimEnd().split('\r\n')
    expect(lines[0]).toBe(REPORT_CSV_COLUMNS.join(','))
    expect(lines).toHaveLength(3)
    expect(lines[1]).toContain(',90,1.5,')
    expect(lines[1]).toContain('"Daniel, ""Dan"" Ortiz"')
    expect(lines[1]).toContain(`"'=HYPERLINK(""http://evil"")"`)
    expect(lines[1]).toContain(",'-QA pass,")
    expect(lines[1].endsWith(',true,false,92,true')).toBe(true)
    expect(lines[2]).toContain('Former member')
  })
  it('numbers are never prefixed, even negative ones', () => {
    expect(csvCell(-3)).toBe('-3')
    expect(csvCell('+1 555')).toBe("'+1 555")
  })
  it('dates in the CSV are local', () => {
    const csv = toReportCSV([row({ s: startOfDay(D0) + 23 * HOUR, e: startOfDay(D0) + 23.5 * HOUR })], { people: new Map(), projects: new Map(), tasks: new Map() })
    expect(csv.split('\r\n')[1].split(',')[1]).toBe('2026-12-07')
  })
})
