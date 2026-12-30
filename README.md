# Vastra — Donate with Purpose

Vastra is a community clothing donation and recycling application with a live Android app (Expo / React Native), a Node.js + Express REST API, a TiDB Cloud Starter (MySQL-compatible) database, and an optional web frontend. Donors locate bins, scan bin QR codes to log donations, track estimated impact, request large-item pickups, earn weight-based badges, and claim sample demo rewards.

---

## Download Android APK

- **Direct link:** [Download Vastra Preview APK (~32 MB)](https://expo.dev/accounts/theanirudh18/projects/vastra/builds/e7fa7702-8573-4eb8-bcee-4ae939a6e9f9)
- **Live API health check:** [https://vastra-m98e.onrender.com/health](https://vastra-m98e.onrender.com/health)

<p align="center">
  <img src="docs/apk-qr.png" alt="QR code for the Vastra Android APK download link" width="220" />
  <br />
  <sub>Scan to open the Expo APK download page on Android</sub>
</p>

**Install notes:**
- **Android 64-bit (`arm64-v8a`) only** — targets modern Android phones (not older 32-bit `armeabi-v7a` devices or `x86_64` emulators).
- When installing, allow **Install unknown apps** for your browser or Files app if Android prompts.
- **Cold start:** The backend runs on Render's free tier and spins down after 15 minutes of inactivity, so the first request after idle may take **about 1 minute** to wake up.

---

## Screenshots

Screenshots are stored in [`docs/screenshots/`](docs/screenshots/). *(None committed yet — add PNG screenshots such as Home, Bins, Scan, Impact, and Profile inside `docs/screenshots/` and link them here.)*

---

## Architecture

```mermaid
flowchart LR
  Mobile["Vastra Mobile App\n(Expo / Android APK)"] -->|HTTPS JSON + JWT| API["Render Free Web Service\n(Node.js + Express API)"]
  Web["Web Frontend (optional)\n(clothcycle- fronted/)"] -.->|HTTPS JSON + JWT| API
  API -->|TLS / MySQL protocol\nREAD COMMITTED locks| DB["TiDB Cloud Starter\n(MySQL-compatible DB)"]
  API -->|HTTPS REST API| Brevo["Brevo Email API\n(Password reset codes)"]
  Mobile -->|Opens external link| Maps["Google Maps Directions"]
```

- **Local development** uses a local MySQL instance and optional `nodemailer` SMTP instead of Brevo.
- **Concurrency safety:** Every row-locking transaction uses a shared `withReadCommittedTransaction` helper (`SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED`) so parallel requests cannot bypass scan cooldowns, daily caps, pickup caps, reward claims, or reset-code attempt limits on either MySQL 8 or TiDB Cloud Starter.

---

## Features

- **Account & Security:** Signup, login, logout, JWT stored in `expo-secure-store` on mobile, immediate session revocation via `users.token_version`, password change (`PUT /api/user/me/password`), current-password check when changing email, and forgot/reset password via 6-digit bcrypt-hashed email codes (10-min expiry, 5-attempt lockout, request cooldown & caps).
- **Donation Bins:** Browse bins seeded in the database, filter by type (`men`, `women`, `kids`, `mixed`), sort by distance from device GPS, highlight the nearest bin, view bin details, and launch Google Maps Directions. *(Expo Go shows the interactive map; the standalone APK shows a list view fallback.)*
- **QR-Verified Donations:** Scan a bin QR code with the camera (`expo-camera`) to submit self-reported item count (default `1–50`) and weight (default `0.1–25 kg`, up to 2 decimals). Enforces a per-user/per-bin cooldown (default `60 min`) and daily cap across all bins (default `3/day` in `Asia/Kolkata` dates). All attempts (allowed and blocked) are logged in `scans`.
- **Large Pickup Requests:** Request pickup for donations of `10–500 kg` (default), max `3` open (`pending`/`scheduled`) requests per user, validated against `Asia/Kolkata` dates. Users can list and cancel only their own open requests. Admins update status via CLI (`npm run pickup`). Pickup requests award zero points or badges.
- **Badges & Demo Rewards:** 6 server-computed weight badges (`Beginner` 1 kg, `Helper` 5 kg, `Supporter` 10 kg, `Hero` 20 kg, `Legend` 50 kg, `Super Donor` 100 kg) with a hexagon SVG carousel on the **Impact** tab. Each earned badge unlocks one fictional demo coupon (`"Demo, not redeemable"`) with no points deducted.
- **Impact & Leaderboard:** Paginated community leaderboard (`GET /api/leaderboard?limit=50&offset=0`, omitting emails and password hashes), podium view for the top 3, and estimated global impact summary.
- **Engagement & UX:** First-launch onboarding, monthly donation goal ring (`Asia/Kolkata` month, saved per user on device), donation celebration animation (respecting reduced motion), donation receipt modal, shareable impact image card (first name and total kg only), clothing donation guide, in-app notifications center, and Light/Dark/Auto theme.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Node.js (22 LTS+), Express (`4.x`), `mysql2`, `jsonwebtoken` (HS256), `bcryptjs`, `helmet`, `cors`, `dotenv`, `nodemailer` (local SMTP), Brevo HTTPS API (production email) |
| **Database** | TiDB Cloud Starter (production, TLS) / MySQL (local dev) |
| **Mobile** | Expo SDK 58, React Native `0.88`, React `19`, TypeScript (strict), Expo Router, TanStack Query, Zod, `expo-secure-store`, `expo-camera`, `expo-location`, `react-native-maps`, `react-native-svg`, `react-native-view-shot`, `expo-sharing`, `@react-native-async-storage/async-storage`, `expo-build-properties` |
| **Testing & Lint** | Jest, `ts-jest`, ESLint, Prettier, backend integration & parallel-locking test scripts |
| **Web (optional)** | HTML, CSS, vanilla JavaScript, Leaflet `1.9.4` (SRI-pinned), `html5-qrcode` `2.3.8` (SRI-pinned) |
| **Hosting & Builds** | Render (backend), TiDB Cloud Starter (database), Brevo (email API), Expo EAS Build (Android APK) |

---

## Folder Structure

```text
vastra/
├── clothcycle-backend/      # Express API, schema, migrations, QR assets, CLI tools
│   ├── config/              # Env-validated constants, SSL helper, MySQL pool & tx helper
│   ├── controllers/         # Auth logic (signup, login, forgot/reset password)
│   ├── middleware/          # JWT auth check & bounded IP rate limiter
│   ├── qr/                  # Bin QR code PNGs served at /qr
│   ├── routes/              # auth, bins, scan, leaderboard, user, pickups, rewards
│   ├── scripts/             # migrate.js, manage-pickups.js
│   ├── services/            # Brevo HTTPS API + Nodemailer SMTP mailer
│   ├── utils/               # Asia/Kolkata date helpers
│   ├── .env.example
│   ├── schema.sql
│   └── server.js
├── clothcycle- fronted/     # Optional web app (existing folder name kept)
├── mobile/                  # Expo Android/iOS mobile app
│   ├── eas.json
│   ├── scripts/             # check-eas-env.mjs (blocks non-HTTPS/placeholder EAS URLs)
│   └── src/                 # Expo Router screens, components, schemas, services, utils
├── docs/                    # Documentation assets (apk-qr.png, screenshots/)
└── README.md
```

---

## API Overview

| Route | Auth | Purpose |
| --- | --- | --- |
| `GET /health` | Public | DB connectivity health check (`200` / `503`) |
| `POST /api/auth/signup`, `POST /api/auth/login` | Public (rate-limited) | Register / sign in and receive HS256 JWT |
| `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` | Public (rate-limited) | Send/verify 6-digit hashed reset code |
| `GET /api/bins`, `GET /api/bins/code/:binCode` | Public | List bins / fetch bin details |
| `POST /api/scan` | JWT | Log a QR-verified donation (limits, cooldown, daily cap, badges) |
| `GET /api/user/me`, `PUT /api/user/me`, `PUT /api/user/me/password` | JWT | Profile, history, badges, update profile (password required to change email), change password |
| `GET /api/pickups/mine`, `POST /api/pickups`, `PATCH /api/pickups/:id/cancel` | JWT | Manage authenticated user's pickup requests |
| `GET /api/rewards/mine`, `POST /api/rewards/claim` | JWT | List / claim one-time demo badge coupons |
| `GET /api/leaderboard`, `GET /api/leaderboard/impact` | Public | Paginated leaderboard (`limit`, `offset`, `X-Total-Count`) & global impact summary |

---

## Local Setup

### 1. Backend (`clothcycle-backend/`)

```bash
cd clothcycle-backend
npm install
cp .env.example .env
```

Initialize a fresh local MySQL database (or run `npm run migrate` on an existing DB after backing it up):

```bash
mysql -u root -p clothcycle < schema.sql
npm run dev      # development (nodemon)
# or: npm start  # production
```

Manage pickup request statuses from the CLI:

```bash
npm run pickup -- list
npm run pickup -- set <id> <pending|scheduled|completed|cancelled>
```

### 2. Mobile App (`mobile/`)

```bash
cd mobile
npm install
cp .env.example .env
```

Set `EXPO_PUBLIC_API_BASE_URL` in `mobile/.env` to `http://<your-computer-lan-ip>:5001/api` for testing on a physical phone over Wi-Fi, then run:

```bash
npm run typecheck
npx eslint src
npm test
npx expo start
```

To rebuild the preview Android APK with EAS:

```bash
cd mobile
npx --yes eas-cli build --platform android --profile preview
```

### 3. Web App (`clothcycle- fronted/`)

Serve `clothcycle- fronted/` over HTTP (e.g. Live Server on port `5500`) and include that origin in `CORS_ORIGINS`. For deployed APIs, set `<meta name="vastra-api-base">` in `index.html`.

---

## Environment Variable Names

Do **not** commit `.env` files. Copy `.env.example` and provide your own values locally or in Render / EAS.

**Backend (`clothcycle-backend/.env`):**
- **Server & Security:** `PORT`, `NODE_ENV`, `JWT_SECRET` *(min 32 random chars in production)*, `CORS_ORIGINS`, `TRUST_PROXY`
- **Database:** `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL`, `DB_SSL_REJECT_UNAUTHORIZED`
- **Email (Password Reset):** `BREVO_API_KEY`, `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`
- **Scan Limits:** `SCAN_MIN_ITEMS`, `SCAN_MAX_ITEMS`, `SCAN_MIN_KG`, `SCAN_MAX_KG`, `SCAN_COOLDOWN_MINUTES`, `SCAN_DAILY_LIMIT`
- **Pickup Limits:** `PICKUP_MIN_KG`, `PICKUP_MAX_KG`, `PICKUP_MAX_OPEN`
- **Reset & Auth Rate Limits:** `RESET_CODE_TTL_MINUTES`, `RESET_MAX_ATTEMPTS`, `RESET_MAX_REQUESTS_PER_WINDOW`, `RESET_WINDOW_MINUTES`, `RESET_COOLDOWN_SECONDS`, `RESET_IP_MAX_PER_WINDOW`, `AUTH_RATE_WINDOW_MINUTES`, `LOGIN_IP_MAX_PER_WINDOW`, `SIGNUP_IP_MAX_PER_WINDOW`, `RESET_SUBMIT_IP_MAX_PER_WINDOW`, `PASSWORD_CHANGE_IP_MAX_PER_WINDOW`

**Mobile (`mobile/.env` / `mobile/eas.json`):**
- `EXPO_PUBLIC_API_BASE_URL` *(must be `https://` and non-placeholder for EAS `preview`/`production` builds)*
- `EXPO_PUBLIC_ENABLE_MAP` *(optional override; defaults to showing the map in Expo Go and list fallback in standalone APKs)*

---

## Known Limitations

- **Self-reported donation weight & item count:** Donors enter item counts and weight manually after scanning a bin QR code; bins do not have weight sensors or server-side GPS verification yet.
- **Demo coupons:** Badge rewards use fictional brands (`Demo Cafe`, `Sample Threads`, `Demo Juice Bar`, `Example Footwear`, `Sample Grocers`, `Demo Home Store`) and are explicitly marked `"Demo, not redeemable."`
- **Google sign-in not working yet:** The mobile login screen includes a placeholder `"Continue with Google"` button that only shows a `"coming soon"` message.
- **Android 64-bit preview APK only:** The ~32 MB preview APK targets `arm64-v8a` phones (not 32-bit `armeabi-v7a` devices or `x86_64` emulators).
- **Free server cold start:** Render Free sleeps after 15 minutes idle; the first request after idle takes ~1 minute to wake.
- **No embedded map in APK:** Without a Google Maps Android API key, the APK displays the Bins list view (nearest bin, distance sorting, filters, and Google Maps Directions). Expo Go shows the interactive map.
- **Brevo free email footer & cap:** Free tier allows 300 emails/day and adds a `"Sent with Brevo"` footer.
- **In-memory IP rate limiting:** Rate limits are per process and reset on restart.
- **Web app not deployed yet:** The optional web app still stores its JWT in `localStorage` (not `HttpOnly` cookies), has a demo-only contact form, and does not include the password-reset UI.
- **Impact estimates:** "Families helped" (1 per 2 items) and "CO₂ saved" (20 kg per kg recycled) are estimates.

---

## Future Enhancements

- **Server-side location check on scan**, once real bin locations are finalized.
- Add Google OAuth sign-in.
- Add automated scheduled backups for `vastra_prod`.
- Move web JWT storage to `HttpOnly` cookies and deploy the web app.
- Replace in-memory rate limits with a shared store for multi-instance deployments.

## License

MIT License
