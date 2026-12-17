-- =============================================================================
-- Tamper-evident audit log
--
--   hash = sha256_hex(prev_hash || canonical)
--
-- canonical (version v1) is these fields joined with '|', in this order:
--   'v1', id, scan_id, actor_id, action, created_at_ms,
--   room_id, scan_user_id, scanned_at_ms, checklist (keys joined with ','),
--   photo_url (only for 'scan.photo_attached', otherwise '')
-- where *_ms are Unix epoch milliseconds. The first entry uses 64 zeros as prev_hash.
--
-- The scan's fields are part of the hash, so editing a scan (not only its audit
-- row) also breaks the chain. GET /audit/verify recomputes this in TypeScript.
-- KEEP THE TWO IMPLEMENTATIONS IN SYNC: backend/src/modules/audit/canonical.ts
-- =============================================================================

create function private.epoch_ms(ts timestamptz)
returns bigint
language sql
immutable
set search_path = ''
as $$
  select floor(extract(epoch from ts) * 1000)::bigint;
$$;

create function private.audit_canonical(
  p_id          bigint,
  p_scan_id     uuid,
  p_actor_id    uuid,
  p_action      public.audit_action,
  p_created_at  timestamptz,
  p_room_id     uuid,
  p_user_id     uuid,
  p_scanned_at  timestamptz,
  p_checklist   jsonb,
  p_photo_url   text
)
returns text
language sql
stable
set search_path = ''
as $$
  select concat_ws('|',
    'v1',
    p_id::text,
    p_scan_id::text,
    p_actor_id::text,
    p_action::text,
    private.epoch_ms(p_created_at)::text,
    p_room_id::text,
    p_user_id::text,
    private.epoch_ms(p_scanned_at)::text,
    (
      select coalesce(string_agg(e.value, ',' order by e.ord), '')
      from jsonb_array_elements_text(p_checklist) with ordinality as e(value, ord)
    ),
    case when p_action = 'scan.photo_attached' then coalesce(p_photo_url, '') else '' end
  );
$$;

-- Appends one entry. A transaction-level advisory lock makes concurrent writers
-- take turns, so each entry links to the entry committed just before it.
create function private.append_audit_entry(
  p_scan    public.scans,
  p_action  public.audit_action,
  p_actor   uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev_hash  text;
  v_id         bigint;
  v_created_at timestamptz := date_trunc('milliseconds', clock_timestamp());
  v_canonical  text;
begin
  perform pg_advisory_xact_lock(7262001);  -- constant key: "audit_log chain"

  select a.hash into v_prev_hash
  from public.audit_log a
  order by a.id desc
  limit 1;

  v_prev_hash := coalesce(v_prev_hash, repeat('0', 64));
  v_id := nextval(pg_get_serial_sequence('public.audit_log', 'id'));

  v_canonical := private.audit_canonical(
    v_id, p_scan.id, p_actor, p_action, v_created_at,
    p_scan.room_id, p_scan.user_id, p_scan.scanned_at, p_scan.checklist, p_scan.photo_url
  );

  insert into public.audit_log (id, scan_id, actor_id, action, created_at, prev_hash, hash)
  overriding system value
  values (
    v_id, p_scan.id, p_actor, p_action, v_created_at, v_prev_hash,
    encode(extensions.digest(v_prev_hash || v_canonical, 'sha256'), 'hex')
  );
end;
$$;

-- Writes an audit entry for every new scan and for every photo attached to a scan.
create function private.scans_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.append_audit_entry(new, 'scan.created', coalesce(auth.uid(), new.user_id));
  elsif tg_op = 'UPDATE' and old.photo_url is null and new.photo_url is not null then
    perform private.append_audit_entry(new, 'scan.photo_attached', coalesce(auth.uid(), new.user_id));
  end if;
  return null;
end;
$$;

create trigger scans_audit
  after insert or update of photo_url on public.scans
  for each row execute function private.scans_audit();

-- ---------------------------------------------------------------------------
-- Append-only guards. These apply even to the service role and to the table owner.
-- ---------------------------------------------------------------------------

-- scans: no deletes. Updates may only set photo_url once and must change nothing else.
create function private.scans_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op in ('DELETE', 'TRUNCATE') then
    raise exception 'Scans are permanent records and cannot be deleted'
      using errcode = 'CP409';
  end if;

  if old.photo_url is not null
     or new.photo_url is null
     or (new.id, new.room_id, new.user_id, new.scanned_at, new.synced_at, new.checklist)
        is distinct from
        (old.id, old.room_id, old.user_id, old.scanned_at, old.synced_at, old.checklist)
  then
    raise exception 'Scans are immutable; only a missing proof photo can be attached'
      using errcode = 'CP409';
  end if;

  return new;
end;
$$;

create trigger scans_guard_row
  before update or delete on public.scans
  for each row execute function private.scans_guard();

create trigger scans_guard_truncate
  before truncate on public.scans
  for each statement execute function private.scans_guard();

-- audit_log: no updates, deletes or truncates, ever.
create function private.audit_log_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log is append-only'
    using errcode = 'CP409';
end;
$$;

create trigger audit_log_guard_row
  before update or delete on public.audit_log
  for each row execute function private.audit_log_guard();

create trigger audit_log_guard_truncate
  before truncate on public.audit_log
  for each statement execute function private.audit_log_guard();
