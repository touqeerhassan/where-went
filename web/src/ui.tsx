import { useEffect, useRef, type ReactNode } from 'react'
import { XIcon } from '@phosphor-icons/react'
import { IconButton, cx } from '../../src/extension/ui'

export function Centered({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh items-center justify-center bg-bg p-4 text-ink">{children}</div>
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('w-full max-w-[440px] rounded-[10px] border border-line bg-surface p-7', className)}>{children}</div>
}

export function Header({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex min-h-14 flex-wrap items-center gap-3 border-b border-line bg-surface px-4 py-2 md:px-6">
      <h1 className="mr-auto text-base font-semibold">{title}</h1>
      {children}
    </header>
  )
}

export function Panel({ title, actions, children, className }: { title: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('overflow-hidden rounded-lg border border-line bg-surface', className)}>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2">
        <h2 className="text-[13px] font-semibold">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  )
}

/** Native <dialog>: focus trap, Esc to close and a backdrop for free. */
export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={title}
      className={cx('m-auto w-[calc(100%-32px)] rounded-xl border border-line-strong bg-surface p-0 text-ink shadow-window backdrop:bg-black/40', wide ? 'max-w-[560px]' : 'max-w-[460px]')}
    >
      {open && (
        <div className="p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <h2 className="text-[17px] font-semibold">{title}</h2>
            <IconButton label="Close" onClick={onClose} className="-mt-1 -mr-1">
              <XIcon size={16} />
            </IconButton>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-[12px] font-medium text-ink-2">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-[12px] text-ink-3">{hint}</p>}
    </div>
  )
}

export const inputCls = 'h-9 w-full rounded-md border border-line-strong bg-surface px-2.5 text-sm text-ink placeholder:text-ink-3'

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-md border border-dashed border-line-strong px-4 py-6 text-center text-[13px] text-ink-3">{children}</p>
}

export function ErrorLine({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="text-sm text-danger">
      {error}
    </p>
  ) : null
}

/** Person avatar with a stable colour per user. */
export function PersonAvatar({ id, name, email, size = 28 }: { id: string; name: string | null; email: string; size?: number }) {
  const colors = ['pine', 'cobalt', 'ochre', 'brick', 'plum', 'olive', 'rose', 'slate']
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const src = (name ?? email.split('@')[0]).trim().split(/\s+/)
  const initials = ((src[0]?.[0] ?? '?') + (src[1]?.[0] ?? '')).toUpperCase()
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-[var(--ww-on-project)]"
      style={{ width: size, height: size, background: `var(--ww-p-${colors[h % colors.length]})` }}
    >
      {initials}
    </span>
  )
}

export function RolePill({ role }: { role: string }) {
  return <span className={cx('rounded-full px-2 py-0.5 text-[12px] capitalize', role === 'owner' ? 'bg-primary-soft text-primary-ink' : 'bg-surface-2 text-ink-2')}>{role}</span>
}
