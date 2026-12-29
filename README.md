# Vastra — Community Clothing Donation & Recycling Platform

Vastra is a web and mobile application that makes clothing donation verifiable and rewarding. Donors locate donation bins, scan bin QR codes, log donations, track estimated impact, request large-item pickups, earn milestone badges, and claim sample demo rewards.

## Components

- **Backend (`clothcycle-backend/`):** Node.js (22 LTS+), Express, MySQL (`mysql2`), JWT auth with `token_version` revocation, `bcryptjs`, `helmet`, `cors`, `nodemailer`
- **Mobile (`mobile/`):** Expo SDK 58 + React Native + TypeScript (strict), Expo Router, TanStack Query, Zod, `expo-secure-store`, `expo-camera`, `react-native-maps`, `react-native-svg`
- **Web (`clothcycle- fronted/`):** HTML, CSS, vanilla JavaScript, Leaflet (pinned with SRI), `html5-qrcode` (pinned with SRI)

## Folder Structure

```text
ClothCycle-main/
├── clothcycle-backend/      # Express API, MySQL schema, migrations, QR assets, CLI tools
│   ├── config/              # Env-validated constants & MySQL pool
│   ├── controllers/         # Auth controller (signup, login, forgot/reset password)
│   ├── middleware/          # JWT auth & bounded IP rate limiter
│   ├── qr/                  # Bin QR code PNG images served at /qr
│   ├── routes/              # auth, bins, scan, leaderboard, user, pickups, rewards
│   ├── scripts/             # migrate.js, manage-pickups.js
│   ├── services/            # Nodemailer SMTP password reset mailer
│   ├── utils/               # Asia/Kolkata date helpers
│   ├── schema.sql
│   └── server.js
├── clothcycle- fronted/     # Web app (note the existing folder name)
├── mobile/                  # Expo Android/iOS mobile app (Vastra)
└── README.md
```

## Features

- **Donation Bins & Map:** Interactive bin discovery with type filtering and Google Maps directions
- **QR-Verified Donations:** Scan a bin QR code to log items & weight (validated limits, per-bin cooldown, and daily cap in `Asia/Kolkata` time)
- **Large Pickup Requests:** Authenticated pickup requests (10+ kg default, max 3 open per user, `Asia/Kolkata` date validation) with CLI status management
- **Badges & Demo Rewards:** 6 server-computed weight badges (Beginner → Super Donor) with one-time claimable fictional demo coupons (`"Demo, not redeemable"`)
- **Leaderboard & Impact:** Paginated leaderboard (`GET /api/leaderboard?limit=50&offset=0`) and estimated global impact summary
- **Account Security:** Password reset via 6-digit hashed email code, session revocation via `token_version`, password change, and current-password confirmation for email changes

## Backend Setup

1. Install dependencies (Node 22 LTS+ recommended):

   ```bash
   cd clothcycle-backend
   npm install
   ```

2. Configure environment variables by copying `.env.example` to `.env` and filling in your values:

   ```bash
   cp .env.example .env
   ```

   Key variables:
   - **Server & Security:** `PORT` (default `5001`), `JWT_SECRET` (required; **at least 32 random characters** when `NODE_ENV=production`), `CORS_ORIGINS` (comma-separated allowed web origins), `TRUST_PROXY` (`false`, `true`, hop count like `1`, or Express subnet string)
   - **Database:** `DB_HOST`, `DB_PORT` (`3306`), `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL` (`true`/`false`), `DB_SSL_REJECT_UNAUTHORIZED` (`true`/`false`)
   - **SMTP (Password Reset):** `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`
   - **Limits:** `SCAN_*`, `PICKUP_*`, `RESET_*`, `AUTH_RATE_WINDOW_MINUTES`, `LOGIN_IP_MAX_PER_WINDOW`, `SIGNUP_IP_MAX_PER_WINDOW`, `RESET_SUBMIT_IP_MAX_PER_WINDOW`, `PASSWORD_CHANGE_IP_MAX_PER_WINDOW`

3. Initialize or migrate the database:

   - **Fresh database:**
     ```bash
     mysql -u root -p clothcycle < schema.sql
     ```
   - **Existing database:** Back up first, then run:
     ```bash
     npm run migrate
     ```

4. Start the server:

   ```bash
   npm start       # production
   npm run dev     # development (nodemon)
   ```

   Health check endpoint: `GET /health` (returns `200 { "status": "ok" }` when MySQL is reachable).

5. Manage pickup request statuses from the CLI:

   ```bash
   npm run pickup -- list
   npm run pickup -- set <id> <pending|scheduled|completed|cancelled>
   ```

## Mobile App Setup (`mobile/`)

1. Install dependencies:

   ```bash
   cd mobile
   npm install
   ```

2. Copy `mobile/.env.example` to `mobile/.env` and set `EXPO_PUBLIC_API_BASE_URL`:
   - **Local testing on a real phone over Wi-Fi:** `http://<your-computer-lan-ip>:5001/api`
   - **Production:** Use an `https://` backend URL (Android production builds block cleartext HTTP by default).

3. Run checks and start Expo:

   ```bash
   npm run typecheck
   npx eslint src
   npm test
   npx expo start
   ```

## Web App Setup (`clothcycle- fronted/`)

Serve `clothcycle- fronted/` over HTTP (for example, Live Server on port `5500`) and ensure its origin is listed in `CORS_ORIGINS`.

For production deployments where the API is on a different domain, set `<meta name="vastra-api-base" content="https://api.example.com/api" />` in `index.html`. When left blank on non-local hosts, the web app defaults to same-origin `/api`.

## Known Limitations

- **Web JWT storage:** The web app currently stores the JWT in `localStorage`, which is accessible to scripts on the same origin. Moving to `HttpOnly; Secure; SameSite` cookies is recommended before public production launch.
- **In-memory IP rate limiting:** Rate limits reset on server restart and are per process. Use a shared store (e.g., Redis) if running multiple backend instances.
- **Demo rewards:** All badge rewards use fictional brands and are explicitly labeled `"Demo, not redeemable."`
- **Google sign-in placeholder:** The mobile login screen includes a dummy `"Continue with Google"` button that only displays a notice; OAuth is not wired up yet.
- **Web contact form:** Demo-only (shows a confirmation alert without sending mail).
- **Web password reset:** Currently available from the mobile app only.
- **Pickup & donation estimates:** "Families helped" (1 per 2 items) and "CO2 saved" (20 kg per kg recycled) are estimates.

## Future Enhancements

- **Server-side location check on scan**, once real bin locations are set up.
- Move web authentication from `localStorage` to `HttpOnly` cookies.
- Replace in-memory rate limiting with a distributed store for multi-instance deployments.
- Wire up Google OAuth sign-in and server-backed support contact messages.

## License

MIT License © 2025 ANIRUDH SINGH
