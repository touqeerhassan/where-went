-- Totals for the Team and Projects pages. SECURITY INVOKER on purpose: row-
-- level security decides what each caller sums, so a member only ever gets
-- their own row while owners and admins get the whole workspace.

create function public.member_totals(ws uuid, since timestamptz)
returns table (user_id uuid, tracked_seconds bigint, last_ended_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select e.user_id,
         coalesce(sum(extract(epoch from (e.ended_at - greatest(e.started_at, since)))), 0)::bigint,
         max(e.ended_at)
  from public.time_entries e
  where e.workspace_id = ws and e.deleted_at is null and e.ended_at > since
  group by e.user_id
$$;

create function public.project_totals(ws uuid, since timestamptz)
returns table (project_id uuid, tracked_seconds bigint)
language sql stable security invoker set search_path = '' as $$
  select e.project_id,
         coalesce(sum(extract(epoch from (e.ended_at - greatest(e.started_at, since)))), 0)::bigint
  from public.time_entries e
  where e.workspace_id = ws and e.deleted_at is null and e.ended_at > since
  group by e.project_id
$$;

revoke execute on function public.member_totals(uuid, timestamptz), public.project_totals(uuid, timestamptz) from public, anon;
grant execute on function public.member_totals(uuid, timestamptz), public.project_totals(uuid, timestamptz) to authenticated;
