-- Least privilege for functions. Postgres grants EXECUTE to PUBLIC by default,
-- which lets anon call every function over /rest/v1/rpc. None of them do
-- anything for an anonymous caller (each checks auth.uid()), but they should
-- not be reachable at all. Signed-in users keep EXECUTE on the helpers because
-- row-level security policies call them with the caller's privileges.

revoke execute on all functions in schema public from public, anon;

-- Only the join page's preview is meant for visitors who aren't signed in.
grant execute on function public.invite_preview(text) to anon;

grant execute on function
  public.is_member(uuid),
  public.is_manager(uuid),
  public.is_active_member_of(uuid, uuid),
  public.can_track(uuid),
  public.project_in_workspace(uuid, uuid),
  public.task_in_project(uuid, uuid),
  public.shares_workspace(uuid),
  public.hash_token(text),
  public.random_token(),
  public.invite_preview(text),
  public.create_invite(uuid, public.member_role, integer, integer, uuid[]),
  public.revoke_invite(uuid),
  public.accept_invite(text),
  public.set_member_role(uuid, uuid, public.member_role),
  public.remove_member(uuid, uuid),
  public.create_extension_code()
to authenticated;

-- Trigger functions run as the table owner; nobody needs to call them directly.
revoke execute on function public.handle_new_user(), public.guard_time_entry(),
  public.force_entry_defaults(), public.touch_updated_at() from authenticated;

grant execute on function public.consume_extension_code(text) to service_role;

-- Functions created later are not executable by anon unless granted explicitly.
alter default privileges in schema public revoke execute on functions from public, anon;
