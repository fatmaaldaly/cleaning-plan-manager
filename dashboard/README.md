# Cleaning Plan — admin dashboard

The admin web app, built with React 19, Vite, Tailwind CSS v4 and TypeScript. Admins see today's progress,
manage rooms, schedules and QR codes, and review the proof trail of every scan, with PDF and CSV exports.

## Setup

Prerequisites: Node 22.22+ and the [backend](../backend/README.md) running.

```bash
cd dashboard
npm install
cp .env.example .env    # defaults work with the local backend
npm run dev             # http://localhost:5173
```

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Backend URL. The backend's `CORS_ORIGINS` must include `http://localhost:5173`. |
| `VITE_APP_TIMEZONE` | Time zone for showing times and deciding "today". Keep it equal to the backend's `APP_TIMEZONE`. Defaults to `Africa/Cairo`. |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Public Supabase values for the live scan feed: `API_URL` and `ANON_KEY` from `npx supabase status -o env`. Optional: leave them empty and the dashboard works without live updates. |

Only admin accounts can sign in. Staff accounts get a message pointing them to the mobile app, and the API
enforces the role on every admin endpoint as well.

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@example.com` | `LocalAdmin#2026` (the default `SEED_ADMIN_PASSWORD` in `backend/.env.example`) |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on port 5173 |
| `npm run build` | Typecheck (`tsc -b`, strict) and production build to `dist/` |
| `npm run typecheck` | `tsc -b` |
| `npm run lint` | oxlint |
| `npm test` | Vitest unit tests: date and duration formatting, proof trail URL filters, schedule form rules, API client helpers, session storage, redirect safety, QR codes |

## Pages

| Route | Page |
| --- | --- |
| `/login` | Admin sign-in, with "forgot password" |
| `/` | **Overview**: KPI cards (cleanings today, overdue or missed rooms, staff on duty), rooms overdue now, staff on duty, recent scans |
| `/rooms` | **Rooms**: search and floor filter, add rooms, print the QR codes of all active rooms |
| `/rooms/:id` | **Room**: edit, deactivate, schedules (add, edit, deactivate), QR code with print, PNG download and regenerate |
| `/rooms/print` | Print sheet of QR codes, one card per room: every active room, or `?ids=a,b` for specific ones |
| `/proof` | **Proof trail**: every scan with room, staff and period filters, photos, sync delay and audit hash; overdue and missed cleanings; PDF/CSV export; audit chain check |

Every page has loading (skeletons), error (with retry) and empty states, and every action shows a toast.
The layout has a fixed sidebar on desktop and a drawer on tablet and phone. The theme follows the system or
can be set to light or dark.

## How it works

### Session

- **Where the JWT lives.** In `sessionStorage`: it survives a reload but not closing the tab, which limits
  how long a token stays on a shared office computer. It is validated with Zod when read.
- **Expiry.** A timer signs the admin out when the token expires, and the expiry is checked again when the
  tab becomes visible. Any `401` from the API also signs out. The login page then says the session expired
  and returns the admin to the page they were on.

### QR codes

QR codes are generated in the browser and contain `cleaningplan://room/<roomId>?t=<qrToken>`, the format
the mobile app scans. Only the token proves a scan. Regenerating it invalidates the printed code, so the
dashboard asks for confirmation first.

### Proof trail

- **Shareable filters.** The filters live in the URL, so a filtered view can be bookmarked or shared.
- **Scan columns.** Each scan shows when it was scanned and when it reached the server. Scans recorded
  offline are marked with their sync delay.
- **Photos and hashes.** Photos open from short-lived signed URLs. The audit hash can be copied.
- **Audit check.** **Verify audit chain** asks the API to recompute the append-only, hash-chained audit
  log and reports the first broken entry, if any.

### Live scan feed

The overview and the proof trail update as soon as a staff member scans a room. They don't wait
for the next refresh.

- **How it connects.** `features/live/` opens a Supabase Realtime channel for inserts on `scans`. It
  uses the admin's own access token, so Realtime applies the same RLS as the API and a staff token
  would only see that person's scans. The token is set before the channel joins. Without it,
  Realtime checks rows as an anonymous user and sends `401 Unauthorized` instead of the row.
- **What a new scan does.** It shows a toast with the room and the cleaner, refreshes the overview
  and proof trail queries, and highlights the new row for a few seconds.
- **Connection status.** A **Live** pill shows whether the feed is connected. It reads
  **Live updates paused** when the feed can't be reached, and is hidden when the Supabase values
  aren't set.
- **Read-only.** The feed only reads. Scans are still recorded only through the API.

### Times

Times are shown in `VITE_APP_TIMEZONE`, the time zone schedules use, not the browser's. The dashboard,
the reports and the exports always agree.

### Structure

```
src/
  pages/          one component per route
  features/       page-specific components and hooks (overview, rooms, proof)
  components/ui/  design system: Button, Card, Badge, fields, Dialog, skeletons, empty and error states
  components/layout/  sidebar layout
  api/            fetch client, endpoint functions, Zod response schemas, error types
  auth/           session storage, auth provider, route guards
  theme/          light/dark/system theme
  lib/            query client and keys, formatting, QR codes
  config/         environment variables
```

Every API response is validated with Zod. API errors arrive as `{ statusCode, error, message }`, and the
`message` is what the admin sees.
