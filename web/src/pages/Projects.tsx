import { useEffect, useId, useState } from 'react'
import { ArchiveIcon, ArrowCounterClockwiseIcon, PlusIcon } from '@phosphor-icons/react'
import { Button, IconButton, cx, projectColorVar } from '../../../src/extension/ui'
import { formatDuration } from '../../../src/lib/time'
import { PROJECT_COLORS, type MemberRole, type ProjectColor } from '../../../src/types'
import { supabase } from '../supabase'
import { Empty, ErrorLine, Header, Panel, PersonAvatar, inputCls } from '../ui'
import { useLive, useWorkspace, weekStartIso } from '../workspace'

interface Project {
  id: string
  name: string
  color: ProjectColor
  archived: boolean
}
interface Task {
  id: string
  project_id: string
  name: string
  archived: boolean
}
interface Person {
  user_id: string
  role: MemberRole
  profiles: { full_name: string | null; email: string } | null
}

export function Projects() {
  const { ws, session, manager } = useWorkspace()
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [people, setPeople] = useState<Person[]>([])
  const [links, setLinks] = useState<{ project_id: string; user_id: string }[]>([])
  const [totals, setTotals] = useState<Map<string, number>>(new Map())
  const [selected, setSelected] = useState<string | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const newId = useId()

  const load = async () => {
    if (!ws) return
    const [p, t, m, pm, tot] = await Promise.all([
      supabase!.from('projects').select('id, name, color, archived').eq('workspace_id', ws.id).order('created_at'),
      supabase!.from('tasks').select('id, project_id, name, archived').eq('workspace_id', ws.id).order('created_at'),
      supabase!.from('memberships').select('user_id, role, profiles(full_name, email)').eq('workspace_id', ws.id).eq('status', 'active').order('joined_at'),
      supabase!.from('project_members').select('project_id, user_id').eq('workspace_id', ws.id),
      supabase!.rpc('project_totals', { ws: ws.id, since: weekStartIso() }),
    ])
    setProjects((p.data ?? []) as Project[])
    setTasks((t.data ?? []) as Task[])
    setPeople((m.data ?? []) as unknown as Person[])
    setLinks((pm.data ?? []) as { project_id: string; user_id: string }[])
    setTotals(new Map(((tot.data ?? []) as { project_id: string; tracked_seconds: number }[]).map((r) => [r.project_id, Number(r.tracked_seconds)])))
  }
  useLive(load, ws?.id, ['time_entries'])

  useEffect(() => {
    if (!selected && projects?.length) setSelected(projects.find((p) => !p.archived)?.id ?? null)
  }, [projects, selected])

  if (!ws) return null
  const visible = (projects ?? []).filter((p) => showArchived || !p.archived)
  const current = projects?.find((p) => p.id === selected) ?? null
  const run = async (q: PromiseLike<{ error: { message: string } | null }>) => {
    setError(null)
    const { error } = await q
    if (error) setError(error.message)
    await load()
  }

  return (
    <>
      <Header title="Projects">
        {manager && (
          <form
            className="flex items-center gap-2"
            onSubmit={async (e) => {
              e.preventDefault()
              if (!name.trim()) return
              const color = PROJECT_COLORS[(projects?.length ?? 0) % PROJECT_COLORS.length]
              const { data, error } = await supabase!.from('projects').insert({ workspace_id: ws.id, name: name.trim(), color, created_by: session.user.id }).select('id').single()
              if (error) return setError(error.message)
              setName('')
              setSelected(data.id)
              await load()
            }}
          >
            <label htmlFor={newId} className="sr-only">New project name</label>
            <input id={newId} value={name} onChange={(e) => setName(e.target.value)} placeholder="New project" className={`${inputCls} w-56`} />
            <Button type="submit" variant="primary" disabled={!name.trim()}>
              <PlusIcon size={14} aria-hidden="true" /> Add
            </Button>
          </form>
        )}
      </Header>
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <ErrorLine error={error} />
        {!manager && <p className="max-w-2xl rounded-md border border-line bg-surface p-3 text-sm text-ink-2">These are the projects you're assigned to in {ws.name}. Owners and admins manage projects and who works on them.</p>}
        <div className={cx('grid gap-4', manager && current && 'lg:grid-cols-[minmax(0,1fr)_400px]')}>
          <Panel
            title={<>Projects <span className="font-normal text-ink-3">· {visible.length}</span></>}
            actions={
              manager && projects?.some((p) => p.archived) ? (
                <label className="flex items-center gap-2 text-[12px] text-ink-2">
                  <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="accent-[var(--ww-primary)]" /> Show archived
                </label>
              ) : undefined
            }
          >
            {projects === null ? (
              <p className="p-4 text-sm text-ink-3">Loading…</p>
            ) : visible.length === 0 ? (
              <div className="p-4"><Empty>{manager ? 'No projects yet. Add your first one above.' : 'You are not assigned to any project yet.'}</Empty></div>
            ) : (
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="text-left text-2xs font-semibold tracking-[0.06em] text-ink-3 uppercase">
                    <th className="px-4 py-2 font-semibold">Project</th>
                    <th className="px-2 py-2 font-semibold">People</th>
                    <th className="px-2 py-2 text-right font-semibold">This week</th>
                    <th className="px-4 py-2 text-right font-semibold">Tasks</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((p) => {
                    const ids = links.filter((l) => l.project_id === p.id).map((l) => l.user_id)
                    return (
                      <tr
                        key={p.id}
                        className={cx('border-t border-line', manager && 'cursor-pointer hover:bg-surface-2/60', p.id === selected && manager && 'bg-primary-soft/60', p.archived && 'text-ink-3')}
                        onClick={() => manager && setSelected(p.id)}
                      >
                        <td className="px-4 py-2.5">
                          {manager ? (
                            <button type="button" className="flex items-center gap-2 text-left font-medium" onClick={() => setSelected(p.id)} aria-pressed={p.id === selected}>
                              <span className="size-2.5 shrink-0 rounded-full" style={{ background: projectColorVar(p.color) }} aria-hidden="true" />
                              {p.name}
                              {p.archived && <span className="rounded-sm border border-line px-1 text-2xs font-normal">archived</span>}
                            </button>
                          ) : (
                            <span className="flex items-center gap-2 font-medium">
                              <span className="size-2.5 rounded-full" style={{ background: projectColorVar(p.color) }} aria-hidden="true" />
                              {p.name}
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2.5">
                          <span className="flex -space-x-1.5">
                            {ids.map((uid) => {
                              const m = people.find((x) => x.user_id === uid)
                              return <span key={uid} className="rounded-full ring-2 ring-surface"><PersonAvatar id={uid} name={m?.profiles?.full_name ?? null} email={m?.profiles?.email ?? ''} size={24} /></span>
                            })}
                            {!ids.length && <span className="text-[12px] text-ink-3">No members yet</span>}
                          </span>
                        </td>
                        <td className="tnum px-2 py-2.5 text-right font-semibold">{formatDuration((totals.get(p.id) ?? 0) * 1000)}</td>
                        <td className="tnum px-4 py-2.5 text-right">{tasks.filter((t) => t.project_id === p.id && !t.archived).length}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </Panel>

          {manager && current && (
            <ProjectPanel
              key={current.id}
              project={current}
              tasks={tasks.filter((t) => t.project_id === current.id)}
              people={people}
              assigned={new Set(links.filter((l) => l.project_id === current.id).map((l) => l.user_id))}
              run={run}
            />
          )}
        </div>
      </div>
    </>
  )
}

function ProjectPanel({
  project,
  tasks,
  people,
  assigned,
  run,
}: {
  project: Project
  tasks: Task[]
  people: Person[]
  assigned: Set<string>
  run: (q: PromiseLike<{ error: { message: string } | null }>) => Promise<void>
}) {
  const { ws, session } = useWorkspace()
  const [name, setName] = useState(project.name)
  const [task, setTask] = useState('')
  // Ticks show at once; the server confirms (or the reload puts them back).
  const [optimistic, setOptimistic] = useState<Map<string, boolean>>(new Map())
  useEffect(() => setOptimistic(new Map()), [assigned])
  const isOn = (uid: string) => optimistic.get(uid) ?? assigned.has(uid)
  const id = useId()
  const members = people.filter((p) => p.role === 'member')
  const managers = people.filter((p) => p.role !== 'member')

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full" style={{ background: projectColorVar(project.color) }} aria-hidden="true" />
          {project.name}
        </span>
      }
      actions={
        <Button size="sm" onClick={() => run(supabase!.from('projects').update({ archived: !project.archived }).eq('id', project.id))}>
          {project.archived ? <ArrowCounterClockwiseIcon size={14} aria-hidden="true" /> : <ArchiveIcon size={14} aria-hidden="true" />}
          {project.archived ? 'Unarchive' : 'Archive'}
        </Button>
      }
    >
      <div className="flex flex-col gap-4 p-4">
        <div>
          <label htmlFor={`${id}-name`} className="mb-1 block text-[12px] font-medium text-ink-2">Name</label>
          <input
            id={`${id}-name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && name !== project.name && run(supabase!.from('projects').update({ name: name.trim() }).eq('id', project.id))}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            className={inputCls}
          />
        </div>
        <fieldset>
          <legend className="mb-1.5 text-[12px] font-medium text-ink-2">Colour</legend>
          <div className="flex flex-wrap gap-1.5">
            {PROJECT_COLORS.map((c) => (
              <label key={c} title={c} className={cx('inline-flex size-7 items-center justify-center rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring', c === project.color && 'ring-2 ring-ink ring-offset-2 ring-offset-surface')}>
                <input type="radio" name={`${id}-color`} className="sr-only" aria-label={c} checked={c === project.color} onChange={() => run(supabase!.from('projects').update({ color: c }).eq('id', project.id))} />
                <span className="size-5 rounded-full" style={{ background: projectColorVar(c) }} aria-hidden="true" />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1.5 text-2xs font-semibold tracking-[0.08em] text-ink-3 uppercase">People on this project</legend>
          {members.length === 0 && <p className="text-[12px] text-ink-3">No members yet. Invite people on the Team page.</p>}
          {members.map((p) => (
            <label key={p.user_id} className="flex items-center gap-2.5 py-1.5 text-[13px]">
              <input
                type="checkbox"
                className="size-4 accent-[var(--ww-primary)]"
                checked={isOn(p.user_id)}
                onChange={(e) => {
                  const on = e.target.checked
                  setOptimistic((m) => new Map(m).set(p.user_id, on))
                  void run(
                    on
                      ? supabase!.from('project_members').insert({ project_id: project.id, user_id: p.user_id, workspace_id: ws!.id })
                      : supabase!.from('project_members').delete().eq('project_id', project.id).eq('user_id', p.user_id),
                  )
                }}
              />
              <PersonAvatar id={p.user_id} name={p.profiles?.full_name ?? null} email={p.profiles?.email ?? ''} size={24} />
              <span className="flex-1">{p.profiles?.full_name ?? p.profiles?.email}</span>
            </label>
          ))}
          {managers.length > 0 && <p className="mt-1 text-[12px] text-ink-3">{managers.map((p) => p.profiles?.full_name ?? p.profiles?.email).join(', ')} can track on every project as {managers.length > 1 ? 'owners or admins' : managers[0].role}.</p>}
          <p className="mt-1 text-[12px] text-ink-3">Unticking someone hides the project from their extension. Their past time stays in reports.</p>
        </fieldset>

        <div>
          <p className="mb-1.5 text-2xs font-semibold tracking-[0.08em] text-ink-3 uppercase">Tasks</p>
          <ul>
            {tasks.map((t) => (
              <li key={t.id} className="flex h-8 items-center gap-2 border-b border-line text-[13px] last:border-b-0">
                <span className={cx('flex-1 truncate', t.archived && 'text-ink-3 line-through')}>{t.name}</span>
                <IconButton
                  label={`${t.archived ? 'Unarchive' : 'Archive'} task ${t.name}`}
                  className="size-7"
                  onClick={() => run(supabase!.from('tasks').update({ archived: !t.archived }).eq('id', t.id))}
                >
                  {t.archived ? <ArrowCounterClockwiseIcon size={14} /> : <ArchiveIcon size={14} />}
                </IconButton>
              </li>
            ))}
            {tasks.length === 0 && <li className="text-[12px] text-ink-3">No tasks yet. Members can also add tasks from their extension.</li>}
          </ul>
          <form
            className="mt-2 flex gap-1.5"
            onSubmit={async (e) => {
              e.preventDefault()
              if (!task.trim()) return
              await run(supabase!.from('tasks').insert({ project_id: project.id, workspace_id: ws!.id, name: task.trim(), created_by: session.user.id }))
              setTask('')
            }}
          >
            <label htmlFor={`${id}-task`} className="sr-only">New task</label>
            <input id={`${id}-task`} value={task} onChange={(e) => setTask(e.target.value)} placeholder="Add a task" className={`${inputCls} h-8`} />
            <Button type="submit" size="sm" disabled={!task.trim()}>Add</Button>
          </form>
        </div>
      </div>
    </Panel>
  )
}
