-- =============================================================================
-- Database tests (pgTAP). Run with: npx supabase test db
-- Everything happens in one transaction that is rolled back, so nothing is left behind.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(34);

-- ---------------------------------------------------------------------------
-- Fixtures (as postgres)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'test-admin@test.local', 'authenticated', 'authenticated', '{"name":"Test Admin"}'),
  ('00000000-0000-4000-8000-000000000001', 'test-staff1@test.local', 'authenticated', 'authenticated', '{"name":"Staff One"}'),
  -- tries to make itself admin through sign-up metadata
  ('00000000-0000-4000-8000-000000000002', 'test-staff2@test.local', 'authenticated', 'authenticated', '{"name":"Staff Two","role":"admin"}');

update public.profiles set role = 'admin' where id = '00000000-0000-4000-8000-00000000000a';

insert into public.rooms (id, name, floor, qr_token) values
  ('10000000-0000-4000-8000-000000000001', 'Test Room A', 9, 'tokenAAAAAAAAAAAAAAAAAAAAAAAAAAA'),
  ('10000000-0000-4000-8000-000000000002', 'Test Room B', 9, 'tokenBBBBBBBBBBBBBBBBBBBBBBBBBBB'),
  ('10000000-0000-4000-8000-000000000003', 'Test Room C', 9, 'tokenCCCCCCCCCCCCCCCCCCCCCCCCCCC');
update public.rooms set is_active = false where id = '10000000-0000-4000-8000-000000000003';

insert into public.cleaning_schedules (room_id, assigned_to, frequency, window_start, window_end) values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'daily', '00:00', '23:59'),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', 'daily', '00:00', '23:59');

-- ---------------------------------------------------------------------------
-- Sign-up and token hook
-- ---------------------------------------------------------------------------
select is(
  (select role::text from public.profiles where id = '00000000-0000-4000-8000-000000000002'),
  'staff',
  'sign-up metadata cannot make a user admin'
);
select is(
  (select name from public.profiles where id = '00000000-0000-4000-8000-000000000001'),
  'Staff One',
  'profile name comes from sign-up metadata'
);
select is(
  public.custom_access_token_hook(
    '{"user_id":"00000000-0000-4000-8000-00000000000a","claims":{"sub":"x"}}'::jsonb
  ) #>> '{claims,user_role}',
  'admin',
  'token hook adds user_role = admin'
);
select is(
  public.custom_access_token_hook(
    '{"user_id":"00000000-0000-4000-8000-000000000001","claims":{"sub":"x"}}'::jsonb
  ) #>> '{claims,user_role}',
  'staff',
  'token hook adds user_role = staff'
);
select is(
  (select public from storage.buckets where id = 'scan-photos'),
  false,
  'scan-photos bucket is private'
);

