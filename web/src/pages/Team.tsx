import { useEffect, useId, useState } from 'react'
import { CopyIcon, PencilSimpleIcon, PlusIcon } from '@phosphor-icons/react'
import { Button, IconButton, projectColorVar } from '../../../src/extension/ui'
import { formatDuration, formatTime } from '../../../src/lib/time'
import type { MemberRole, ProjectColor } from '../../../src/types'
import { supabase } from '../supabase'
import { Empty, ErrorLine, Field, Header, Modal, Panel, PersonAvatar, RolePill, inputCls } from '../ui'
import { useLive, useWorkspace, weekStartIso } from '../workspace'

interface Member {
  user_id: string
  role: MemberRole
  joined_at: string
  profiles: { full_name: string | null; email: string } | null
}
interface Live {
  user_id: string
  started_at: string
  projects: { name: string; color: ProjectColor } | null
  tasks: { name: string } | null
}
interface Invite {
  id: string
  role: MemberRole
  created_at: string
  expires_at: string
  max_uses: number | null
  uses: number
}
interface ProjectLite {
  id: string
  name: string
  color: ProjectColor
  archived: boolean
}

const rel = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
function ago(iso: string | null | undefined) {
  if (!iso) return 'Never'
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (min < 1) return 'Just now'
  if (min < 60) return rel.format(-min, 'minute')
  if (min < 48 * 60) return rel.format(-Math.round(min / 60), 'hour')
  return rel.format(-Math.round(min / 1440), 'day')
}
const day = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })

