# Cleaning Plan Manager

Cleaners prove each cleaning by scanning a QR code on the room's door, even when the phone is offline.
Admins see what was cleaned, what is overdue, and an audit trail that shows if anyone tampered with it.

| Part | Stack | What it does |
|---|---|---|
| [`mobile/`](mobile/README.md) | Expo, React Native, TypeScript | Staff app: today's rooms, QR scan with checklist and photo, offline queue with automatic sync, history |
| [`backend/`](backend/README.md) | Node.js, Fastify, TypeScript, Zod | REST API for both apps: auth, rooms and schedules, idempotent scans, reports, PDF/CSV export, audit check |
| [`dashboard/`](dashboard/README.md) | React (Vite), TypeScript, Tailwind CSS | Admin web app: KPIs, rooms and schedules, QR printing, proof trail |
| [`supabase/`](supabase/README.md) | PostgreSQL, Supabase Auth and Storage | Schema, Row Level Security, hash-chained audit log, private photo bucket, seed data |

## Videos

- **Walkthrough** (4–5 min): [Watch on Google Drive](https://drive.google.com/file/d/1rNo6k9y_rNqKlSO957nPFvP_4Io73DIb/view?usp=sharing)
- **Strength showcase** (2–3 min, mobile app): [Watch on Google Drive](https://drive.google.com/file/d/1vX6VxJ10UsYq5bafHnUA9kopD249dHT9/view?usp=sharing)

## Test accounts

Created by the seed script (`npm run seed` in `backend/`), with the default passwords from
`backend/.env.example`:

| Role | Email | Password | Use it in |
|---|---|---|---|
| Admin | `admin@example.com` | `LocalAdmin#2026` | Dashboard |
| Staff | `staff@example.com` | `LocalStaff#2026` | Mobile app |

`mona@example.com` and `youssef@example.com` are two more staff accounts with the staff password.
The seed data has 13 rooms on 2 floors, 18 schedules, and a week of scans that includes one missed cleaning.

## Run it locally

Requirements: Node.js 22.22+, Docker Desktop, and the Expo Go app on a phone on the same Wi-Fi.

```bash
# 1. Database: Supabase in Docker
npx supabase start
npx supabase status -o env        # URL and keys for backend/.env

# 2. API: http://localhost:3000
cd backend
npm install
cp .env.example .env              # paste the keys from step 1
npm run seed                      # test accounts and demo data
npm run dev

# 3. Dashboard: http://localhost:5173
cd ../dashboard
npm install
cp .env.example .env
npm run dev

# 4. Mobile app
cd ../mobile
npm install
cp .env.example .env              # EXPO_PUBLIC_API_URL=http://<your computer's LAN IP>:3000
npx expo start                    # open it with Expo Go
```

Each part's README covers its settings in detail. The phone needs your computer's LAN IP instead of
`localhost`; see [Pointing the phone at the API](mobile/README.md#pointing-the-phone-at-the-api).

To try a scan, sign in to the dashboard, open **Rooms & schedules → Print QR codes**, and scan a code
with the app while signed in as the staff member assigned to that room.

## How it fits together

```
 mobile app ──┐                    ┌── Supabase Auth (JWT with a user_role claim)
              ├──► Fastify API ────┼── Postgres (RLS, record_scan(), audit_log hash chain)
 dashboard ───┘                    └── Storage (private scan-photos bucket, signed URLs)
```

- **A cleaning counts only through a QR scan.** Each room's QR code holds a secret token. The API
  accepts a scan only with a valid token, from staff assigned to that room. There is no way to mark a
  room done by hand.
- **Offline first, never counted twice.** The app stores each scan locally with its own UUID and
  timestamp, and syncs when the connection returns. `POST /scans` and `POST /scans/sync` are
  idempotent on that UUID, so retries return the existing scan.
- **Tamper-evident proof trail.** Each audit log entry stores
  `sha256(previous hash + the entry's data)`. `GET /audit/verify` recomputes the chain and reports the
  first entry that doesn't match. The database blocks updates and deletes on scans and the audit log.
- **Two layers of access control.** The API checks the role claim in the JWT on every admin route.
  Postgres Row Level Security enforces the same rules again in the database.
- **One error shape, validated everywhere.** Every route validates its input with Zod, and every
  error is `{ statusCode, error, message }`.
- **Dark and light themes** in both the mobile app and the dashboard, following the system setting
  by default.

## Bonus features

- **Live scan feed.** The dashboard subscribes to new scans with Supabase Realtime, using the admin's own
  token, so the same RLS rules apply. A new scan shows a toast, refreshes the KPIs and is highlighted
  in Recent scans and the proof trail. See [dashboard](dashboard/README.md#live-scan-feed).
- **Overdue push notifications.** Every minute the API looks for windows that just closed without a scan
  and sends one Expo push notification to the assigned staff member's phones. Expo Go on Android
  can't receive remote push (since SDK 53), so there the app schedules the same alert on the phone.
  See [backend](backend/README.md#overdue-push-notifications) and [mobile](mobile/README.md#overdue-alerts).
- **Dark and light themes** on both apps.
