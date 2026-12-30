# Vastra Setup and Technical Details

This guide covers architecture, environment variables, API endpoints, deployment, testing, and known limitations for Vastra.

## Live Deployment

- **Backend API (Render Free):** `https://vastra-m98e.onrender.com`
- **Health check:** [https://vastra-m98e.onrender.com/health](https://vastra-m98e.onrender.com/health)
- **Android APK (Expo EAS, ~32 MB, `arm64-v8a` only):** [Download preview APK](https://expo.dev/accounts/theanirudh18/projects/vastra/builds/e7fa7702-8573-4eb8-bcee-4ae939a6e9f9)
- **Database:** TiDB Cloud Starter (MySQL-compatible, TLS required, database `vastra_prod`)
- **Email:** Brevo HTTPS REST API (Render Free blocks outbound SMTP ports 25, 465, and 587)
- **Web app:** Not deployed yet (located in `clothcycle- fronted/`)

## Architecture

```mermaid
flowchart LR
  Mobile["Vastra Mobile App\n(Expo / Android APK)"] -->|HTTPS JSON + JWT| API["Render Free Web Service\n(Node.js + Express API)"]
  Web["Web App (optional)\n(clothcycle- fronted/)"] -.->|HTTPS JSON + JWT| API
  API -->|TLS / MySQL protocol\nREAD COMMITTED locks| DB["TiDB Cloud Starter\n(MySQL-compatible DB)"]
  API -->|HTTPS REST API| Brevo["Brevo Email API\n(Password reset codes)"]
  Mobile -->|External link| Maps["Google Maps Directions"]
```

All row-locking transactions use a shared `withReadCommittedTransaction` helper (`SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED`) so parallel requests cannot bypass scan cooldowns, daily caps, pickup limits, reward claims, or reset-code attempt limits on either MySQL 8 or TiDB Cloud Starter.

## Folder Structure

```text
vastra/
├── clothcycle-backend/   # Express API, schema.sql, migrations, QR assets, CLI tools
├── clothcycle- fronted/  # Optional static web app (existing folder name)
├── mobile/               # Expo Android/iOS mobile app
├── docs/                 # apk-qr.png, SETUP.md, screenshots/
└── README.md
```

## Environment Variable Names

Do not commit `.env` files. Copy `.env.example` and supply your own values locally, in Render, or in EAS.

### Backend (`clothcycle-backend/.env`)

- **Server and security:** `PORT`, `NODE_ENV`, `JWT_SECRET` (at least 32 random characters in production), `CORS_ORIGINS`, `TRUST_PROXY`
- **Database:** `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL`, `DB_SSL_REJECT_UNAUTHORIZED`
- **Email (password reset):** `BREVO_API_KEY`, `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`
- **Scan limits:** `SCAN_MIN_ITEMS`, `SCAN_MAX_ITEMS`, `SCAN_MIN_KG`, `SCAN_MAX_KG`, `SCAN_COOLDOWN_MINUTES`, `SCAN_DAILY_LIMIT`
- **Pickup limits:** `PICKUP_MIN_KG`, `PICKUP_MAX_KG`, `PICKUP_MAX_OPEN`
- **Password reset and auth rate limits:** `RESET_CODE_TTL_MINUTES`, `RESET_MAX_ATTEMPTS`, `RESET_MAX_REQUESTS_PER_WINDOW`, `RESET_WINDOW_MINUTES`, `RESET_COOLDOWN_SECONDS`, `RESET_IP_MAX_PER_WINDOW`, `AUTH_RATE_WINDOW_MINUTES`, `LOGIN_IP_MAX_PER_WINDOW`, `SIGNUP_IP_MAX_PER_WINDOW`, `RESET_SUBMIT_IP_MAX_PER_WINDOW`, `PASSWORD_CHANGE_IP_MAX_PER_WINDOW`

### Mobile (`mobile/.env` and `mobile/eas.json`)

- `EXPO_PUBLIC_API_BASE_URL` (must be `https://` and non-placeholder for EAS `preview` and `production` builds)
- `EXPO_PUBLIC_ENABLE_MAP` (optional; defaults to showing the map in Expo Go and the list fallback in standalone APKs)

## Local Setup

### Backend

```bash
cd clothcycle-backend
npm install
cp .env.example .env
mysql -u root -p clothcycle < schema.sql   # fresh database
# npm run migrate                         # existing database (back up first)
npm run dev                               # or: npm start
```

Manage pickup request statuses from the CLI:

```bash
npm run pickup -- list
npm run pickup -- set <id> <pending|scheduled|completed|cancelled>
```

### Mobile

```bash
cd mobile
npm install
cp .env.example .env
# Set EXPO_PUBLIC_API_BASE_URL to http://<your-lan-ip>:5001/api for phone testing over Wi-Fi
npx expo start
```

### Web (optional)

Serve `clothcycle- fronted/` over HTTP (for example, Live Server on port `5500`) and include its origin in `CORS_ORIGINS`. For a deployed API, set `<meta name="vastra-api-base">` in `index.html`.

## API Overview

| Route | Auth | Purpose |
| --- | --- | --- |
| `GET /health` | Public | Database connectivity check (`200` / `503`) |
| `POST /api/auth/signup`, `POST /api/auth/login` | Public (rate-limited) | Register or sign in and get an HS256 JWT |
| `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` | Public (rate-limited) | Send and verify 6-digit hashed reset codes |
| `GET /api/bins`, `GET /api/bins/code/:binCode` | Public | List bins or fetch one bin |
| `POST /api/scan` | JWT | Record a QR-verified donation and award badges |
| `GET /api/user/me`, `PUT /api/user/me`, `PUT /api/user/me/password` | JWT | Profile, history, badges, edits (password required to change email), password change |
| `GET /api/pickups/mine`, `POST /api/pickups`, `PATCH /api/pickups/:id/cancel` | JWT | Manage the signed-in user's pickup requests |
| `GET /api/rewards/mine`, `POST /api/rewards/claim` | JWT | List or claim one-time demo badge coupons |
| `GET /api/leaderboard`, `GET /api/leaderboard/impact` | Public | Paginated leaderboard and global impact summary |

## Building the Android APK (EAS)

```bash
cd mobile
npx --yes eas-cli login
npx --yes eas-cli build --platform android --profile preview
```

- `mobile/eas.json` builds an `arm64-v8a` APK with R8 minification, resource shrinking, and Room/WorkManager ProGuard keep rules.
- `mobile/scripts/check-eas-env.mjs` fails `preview` and `production` builds if `EXPO_PUBLIC_API_BASE_URL` is missing, non-HTTPS, local, or still a placeholder.
- When installing on Android, allow **Install unknown apps** for your browser or Files app if prompted.

## Testing and Checks

### Mobile

```bash
cd mobile
npm run typecheck
npx eslint src
npm test
```

### Backend

Run integration and parallel-locking tests against a separate test database (for example, `clothcycle_test` locally or `vastra_test` on TiDB Cloud Starter), never against `vastra_prod`.

## Additional Limitations

- **Android 64-bit APK only:** The ~32 MB preview APK targets `arm64-v8a` phones (not 32-bit `armeabi-v7a` devices or `x86_64` emulators).
- **Render Free cold start:** Spins down after 15 minutes idle; the next request takes about 1 minute to wake up.
- **No embedded map in APK:** Without a Google Maps Android API key, the APK uses the Bins list view (nearest bin, distance sorting, filters, and Google Maps Directions). Expo Go shows the interactive map.
- **Brevo free tier:** Limited to 300 emails per day and adds a "Sent with Brevo" footer.
- **In-memory IP rate limits:** Per process and reset on server restart.
- **Web app:** Not deployed yet; stores JWT in `localStorage`, has a demo-only contact form, and has no password-reset UI.
- **Impact estimates:** "Families helped" (1 per 2 items) and "CO2 saved" (20 kg per kg) are estimates.

## Adding Screenshots to README

Drop 4 PNG files into `docs/screenshots/` (`home.png`, `bins.png`, `scan.png`, `impact.png`) and replace the Screenshots placeholder row in `README.md` with:

```html
<table>
  <tr>
    <td><img src="docs/screenshots/home.png" alt="Home screen" width="180" /></td>
    <td><img src="docs/screenshots/bins.png" alt="Bins screen" width="180" /></td>
    <td><img src="docs/screenshots/scan.png" alt="Scan screen" width="180" /></td>
    <td><img src="docs/screenshots/impact.png" alt="Impact screen" width="180" /></td>
  </tr>
</table>
```
