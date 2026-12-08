# Garage — Vehicle Maintenance, Expense & Fuel PWA

An offline-first, mobile-first Progressive Web App for tracking fuel consumption, oil changes, tire/nitrogen pressure, battery replacements, periodic service, and STNK tax renewals for personal cars and motorbikes.

## Features

- **Offline-first PWA:** Works offline at gas stations and workshops via Workbox service worker (`vite-plugin-pwa`), PWA home-screen quick shortcuts (`Log Refuel`, `Log Oil Change`, `Log Service`), app badge overdue counters, and Firestore `persistentLocalCache`.
- **Currency & Units:** Indonesian Rupiah (`Rp 150.000`) and Metric (`km`, `L`, `km/L`, `L/km`, `PSI`).
- **Quick Logging (<15s):** Prominent floating `+` button for **Refuel**, **Oil Change**, **Tire & Nitrogen**, **Battery Replacement**, and **Regular Service** (including itemized workshop parts/tasks).
- **Auto-Calculations & Validation:** Bi-directional `Price/L ↔ Total Paid ↔ Liters`, full-to-full `km/L`, `L/km`, `IDR/km`, and odometer regression warnings.
- **Actionable Reminders & STNK Tracker:** Upcoming and overdue alerts for Oil, Tire/Nitrogen, Battery replacement, per-category Services, Annual STNK Tax, and 5-Year Plate Renewal — with estimated due dates from driving pace, `.ics` Calendar export, 7-day snooze, and dismiss/restore.
- **Lazy-Loaded Receipt Photos:** Client-side Canvas compression with adaptive size caps stored in a dedicated `receipts` subcollection so photos stay fast on Firebase's free Spark plan without bloating log loads.
- **Analytics & History:** Monthly spend, fuel efficiency & all-fill price trend charts, fuel grade comparison, side-by-side multi-vehicle comparison, paginated/filterable history, and CSV export.
- **JSON Backup & Sample Data:** Export/Import full JSON backups (including receipts) and toggle sample Car & Motorbike data in Settings.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons
- **Offline & PWA:** `vite-plugin-pwa` (Workbox), Cloud Firestore `persistentLocalCache`
- **Cloud Sync & Auth:** Firebase Auth (Google, Email/Password & Password Reset, required on first load) & Cloud Firestore
- **Testing:** Vitest

## Local Development

### Prerequisites

- Node.js 22+ (recommended, matches CI) and npm

### Setup & Run

```bash
npm install
npm run dev
```

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run unit & component tests with Vitest (`vitest run`) |

## Environment Variables

Copy `.env.example` to `.env.local` and configure your Firebase project credentials (authentication is required on first load):

| Variable | Description |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase Web App API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase Web App ID |
| `VITE_BASE_PATH` | Optional base path for subpath hosting (defaults to `./`) |

## Firebase Setup

1. Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com).
2. Enable **Authentication** (Google and/or Email/Password) and **Cloud Firestore**.
3. Copy `firestore.rules` into your Firestore Rules tab (validates `vehicles`, `logs`, `receipts`, and `meta/preferences` per user).
4. Copy `.env.example` to `.env.local` and fill in your `VITE_FIREBASE_*` keys.
5. For GitHub Pages auth, add `<your-username>.github.io` under **Authentication → Settings → Authorized domains**.

## GitHub Pages Deployment

Push to `master` — `.github/workflows/deploy.yml` runs `npm ci`, `npm test`, builds with `VITE_BASE_PATH=/<repo-name>/`, and deploys `./dist` to GitHub Pages. Pull requests against `master` automatically run tests and production build verification. Add your `VITE_FIREBASE_*` keys as GitHub Repository Secrets.

## Project Structure

```text
├── .github/workflows/deploy.yml   # GitHub Pages CI/CD workflow
├── public/                        # Static icons and favicon
├── src/
│   ├── app/                       # App shell, code-split routing & shortcuts
│   ├── components/                # Charts, common UI, layout, and logging forms
│   ├── config/                    # Firebase initialization
│   ├── hooks/                     # Auth, modal stack, PWA, theme, toast, data hooks
│   ├── pages/                     # Dashboard, Analytics, History, Garage, Settings, Auth
│   ├── services/                  # Firestore repo, backup, CSV & .ics calendar export, seed
│   ├── types/                     # TypeScript domain models
│   └── utils/                     # Calculations, formatting, validation, image compression
├── .env.example                   # Environment variable template
├── firestore.rules                # Validated Firestore security rules
├── index.html                     # HTML entry point
├── package.json                   # Dependencies and npm scripts
├── tsconfig.json                  # TypeScript configuration
└── vite.config.ts                 # Vite, chunk splitting & PWA configuration
```
