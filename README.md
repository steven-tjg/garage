# Garage — Vehicle Maintenance, Expense & Fuel PWA

An offline-first, mobile-first Progressive Web App for tracking fuel consumption, oil changes, tire/nitrogen pressure, battery replacements, periodic service, and STNK tax renewals for personal cars and motorbikes.

## Features

- **Offline-first PWA:** Works offline at gas stations and workshops via Workbox service worker (`vite-plugin-pwa`) and Firestore `persistentLocalCache` (or local IndexedDB guest mode via Dexie).
- **Currency & Units:** Indonesian Rupiah (`Rp 150.000`) and Metric (`km`, `L`, `km/L`, `L/km`, `PSI`).
- **Quick Logging (<15s):** Prominent floating `+` button for **Refuel**, **Oil Change**, **Tire & Nitrogen**, **Battery Replacement**, and **Regular Service**.
- **Auto-Calculations & Validation:** Bi-directional `Price/L ↔ Total Paid ↔ Liters`, `km/L`, `L/km`, `IDR/km`, and odometer regression warnings.
- **Reminders & STNK Tracker:** Upcoming and overdue alerts for Oil, Tire/Nitrogen, Battery replacement, Regular Service, Annual STNK Tax, and 5-Year Plate Renewal.
- **Receipt Photos:** Client-side Canvas compression (~40–80 KB WebP/JPEG) so photos fit cleanly on Firebase's free Spark plan without Cloud Storage.
- **Analytics & History:** Monthly spend and fuel efficiency trend charts, searchable/filterable log history, and multi-vehicle switching.
- **JSON Backup & Sample Data:** Export/Import JSON backups and toggle sample Car & Motorbike data in Settings.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons
- **Local Storage / Offline:** Dexie (IndexedDB), `vite-plugin-pwa` (Workbox)
- **Cloud Sync (Optional):** Firebase Auth (Google & Email/Password) & Cloud Firestore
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
| `npm test` | Run unit tests with Vitest (`vitest run`) |

## Environment Variables

Copy `.env.example` to `.env.local` for local Firebase configuration (optional — without it, the app runs in local IndexedDB guest mode):

| Variable | Description |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase Web App API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase Web App ID |
| `VITE_BASE_PATH` | Optional base path for subpath hosting (defaults to `./`) |

## Firebase Setup (Optional for Cloud Sync)

1. Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com).
2. Enable **Authentication** (Google and/or Email/Password) and **Cloud Firestore**.
3. Copy `firestore.rules` into your Firestore Rules tab.
4. Copy `.env.example` to `.env.local` and fill in your `VITE_FIREBASE_*` keys.
5. For GitHub Pages auth, add `<your-username>.github.io` under **Authentication → Settings → Authorized domains**.

## GitHub Pages Deployment

Push to `main` — `.github/workflows/deploy.yml` automatically runs `npm ci`, `npm test`, builds with `VITE_BASE_PATH=/<repo-name>/`, and deploys `./dist` to GitHub Pages. Add your `VITE_FIREBASE_*` keys as GitHub Repository Secrets if using Firebase cloud sync.

## Project Structure

```text
├── .github/workflows/deploy.yml   # GitHub Pages CI/CD workflow
├── public/                        # Static icons and favicon
├── src/
│   ├── app/                       # App shell & navigation
│   ├── components/                # Charts, common UI, layout, and logging forms
│   ├── config/                    # Firebase initialization
│   ├── hooks/                     # Auth, PWA install, theme, and vehicle data hooks
│   ├── pages/                     # Dashboard, Analytics, History, Garage, Settings, Auth
│   ├── services/                  # Local (Dexie), Firestore, backup, and seed services
│   ├── types/                     # TypeScript domain models
│   └── utils/                     # Calculations, formatting, validation, image compression
├── .env.example                   # Environment variable template
├── firestore.rules                # Firestore security rules
├── index.html                     # HTML entry point
├── package.json                   # Dependencies and npm scripts
├── tsconfig.json                  # TypeScript configuration
└── vite.config.ts                 # Vite & PWA configuration
```
