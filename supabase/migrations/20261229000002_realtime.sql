-- Live updates for the web app's My time page (and, later, Tracking now).
-- Realtime applies the same row-level security as queries.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.time_entries, public.active_timers;
  end if;
end
$$;
