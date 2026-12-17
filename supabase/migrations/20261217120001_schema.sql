-- =============================================================================
-- Core schema: profiles, rooms, cleaning_schedules, scans, audit_log
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- Internal helpers live in `private`, which PostgREST does not expose.
create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('staff', 'admin');

-- daily    = every day
-- weekdays = Sunday–Thursday (the Egyptian work week)
-- weekly   = once a week, on `weekday` (ISO: 1 = Monday … 7 = Sunday)
create type public.schedule_frequency as enum ('daily', 'weekdays', 'weekly');

create type public.audit_action as enum ('scan.created', 'scan.photo_attached');

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 24 random bytes as base64url: 32 characters, not guessable.
create function public.generate_qr_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_');
$$;

-- A checklist is a JSON array of up to 20 item keys, e.g. ["floors_mopped", "bins_emptied"].
-- Keys are restricted to [a-z0-9_] so they can be joined safely in the audit hash.
create function public.is_valid_checklist(items jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when items is null or jsonb_typeof(items) <> 'array' then false
    when jsonb_array_length(items) > 20 then false
    else not exists (
      select 1
      from jsonb_array_elements(items) as e(value)
      where jsonb_typeof(e.value) <> 'string'
         or (e.value #>> '{}') !~ '^[a-z][a-z0-9_]{0,39}$'
    )
  end;
$$;

-- ---------------------------------------------------------------------------
-- profiles (extends auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 100),
  role        public.app_role not null default 'staff',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- rooms
-- ---------------------------------------------------------------------------
create table public.rooms (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 100),
  floor       smallint not null check (floor between -5 and 200),
  qr_token    text not null unique default public.generate_qr_token()
              check (qr_token ~ '^[A-Za-z0-9_-]{32}$'),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create unique index rooms_name_floor_key on public.rooms (lower(name), floor);

create trigger rooms_set_updated_at
  before update on public.rooms
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- cleaning_schedules
-- ---------------------------------------------------------------------------
create table public.cleaning_schedules (
  id            uuid primary key default gen_random_uuid(),
  room_id       uuid not null references public.rooms (id) on delete restrict,
  assigned_to   uuid not null references public.profiles (id) on delete restrict,
  frequency     public.schedule_frequency not null,
  weekday       smallint check (weekday between 1 and 7),
  window_start  time not null,
  window_end    time not null,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint cleaning_schedules_window_order check (window_end > window_start),
  constraint cleaning_schedules_weekday_matches_frequency
    check ((frequency = 'weekly') = (weekday is not null))
);

create index cleaning_schedules_room_id_idx on public.cleaning_schedules (room_id);
create index cleaning_schedules_assigned_to_idx on public.cleaning_schedules (assigned_to) where is_active;

create trigger cleaning_schedules_set_updated_at
  before update on public.cleaning_schedules
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- scans: one row per QR scan. Rows are never deleted; only a missing photo can be added.
-- ---------------------------------------------------------------------------
create table public.scans (
  id          uuid primary key,            -- the client's scan_id: retries reuse it
  room_id     uuid not null references public.rooms (id) on delete restrict,
  user_id     uuid not null references public.profiles (id) on delete restrict,
  scanned_at  timestamptz not null,        -- device time of the scan
  synced_at   timestamptz not null default now(), -- server time the scan arrived
  checklist   jsonb not null default '[]'::jsonb check (public.is_valid_checklist(checklist)),
  -- Storage object path in the private `scan-photos` bucket: "<user_id>/<scan_id>.<ext>".
  -- Named photo_url to match the spec; clients receive short-lived signed URLs, never this path.
  photo_url   text check (photo_url ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'),
  constraint scans_not_in_future check (scanned_at <= synced_at + interval '5 minutes')
);

create index scans_room_scanned_at_idx on public.scans (room_id, scanned_at desc);
create index scans_user_scanned_at_idx on public.scans (user_id, scanned_at desc);
create index scans_scanned_at_idx on public.scans (scanned_at desc);

-- Timestamps are kept to the millisecond so the audit hash can be recomputed
-- exactly in JavaScript, whose Date has millisecond precision.
create function private.scans_normalize()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.scanned_at := date_trunc('milliseconds', new.scanned_at);
  new.synced_at  := date_trunc('milliseconds', coalesce(new.synced_at, now()));
  return new;
end;
$$;

create trigger scans_normalize
  before insert on public.scans
  for each row execute function private.scans_normalize();

-- ---------------------------------------------------------------------------
-- audit_log: append-only hash chain (see 20261217120003_audit_chain.sql)
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id          bigint generated always as identity primary key,
  scan_id     uuid not null references public.scans (id) on delete restrict,
  actor_id    uuid not null references public.profiles (id) on delete restrict,
  action      public.audit_action not null,
  created_at  timestamptz not null,
  prev_hash   text not null check (prev_hash ~ '^[0-9a-f]{64}$'),
  hash        text not null unique check (hash ~ '^[0-9a-f]{64}$')
);

create index audit_log_scan_id_idx on public.audit_log (scan_id);
create index audit_log_created_at_idx on public.audit_log (created_at desc);
