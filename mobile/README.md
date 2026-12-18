# Cleaning Plan — mobile app

The staff app is built with Expo (SDK 58), Expo Router and TypeScript. Staff sign in and see the rooms
assigned to them today. They record a cleaning by scanning the room's QR code, then tick a checklist
and can add a proof photo. Scans work offline and sync automatically.

## Setup

Prerequisites: Node 22.18+, the [backend](../backend/README.md) running, and the Expo Go app on a phone on the same Wi-Fi.

```bash
cd mobile
npm install
cp .env.example .env    # then set EXPO_PUBLIC_API_URL (see below)
npx expo start          # scan the QR code with Expo Go (Android) or the Camera app (iOS)
```

### Pointing the phone at the API

A phone can't reach `localhost` on your computer, so use the computer's LAN IP. Find it with `ipconfig` on
Windows or `ipconfig getifaddr en0` on macOS.

| File | Variable | Example |
| --- | --- | --- |
| `mobile/.env` | `EXPO_PUBLIC_API_URL` | `http://192.168.1.20:3000` |
| `backend/.env` | `HOST` | `0.0.0.0` (listen on the network, not just localhost) |
| `backend/.env` | `SUPABASE_PUBLIC_URL` | `http://192.168.1.20:55321` for the local stack, so the signed photo URLs the API returns open on the phone |

Keep `SUPABASE_URL` in `backend/.env` at `http://127.0.0.1:55321`. The API only accepts access tokens
whose issuer matches it, and the local stack issues them from `127.0.0.1`.

On Windows, allow Node through the firewall for private networks the first time it asks.

### Test accounts

These come from the backend's seed script (`npm run seed` in `backend/`):

| Role | Email | Password |
| --- | --- | --- |
| Staff | `staff@example.com` | `LocalStaff#2026` |
| Admin | `admin@example.com` | `LocalAdmin#2026` |

These are the defaults from `backend/.env.example`; if you changed `SEED_*_PASSWORD`, use yours.

The admin account can also sign in to the app, but rooms are assigned to staff.

Room QR codes are printed from the admin dashboard. Each code contains
`cleaningplan://room/<roomId>?t=<qrToken>`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Expo dev server |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm run lint` | `expo lint` (ESLint, Expo config) |
| `npm test` | Vitest unit tests: QR parsing, room status merging, the offline sync engine, helpers |

Typed routes: `npx expo start` generates `.expo/types/router.d.ts`. Start it once before running the
typecheck, so `router.push` and `<Link>` targets are checked against the real routes.

## Screens

| Route | Screen |
| --- | --- |
| `(auth)/login`, `register`, `forgot-password` | Sign in, create a staff account, request a password reset |
| `(app)/(tabs)/index` | **Rooms**: today's assigned rooms with progress, search, floor and status filters, pull to refresh |
| `(app)/(tabs)/scan` | **Scan**: QR scanner with flashlight; the camera runs only while the tab is visible |
| `(app)/confirm` | Checklist and optional proof photo for the scanned room |
| `(app)/done` | Live result: synced, saved offline, or rejected and why |
| `(app)/(tabs)/history` | Verified scans by day (infinite scroll), plus scans still on the phone |
| `(app)/(tabs)/profile` | Account, sync status and "Sync now", light/dark/system theme, sign out |

Every screen has loading (skeletons), error (with retry) and empty states.

## How it works

### A cleaning counts only through a QR scan

The scanner reads the room's QR code and records the time of the read as `scannedAt`. There is no other
way to mark a room as done. The server checks the QR token and that the user is assigned to the room,
and it rejects anything else. The app never sees the token except by scanning it.

### Offline first

- **Queued locally first.** Every scan goes into a local SQLite queue (`src/offline/`) before anything is
  sent. It gets a client-generated UUID, which the server keeps as the scan's id.
- **Sync triggers.** A sync engine (`sync-engine.ts`) sends the queue when the connection comes back,
  when the app returns to the foreground, right after each new scan, and every 30 s while anything is
  waiting.
- **Single scans and backlogs.** One scan goes to `POST /scans`; a backlog goes to `POST /scans/sync`
  in batches of 100.
- **Safe to retry.** Both endpoints are idempotent on the scan id, so retrying after a timeout or a
  crash never counts a cleaning twice.
- **Photos.** A proof photo is copied into app storage, uploaded after its scan syncs, then deleted
  from the phone.
- **What the user sees.** Rooms scanned offline show a **Pending sync** badge, and the History tab
  shows a count of scans waiting. A rejected scan (for example, a room you aren't assigned to) shows
  the server's reason.
- **Offline room list.** The last known room list is cached, so the Rooms tab still works offline.

### Overdue alerts

When one of your rooms' windows closes without a scan, you get a notification. Tapping it opens
today's rooms, with the overdue room at the top. The Profile tab shows whether alerts are on, and
offers to turn them on if they're off.

- **Remote push** (development or store builds with an EAS project): the app registers its Expo push
  token with `POST /me/push-token`, and the API sends the alert. This works with the app closed, and
  it follows schedule changes made after the phone last synced.
- **On-device fallback** (Expo Go on Android, which has no remote push since SDK 53, or no EAS
  project yet): the app schedules one local notification per open window, a minute after the window
  closes. It updates or cancels them whenever the room list or the local scans change.
- **Sign-out.** Signing out removes the token and cancels any scheduled alerts, so a shared phone
  doesn't alert the previous user.

To turn on remote push, link the app to an EAS project with `npx eas-cli init`. That adds
`extra.eas.projectId` to `app.json`. Then make a development build; Expo Go on Android can't do this.

### Session

- **Where the JWT lives.** The JWT is stored in Expo SecureStore (Keychain or Keystore), in the
  "this device only, after first unlock" class.
- **Expiry.** The app signs out automatically when the token expires: a timer runs while the app is
  open, and the expiry is checked again whenever the app returns to the foreground. Any `401` from
  the API also signs the user out. The login screen then explains that the session expired.
- **Sign-out.** Signing out clears the token and all cached data. Scans that haven't synced stay
  queued for that account.

### Structure

```
src/
  app/            routes only (Expo Router)
  api/            fetch client, endpoint functions, Zod response schemas, error types
  auth/           session storage and the auth provider
  offline/        SQLite queue, sync engine and provider, photo files, network state
  features/       screen-specific components and hooks (rooms, scan, history, auth, sync, notifications)
  components/ui/  design system: Text, Button, Card, TextField, Banner, StatusBadge, skeletons, states
  theme/          design tokens (light and dark) and the theme provider
  lib/            query client, query keys, formatting
test/             Vitest unit tests
```

Every API response is validated with Zod. API errors arrive as `{ statusCode, error, message }`, and the
`message` is what the user sees.

## Native modules

Everything used is included in Expo Go:

- `expo-camera`
- `expo-image-picker`
- `expo-sqlite`
- `expo-secure-store`
- `expo-file-system`
- `expo-haptics`
- `expo-crypto`
- `@react-native-community/netinfo`
- `expo-notifications` (local notifications only in Expo Go on Android; remote push needs a development build)

To build a standalone app, use EAS (`npx eas-cli@latest build`).
