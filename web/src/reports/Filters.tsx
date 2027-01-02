import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { CaretDownIcon, CaretLeftIcon, CaretRightIcon, XIcon } from '@phosphor-icons/react'
import { IconButton, Segmented, cx } from '../../../src/extension/ui'
import { toDateInput } from '../../../src/lib/time'
import { computeRange, shiftRange, type DateRange, type RangeKind } from './data'

export interface Option {
  id: string
  label: string
  /** A dot or avatar in front of the label. */
  lead?: ReactNode
  hint?: string
}

/**
 * A filter chip that opens a checklist. `value` null means "All". Clearing
 * every box goes back to All, so a filter can never silently hide everything.
 */
export function MultiSelect({ label, options, value, onChange }: { label: string; options: Option[]; value: string[] | null; onChange: (v: string[] | null) => void }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => root.current && !root.current.contains(e.target as Node) && setOpen(false)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', down)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  const chosen = value ? options.filter((o) => value.includes(o.id)) : []
  const summary = !value ? 'All' : chosen.length === 1 ? chosen[0].label : `${value.length} selected`
  const toggle = (oid: string) => {
    const base = value ?? []
    const next = base.includes(oid) ? base.filter((x) => x !== oid) : [...base, oid]
    onChange(next.length === 0 ? null : next)
  }
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : options
  return (
    <div ref={root} className="relative">
      <div className={cx('inline-flex h-8 items-center rounded-md border text-[13px]', value ? 'border-primary bg-primary-soft' : 'border-line-strong bg-surface')}>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="inline-flex h-full max-w-[15rem] items-center gap-1.5 rounded-md px-2.5">
          <span className="text-ink-2">{label}:</span>
          <span className="truncate font-semibold">{summary}</span>
          <CaretDownIcon size={12} className="shrink-0 text-ink-3" />
        </button>
        {value && (
          <button type="button" aria-label={`Clear ${label.toLowerCase()} filter`} title="Clear" onClick={() => onChange(null)} className="mr-1 rounded p-1 text-ink-3 hover:bg-surface hover:text-ink">
            <XIcon size={12} />
          </button>
        )}
      </div>
      {open && (
        <div id={id} role="group" aria-label={label} className="absolute left-0 z-20 mt-1 w-[min(18rem,calc(100vw-2rem))] rounded-lg border border-line-strong bg-surface p-2 shadow-window">
          {options.length > 7 && (
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Find ${label.toLowerCase()}`} aria-label={`Find ${label.toLowerCase()}`} className="mb-2 h-8 w-full rounded-md border border-line-strong bg-surface px-2 text-[13px]" autoFocus />
          )}
          <ul className="max-h-72 overflow-y-auto">
            {shown.length === 0 && <li className="px-2 py-2 text-[13px] text-ink-3">Nothing to choose.</li>}
            {shown.map((o) => (
              <li key={o.id}>
                <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-2 text-[13px] hover:bg-surface-2">
                  <input type="checkbox" checked={!!value?.includes(o.id)} onChange={() => toggle(o.id)} className="size-4 accent-[var(--ww-primary)]" />
                  {o.lead}
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {o.hint && <span className="text-2xs text-ink-3">{o.hint}</span>}
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-1 flex justify-between border-t border-line pt-2">
            <button type="button" onClick={() => onChange(null)} className="rounded px-2 py-1 text-[12px] text-ink-2 hover:bg-surface-2">
              All
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded px-2 py-1 text-[12px] font-medium text-primary-ink hover:bg-surface-2">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

const KINDS: { value: RangeKind; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'last30', label: '30 days' },
  { value: 'custom', label: 'Custom' },
]

export function RangePicker({ range, onChange }: { range: DateRange; onChange: (r: DateRange) => void }) {
  const lastDay = range.to - 1
  const setKind = (k: RangeKind) => {
    const now = Date.now()
    // Keep looking at the same period: its last day, or today if that is in the future.
    const anchor = Math.min(range.to - 1, now)
    onChange(k === 'custom' ? computeRange('custom', 0, now, { from: range.from, to: lastDay }) : computeRange(k, k === 'last30' ? now : anchor, now))
  }
  const fromDate = (s: string) => {
    const [y, m, d] = s.split('-').map(Number)
    return new Date(y, m - 1, d).getTime()
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Segmented name="range-kind" label="Date range" value={range.kind} options={KINDS} onChange={setKind} className="max-w-full overflow-x-auto" />
      <div className="flex items-center gap-1">
        <IconButton label="Previous period" onClick={() => onChange(shiftRange(range, -1))}>
          <CaretLeftIcon size={14} />
        </IconButton>
        {range.kind === 'custom' ? (
          <span className="flex items-center gap-1 text-[13px]">
            <input type="date" aria-label="From" value={toDateInput(range.from)} max={toDateInput(lastDay)} onChange={(e) => e.target.value && onChange(computeRange('custom', 0, Date.now(), { from: fromDate(e.target.value), to: lastDay }))} className="h-8 rounded-md border border-line-strong bg-surface px-1.5" />
            <span className="text-ink-3">to</span>
            <input type="date" aria-label="To" value={toDateInput(lastDay)} min={toDateInput(range.from)} onChange={(e) => e.target.value && onChange(computeRange('custom', 0, Date.now(), { from: range.from, to: fromDate(e.target.value) }))} className="h-8 rounded-md border border-line-strong bg-surface px-1.5" />
          </span>
        ) : (
          <span className="min-w-[9rem] text-center text-[13px] font-semibold tnum" aria-live="polite">
            {range.label}
          </span>
        )}
        <IconButton label="Next period" onClick={() => onChange(shiftRange(range, 1))} disabled={range.to > Date.now()}>
          <CaretRightIcon size={14} />
        </IconButton>
      </div>
    </div>
  )
}
