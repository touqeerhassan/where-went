-- Wherewent Teams: foundation schema.
--
-- Access rules live here, in row-level security, so that no client bug can
-- read or write another workspace's data. Helper functions are SECURITY
-- DEFINER with an empty search_path so policies can check membership without
-- recursing into the policies of the tables they read.
--
-- Roles: owner (created the workspace), admin (manages people and projects,
-- sees all reports), member (tracks on assigned projects, sees own time).

-- ---------------------------------------------------------------- types

create type public.member_role as enum ('owner', 'admin', 'member');

-- --------------------------------------------------------------- tables

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 80),
  owner_id uuid not null references public.profiles (id),
  -- Billing comes later. Recorded now so pricing can follow real usage.
  plan text not null default 'free_beta',
  seat_limit integer check (seat_limit is null or seat_limit > 0),
  stripe_customer_id text,
  created_at timestamptz not null default now()
);

create table public.memberships (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null default 'member',
  status text not null default 'active' check (status in ('active', 'removed')),
  joined_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id) where status = 'active';

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  token_hash text not null unique,
  role public.member_role not null default 'member' check (role <> 'owner'),
  project_ids uuid[] not null default '{}',
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  max_uses integer check (max_uses is null or max_uses > 0),
  uses integer not null default 0,
  revoked_at timestamptz
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  color text not null default 'pine'
    check (color in ('pine', 'cobalt', 'ochre', 'brick', 'plum', 'olive', 'rose', 'slate')),
  archived boolean not null default false,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_workspace_idx on public.projects (workspace_id);

create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  primary key (project_id, user_id)
);
create index project_members_user_idx on public.project_members (user_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 200),
  archived boolean not null default false,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index tasks_project_name_idx on public.tasks (project_id, lower(name));

create table public.time_entries (
  -- Generated on the device, so retried uploads can never duplicate an entry.
  id uuid primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  source text not null check (source in ('timer', 'manual')),
  ended_by text not null check (ended_by in ('stop', 'pause', 'switch', 'idle', 'manual')),
  active_minutes integer not null default 0 check (active_minutes >= 0),
  -- Set by the server whenever times, project or task change after creation.
  edited boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Server receive time, to spot device clocks that are far off.
  received_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (ended_at >= started_at),
  check (ended_at - started_at <= interval '24 hours')
);
create index time_entries_ws_start_idx on public.time_entries (workspace_id, started_at);
create index time_entries_user_start_idx on public.time_entries (user_id, started_at);
create index time_entries_project_idx on public.time_entries (project_id);

create table public.away_periods (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  check (ended_at >= started_at)
);
create index away_periods_ws_start_idx on public.away_periods (workspace_id, started_at);

-- One running timer per person, across all their devices.
create table public.active_timers (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  started_at timestamptz not null,
  updated_at timestamptz not null default now()
);

