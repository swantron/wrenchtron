# Wrenchtron

[![watchtron](https://img.shields.io/endpoint?url=https%3A%2F%2Fwatch.swantron.com%2Fbadge%2Fwrenchtron)](https://watch.swantron.com/)

**Live app:** [wrenchtron.com](https://wrenchtron.com) · [Demo (no login required)](https://wrenchtron.com/demo)

A maintenance log for everything a household keeps running: the truck, the mower, the side-by-side. Tracks service history with photos, works out what's due next, and surfaces NHTSA safety recalls.

---

## Features

- **One garage at any size** — cards for a handful of vehicles, a searchable table with sites and status for a lot of them
- **Reminders** — adds what's due to the phone's calendar, a week ahead and on the day
- **Shared** — invite people as managers or members; everyone logs from their own phone
- **8 vehicle types**, each with type-appropriate service intervals and fields; paste a list to import
- **Smart service scheduling** — mileage-based, time-based, seasonal, and calendar-month intervals; composite (whichever comes first) also supported
- **Maintenance history** — several services per visit, with cost, labelled photos, and typed details (oil change, tires, brakes, etc.); CSV export
- **The service sticker** — every vehicle carries its next job, like the oil-change sticker on a windshield
- **Due** — one list of everything overdue, due soon, and coming up by month
- **NHTSA recall integration** — automatic recall lookup by make, model, and year on every road vehicle's detail page
- **Projected mileage** — estimates next-service dates based on annual mileage rate
- **PWA** — installable on iOS and Android, with offline Firestore persistence via IndexedDB
- **Dark mode** — system preference + manual toggle, persisted across sessions

---

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16, App Router, `output: 'export'` (fully static) |
| Styling | Tailwind CSS v4 |
| Auth | Firebase Authentication (Google or an email link) |
| Database | Firestore (client SDK, real-time subscriptions) |
| Storage | Firebase Cloud Storage (vehicle and service photos) |
| PWA | @serwist/next (service worker + offline cache) |
| Hosting | Firebase Hosting (free tier) |

**No server.** All Firebase operations run in the browser via the client SDK. Security is enforced entirely by Firestore and Storage security rules.

---

## Architecture notes

**Static export + query params** — Next.js dynamic route segments (`[id]`) break static export with `generateStaticParams`. All dynamic IDs use query parameters instead (`/vehicles/detail?id=xxx`), which works cleanly with the static build.

**Lazy Firebase initialization** — `getAuth()`, `getFirestore()`, etc. are called inside getter functions in `src/lib/firebase/config.ts`, never at module top level. This prevents prerender-time crashes during `next build`.

**One data shape** — households and fleets are the same thing, a garage. The data model, security rules, scaling approach and the one-time move of old household data are in [GARAGES.md](GARAGES.md).

**Separation of concerns:**
```
src/lib/firebase/   ← pure SDK calls, not React-aware
src/hooks/          ← React hooks wrapping lib functions with useState/useEffect
src/components/     ← UI consuming hooks; no direct Firebase calls
src/utils/          ← pure functions (interval calculation, vehicle formatting)
src/types/          ← TypeScript interfaces (Vehicle, MaintenanceLog, ServiceInterval)
```

**Real-time subscriptions** — `subscribeToVehicles()` and `subscribeToLogs()` return Firestore unsubscribe functions. Hooks return the unsubscribe from `useEffect` cleanup. State updates go through subscription callbacks, not direct `setState` in effect bodies (enforced by ESLint).

**Service interval engine** (`src/utils/maintenance.ts`) — calculates overdue/due-soon/upcoming status for each interval type, handles projected mileage, seasonal gating, and component-based life tracking. Fully pure — no React, no Firebase, easy to unit test.

**Brand** — the windshield service sticker. Each vehicle has one, and it answers the only question that matters: what's next, and when. `src/components/brand/Sticker.tsx` draws it and `stickerFace()` in `src/utils/due.ts` decides what it says; use those wherever a vehicle's next job is the point, instead of a new badge or status dot. It counts down when something is due soon, counts over when it's late, and is blank until there's a record. It stays white in dark mode because it's a thing, not a panel.

Around it: ink on paper with one rust accent, the nut in the logo. The mark is a W that is also an open-end wrench gripping that nut. Type is Barlow, drawn from highway signs and license plates, self-hosted in `src/app/fonts`; `font-display` (the condensed cut) is for names, headings and numbers. Colors are tokens in `src/app/globals.css` (`bg-paper`, `text-accent`, …) that switch with dark mode; red and amber are only for overdue and due soon. The logo is `src/components/brand/Logo.tsx` (ink tile in light mode, paper tile in dark), the app icon `public/icons/icon.svg`.

**Cost tracking** — monetary values stored as integer cents in Firestore; converted to dollars only at display time.

---

## Project structure

```
src/
  app/                  # Pages (static export, all client-rendered)
  components/
    auth/               # ProtectedRoute, sign-in
    brand/              # Logo, and the Sticker
    dashboard/          # Verdict (the garage's headline) and DueList
    demo/               # The sample garages (same screens, data in the page)
    garage/             # GarageProvider, the board (cards/table), history, photos, status
    layout/             # AppHeader (app, demos, public pages), NavBar, AppShell, ThemeToggle
    maintenance/        # Log form, edit form, typed sub-forms, photo picker
    ui/                 # Toast, ConfirmDialog, LoadingSpinner
    vehicles/           # Detail view, form, photo upload, service panels
  hooks/                # useAuth, useGarageDue, useVehicleLogs, useVehiclePhoto, useRecalls
  lib/
    firebase/           # config, auth, garage, firestore (vehicles, logs), moveGarage, storage
    image/              # Client-side compression before upload
    validation/         # Zod schema for the vehicle form
  types/                # firestore.ts (Vehicle, ServiceInterval), garage.ts, maintenance.ts
  utils/                # maintenance.ts (interval engine), vehicleUtils.ts
```

---

## Routes

| Path | Description |
|---|---|
| `/` | Landing page (redirects to `/vehicles` if signed in) |
| `/login` | Google or email-link sign-in |
| `/demo` | Sample household (no login required) |
| `/demo/fleet` | Sample delivery company, 80 vans |
| `/vehicles` | The garage: cards or table, with what's due |
| `/vehicles/new` | Add vehicle |
| `/vehicles/import` | Paste a list of vehicles |
| `/vehicles/archived` | Archived vehicles |
| `/vehicles/detail?id=xxx` | Vehicle detail, maintenance history, service schedule, recalls |
| `/vehicles/edit?id=xxx` | Edit vehicle |
| `/maintenance/new?vehicleId=xxx` | Log a service |
| `/maintenance/edit?logId=xxx&vehicleId=xxx` | Edit a log entry |
| `/due` | Everything due across the garage, with "Add to calendar" (`/hub` redirects here) |
| `/people` | Members, invites, garage name and sites |
| `/garage/new` | Start another garage |
| `/join?g=xxx` | Accept an invite |
| `/about` | PWA install guide + contact |

---

## Local setup

1. Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com)
2. Enable **Google Auth**, **Firestore**, and **Cloud Storage**
3. Copy `.env.local.example` → `.env.local` and fill in your Firebase config
4. Deploy security rules:
   ```bash
   firebase deploy --only firestore:rules,storage
   ```

```bash
npm install
npm run dev        # dev server at localhost:3000
npm run build      # static export to out/
npm run lint       # ESLint check
npm test           # unit tests
npm run test:rules # security rules, on the Firebase emulators
firebase deploy    # deploy to Firebase Hosting
```
