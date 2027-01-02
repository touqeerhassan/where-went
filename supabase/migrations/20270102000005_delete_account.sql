-- Account deletion.
--
-- Deleting a row in auth.users used to fail whenever the person owned a
-- workspace or had made an invite, project or task: those references had no
-- ON DELETE rule. delete_account() removes everything that belongs to the
-- person, in the right order, then the auth user itself.
--
-- What goes:
--   * workspaces they own, with everything in them. If such a workspace has
--     other active members, nothing happens unless delete_team_workspaces is
--     true, because that also deletes the teammates' time in it;
--   * their profile, memberships, project assignments, time entries, away
--     periods, running timer and extension sign-in codes, in every workspace;
--   * invite links they made in other workspaces (those links stop working);
--   * their Supabase Auth user, identities and sessions.
-- What stays: projects and tasks they created in other people's workspaces
-- (the creator is cleared), so a team keeps its project list.
--
-- Run by the operator, in the Supabase SQL editor:
--   select public.delete_account_by_email('person@example.com');
-- Only the service role (and the database owner) can call these.

create function public.delete_account(target uuid, delete_team_workspaces boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  shared record;
  n_workspaces int;
  n_entries int;
  n_invites int;
begin
  if not exists (select 1 from auth.users where id = target) then
    raise exception 'No account with id %', target using errcode = 'no_data_found';
  end if;

  -- Serialise against the person joining or being invited while this runs.
  perform 1 from public.profiles where id = target for update;

  if not delete_team_workspaces then
    for shared in
      select w.name, count(m.user_id) as others
      from public.workspaces w
      join public.memberships m on m.workspace_id = w.id and m.status = 'active' and m.user_id <> target
      where w.owner_id = target
      group by w.id, w.name
    loop
      raise exception 'They own "%" with % other member(s). Deleting the account deletes that workspace and all its time. Call again with delete_team_workspaces => true to go ahead.',
        shared.name, shared.others using errcode = 'check_violation';
    end loop;
  end if;

  select count(*) into n_entries from public.time_entries where user_id = target;

  with d as (delete from public.workspaces where owner_id = target returning 1)
  select count(*) into n_workspaces from d;

  with d as (delete from public.invites where created_by = target returning 1)
  select count(*) into n_invites from d;

  update public.projects set created_by = null where created_by = target;
  update public.tasks set created_by = null where created_by = target;

  -- Cascades to the profile and everything keyed on it, and in Supabase to
  -- auth.identities, sessions and refresh tokens.
  delete from auth.users where id = target;

  return jsonb_build_object(
    'deleted_user', target,
    'workspaces_deleted', n_workspaces,
    'own_time_entries_deleted', n_entries,
    'invites_deleted', n_invites
  );
end
$$;

create function public.delete_account_by_email(email text, delete_team_workspaces boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
begin
  select u.id into target from auth.users u where lower(u.email) = lower(delete_account_by_email.email);
  if target is null then
    raise exception 'No account with email %', email using errcode = 'no_data_found';
  end if;
  return public.delete_account(target, delete_team_workspaces);
end
$$;

revoke all on function public.delete_account(uuid, boolean) from public, anon, authenticated;
revoke all on function public.delete_account_by_email(text, boolean) from public, anon, authenticated;
grant execute on function public.delete_account(uuid, boolean) to service_role;
grant execute on function public.delete_account_by_email(text, boolean) to service_role;