-- Single-use codes that let the web app connect the extension without
-- sharing its own session (see supabase/functions/extension-login).
create table public.extension_login_codes (
  code_hash text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

-- ------------------------------------------------------ helper functions

create function public.is_member(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.workspace_id = ws and m.user_id = auth.uid() and m.status = 'active'
  )
$$;

create function public.is_manager(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.workspace_id = ws and m.user_id = auth.uid() and m.status = 'active'
      and m.role in ('owner', 'admin')
  )
$$;

create function public.is_active_member_of(ws uuid, uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.workspace_id = ws and m.user_id = uid and m.status = 'active'
  )
$$;

-- Can the current user track time on (and see) this project?
create function public.can_track(pid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.projects p
    join public.memberships m on m.workspace_id = p.workspace_id
      and m.user_id = auth.uid() and m.status = 'active'
    where p.id = pid
      and (m.role in ('owner', 'admin')
           or exists (select 1 from public.project_members pm
                      where pm.project_id = p.id and pm.user_id = auth.uid()))
  )
$$;

create function public.project_in_workspace(pid uuid, ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects p where p.id = pid and p.workspace_id = ws)
$$;

create function public.task_in_project(tid uuid, pid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select tid is null or exists (select 1 from public.tasks t where t.id = tid and t.project_id = pid)
$$;

-- Do two people share an active workspace? (Lets teammates see names and avatars.)
create function public.shares_workspace(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships a
    join public.memberships b on b.workspace_id = a.workspace_id
    where a.user_id = auth.uid() and a.status = 'active'
      and b.user_id = other and b.status = 'active'
  )
$$;

create function public.hash_token(token text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(token, 'UTF8')), 'hex')
$$;

create function public.random_token() returns text
language sql volatile set search_path = '' as $$
  -- Two v4 UUIDs: 244 random bits, URL safe.
  select replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
$$;

-- -------------------------------------------------------------- triggers

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end
$$;

create trigger projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();
create trigger tasks_touch before update on public.tasks
  for each row execute function public.touch_updated_at();

-- Entries: owner, workspace and receive time never change; edits are flagged
-- by the server so a client can't hide them.
create function public.guard_time_entry() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.user_id := old.user_id;
  new.workspace_id := old.workspace_id;
  new.created_at := old.created_at;
  new.received_at := old.received_at;
  new.source := old.source;
  new.updated_at := now();
  new.edited := old.edited
    or new.started_at is distinct from old.started_at
    or new.ended_at is distinct from old.ended_at
    or new.project_id is distinct from old.project_id
    or new.task_id is distinct from old.task_id;
  return new;
end
$$;

create trigger time_entries_guard before update on public.time_entries
  for each row execute function public.guard_time_entry();

create function public.force_entry_defaults() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.edited := false;
  new.received_at := now();
  new.created_at := now();
  new.updated_at := now();
  return new;
end
$$;

create trigger time_entries_defaults before insert on public.time_entries
  for each row execute function public.force_entry_defaults();

-- New account: profile, a personal workspace, and owner membership.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  display text := coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''),
                           nullif(new.raw_user_meta_data ->> 'name', ''),
                           split_part(new.email, '@', 1));
  ws uuid;
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (new.id, new.email, display, new.raw_user_meta_data ->> 'avatar_url');

  insert into public.workspaces (name, owner_id)
  values (left(display || '''s workspace', 80), new.id)
  returning id into ws;

  insert into public.memberships (workspace_id, user_id, role)
  values (ws, new.id, 'owner');
  return new;
end
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------- RLS

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.memberships enable row level security;
alter table public.invites enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.tasks enable row level security;
alter table public.time_entries enable row level security;
alter table public.away_periods enable row level security;
alter table public.active_timers enable row level security;
alter table public.extension_login_codes enable row level security;

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_workspace(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- workspaces (created only by the signup trigger for now)
create policy workspaces_select on public.workspaces for select to authenticated
  using (public.is_member(id));
create policy workspaces_update on public.workspaces for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- memberships: read your workspaces' rosters; changes go through RPCs
create policy memberships_select on public.memberships for select to authenticated
  using (public.is_member(workspace_id));

-- invites: managers only; created through create_invite()
create policy invites_select on public.invites for select to authenticated
  using (public.is_manager(workspace_id));

-- projects
create policy projects_select on public.projects for select to authenticated
  using (public.is_manager(workspace_id) or public.can_track(id));
create policy projects_insert on public.projects for insert to authenticated
  with check (public.is_manager(workspace_id) and created_by = auth.uid());
create policy projects_update on public.projects for update to authenticated
  using (public.is_manager(workspace_id)) with check (public.is_manager(workspace_id));

-- project_members
create policy project_members_select on public.project_members for select to authenticated
  using (public.is_manager(workspace_id) or user_id = auth.uid());
create policy project_members_insert on public.project_members for insert to authenticated
  with check (public.is_manager(workspace_id)
              and public.project_in_workspace(project_id, workspace_id)
              and public.is_active_member_of(workspace_id, user_id));
create policy project_members_delete on public.project_members for delete to authenticated
  using (public.is_manager(workspace_id));

-- tasks
create policy tasks_select on public.tasks for select to authenticated
  using (public.can_track(project_id));
create policy tasks_insert on public.tasks for insert to authenticated
  with check (public.can_track(project_id)
              and public.project_in_workspace(project_id, workspace_id)
              and created_by = auth.uid());
create policy tasks_update on public.tasks for update to authenticated
  using (public.is_manager(workspace_id) or (created_by = auth.uid() and public.can_track(project_id)))
  with check (public.project_in_workspace(project_id, workspace_id) and public.can_track(project_id));

-- time_entries: everyone writes only their own; managers read the workspace
create policy time_entries_select on public.time_entries for select to authenticated
  using (user_id = auth.uid() or public.is_manager(workspace_id));
create policy time_entries_insert on public.time_entries for insert to authenticated
  with check (user_id = auth.uid()
              and public.is_member(workspace_id)
              and public.project_in_workspace(project_id, workspace_id)
              and public.can_track(project_id)
              and public.task_in_project(task_id, project_id));
create policy time_entries_update on public.time_entries for update to authenticated
  using (user_id = auth.uid() and public.is_member(workspace_id))
  with check (user_id = auth.uid()
              and public.project_in_workspace(project_id, workspace_id)
              and public.can_track(project_id)
              and public.task_in_project(task_id, project_id));

-- away_periods
create policy away_select on public.away_periods for select to authenticated
  using (user_id = auth.uid() or public.is_manager(workspace_id));
create policy away_insert on public.away_periods for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(workspace_id));

-- active_timers
create policy active_select on public.active_timers for select to authenticated
  using (user_id = auth.uid() or public.is_manager(workspace_id));
create policy active_insert on public.active_timers for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(workspace_id)
              and public.project_in_workspace(project_id, workspace_id)
              and public.can_track(project_id));
create policy active_update on public.active_timers for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_member(workspace_id)
              and public.project_in_workspace(project_id, workspace_id)
              and public.can_track(project_id));
create policy active_delete on public.active_timers for delete to authenticated
  using (user_id = auth.uid());

-- extension_login_codes: no client access at all (RPCs only)

-- --------------------------------------------------------------- grants

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on public.extension_login_codes from authenticated;
-- Column-level limits: people can't change their email shown to teammates,
-- owners can't change their own plan, and nothing moves between workspaces.
revoke update on public.profiles, public.workspaces, public.projects, public.tasks from authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;
grant update (name) on public.workspaces to authenticated;
grant update (name, color, archived) on public.projects to authenticated;
grant update (name, archived) on public.tasks to authenticated;
-- Membership and invite writes only happen inside the RPCs below.
revoke insert, update, delete on public.memberships, public.invites from authenticated;
revoke insert, delete on public.workspaces from authenticated;
revoke insert, delete on public.profiles from authenticated;

-- ------------------------------------------------------------------ RPCs

-- Create an invite link token. Returns the plain token once; only its hash is stored.
create function public.create_invite(
  ws uuid,
  invite_role public.member_role default 'member',
  expires_in_days integer default 7,
  max_uses integer default null,
  project_ids uuid[] default '{}'
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  token text := public.random_token();
begin
  if not public.is_manager(ws) then
    raise exception 'Only owners and admins can invite people' using errcode = '42501';
  end if;
  if invite_role = 'owner' then
    raise exception 'Invites cannot grant ownership' using errcode = '22023';
  end if;
  if expires_in_days < 1 or expires_in_days > 30 then
    raise exception 'Invite links last between 1 and 30 days' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(project_ids) pid where not public.project_in_workspace(pid, ws)) then
    raise exception 'Every project must belong to this workspace' using errcode = '22023';
  end if;
  insert into public.invites (workspace_id, token_hash, role, project_ids, created_by, expires_at, max_uses)
  values (ws, public.hash_token(token), invite_role, project_ids, auth.uid(),
          now() + make_interval(days => expires_in_days), max_uses);
  return token;
end
$$;

create function public.revoke_invite(invite_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ws uuid;
begin
  select workspace_id into ws from public.invites where id = invite_id;
  if ws is null or not public.is_manager(ws) then
    raise exception 'Invite not found' using errcode = '42501';
  end if;
  update public.invites set revoked_at = coalesce(revoked_at, now()) where id = invite_id;
end
$$;

-- What the join page shows before sign-in. Reveals nothing for a bad token.
create function public.invite_preview(token text)
returns table (workspace_name text, inviter_name text, role public.member_role, expires_at timestamptz, valid boolean)
language sql stable security definer set search_path = '' as $$
  select w.name, p.full_name, i.role, i.expires_at,
         (i.revoked_at is null and i.expires_at > now() and (i.max_uses is null or i.uses < i.max_uses))
  from public.invites i
  join public.workspaces w on w.id = i.workspace_id
  join public.profiles p on p.id = i.created_by
  where i.token_hash = public.hash_token(token)
$$;

create function public.accept_invite(token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.invites%rowtype;
  me uuid := auth.uid();
  existing public.memberships%rowtype;
begin
  if me is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  select * into inv from public.invites where token_hash = public.hash_token(token) for update;
  if not found or inv.revoked_at is not null or inv.expires_at <= now()
     or (inv.max_uses is not null and inv.uses >= inv.max_uses) then
    raise exception 'This invite link is invalid or has expired' using errcode = '22023';
  end if;

  select * into existing from public.memberships where workspace_id = inv.workspace_id and user_id = me;
  if found and existing.status = 'active' then
    return inv.workspace_id; -- already in: don't burn a use or change their role
  end if;

  insert into public.memberships (workspace_id, user_id, role, status, joined_at)
  values (inv.workspace_id, me, inv.role, 'active', now())
  on conflict (workspace_id, user_id)
    do update set role = excluded.role, status = 'active', joined_at = now();

  insert into public.project_members (project_id, user_id, workspace_id)
  select p.id, me, inv.workspace_id
  from public.projects p
  where p.id = any (inv.project_ids) and p.workspace_id = inv.workspace_id
  on conflict do nothing;

  update public.invites set uses = uses + 1 where id = inv.id;
  return inv.workspace_id;
end
$$;

create function public.set_member_role(ws uuid, member uuid, new_role public.member_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_manager(ws) then
    raise exception 'Only owners and admins can change roles' using errcode = '42501';
  end if;
  if new_role = 'owner' then
    raise exception 'Ownership transfer is not supported yet' using errcode = '22023';
  end if;
  if exists (select 1 from public.memberships where workspace_id = ws and user_id = member and role = 'owner') then
    raise exception 'The owner''s role cannot be changed' using errcode = '42501';
  end if;
  update public.memberships set role = new_role
  where workspace_id = ws and user_id = member and status = 'active';
end
$$;

create function public.remove_member(ws uuid, member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_manager(ws) then
    raise exception 'Only owners and admins can remove people' using errcode = '42501';
  end if;
  if exists (select 1 from public.memberships where workspace_id = ws and user_id = member and role = 'owner') then
    raise exception 'The owner cannot be removed' using errcode = '42501';
  end if;
  update public.memberships set status = 'removed' where workspace_id = ws and user_id = member;
  delete from public.project_members where workspace_id = ws and user_id = member;
  delete from public.active_timers where workspace_id = ws and user_id = member;
end
$$;

-- Web app: make a 2-minute single-use code for connecting the extension.
create function public.create_extension_code() returns text
language plpgsql security definer set search_path = '' as $$
declare
  code text := public.random_token();
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  delete from public.extension_login_codes where user_id = auth.uid() and (used_at is not null or expires_at < now());
  insert into public.extension_login_codes (code_hash, user_id, expires_at)
  values (public.hash_token(code), auth.uid(), now() + interval '2 minutes');
  return code;
end
$$;

-- Edge function (service role) only: spend a code, get the account's email.
create function public.consume_extension_code(code text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid;
begin
  update public.extension_login_codes
     set used_at = now()
   where code_hash = public.hash_token(code) and used_at is null and expires_at > now()
  returning user_id into uid;
  if uid is null then
    raise exception 'This sign-in code is invalid or has expired' using errcode = '22023';
  end if;
  return (select email from public.profiles where id = uid);
end
$$;

revoke execute on function public.consume_extension_code(text) from public, anon, authenticated;
grant execute on function public.consume_extension_code(text) to service_role;
grant execute on function public.invite_preview(text) to anon, authenticated;
