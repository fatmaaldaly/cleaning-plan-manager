-- =============================================================================
-- Scan recording and schedule reporting
--
-- Errors use custom SQLSTATE codes that the API maps to HTTP statuses:
--   CP401 not authenticated     CP403 not assigned to room   CP404 unknown room / scan
--   CP409 conflict              CP422 invalid input
-- =============================================================================

-- ---------------------------------------------------------------------------
-- record_scan: the ONLY way a cleaning is recorded. Runs as the signed-in user (auth.uid()).
-- Idempotent on p_id: calling again with the same scan id returns the stored scan
-- with created = false, so offline retries and batch re-syncs never double count.
-- Returns {"created": boolean, "scan": scans row}.
-- ---------------------------------------------------------------------------
create function public.record_scan(
  p_id          uuid,
  p_qr_token    text,
  p_scanned_at  timestamptz,
  p_checklist   jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_scan     public.scans;
  v_room_id  uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = 'CP401';
  end if;

  -- 1. Idempotency: a scan id we already have is a retry, not a new cleaning.
  select * into v_scan from public.scans s where s.id = p_id;
  if found then
    if v_scan.user_id <> v_uid then
      raise exception 'This scan id is already used by another account' using errcode = 'CP409';
    end if;
    return jsonb_build_object('created', false, 'scan', to_jsonb(v_scan));
  end if;

  -- 2. The QR token must belong to an active room.
  select r.id into v_room_id
  from public.rooms r
  where r.qr_token = p_qr_token
    and r.is_active;

  if v_room_id is null then
    raise exception 'This QR code does not belong to an active room' using errcode = 'CP404';
  end if;

  -- 3. Staff can only clean rooms they are scheduled for.
  if not exists (
    select 1
    from public.cleaning_schedules s
    where s.room_id = v_room_id
      and s.assigned_to = v_uid
      and s.is_active
  ) then
    raise exception 'You are not assigned to this room' using errcode = 'CP403';
  end if;

  -- 4. Sanity-check the device clock and the checklist.
  if p_scanned_at is null or p_scanned_at > now() + interval '5 minutes' then
    raise exception 'Scan time is in the future; check the device clock' using errcode = 'CP422';
  end if;
  if p_scanned_at < now() - interval '30 days' then
    raise exception 'Scan is older than 30 days and can no longer be synced' using errcode = 'CP422';
  end if;
  if not public.is_valid_checklist(coalesce(p_checklist, '[]'::jsonb)) then
    raise exception 'Invalid checklist' using errcode = 'CP422';
  end if;

  -- 5. Insert. ON CONFLICT covers two requests with the same id arriving at once.
  insert into public.scans (id, room_id, user_id, scanned_at, checklist)
  values (p_id, v_room_id, v_uid, p_scanned_at, coalesce(p_checklist, '[]'::jsonb))
  on conflict (id) do nothing
  returning * into v_scan;

  if not found then
    select * into v_scan from public.scans s where s.id = p_id;
    if v_scan.user_id <> v_uid then
      raise exception 'This scan id is already used by another account' using errcode = 'CP409';
    end if;
    return jsonb_build_object('created', false, 'scan', to_jsonb(v_scan));
  end if;

  return jsonb_build_object('created', true, 'scan', to_jsonb(v_scan));
end;
$$;

revoke execute on function public.record_scan(uuid, text, timestamptz, jsonb) from public, anon, service_role;
grant execute on function public.record_scan(uuid, text, timestamptz, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- attach_scan_photo: records the Storage path of a proof photo the API has already uploaded.
-- A photo can be set once. Repeating the same path is a no-op, so retries are safe.
-- ---------------------------------------------------------------------------
create function public.attach_scan_photo(p_scan_id uuid, p_path text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_scan  public.scans;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = 'CP401';
  end if;

  select * into v_scan
  from public.scans s
  where s.id = p_scan_id
  for update;

  if not found or v_scan.user_id <> v_uid then
    raise exception 'Scan not found' using errcode = 'CP404';
  end if;

  if p_path is null
     or p_path !~ ('^' || v_uid::text || '/' || p_scan_id::text || '\.(jpg|png|webp)$') then
    raise exception 'Invalid photo path' using errcode = 'CP422';
  end if;

  if v_scan.photo_url is not null then
    if v_scan.photo_url = p_path then
      return to_jsonb(v_scan);
    end if;
    raise exception 'This scan already has a photo' using errcode = 'CP409';
  end if;

  update public.scans s
  set photo_url = p_path
  where s.id = p_scan_id
  returning * into v_scan;

  return to_jsonb(v_scan);
end;
$$;

revoke execute on function public.attach_scan_photo(uuid, text) from public, anon, service_role;
grant execute on function public.attach_scan_photo(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Expected cleanings: one row per schedule per day it applies, matched to the first
-- scan of that room inside the time window.
--
-- status:
--   done      a scan of the room landed inside the window
--   upcoming  window has not opened yet
--   due       window is open now
--   overdue   window closed earlier today with no scan
--   missed    window closed on an earlier day with no scan
--
-- Windows are local wall-clock times in p_tz (default Africa/Cairo).
-- A schedule counts from the local day it was created. An inactive schedule or room
-- counts until the local day it was last updated, which is when it was deactivated.
-- ---------------------------------------------------------------------------
create function private.expected_cleanings(
  p_from  date,
  p_to    date,
  p_tz    text default 'Africa/Cairo'
)
returns table (
  schedule_id    uuid,
  room_id        uuid,
  room_name      text,
  floor          smallint,
  assigned_to    uuid,
  assignee_name  text,
  frequency      public.schedule_frequency,
  slot_date      date,
  window_start   timestamptz,
  window_end     timestamptz,
  status         text,
  scan_id        uuid,
  scanned_at     timestamptz,
  scanned_by     uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  with days as (
    select d::date as slot_date
    from generate_series(p_from, p_to, interval '1 day') as d
  ),
  slots as (
    select
      s.id            as schedule_id,
      r.id            as room_id,
      r.name          as room_name,
      r.floor,
      s.assigned_to,
      p.name          as assignee_name,
      s.frequency,
      d.slot_date,
      (d.slot_date + s.window_start) at time zone p_tz as window_start,
      (d.slot_date + s.window_end)   at time zone p_tz as window_end
    from public.cleaning_schedules s
    join public.rooms r    on r.id = s.room_id
    join public.profiles p on p.id = s.assigned_to
    cross join days d
    where d.slot_date >= (s.created_at at time zone p_tz)::date
      and (s.is_active or d.slot_date < (s.updated_at at time zone p_tz)::date)
      and (r.is_active or d.slot_date < (r.updated_at at time zone p_tz)::date)
      and case s.frequency
            when 'daily'    then true
            when 'weekdays' then extract(isodow from d.slot_date) in (7, 1, 2, 3, 4)  -- Sun–Thu
            when 'weekly'   then extract(isodow from d.slot_date) = s.weekday
          end
  )
  select
    sl.schedule_id, sl.room_id, sl.room_name, sl.floor, sl.assigned_to, sl.assignee_name,
    sl.frequency, sl.slot_date, sl.window_start, sl.window_end,
    case
      when sc.id is not null            then 'done'
      when now() < sl.window_start      then 'upcoming'
      when now() <= sl.window_end       then 'due'
      when sl.slot_date >= (now() at time zone p_tz)::date then 'overdue'
      else 'missed'
    end as status,
    sc.id, sc.scanned_at, sc.user_id
  from slots sl
  left join lateral (
    select x.id, x.scanned_at, x.user_id
    from public.scans x
    where x.room_id = sl.room_id
      and x.scanned_at between sl.window_start and sl.window_end
    order by x.scanned_at
    limit 1
  ) sc on true
  order by sl.window_start, sl.room_name;
$$;

-- Public wrapper with access control: admins (and the service role) see every schedule,
-- staff see only their own. The range is capped at a year so one call stays cheap.
create function public.expected_cleanings(
  p_from  date,
  p_to    date,
  p_tz    text default 'Africa/Cairo'
)
returns table (
  schedule_id    uuid,
  room_id        uuid,
  room_name      text,
  floor          smallint,
  assigned_to    uuid,
  assignee_name  text,
  frequency      public.schedule_frequency,
  slot_date      date,
  window_start   timestamptz,
  window_end     timestamptz,
  status         text,
  scan_id        uuid,
  scanned_at     timestamptz,
  scanned_by     uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_is_service boolean := coalesce(auth.jwt() ->> 'role', '') = 'service_role';
  v_is_admin   boolean := public.is_admin();
  v_uid        uuid := auth.uid();
begin
  if not v_is_service and v_uid is null then
    raise exception 'Not authenticated' using errcode = 'CP401';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'Invalid date range' using errcode = 'CP422';
  end if;
  if p_to - p_from > 366 then
    raise exception 'Date range cannot exceed one year' using errcode = 'CP422';
  end if;

  return query
    select e.*
    from private.expected_cleanings(p_from, p_to, p_tz) e
    where v_is_service or v_is_admin or e.assigned_to = v_uid;
end;
$$;

revoke execute on function public.expected_cleanings(date, date, text) from public, anon;
grant execute on function public.expected_cleanings(date, date, text) to authenticated, service_role;

revoke all on all functions in schema private from public, anon, authenticated, service_role;
