-- Reports (Milestone 3).
--
-- 1. Activity. time_entries.active_minutes becomes "minutes of this entry in
--    which there was keyboard or mouse input", counted by the extension on its
--    one-minute heartbeat while a timer runs. NULL means "not measured": manual
--    entries, and everything recorded before this release (the old default 0
--    was a placeholder, not a measurement).
-- 2. report_entries() and report_away(): the rows behind every Reports view,
--    filtered and clipped to the date range. SECURITY INVOKER, so row-level
--    security applies: owners and admins get the workspace, members only
--    themselves, everyone else nothing. The web app aggregates these rows.

alter table public.time_entries alter column active_minutes drop not null;
alter table public.time_entries alter column active_minutes drop default;
update public.time_entries set active_minutes = null where active_minutes = 0;

-- Activity is set once, by the device that recorded the entry, and can never
-- be more than the entry's length in minutes. Manual entries have none.
create function public.clamp_entry_activity() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.active_minutes := old.active_minutes;
  elsif new.source = 'manual' then
    new.active_minutes := null;
  end if;
  if new.active_minutes is not null then
    new.active_minutes := least(greatest(new.active_minutes, 0),
                                ceil(extract(epoch from new.ended_at - new.started_at) / 60)::int);
  end if;
  return new;
end
$$;

create trigger time_entries_activity before insert or update on public.time_entries
  for each row execute function public.clamp_entry_activity();

-- report_away() looks up the entry that stopped for idle right before each away period.
create index time_entries_idle_end_idx on public.time_entries (user_id, ended_at)
  where ended_by = 'idle' and deleted_at is null;

-- Every entry overlapping [from_ts, to_ts), clipped to it, plus running timers
-- (counted up to now). A NULL filter means "all"; an empty array means "none".
create function public.report_entries(
  ws uuid, from_ts timestamptz, to_ts timestamptz,
  project_ids uuid[] default null, user_ids uuid[] default null, task_ids uuid[] default null)
returns table (
  id uuid, user_id uuid, project_id uuid, task_id uuid,
  started_at timestamptz, ended_at timestamptz,
  entry_started_at timestamptz, entry_ended_at timestamptz,
  seconds double precision, activity double precision,
  source text, ended_by text, edited boolean, running boolean)
language sql stable security invoker set search_path = '' as $$
  with src as (
    select e.id, e.user_id, e.project_id, e.task_id, e.started_at, e.ended_at, e.active_minutes,
           e.source, e.ended_by, e.edited, false as running
    from public.time_entries e
    where e.workspace_id = ws and e.deleted_at is null
      and e.started_at < to_ts and e.ended_at > from_ts
      -- Entries are at most 24 hours long, so this bounds the index scan.
      and e.started_at > from_ts - interval '24 hours'
    union all
    select t.user_id, t.user_id, t.project_id, t.task_id, t.started_at, greatest(t.started_at, now()), null,
           'timer', null, false, true
    from public.active_timers t
    where t.workspace_id = ws and t.started_at < to_ts and now() > from_ts
  )
  select s.id, s.user_id, s.project_id, s.task_id,
         greatest(s.started_at, from_ts), least(s.ended_at, to_ts),
         s.started_at, s.ended_at,
         extract(epoch from least(s.ended_at, to_ts) - greatest(s.started_at, from_ts))::double precision,
         case when s.active_minutes is null or s.ended_at - s.started_at < interval '1 minute' then null
              else least(1.0, s.active_minutes / floor(extract(epoch from s.ended_at - s.started_at) / 60))::double precision end,
         s.source, s.ended_by, s.edited, s.running
  from src s
  where (project_ids is null or s.project_id = any (project_ids))
    and (user_ids is null or s.user_id = any (user_ids))
    and (task_ids is null or s.task_id = any (task_ids))
  -- Stable order: the web app pages through results 1,000 rows at a time.
  order by 5, 2, 1
$$;

-- Away periods overlapping the range, clipped, each attributed to the entry
-- the timer stopped ("idle") right before it, so project and task filters
-- apply to away time too. The extension starts an away period at exactly the
-- moment it ends that entry, so the match is on equal timestamps. Away time
-- with no such entry (its entry was deleted, or its end edited) is left out
-- when a project or task filter is set.
create function public.report_away(
  ws uuid, from_ts timestamptz, to_ts timestamptz,
  project_ids uuid[] default null, user_ids uuid[] default null, task_ids uuid[] default null)
returns table (id uuid, user_id uuid, project_id uuid, task_id uuid,
               started_at timestamptz, ended_at timestamptz, seconds double precision)
language sql stable security invoker set search_path = '' as $$
  with matched as (
    select distinct on (a.id)
           a.id, a.user_id, e.project_id, e.task_id, a.started_at, a.ended_at
    from public.away_periods a
    left join public.time_entries e
      on e.user_id = a.user_id and e.workspace_id = a.workspace_id
     and e.ended_at = a.started_at and e.ended_by = 'idle' and e.deleted_at is null
    where a.workspace_id = ws and a.started_at < to_ts and a.ended_at > from_ts
      and (user_ids is null or a.user_id = any (user_ids))
    order by a.id, e.updated_at desc nulls last
  )
  select m.id, m.user_id, m.project_id, m.task_id,
         greatest(m.started_at, from_ts), least(m.ended_at, to_ts),
         extract(epoch from least(m.ended_at, to_ts) - greatest(m.started_at, from_ts))::double precision
  from matched m
  where (project_ids is null or m.project_id = any (project_ids))
    and (task_ids is null or m.task_id = any (task_ids))
  -- Stable order: the web app pages through results 1,000 rows at a time.
  order by 5, 2, 1
$$;

revoke execute on function public.clamp_entry_activity() from public, anon, authenticated;
revoke execute on function public.report_entries(uuid, timestamptz, timestamptz, uuid[], uuid[], uuid[]) from public, anon;
revoke execute on function public.report_away(uuid, timestamptz, timestamptz, uuid[], uuid[], uuid[]) from public, anon;
grant execute on function public.report_entries(uuid, timestamptz, timestamptz, uuid[], uuid[], uuid[]) to authenticated;
grant execute on function public.report_away(uuid, timestamptz, timestamptz, uuid[], uuid[], uuid[]) to authenticated;
