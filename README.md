# Vastra

A community clothing donation app that tracks QR-verified donations, impact, and pickup requests.

[Download Android APK (~32 MB)](https://expo.dev/accounts/theanirudh18/projects/vastra/builds/e7fa7702-8573-4eb8-bcee-4ae939a6e9f9) | [Live API Health](https://vastra-m98e.onrender.com/health)

<p align="center">
  <img src="docs/apk-qr.png" alt="QR code for Vastra Android APK" width="160" />
</p>

Android 64-bit (`arm64-v8a`) only. The free server may take about 1 minute to wake after sitting idle.

## Features

- Find donation bins, filter by type, sort by distance, and open Google Maps directions.
- Scan a bin QR code to log items and weight, with cooldown and daily limits.
- Request and cancel large-donation pickups (10 kg or more).
- Earn 6 weight-based badges and claim one-time demo coupon rewards.
- Track donation history, monthly goals, estimated impact, and the leaderboard.
- Reset or change your password, switch light/dark mode, and share an impact card.

## Screenshots

| Home | Bins | Scan | Impact |
| :---: | :---: | :---: | :---: |
| Add `home.png` | Add `bins.png` | Add `scan.png` | Add `impact.png` |

Save images in `docs/screenshots/` to display a row of 4 previews. See [docs/SETUP.md](docs/SETUP.md#adding-screenshots-to-readme).

## Tech Stack

| Part | Tools |
| --- | --- |
| Mobile | Expo SDK 58, React Native, TypeScript, Expo Router |
| Backend | Node.js, Express, JWT, bcrypt, Brevo API |
| Database | TiDB Cloud Starter (MySQL-compatible, TLS) |
| Hosting | Render (API), Expo EAS Build (APK) |

## How to Run

Backend:

```bash
cd clothcycle-backend && npm install && cp .env.example .env
npm run dev
```

Mobile:

```bash
cd mobile && npm install && cp .env.example .env
npx expo start
```

## Known Limitations

- Donation weight and item counts are self-reported after scanning a bin QR code.
- Badge reward coupons use fictional brands and are demo-only (not redeemable).
- Google sign-in is a placeholder button and does not work yet.

## More Details

See [docs/SETUP.md](docs/SETUP.md) for environment variables, architecture, API routes, deployment notes, and tests.

## License

MIT
