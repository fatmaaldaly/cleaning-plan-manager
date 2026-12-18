# Supabase: database, auth and storage

SQL migrations, access rules and demo data for the Cleaning Plan Manager.

## What's here

| File | Contents |
|---|---|
| `migrations/…01_schema.sql` | Tables: `profiles`, `rooms`, `cleaning_schedules`, `scans`, `audit_log` |
| `migrations/…02_auth.sql` | Profile created on sign-up; access-token hook that adds the `user_role` claim; `is_admin()` |
| `migrations/…03_audit_chain.sql` | Hash-chained audit log; append-only guards on `scans` and `audit_log` |
| `migrations/…04_rls.sql` | Row Level Security and column privileges; Realtime on `scans` |
| `migrations/…05_scans_and_reports.sql` | `record_scan()`, `attach_scan_photo()`, `expected_cleanings()` |
| `migrations/…06_storage.sql` | Private `scan-photos` bucket and its policies |
| `migrations/…18120001_push_notifications.sql` | `push_tokens`, `register_push_token()`, and `overdue_notifications` (each overdue window is notified once) |
| `seed.sql` | 13 rooms on 2 floors, 18 schedules, one week of scans with one missed cleaning |
| `config.jsonc` | Local CLI stack settings (token hook enabled, automatic seeding off) |

## Setup: local (Docker)

Requires Docker Desktop to be running.

```bash
# from the repo root
npx supabase start          # first run downloads the Docker images
npx supabase status -o env  # prints API_URL, ANON_KEY, SERVICE_ROLE_KEY and DB_URL
```

Put those values in `backend/.env` (`ANON_KEY` → `SUPABASE_ANON_KEY`, `SERVICE_ROLE_KEY` →
`SUPABASE_SERVICE_ROLE_KEY`), with `SUPABASE_URL=http://127.0.0.1:55321` and
`DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:55322/postgres`. Then:

```bash
cd backend && npm install && npm run seed
```

To start from scratch: `npx supabase db reset`, then `npm run seed` again.

## Setup: hosted project

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push        # applies the migrations
```

Then in the Supabase dashboard go to **Authentication → Hooks**, add a
**Customize Access Token (JWT) Claims** hook, and choose `public.custom_access_token_hook`.
Without the hook, tokens carry no role and the API rejects every request.

Fill in `backend/.env` (`DATABASE_URL` is under **Project Settings → Database**) and run `npm run seed`.

## Test accounts

Passwords come from `SEED_ADMIN_PASSWORD` / `SEED_STAFF_PASSWORD` in `backend/.env`. With the
defaults from `backend/.env.example`:

| Email | Name | Role | Password |
|---|---|---|---|
| admin@example.com | Layla Hassan | admin | `LocalAdmin#2026` |
| staff@example.com | Omar Farouk | staff | `LocalStaff#2026` |
| mona@example.com | Mona Adel | staff | `LocalStaff#2026` |
| youssef@example.com | Youssef Samir | staff | `LocalStaff#2026` |

## Design notes

**Roles.** Sign-up always creates a `staff` profile. The display name is the only
sign-up field that is trusted. The access-token hook copies the role into the
`user_role` claim, which Fastify checks. RLS checks the live `profiles` row
through `is_admin()`, so a demoted admin loses database access at once.

**Staff never see QR tokens.** `rooms.qr_token` is not granted to `authenticated`.
The anon key ships inside the apps, so without this rule a staff member could read
a room's token and record a cleaning without being there.

**Scans.** These are written only by `record_scan()`. The id comes from the client,
so a retry returns the existing scan (`created: false`) and never makes a second
cleaning. Scans cannot be deleted. A proof photo can be attached once.

**Audit chain.** Each new scan and each attached photo appends an `audit_log` row:

```
hash = sha256_hex(prev_hash || canonical)
canonical = v1|id|scan_id|actor_id|action|created_at_ms|room_id|scan_user_id|scanned_at_ms|checklist|photo
```

The chain covers the scan's own fields, so editing a scan breaks it too. An
advisory lock makes concurrent writers take turns. Triggers block UPDATE, DELETE
and TRUNCATE for every role, including the service role.

**Time windows.** Schedule windows are wall-clock times in `Africa/Cairo`.
`weekdays` means Sunday–Thursday, the Egyptian work week.
`expected_cleanings(from, to)` expands schedules into one row per day and labels
each one `done`, `upcoming`, `due`, `overdue` or `missed`.

**Error codes** raised by the functions, which the API maps to HTTP statuses:
`CP401` not authenticated, `CP403` not assigned to the room, `CP404` not found,
`CP409` conflict, `CP422` invalid input.
