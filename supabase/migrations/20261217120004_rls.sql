-- =============================================================================
-- Row Level Security and table privileges
--
-- Threat model: the anon key ships inside the mobile app and the dashboard, so any
-- signed-in user can query PostgREST directly with their own token. These rules hold
-- even if the Fastify API is skipped entirely.
--
--   staff  → read their own profile, the rooms and schedules assigned to them, their own scans.
--            Scans are written only through public.record_scan() (see reports migration).
--            Staff can NEVER read rooms.qr_token, so they cannot fake a scan without being there.
--   admin  → read everything. Admin writes go through the API with the service role,
--            after Fastify has checked the JWT role claim.
--   anon   → nothing.
-- =============================================================================

alter table public.profiles            enable row level security;
alter table public.rooms               enable row level security;
alter table public.cleaning_schedules  enable row level security;
alter table public.scans               enable row level security;
alter table public.audit_log           enable row level security;

-- ---------------------------------------------------------------------------
-- Privileges (Supabase grants ALL on new tables by default; start from nothing)
-- ---------------------------------------------------------------------------
revoke all on public.profiles, public.rooms, public.cleaning_schedules, public.scans, public.audit_log
  from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;  -- role cannot be self-assigned

-- Every column except qr_token.
grant select (id, name, floor, is_active, created_at, updated_at) on public.rooms to authenticated;

grant select on public.cleaning_schedules to authenticated;
grant select on public.scans to authenticated;
grant select on public.audit_log to authenticated;

-- Even the service role cannot rewrite history: scans are inserted by record_scan()
-- and photos attached by attach_scan_photo(), which run as their owner.
revoke insert, update, delete, truncate on public.scans from service_role;
revoke insert, update, delete, truncate on public.audit_log from service_role;

-- Internal functions are not callable by API roles.
revoke all on all functions in schema private from public, anon, authenticated, service_role;
revoke execute on function public.generate_qr_token() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------

-- profiles
create policy "profiles: read own or admin reads all"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "profiles: update own name"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "profiles: auth server reads roles for the token hook"
  on public.profiles for select to supabase_auth_admin
  using (true);

-- rooms
create policy "rooms: staff read assigned rooms, admin reads all"
  on public.rooms for select to authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1
      from public.cleaning_schedules s
      where s.room_id = rooms.id
        and s.assigned_to = (select auth.uid())
        and s.is_active
    )
  );

-- cleaning_schedules
create policy "schedules: staff read own, admin reads all"
  on public.cleaning_schedules for select to authenticated
  using (assigned_to = (select auth.uid()) or (select public.is_admin()));

-- scans
create policy "scans: staff read own, admin reads all"
  on public.scans for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- audit_log
create policy "audit_log: admin only"
  on public.audit_log for select to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Realtime: the dashboard's live scan feed (bonus). Realtime applies the policies above.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.scans;
  end if;
end;
$$;