export function Team() {
  const { ws, session, manager, reload: reloadWorkspaces } = useWorkspace()
  const [members, setMembers] = useState<Member[] | null>(null)
  const [live, setLive] = useState<Live[]>([])
  const [totals, setTotals] = useState<Map<string, { s: number; last: string | null }>>(new Map())
  const [assigned, setAssigned] = useState<Map<string, string[]>>(new Map())
  const [projects, setProjects] = useState<ProjectLite[]>([])
  const [invites, setInvites] = useState<Invite[]>([])
  const [inviteOpen, setInviteOpen] = useState(false)
  const [removing, setRemoving] = useState<Member | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [renaming, setRenaming] = useState(false)
  const [, tick] = useState(0)

  const load = async () => {
    if (!ws) return
    const [m, a, t, pm, ps, inv] = await Promise.all([
      supabase!.from('memberships').select('user_id, role, joined_at, profiles(full_name, email)').eq('workspace_id', ws.id).eq('status', 'active').order('joined_at'),
      supabase!.from('active_timers').select('user_id, started_at, projects(name, color), tasks(name)').eq('workspace_id', ws.id),
      supabase!.rpc('member_totals', { ws: ws.id, since: weekStartIso() }),
      supabase!.from('project_members').select('project_id, user_id').eq('workspace_id', ws.id),
      supabase!.from('projects').select('id, name, color, archived').eq('workspace_id', ws.id).order('created_at'),
      manager
        ? supabase!.from('invites').select('id, role, created_at, expires_at, max_uses, uses').eq('workspace_id', ws.id).is('revoked_at', null).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false })
        : Promise.resolve({ data: [] as Invite[] }),
    ])
    setMembers((m.data ?? []) as unknown as Member[])
    setLive((a.data ?? []) as unknown as Live[])
    setTotals(new Map(((t.data ?? []) as { user_id: string; tracked_seconds: number; last_ended_at: string | null }[]).map((r) => [r.user_id, { s: Number(r.tracked_seconds), last: r.last_ended_at }])))
    const byUser = new Map<string, string[]>()
    for (const r of (pm.data ?? []) as { project_id: string; user_id: string }[]) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r.project_id])
    setAssigned(byUser)
    setProjects((ps.data ?? []) as ProjectLite[])
    setInvites((inv.data ?? []) as Invite[])
  }
  useLive(load, ws?.id, ['active_timers', 'time_entries'], [manager])
  // Keep the "Tracking now" clocks moving.
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [])

  if (!ws) return null
  const liveBy = new Map(live.map((l) => [l.user_id, l]))
  const isOwner = ws.ownerId === session.user.id
  const elapsed = (iso: string) => {
    const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
    return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`
  }

  const setRole = async (m: Member, role: MemberRole) => {
    setError(null)
    const { error } = await supabase!.rpc('set_member_role', { ws: ws.id, member: m.user_id, new_role: role })
    if (error) setError(error.message)
    await load()
  }
  const remove = async (m: Member) => {
    setError(null)
    const { error } = await supabase!.rpc('remove_member', { ws: ws.id, member: m.user_id })
    if (error) setError(error.message)
    setRemoving(null)
    await load()
  }

  return (
    <>
      <Header
        title={
          <span className="flex items-center gap-2">
            {renaming ? (
              <RenameWorkspace onDone={async () => (setRenaming(false), await reloadWorkspaces())} />
            ) : (
              <>
                Team <span className="font-normal text-ink-3">· {members?.length ?? '…'} {members?.length === 1 ? 'member' : 'members'}</span>
                {isOwner && (
                  <IconButton label="Rename workspace" onClick={() => setRenaming(true)}>
                    <PencilSimpleIcon size={14} />
                  </IconButton>
                )}
              </>
            )}
          </span>
        }
      >
        {manager && (
          <Button variant="primary" onClick={() => setInviteOpen(true)}>
            <PlusIcon size={14} aria-hidden="true" /> Invite people
          </Button>
        )}
      </Header>
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <ErrorLine error={error} />
        {!manager && (
          <p className="max-w-2xl rounded-md border border-line bg-surface p-3 text-sm text-ink-2">
            You're a member of {ws.name}. Owners and admins invite people and assign projects. You see your own time only.
          </p>
        )}

        {manager && (
          <Panel
            title={
              <span className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-primary shadow-[0_0_0_3px_var(--ww-primary-soft)]" aria-hidden="true" />
                Tracking now <span className="font-normal text-ink-3">· {live.length} of {members?.length ?? 0}</span>
              </span>
            }
            actions={<span className="text-[12px] text-ink-3">Updates live</span>}
          >
            <div className="flex flex-wrap gap-3 p-4">
              {live.length === 0 && <p className="text-[13px] text-ink-3">Nobody is tracking right now.</p>}
              {live.map((l) => {
                const m = members?.find((x) => x.user_id === l.user_id)
                return (
                  <div key={l.user_id} className="flex items-center gap-3 rounded-lg border border-line bg-bg px-3 py-2">
                    <PersonAvatar id={l.user_id} name={m?.profiles?.full_name ?? null} email={m?.profiles?.email ?? ''} />
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold">{m?.profiles?.full_name ?? m?.profiles?.email}</p>
                      <p className="flex items-center gap-1.5 text-[12px] text-ink-3">
                        <span className="size-2 rounded-full" style={{ background: projectColorVar(l.projects?.color ?? 'slate') }} aria-hidden="true" />
                        {l.projects?.name}
                        {l.tasks ? ` / ${l.tasks.name}` : ''} · since {formatTime(new Date(l.started_at).getTime())}
                      </p>
                    </div>
                    <span className="tnum ml-2 text-sm font-semibold">{elapsed(l.started_at)}</span>
                  </div>
                )
              })}
            </div>
          </Panel>
        )}

        <Panel title="Members">
          {!members ? (
            <p className="p-4 text-sm text-ink-3">Loading…</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-[13px]">
                <thead>
                  <tr className="text-left text-2xs font-semibold tracking-[0.06em] text-ink-3 uppercase">
                    <th className="px-4 py-2 font-semibold">Person</th>
                    <th className="px-2 py-2 font-semibold">Role</th>
                    <th className="px-2 py-2 font-semibold">Projects</th>
                    <th className="px-2 py-2 text-right font-semibold">This week</th>
                    <th className="px-2 py-2 font-semibold">Last active</th>
                    <th className="px-4 py-2"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => {
                    const t = totals.get(m.user_id)
                    const own = assigned.get(m.user_id) ?? []
                    const isLive = liveBy.has(m.user_id)
                    const canEdit = manager && m.role !== 'owner' && m.user_id !== session.user.id
                    return (
                      <tr key={m.user_id} className="border-t border-line">
                        <td className="px-4 py-2.5">
                          <span className="flex items-center gap-2.5">
                            <PersonAvatar id={m.user_id} name={m.profiles?.full_name ?? null} email={m.profiles?.email ?? ''} />
                            <span className="min-w-0">
                              <span className="block truncate font-medium">
                                {m.profiles?.full_name ?? m.profiles?.email}
                                {m.user_id === session.user.id && <span className="font-normal text-ink-3"> (you)</span>}
                              </span>
                              <span className="block truncate text-[12px] text-ink-3">{m.profiles?.email}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-2 py-2.5">
                          {canEdit ? (
                            <select aria-label={`Role for ${m.profiles?.email}`} value={m.role} onChange={(e) => setRole(m, e.target.value as MemberRole)} className="h-8 rounded-md border border-line bg-surface px-2 text-[13px]">
                              <option value="member">Member</option>
                              <option value="admin">Admin</option>
                            </select>
                          ) : (
                            <RolePill role={m.role} />
                          )}
                        </td>
                        <td className="px-2 py-2.5">
                          {m.role === 'member' ? (
                            <span className="flex items-center gap-1" title={own.map((id) => projects.find((p) => p.id === id)?.name).filter(Boolean).join(', ')}>
                              {own.map((id) => {
                                const p = projects.find((x) => x.id === id)
                                return p ? <span key={id} className="size-2.5 rounded-full" style={{ background: projectColorVar(p.color) }} aria-hidden="true" /> : null
                              })}
                              <span className="tnum ml-1 text-[12px] text-ink-3">{own.length || 'None yet'}</span>
                            </span>
                          ) : (
                            <span className="text-[12px] text-ink-3">All projects</span>
                          )}
                        </td>
                        <td className="tnum px-2 py-2.5 text-right font-semibold">{formatDuration((t?.s ?? 0) * 1000)}</td>
                        <td className="px-2 py-2.5">{isLive ? <span className="text-primary-ink">● Tracking now</span> : <span className="text-ink-2">{ago(t?.last)}</span>}</td>
                        <td className="px-4 py-2.5 text-right">
                          {canEdit && (
                            <Button size="sm" variant="ghost" className="hover:text-danger" onClick={() => setRemoving(m)}>
                              Remove
                            </Button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        {manager && (
          <Panel title={<>Open invite links <span className="font-normal text-ink-3">· {invites.length}</span></>}>
            {invites.length === 0 ? (
              <div className="p-4"><Empty>No open links. Use Invite people to make one.</Empty></div>
            ) : (
              <ul>
                {invites.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-2.5 text-[13px] first:border-t-0">
                    <RolePill role={i.role} />
                    <span className="text-ink-2">Made {day.format(new Date(i.created_at))} · expires {day.format(new Date(i.expires_at))}</span>
                    <span className="tnum text-ink-3">{i.max_uses ? `${i.uses} of ${i.max_uses} used` : `${i.uses} joined`}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-auto hover:text-danger"
                      onClick={async () => {
                        const { error } = await supabase!.rpc('revoke_invite', { invite_id: i.id })
                        if (error) setError(error.message)
                        await load()
                      }}
                    >
                      Revoke
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <p className="border-t border-line px-4 py-2 text-[12px] text-ink-3">For safety a link is shown only once, when it's made. Lost one? Revoke it and make a new one.</p>
          </Panel>
        )}
      </div>

      <InviteDialog open={inviteOpen} onClose={async () => (setInviteOpen(false), await load())} projects={projects.filter((p) => !p.archived)} />
      <Modal open={!!removing} onClose={() => setRemoving(null)} title={`Remove ${removing?.profiles?.full_name ?? removing?.profiles?.email ?? ''}?`}>
        <p className="text-sm text-ink-2">They lose access to {ws.name} right away and their running timer stops. Their past time stays in your reports.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setRemoving(null)}>Cancel</Button>
          <Button variant="danger" onClick={() => removing && remove(removing)}>Remove</Button>
        </div>
      </Modal>
    </>
  )
}

function RenameWorkspace({ onDone }: { onDone: () => void }) {
  const { ws } = useWorkspace()
  const [name, setName] = useState(ws?.name ?? '')
  const [error, setError] = useState<string | null>(null)
  const id = useId()
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault()
        const { error } = await supabase!.from('workspaces').update({ name: name.trim() }).eq('id', ws!.id)
        if (error) return setError(error.message)
        onDone()
      }}
    >
      <label htmlFor={id} className="sr-only">Workspace name</label>
      <input id={id} autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={`${inputCls} h-8 w-64`} />
      <Button type="submit" size="sm" variant="primary" disabled={!name.trim()}>Save</Button>
      <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
      {error && <span role="alert" className="text-[12px] font-normal text-danger">{error}</span>}
    </form>
  )
}

function InviteDialog({ open, onClose, projects }: { open: boolean; onClose: () => void; projects: ProjectLite[] }) {
  const { ws } = useWorkspace()
  const [role, setRole] = useState<'member' | 'admin'>('member')
  const [days, setDays] = useState(7)
  const [uses, setUses] = useState(0)
  const [picked, setPicked] = useState<string[]>([])
  const [link, setLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const id = useId()
  const close = () => {
    setLink(null)
    setCopied(false)
    setError(null)
    setPicked([])
    onClose()
  }
  const create = async () => {
    setBusy(true)
    setError(null)
    const { data, error } = await supabase!.rpc('create_invite', { ws: ws!.id, invite_role: role, expires_in_days: days, max_uses: uses || null, project_ids: picked })
    setBusy(false)
    if (error || typeof data !== 'string') return setError(error?.message ?? 'Could not create the link')
    setLink(`${location.origin}/join/${data}`)
  }
  return (
    <Modal open={open} onClose={close} title={`Invite people to ${ws?.name ?? ''}`} wide>
      {link ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink-2">Share this link any way you like. Anyone with it can join as {role === 'admin' ? 'an admin' : 'a member'} until it expires.</p>
          <div className="flex gap-2">
            <label htmlFor={`${id}-link`} className="sr-only">Invite link</label>
            <input id={`${id}-link`} readOnly value={link} onFocus={(e) => e.currentTarget.select()} className={`${inputCls} tnum min-w-0 flex-1`} />
            <Button
              variant="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link)
                  setCopied(true)
                } catch {
                  setError('Copy failed. Select the link and copy it yourself.')
                }
              }}
            >
              <CopyIcon size={14} aria-hidden="true" /> {copied ? 'Copied' : 'Copy link'}
            </Button>
          </div>
          <p className="text-[12px] text-ink-3">This is the only time the link is shown. Nothing is emailed.</p>
          <ErrorLine error={error} />
          <div className="flex justify-end border-t border-line pt-3"><Button onClick={close}>Done</Button></div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Joins as" htmlFor={`${id}-role`}>
              <select id={`${id}-role`} value={role} onChange={(e) => setRole(e.target.value as 'member' | 'admin')} className={inputCls}>
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
            </Field>
            <Field label="Expires" htmlFor={`${id}-days`}>
              <select id={`${id}-days`} value={days} onChange={(e) => setDays(Number(e.target.value))} className={inputCls}>
                {[1, 7, 14, 30].map((d) => <option key={d} value={d}>In {d} day{d > 1 ? 's' : ''}</option>)}
              </select>
            </Field>
            <Field label="Uses" htmlFor={`${id}-uses`}>
              <select id={`${id}-uses`} value={uses} onChange={(e) => setUses(Number(e.target.value))} className={inputCls}>
                <option value={0}>Unlimited</option>
                {[1, 5, 10, 25].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'person' : 'people'}</option>)}
              </select>
            </Field>
          </div>
          {role === 'member' && (
            <fieldset>
              <legend className="mb-1.5 text-[12px] font-medium text-ink-2">Add to projects when they join (optional)</legend>
              {projects.length === 0 ? (
                <p className="text-[12px] text-ink-3">No projects yet. You can assign people later on the Projects page.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {projects.map((p) => (
                    <label key={p.id} className="inline-flex h-8 items-center gap-2 rounded-full border border-line bg-surface px-3 text-[13px] has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring">
                      <input type="checkbox" className="sr-only" checked={picked.includes(p.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))} />
                      <span className="size-2 rounded-full" style={{ background: projectColorVar(p.color) }} aria-hidden="true" />
                      {p.name}
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
          )}
          <p className="text-[12px] text-ink-3">{role === 'member' ? 'Members only see the projects you assign.' : 'Admins manage people and projects and see every report.'}</p>
          <ErrorLine error={error} />
          <div className="flex justify-end gap-2 border-t border-line pt-3">
            <Button variant="ghost" onClick={close}>Cancel</Button>
            <Button variant="primary" disabled={busy} onClick={create}>{busy ? 'Creating…' : 'Create link'}</Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
