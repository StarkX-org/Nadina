# Nadina mobile

The Nadina student app for Android and iOS, built with React Native, Expo and TypeScript (strict mode). It includes navigation, a shared API client, server-state handling, mocks, shared UI states, and student profile setup connected to the backend API.

| Area | Choice |
| --- | --- |
| Runtime | Expo SDK 58 (`expo ~58.1.0`), React Native 0.88.1, React 19.3 |
| Navigation | Expo Router (file-based routes in `app/`) |
| Server state | TanStack Query v5 |
| Forms | React Hook Form + Zod (student profile setup is wired to the API) |
| Secure storage | `expo-secure-store` (available for the OIDC token integration) |
| Tests | Jest 30 with `jest-expo` and React Native Testing Library |

## Requirements

- **Node.js 22.13 or newer in the Node 22 line** (`.nvmrc` says `22`; `package.json` sets `engines` to `>=22.13 <23`). With fnm or nvm, run `fnm use` or `nvm use` inside `mobile/`.
- **An Android phone with [Expo Go](https://expo.dev/go)** from the Play Store. Expo Go must support **SDK 58**. If it shows an SDK mismatch, update Expo Go. An Android emulator works too, but you don't need one.
- Your phone and computer on the **same Wi-Fi network**. If that isn't possible, see [Troubleshooting](#troubleshooting).

## Setup

```sh
cd mobile
npm install
cp .env.example .env    # PowerShell: Copy-Item .env.example .env
```

Then edit `.env`. See [Environment variables](#environment-variables).

Add new Expo or React Native packages with `npx expo install <package>` so their versions match the SDK. Plain JavaScript libraries can use `npm install`.

## Run the app on your phone

```sh
npm start
```

1. A QR code appears in the terminal.
2. Open **Expo Go** on your Android phone and scan the QR code.
3. The app loads on the phone. It reloads when you save a file. Shake the phone to open the developer menu.

Useful variants:

- `npm run android` starts Metro and opens the app on a connected Android device or a running emulator.
- `npx expo start --clear` clears the bundler cache. Use it after changing `.env`.

## Environment variables

Expo puts variables that start with `EXPO_PUBLIC_` into the app bundle when it builds. Anyone with the app can read them, so **never put secrets in them** (API keys, client secrets, tokens). `.env` is git-ignored; only `.env.example` is committed.

| Variable | Example | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_API_BASE_URL` | `http://192.168.1.20:5080` | API host, **without** `/api/v1` (the client adds it). On a physical phone, use your computer's LAN IP, not `localhost`. |
| `EXPO_PUBLIC_USE_MOCKS` | `true` | `true` makes screens read the in-memory data in `src/mocks/` instead of the API. Any other value uses the real API. |

Restart Metro with `npx expo start --clear` after you change `.env`.

The `backend` branch is the canonical backend and implements the student account/profile, organization discovery, follows, feed, and publication routes used by this client. Use `EXPO_PUBLIC_USE_MOCKS=true` while Auth0 sign-in is not configured; the HTTP client requires a valid bearer token for product routes. The pilot identity provider decision is **Auth0 Free**. The Auth0 tenant, Native application client ID, and issuer URL still need to be created/configured. The API audience is `https://nadina-api`; set the backend `Authentication__Authority` to the exact Auth0 issuer and `Authentication__Audience` to that audience. Do not put a client secret in the mobile app. To run the backend locally, see the [root README](../README.md). It listens on `127.0.0.1` by default, so a phone can't reach it. Start it with `--urls http://0.0.0.0:5080` to make it reachable on your LAN.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Start the Expo dev server (Metro) and show the QR code |
| `npm run android` | Start and open on a connected Android device or emulator |
| `npm run ios` | Start and open on the iOS simulator (needs macOS) |
| `npm run typecheck` | `tsc --noEmit` in strict mode |
| `npm run lint` | ESLint with `eslint-config-expo` |
| `npm test` | Run the Jest tests once (`npm test -- --watch` to watch) |

Run `npm run typecheck`, `npm run lint` and `npm test` before opening a pull request. `npx expo-doctor` checks dependency versions against the SDK.

## Project structure

```
app/                       Expo Router routes (screens and layouts only)
  _layout.tsx              Root stack + TanStack Query provider
  index.tsx                Entry; redirects to the Feed tab for now
  (onboarding)/            Student profile setup (PUT /me/student-profile)
  (tabs)/                  Feed, Discover, Profile
  organizations/[id].tsx   Organization details
src/
  api/                     HTTP client, Problem Details errors, auth hook, contract types
  features/<name>/         Per-feature query hooks and schemas (onboarding, discover, feed, profile)
  components/ui/           Shared, themeable UI (LoadingState, EmptyState, ErrorState, Button, Screen)
  hooks/                   Shared hooks (useZodForm, useAppStateFocus)
  lib/                     env, QueryClient, data-source switch, form helpers
  mocks/                   Fixtures and the in-memory mock API
  types/                   App-wide type declarations
```

Keep tests in `src/` (`__tests__/*-test.ts[x]`). Expo Router treats every file in `app/` as a route.

## How the pieces fit

- **API client** (`src/api/client.ts`). Calls `{EXPO_PUBLIC_API_BASE_URL}/api/v1/...` with JSON. It throws two kinds of error:
  - `ApiError` for a non-2xx response. The RFC 9457 Problem Details are parsed into `status`, `type`, `title`, `traceId`, `fieldErrors` and `retryAfterSeconds`.
  - `NetworkError` when no response arrives.
- **Contract types** (`src/api/types.ts`). They mirror `docs/openapi.yaml`: `Me`, `StudentProfile`, `Organization`, `Publication` and `Page<T>`.
- **Auth.** The `Authorization: Bearer` header is added only when something calls `setAccessTokenProvider(fn)` (`src/api/auth.ts`). Auth0 Free has been selected for the pilot, but the tenant and Native app have not yet been created. The mobile OIDC flow is not implemented yet, so no token provider is registered and the API sends no Authorization header.
- **Mocks.** Features call `nadinaApi` from `src/lib/dataSource.ts`, which picks the HTTP implementation (`src/api/nadinaApi.ts`) or the mock (`src/mocks/mockApi.ts`). Both implement the same `NadinaApi` interface, and the HTTP client never imports mocks.
- **Retries** (`src/lib/queryClient.ts`, following `docs/API_CONTRACT.md`):
  - Network failures are retried up to 2 times for `GET`, `PUT` and `DELETE`.
  - `POST` is never retried automatically. Publishing reuses its `Idempotency-Key` for a manual retry.
  - HTTP error responses (4xx and 5xx) are never retried automatically. `ErrorState` offers a retry button instead.
- **Forms.** Student profile setup uses `useZodForm(studentProfileSchema)` and submits to `PUT /me/student-profile`. `applyServerFieldErrors()` maps a 400 response's `errors` onto form fields so the user's input is kept.

## Troubleshooting

- **The phone can't connect to Metro.** Check that both devices are on the same Wi-Fi network and that Windows Firewall allows Node.js on private networks. If that doesn't help, run `npx expo start --tunnel`.
- **"Project is incompatible with this version of Expo Go".** Update Expo Go so it supports SDK 58.
- **Requests fail with a network error on the phone.** `localhost` on the phone means the phone itself. Use your computer's LAN IP in `EXPO_PUBLIC_API_BASE_URL`, or turn on mocks.
- **Wrong Node version.** Run `node --version`. It should report 22.x (22.13 or later).
