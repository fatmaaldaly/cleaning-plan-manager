# Cleaning Plan Manager — OrderKing Egypt take-home

Full spec: `docs/Cleaning_Plan_Task.pdf` (read it before big decisions).

## Monorepo layout
- `/mobile` — Expo (latest stable SDK), React Native, TypeScript
- `/backend` — Node.js, Fastify, TypeScript, Zod
- `/dashboard` — React (Vite), TypeScript, Tailwind CSS
- `/supabase` — SQL migrations, RLS policies, seed data
- Each sub-project has its own `README.md` (setup steps) and `.env.example`.

## Hard rules
- TypeScript everywhere, strict mode, no `any`.
- Zod validation on every route.
- Error format everywhere: `{ statusCode, error, message }`.
- Roles: `staff` and `admin`. Enforce with Supabase RLS AND a JWT role claim checked in Fastify.
- All secrets in `.env`; never hardcode keys. Never commit `.env`.
- Scan photos: private Supabase Storage bucket, served via signed URLs.
- A cleaning counts ONLY via QR scan; no manual check-off.

## Data model
- `profiles` (extends auth.users): name, role
- `rooms`: id, name, floor, qr_token (unique), is_active
- `cleaning_schedules`: id, room_id, assigned_to, frequency, window_start, window_end
- `scans`: id (= client scan_id UUID), room_id, user_id, scanned_at, synced_at, checklist, photo_url
- `audit_log` (append-only): id, scan_id, actor_id, action, created_at, prev_hash, hash
  - hash = sha256(prev_hash + canonical row data); `/audit/verify` recomputes the chain.

## Key behaviours
- Offline: scans are queued locally with client UUID + timestamp, show a "pending sync" badge,
  auto-sync on reconnect via `POST /scans/sync`. Both `/scans` and `/scans/sync` are idempotent
  on scan_id: duplicates return the existing scan.
- JWT stored in Expo SecureStore; auto-logout on expiry.
- Every screen/page has loading, error and empty states. UI must look polished (graded 20%).

## Seed data
10+ rooms on 2 floors, schedules, one week of scans including one missed cleaning,
one staff test account and one admin test account.

## Working style
- Build the end-to-end flow first (DB → API → mobile scan → dashboard proof trail), then polish, then bonus
  (Realtime live feed, overdue push notifications, dark/light theme).
- Small commits with clear messages.