-- ---------------------------------------------------------------------------
-- As staff 1
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  'select qr_token from public.rooms',
  '42501', null,
  'staff cannot read QR tokens'
);
select results_eq(
  'select name from public.rooms order by name',
  array['Test Room A'],
  'staff see only rooms assigned to them'
);
select is(
  (select count(*)::int from public.cleaning_schedules where assigned_to <> auth.uid()),
  0,
  'staff see only their own schedules'
);
select is(
  (public.record_scan('20000000-0000-4000-8000-000000000001', 'tokenAAAAAAAAAAAAAAAAAAAAAAAAAAA', now(), '["floors_mopped","bins_emptied"]') ->> 'created')::boolean,
  true,
  'record_scan creates a scan from a valid QR token'
);
select is(
  (public.record_scan('20000000-0000-4000-8000-000000000001', 'tokenAAAAAAAAAAAAAAAAAAAAAAAAAAA', now(), '[]') ->> 'created')::boolean,
  false,
  'record_scan with the same scan id returns the existing scan'
);
select is(
  (select count(*)::int from public.scans where id = '20000000-0000-4000-8000-000000000001'),
  1,
  'a retried scan is stored once'
);
select is(
  (select checklist from public.scans where id = '20000000-0000-4000-8000-000000000001'),
  '["floors_mopped","bins_emptied"]'::jsonb,
  'a retry does not overwrite the original scan'
);
select throws_ok(
  $$select public.record_scan(gen_random_uuid(), 'tokenBBBBBBBBBBBBBBBBBBBBBBBBBBB', now())$$,
  'CP403', null,
  'cannot record a scan for a room you are not assigned to'
);
select throws_ok(
  $$select public.record_scan(gen_random_uuid(), 'tokenCCCCCCCCCCCCCCCCCCCCCCCCCCC', now())$$,
  'CP404', null,
  'cannot record a scan for an inactive room'
);
select throws_ok(
  $$select public.record_scan(gen_random_uuid(), 'not-a-real-token', now())$$,
  'CP404', null,
  'unknown QR token is rejected'
);
select throws_ok(
  $$select public.record_scan(gen_random_uuid(), 'tokenAAAAAAAAAAAAAAAAAAAAAAAAAAA', now() + interval '1 hour')$$,
  'CP422', null,
  'scan time in the future is rejected'
);
select throws_ok(
  $$select public.record_scan(gen_random_uuid(), 'tokenAAAAAAAAAAAAAAAAAAAAAAAAAAA', now(), '["DROP TABLE"]')$$,
  'CP422', null,
  'invalid checklist is rejected'
);
select throws_ok(
  $$insert into public.scans (id, room_id, user_id, scanned_at)
    values (gen_random_uuid(), '10000000-0000-4000-8000-000000000001', auth.uid(), now())$$,
  '42501', null,
  'staff cannot insert scans directly'
);
select throws_ok(
  $$update public.scans set scanned_at = now() - interval '1 day'$$,
  '42501', null,
  'staff cannot edit scans'
);
select throws_ok(
  $$update public.profiles set role = 'admin' where id = auth.uid()$$,
  '42501', null,
  'staff cannot change their own role'
);
select is(
  (select count(*)::int from public.audit_log),
  0,
  'staff cannot read the audit log'
);
select is(
  (public.attach_scan_photo(
    '20000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000001/20000000-0000-4000-8000-000000000001.jpg'
  ) ->> 'photo_url'),
  '00000000-0000-4000-8000-000000000001/20000000-0000-4000-8000-000000000001.jpg',
  'attach_scan_photo stores the photo path'
);
select lives_ok(
  $$select public.attach_scan_photo(
    '20000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000001/20000000-0000-4000-8000-000000000001.jpg')$$,
  'attaching the same photo again is a no-op'
);
select throws_ok(
  $$select public.attach_scan_photo(
    '20000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000001/20000000-0000-4000-8000-000000000001.png')$$,
  'CP409', null,
  'a proof photo cannot be replaced'
);
select is(
  (select count(*)::int from public.expected_cleanings(current_date, current_date)
   where assigned_to <> auth.uid()),
  0,
  'expected_cleanings shows staff only their own schedules'
);

reset role;

-- ---------------------------------------------------------------------------
-- As staff 2
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$select public.record_scan('20000000-0000-4000-8000-000000000001', 'tokenBBBBBBBBBBBBBBBBBBBBBBBBBBB', now())$$,
  'CP409', null,
  'another user cannot reuse a scan id'
);

reset role;

-- ---------------------------------------------------------------------------
-- As admin
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select ok(
  (select count(*) from public.rooms where name like 'Test Room %') = 3,
  'admin sees every room'
);
select results_eq(
  $$select action::text from public.audit_log
    where scan_id = '20000000-0000-4000-8000-000000000001' order by id$$,
  array['scan.created', 'scan.photo_attached'],
  'audit log records the scan and the photo, and not the retry'
);

reset role;

-- ---------------------------------------------------------------------------
-- Other roles
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok('select id from public.rooms', '42501', null, 'anon cannot read rooms');
reset role;

set local role service_role;
select throws_ok(
  $$insert into public.scans (id, room_id, user_id, scanned_at)
    values (gen_random_uuid(), '10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', now())$$,
  '42501', null,
  'even the service role cannot insert scans directly'
);
reset role;

-- ---------------------------------------------------------------------------
-- Append-only guarantees (as the table owner)
-- ---------------------------------------------------------------------------
select throws_ok('update public.audit_log set action = action', 'CP409', null, 'audit_log rows cannot be updated');
select throws_ok('delete from public.audit_log', 'CP409', null, 'audit_log rows cannot be deleted');
select throws_ok('delete from public.scans', 'CP409', null, 'scans cannot be deleted');

-- ---------------------------------------------------------------------------
-- Hash chain: every entry links to the one before it and its hash recomputes
-- ---------------------------------------------------------------------------
select is(
  (
    select count(*)::int
    from (
      select a.*, lag(a.hash) over (order by a.id) as expected_prev
      from public.audit_log a
    ) x
    join public.scans s on s.id = x.scan_id
    where x.prev_hash <> coalesce(x.expected_prev, repeat('0', 64))
       or x.hash <> encode(extensions.digest(
            x.prev_hash || private.audit_canonical(
              x.id, x.scan_id, x.actor_id, x.action, x.created_at,
              s.room_id, s.user_id, s.scanned_at, s.checklist, s.photo_url),
            'sha256'), 'hex')
  ),
  0,
  'audit hash chain is intact'
);

select * from finish();
rollback;
