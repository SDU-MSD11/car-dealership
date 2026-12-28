# Car Dealership

An Expo React Native application built with TypeScript.

## Prerequisites

- Node.js 22.13.x or later
- npm
- Expo-compatible development tooling for the platform you want to run

## Setup

Install the project dependencies:

```bash
npm ci
```

## Development

Start the Expo development server:

```bash
npm start
```

Run the project directly for a specific platform:

```bash
npm run android
npm run ios
npm run web
```

When the development server is running, use the Expo CLI prompts to open the application on a connected device, emulator, simulator, or web browser.

## Validation

Run the TypeScript checks:

```bash
npm run typecheck
```

Run the CI test suite with coverage:

```bash
npm run test:ci
```

## Project Structure

```text
src/
├── app/          Expo Router routes and layouts
├── components/   Shared components
├── features/     Feature-specific components, stores, and exports
├── hooks/        Shared React hooks
├── store/        Global state stores
└── utils/        Shared utility modules

__tests__/        Tests that mirror the src/ structure
assets/           Application assets
```

Routes and layouts belong in `src/app`. Feature-specific code belongs in `src/features`, while reusable code belongs in the shared `src/components`, `src/hooks`, `src/store`, or `src/utils` directories.

## App configuration (EXPO_PUBLIC_* variables)

Expo inlines these at build time:

- `EXPO_PUBLIC_API_URL` is **required in production builds** (for example `https://api.example.com/api`). Without it the app
  fails the first request with a clear error: the development fallbacks (the Expo dev host or `10.0.2.2`/`localhost` on port
  4000) use plain http, which iOS and Android block in release builds. In development the fallbacks still apply.
- `EXPO_PUBLIC_MAP_TILE_URL` (optional) is a Leaflet tile template such as `https://tiles.example.com/{z}/{x}/{y}.png`
  (`{s}.` subdomain prefix allowed). It must be https and contain `{z}`, `{x}` and `{y}`, otherwise OpenStreetMap is used.
  `EXPO_PUBLIC_MAP_TILE_ATTRIBUTION` is its attribution as plain text (it is escaped); keep it accurate for your provider.
- `EXPO_PUBLIC_MAP_REFERER` (optional, https) is the site the native map page identifies itself with: the WebView loads
  the page with it as base URL so tile requests carry a Referer, and the user agent names the app (`CarDealershipApp/1.0`),
  as OpenStreetMap's tile policy asks. Set it to a site you control for a real deployment.

OpenStreetMap's public tile servers are meant for light development use only. For a released app use a tile provider or
your own tile server (set the variables above) and follow its usage policy.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.

## Backend (server/)

A Node.js (Express 5, TypeScript) REST API with PostgreSQL provides login/register and persistence. Only the
database runs in Docker (project `car-dealership`, published on `127.0.0.1:5433`); the Node server runs on the host.

```bash
npm run --prefix server db:up      # start Postgres in Docker and wait until healthy
npm --prefix server ci             # install server dependencies
cp server/.env.example server/.env # dev-only settings (gitignored)
npm --prefix server run migrate    # apply SQL migrations
npm --prefix server run seed       # zones, cars, rewards and the demo user (Freja)
npm --prefix server run dev        # http://0.0.0.0:4000/api (reachable from phones on your LAN)
```

Other scripts (run inside `server/`): `build`, `start`, `test`, `typecheck`, `db:down`.
The demo password is `SEED_DEMO_PASSWORD` in `server/.env.example`. There is no mail provider: when `NODE_ENV` is exactly
`development` (or `test`) the password reset code is printed in the server log only; with any other value nothing is logged.

Configuration (`server/.env.example` documents every key):

- `NODE_ENV` is required and has no default (`development`, `test` or `production`); the server refuses to start without it.
  The built-in `APP_SECRET`, reset codes in the log and the demo user from `npm run seed` exist only for `development`
  (and `test`); anything else behaves like production. Production needs its own `APP_SECRET` of at least 32 characters,
  an explicit `DATABASE_URL` (no fallback to the development database) and an explicit `CORS_ORIGINS` (no fallback to localhost).
- Rate limits are separate per route (register, login, forgot, reset, account changes, support). Login is limited per IP
  and, tighter, per IP + email on failed attempts. Counters are **in memory and per process**: they reset on restart and
  are not shared between instances.
- `TRUST_PROXY` is the number of reverse proxies in front of the server (default `0`). The client IP used for rate limits
  comes from `X-Forwarded-For` using that many hops. Too low behind a proxy and every client shares the proxy's IP (one
  bucket for everybody); too high, or above 0 with no proxy, and clients can spoof the header to dodge the limits.
- Password reset is also throttled per account: at most 5 codes and 10 wrong guesses per hour. Expired sessions and old
  reset rows are purged at startup and hourly.

Tests use Jest and supertest against a separate `rental_test` database that the test setup creates itself, so dev data is never touched:

```bash
npm --prefix server test
```
