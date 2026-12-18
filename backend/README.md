# Backend: Cleaning Plan Manager API

REST API for the mobile app and the admin dashboard.
Built with Node.js, Fastify 5, TypeScript (strict) and Zod, on Supabase (Postgres, Auth, Storage).

## Setup

Requirements: Node.js 22.18+ and the database from [`/supabase`](../supabase/README.md).

```bash
cd backend
npm install
cp .env.example .env      # then fill in the values (see comments in the file)
npm run seed              # creates the test accounts and demo data (once)
npm run dev               # http://localhost:3000, reloads on change
```

For a local database, run `npx supabase start` from the repo root.
`npx supabase status` then prints the URL and keys for `.env`.

| Script | What it does |
|---|---|
| `npm run dev` | Start with hot reload (`tsx watch`) |
| `npm run build` / `npm start` | Compile to `dist/` and run it |
| `npm run typecheck` | `tsc --noEmit` over source, scripts and tests |
| `npm test` | Unit tests, no database needed |
| `npm run test:integration` | End-to-end tests against a seeded Supabase (writes data, so use local only) |
| `npm run seed` | Create test accounts, then run `supabase/seed.sql` |
| `npm run db:types` | Regenerate `src/types/database.ts` from the local database |

### Test accounts

Created by `npm run seed`, with the passwords from `SEED_ADMIN_PASSWORD` / `SEED_STAFF_PASSWORD`.
These are the defaults in `.env.example`:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `LocalAdmin#2026` |
| Staff | `staff@example.com` | `LocalStaff#2026` |

`mona@example.com` and `youssef@example.com` are two more staff accounts with the staff password.

## Endpoints

Every error response is `{ statusCode, error, message }`. Every route has its body, query and
params validated with Zod. Response bodies are also validated, so fields that aren't in a
route's schema are never sent.

| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/health` | public | Liveness check |
| POST | `/auth/register` | public | Register: name, email, password. Always creates `staff` |
| POST | `/auth/login` | public | Returns `{ session: { accessToken, expiresAt }, user }` |
| POST | `/auth/forgot-password` | public | Sends the Supabase reset email. Always 202, so it can't be used to find accounts |
| GET | `/auth/me` | signed in | Current profile incl. role |
| GET | `/rooms/my` | signed in | Today's (or `?date=`) assigned cleanings with status |
| GET | `/rooms` | admin | All rooms with QR tokens and schedules |
| GET | `/rooms/:id` | admin | One room |
| POST | `/rooms` | admin | Create a room; a unique QR token is generated |
| PATCH | `/rooms/:id` | admin | Rename, move, (de)activate, or `regenerateQrToken: true` |
| POST | `/rooms/:id/schedules` | admin | Add a schedule: frequency, window, assigned staff |
| PATCH | `/schedules/:id` | admin | Update or deactivate (`isActive: false`) a schedule |
| GET | `/staff` | admin | Staff that schedules can be assigned to |
| POST | `/scans` | signed in | Confirm a cleaning by QR token. Idempotent on `scanId` (201 new, 200 duplicate) |
| POST | `/scans/sync` | signed in | Sync up to 100 queued scans; a result for each one |
| POST | `/scans/:id/photo` | owner | Proof photo (`multipart/form-data`, field `photo`, JPEG/PNG/WebP, max 5 MB) |
| GET | `/scans/my` | signed in | Own scan history, paginated (`page`, `pageSize`) |
| GET | `/scans` | admin | All scans: filter by `roomId`, `userId`, `from`, `to`; paginated |
| GET | `/reports/today` | admin | Dashboard KPIs: cleanings today, overdue rooms, staff on duty |
| GET | `/reports/overdue` | admin | Overdue and missed cleanings per schedule (`from`, `to`) |
| GET | `/reports/proof` | admin | Proof export for `roomId` and period, `format=pdf\|csv` |
| GET | `/audit/verify` | admin | Recompute and verify the audit-log hash chain |
| POST | `/me/push-token` | signed in | Register this phone's Expo push token for overdue alerts |
| DELETE | `/me/push-token` | signed in | Remove it (on sign-out) |

`GET /rooms/:id`, `GET /staff` and `GET /reports/today` aren't in the spec. The dashboard needs them.
The push-token routes are for the overdue notifications bonus.

## Structure

```
src/
├── server.ts            # starts the server: env, logger, graceful shutdown
├── app.ts               # buildApp(): plugins and modules (used by tests too)
├── config/env.ts        # .env validated with Zod; fails fast at startup
├── plugins/
│   ├── auth.ts          # JWT verification, request.authContext, requireAdmin
│   ├── context.ts       # env + service-role Supabase client
│   └── error-handler.ts # one error format for everything
├── lib/                 # supabase clients, DB error mapping, time zones, CSV, image sniffing
├── schemas/common.ts    # shared Zod schemas (ids, dates, checklist, statuses)
├── modules/<feature>/   # routes.ts (HTTP) · schemas.ts (Zod) · service.ts (logic)
│   auth · rooms · schedules · staff · scans · reports · audit
└── types/database.ts    # generated from the database schema
test/
├── unit/                # no database
└── integration/         # real HTTP flows against local Supabase
```

## Design decisions

**Two layers of authorization.** Fastify checks the Supabase JWT against the
project's public signing keys (JWKS), and `user_role` (added by the database's access-token
hook) gates admin routes. Most queries then run as the user (`request.authContext.db`), so
Postgres RLS applies as well. The service-role client is used only for what RLS deliberately
hides from users: reading QR tokens, admin writes, Storage uploads and signed URLs. Even then,
only after `requireAdmin` or an ownership check.

**Duplicate scans are stopped in the database.** `POST /scans` and `/scans/sync` call one SQL
function, `record_scan()`. It checks the QR token, the staff member's assignment, the device
clock and the checklist. It then inserts with `ON CONFLICT (id) DO NOTHING`, all in a single
transaction. The phone generates the scan id, so a retry, a double tap or a re-sent offline
batch returns the stored scan instead of a second cleaning. This holds even when two requests
race each other. The sync endpoint processes scans oldest first and reports each one as
`created`, `duplicate` or `rejected`. A database outage fails the whole batch with a 5xx, and
the phone can safely retry it.

**Audit chain checked twice.** Postgres writes the hash chain. `GET /audit/verify` recomputes
it independently in TypeScript (`modules/audit/canonical.ts`). A unit test pins real hashes
produced by Postgres, so the two implementations can't drift apart unnoticed.

**Photos are checked by content.** The file type comes from the first bytes, not from
the client's `Content-Type`. Photos are stored as `<user>/<scan>.<ext>` in a private bucket
and are only ever served through one-hour signed URLs.

**Time zones.** Schedule windows are local Cairo times, including daylight saving. Dates in
queries (`from`, `to`, `date`) are local dates, converted with `Intl`.

## Overdue push notifications

`src/modules/notifications/` runs next to the API (started in `server.ts`, so tests have no timers).
Every `OVERDUE_CHECK_SECONDS` (default 60, `0` turns it off) it:

1. reads today's cleanings that are `overdue`, keeping only windows that closed in the last 30 minutes,
   so a restart doesn't send alerts for windows that closed hours ago;
2. claims each one in `overdue_notifications` (primary key schedule + day, `ON CONFLICT DO NOTHING`),
   so each window is notified once, even with several API instances running;
3. sends one message per registered phone of the assigned staff member through the
   [Expo push service](https://docs.expo.dev/push-notifications/sending-notifications/), in batches of 100;
4. deletes tokens Expo reports as `DeviceNotRegistered`.

Phones register with `POST /me/push-token`. The token is stored by `register_push_token()`, which
moves it to the signed-in user when a phone changes hands. Set `EXPO_ACCESS_TOKEN` only if the Expo
project has enhanced push security turned on.

## Notes

- On a hosted Supabase project with email confirmation on (the default), `/auth/register`
  returns `session: null` and `emailConfirmationRequired: true`.
- Rate limits per IP: 10/min for login and register, 5 per 15 min for password reset,
  20/min for proof exports.
