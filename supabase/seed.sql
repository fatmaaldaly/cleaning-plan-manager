-- =============================================================================
-- Demo seed data
--
-- Run with `npm run seed` in /backend, which first creates these auth accounts
-- and then runs this file:
--   admin@example.com    Layla Hassan   admin   (test admin)
--   staff@example.com    Omar Farouk    staff   (test staff)
--   mona@example.com     Mona Adel      staff
--   youssef@example.com  Youssef Samir  staff
--
-- Creates 13 rooms on 2 floors, 18 schedules and one week of scans (up to now).
-- Every window that has closed is cleaned, except one deliberately missed cleaning:
-- Main Kitchen's morning cleaning two days ago.
--
-- Safe to re-run: it does nothing if rooms already exist. Scans and the audit log are
-- append-only, so start over with `supabase db reset` (local) and re-seed.
-- =============================================================================

do $$
declare
  c_tz         constant text := 'Africa/Cairo';
  v_today      date := (now() at time zone c_tz)::date;
  v_backdate   timestamptz := now() - interval '10 days';
  v_admin      uuid;
  v_omar       uuid;
  v_mona       uuid;
  v_youssef    uuid;
  v_slot       record;
  v_scanned_at timestamptz;
  v_n          integer := 0;
  c_items      constant text[] := array[
    'floors_mopped', 'surfaces_wiped', 'bins_emptied', 'supplies_restocked', 'glass_cleaned'
  ];
begin
  if exists (select 1 from public.rooms) then
    raise notice 'Seed skipped: rooms already exist.';
    return;
  end if;

  select id into v_admin   from auth.users where email = 'admin@example.com';
  select id into v_omar    from auth.users where email = 'staff@example.com';
  select id into v_mona    from auth.users where email = 'mona@example.com';
  select id into v_youssef from auth.users where email = 'youssef@example.com';

  if v_admin is null or v_omar is null or v_mona is null or v_youssef is null then
    raise exception 'Seed accounts are missing. Run `npm run seed` in /backend, which creates them first.';
  end if;

  update public.profiles set role = 'admin' where id = v_admin;

  -- Rooms -------------------------------------------------------------------
  insert into public.rooms (name, floor, created_at, updated_at) values
    ('Reception',        1, v_backdate, v_backdate),
    ('Main Kitchen',     1, v_backdate, v_backdate),
    ('Dining Hall',      1, v_backdate, v_backdate),
    ('Restrooms 1F',     1, v_backdate, v_backdate),
    ('Staff Lounge',     1, v_backdate, v_backdate),
    ('Storage Room',     1, v_backdate, v_backdate),
    ('Meeting Room A',   2, v_backdate, v_backdate),
    ('Meeting Room B',   2, v_backdate, v_backdate),
    ('Open Office',      2, v_backdate, v_backdate),
    ('Restrooms 2F',     2, v_backdate, v_backdate),
    ('Manager Office',   2, v_backdate, v_backdate),
    ('Server Room',      2, v_backdate, v_backdate),
    ('Training Room',    2, v_backdate, v_backdate);

  -- Schedules (local Cairo time) ---------------------------------------------
  insert into public.cleaning_schedules
    (room_id, assigned_to, frequency, weekday, window_start, window_end, created_at, updated_at)
  select r.id, x.assigned_to, x.frequency::public.schedule_frequency, x.weekday,
         x.window_start::time, x.window_end::time, v_backdate, v_backdate
  from (values
    ('Reception',      v_omar,    'daily',    null::smallint, '07:00', '09:00'),
    ('Reception',      v_omar,    'daily',    null,           '19:00', '21:00'),
    ('Main Kitchen',   v_omar,    'daily',    null,           '08:00', '10:00'),
    ('Main Kitchen',   v_omar,    'daily',    null,           '15:00', '17:00'),
    ('Dining Hall',    v_omar,    'daily',    null,           '10:00', '12:00'),
    ('Staff Lounge',   v_omar,    'weekdays', null,           '12:00', '13:00'),
    ('Restrooms 1F',   v_youssef, 'daily',    null,           '09:00', '10:30'),
    ('Restrooms 1F',   v_youssef, 'daily',    null,           '14:00', '15:30'),
    ('Storage Room',   v_youssef, 'weekly',   7,              '11:00', '13:00'),  -- Sundays
    ('Server Room',    v_youssef, 'weekly',   4,              '13:00', '14:00'),  -- Thursdays
    ('Restrooms 2F',   v_youssef, 'daily',    null,           '16:00', '17:30'),
    ('Restrooms 2F',   v_mona,    'daily',    null,           '10:00', '11:00'),
    ('Meeting Room A', v_mona,    'weekdays', null,           '08:00', '09:00'),
    ('Meeting Room B', v_mona,    'weekdays', null,           '08:30', '09:30'),
    ('Manager Office', v_mona,    'weekdays', null,           '07:30', '08:30'),
    ('Open Office',    v_mona,    'weekdays', null,           '17:00', '19:00'),
    ('Training Room',  v_mona,    'weekly',   2,              '14:00', '16:00'),  -- Tuesdays
    ('Training Room',  v_omar,    'weekly',   5,              '18:00', '20:00')   -- Fridays
  ) as x(room_name, assigned_to, frequency, weekday, window_start, window_end)
  join public.rooms r on r.name = x.room_name;

  -- One week of scans --------------------------------------------------------
  -- One scan inside every window that has already closed, in time order so the
  -- audit chain reads chronologically.
  for v_slot in
    select e.*
    from private.expected_cleanings(v_today - 7, v_today, c_tz) e
    where e.window_end < now()
    order by e.window_start
  loop
    -- The one deliberately missed cleaning.
    if v_slot.room_name = 'Main Kitchen'
       and v_slot.slot_date = v_today - 2
       and (v_slot.window_start at time zone c_tz)::time = time '08:00' then
      continue;
    end if;

    v_n := v_n + 1;
    v_scanned_at := v_slot.window_start
      + (v_slot.window_end - v_slot.window_start) * (0.15 + random() * 0.6);

    insert into public.scans (id, room_id, user_id, scanned_at, synced_at, checklist)
    values (
      gen_random_uuid(),
      v_slot.room_id,
      v_slot.assigned_to,
      v_scanned_at,
      -- Every 7th scan was made offline and synced 47 minutes later.
      case when v_n % 7 = 0
           then least(v_scanned_at + interval '47 minutes', now())
           else v_scanned_at + interval '2 seconds'
      end,
      (
        select coalesce(jsonb_agg(item order by ord), '[]'::jsonb)
        from unnest(c_items) with ordinality as t(item, ord)
        where random() < 0.75
      )
    );
  end loop;

  raise notice 'Seeded 13 rooms, 18 schedules and % scans.', v_n;
end;
$$;
