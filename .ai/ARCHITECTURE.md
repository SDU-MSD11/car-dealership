# Overview

This project is a Expo React Native project, using different technologies such as expo-router, zustand, NativeWind, TailwindCSS, jest and more. It talks to its own Node.js backend (Express + PostgreSQL) in `./server/`.

| Part                | Where                  | Documentation                                  |
| ------------------- | ---------------------- | ---------------------------------------------- |
| App                 | `./src/`               | This file, `.ai/DESIGN.md`, `.ai/features/`    |
| Backend             | `./server/`            | `.ai/BACKEND.md`                               |
| Database (Docker)   | `./docker-compose.yml` | `.ai/BACKEND.md`                               |
| Setup and env vars  | `./README.md`          | `./README.md`                                  |

## Overall Structure and Folder placement
```
./__tests__/          # All tests are placed here, with exact duplicate file placement and layout as the ./src/ folder and its files.
├── app/                 
├── components/     
│   ├── layout/     
│   └── ui/                 
├── features/           
├── hooks/              
├── store/              
└── utils/              

./__mocks__/          # Shared jest mocks for packages (expo-router, expo-secure-store, ...) and test fixtures (carFixtures.ts)

./src/
├── app/            # Expo routing folder, with grouped subdirs well structured.
├── components/     # Main components folder, that are not feature specific
│   ├── layout/     # Layout based components (Screen, TabBar, ThemeProvider, SplashView)
│   └── ui/         # Reusable components like buttons, cards, etc...
├── features/       # Grouped components and stores that are feature specific
├── hooks/          # Hooks that are not feature specific (async loading, keyboard, theme)
├── store/          # Global stores that are not feature specific, but usable across multiple features.
└── utils/          # Global accessable modules and functions
    └── api/        # The only place that talks to the backend

./server/           # Backend, its own npm package with its own tests (see .ai/BACKEND.md)
```

# The Feature Pattern

Every feature in the codebase has to follow this pattern.

## Anatomy of a Feature

```
src/features/<name>/
├── index.ts            # File that exports all other functions, components, stores etc. so you only need to import this in pages, and other components, instead of specific path to said component or store in the feature.
├── components/
│   └── Xxx.tsx         # Feature specific components.
├── store/
│   └── useXxxStore.ts  # Feature specific store manager. Only when the feature has state to share.
├── hooks/
│   └── useXxx.ts       # Feature specific hooks. Optional.
├── utils/
│   └── xxx.ts          # Feature specific pure functions. Optional.
└── constants.ts        # Feature specific constants. Optional.
```

## Example index

```ts
// Store
export { useCarStore } from './store/useCarStore';
export type { CarFilters } from './store/useCarStore';

// Components
export { CarCard } from './components/CarCard';
```

## Example store
```ts
import { create } from 'zustand';
import { api } from '@/utils/api';
import type { Car } from '@/utils/api';

interface CarState {
  cars: Car[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
  load: () => Promise<void>;
}

export const useCarStore = create<CarState>()((set) => ({
  cars: [],
  status: 'idle',
  error: null,
  load: async () => {
    set({ status: 'loading', error: null });
    try {
      set({ cars: await api.listCars(), status: 'ready' });
    } catch (e) {
      set({ status: 'error', error: e instanceof Error ? e.message : 'Could not load cars' });
    }
  },
}));
```

## Example feature specific component

```tsx
import { View } from 'react-native';
import { AppText } from '@/components/ui';
import { useCarStore } from '../store/useCarStore';

export const CarNames = () => {
  const cars = useCarStore((state) => state.cars);

  return (
    <View className="gap-3">
      {cars.map((car) => (
        <AppText key={car.id}>
          {car.maker} {car.model}
        </AppText>
      ))}
    </View>
  );
};
```

Key points:
- The feature is neat module combined of both stores and components, that makes it easier to split the codebase up, for better readability and a constant overview of what is.

## Features that use other features

A feature may import another feature, but only through its `index.ts`. Keep the direction one way, an import back would create a cycle:

| Feature    | Uses                              |
| ---------- | --------------------------------- |
| `cars`     | -                                 |
| `map`      | -                                 |
| `payments` | -                                 |
| `auth`     | `cars`                            |
| `booking`  | `auth`, `cars`, `payments`        |
| `profile`  | `auth`                            |
| `rewards`  | `auth`, `cars`, `profile`         |
| `settings` | `auth`, `payments`, `profile`     |
| `support`  | `auth`, `booking`                 |

# The Store Pattern

There exists both feature based stores, and global stores, for forexample authentication.

## Anatomy of Store folder

```
src/store/
├── useAuthStore.ts         # Session and signed in user (see .ai/features/auth.md)
├── usePreferencesStore.ts  # Text size, contrast, notifications (see .ai/features/settings.md)
└── useXxxStore.ts          # Global stores, that are usuable accross different features, and places in the project.
```

## Data that belongs to an account

Screens stay mounted in their tab and requests can finish late, so one account's data must never reach the next one. Anything that holds account data has to:

- Clear itself when the user signs out or another account signs in. Stores subscribe to `useAuthStore`, screens reset their local state when `user.id` changes.
- Drop answers that were asked for by an earlier session. `useBookingStore` and `usePaymentCardStore` keep a `session` counter: remember it before the request, compare it after.

# Routing

Route groups in parentheses do not appear in URLs. Each tab has its own stack, and the tab bar is visible on every screen.

```
src/app/
├── _layout.tsx                  # Fonts, ThemeProvider, hydrates preferences and session, then shows the app
├── splash.tsx                   # /splash
└── (main)/_layout.tsx           # The four tabs
    ├── (home)/
    │   ├── index.tsx                 # /
    │   └── home/                     # /home/car-details?id=, /home/booking-details?carId=&sheet=, /home/booking-failed?carId=,
    │                                 # /home/filter-sort, /home/full-car-list, /home/expanded-map, /home/login-register
    ├── (booking)/
    │   ├── current-booking.tsx       # /current-booking
    │   └── booking/                  # /booking/confirmation?id=&quoted=, /booking/receipt?id=, /booking/return-system,
    │                                 # /booking/return-confirmed?id=, /booking/login-register
    ├── (profile)/
    │   ├── profile.tsx               # /profile
    │   └── profile/                  # /profile/edit, /profile/rewards, /profile/settings, /profile/login-register
    └── support.tsx                   # /support
```

- Route files stay thin: read the params and render a view from a feature. The home tab screens (`index`, `car-details`, `expanded-map`, `filter-sort`, `full-car-list`) compose several features and therefore hold their own layout.
- Parameters are query strings. There are no dynamic path segments.
- The login screen exists once per tab stack, so Back returns to where the user came from. Use `loginHref(section, params)`, see `.ai/features/auth.md`.
- A new screen that can be reached after login has to be added to `NEXT_ROUTES` in `src/features/auth/utils/sanitizeNext.ts`, otherwise the user lands on the default screen instead.

# Talking to the backend

Always use `api` from `@/utils/api`. Never call `fetch` in a component, hook or store.

- `endpoints.ts` has one typed function per endpoint, `types.ts` mirrors the server's answers and `client.ts` does the request (timeout 15 s, bearer token, base URL).
- Every call rejects with `ApiError`: `code`, `message`, `status` and `fields` (validation messages per field). `NETWORK_ERROR` and `BAD_RESPONSE` are made by the app itself, all other codes come from the server.
- Forms turn errors into text with `toFormError` from `@/features/auth`.
- An `UNAUTHORIZED` answer for the current token signs the user out.
- When an endpoint changes: update the server, `types.ts`, `endpoints.ts` and the tests on both sides together.
- Load data for one screen with `useAsync`. Use a store when several screens need it.
- Save small values on the device with `storage` from `@/utils/storage` (SecureStore on phones, localStorage on web).

# Shared helpers

| File                              | Use it for                                                                                      |
| --------------------------------- | ----------------------------------------------------------------------------------------------- |
| `src/hooks/useAsync.ts`           | Loading, error, data and reload for one request. Ignores late answers.                          |
| `src/hooks/useKeyboardHeight.ts`  | `useKeyboardOverlap`: how much of a view the keyboard covers (see `.ai/DESIGN.md`).             |
| `src/hooks/useKeyboardVisible.ts` | Whether the keyboard is open.                                                                   |
| `src/hooks/useTheme.ts`           | Raw colours for SVG and the map. Everything else uses Tailwind classes.                         |
| `src/utils/format.ts`             | Every price, date, time, distance and count shown to the user. Do not format by hand.           |
| `src/utils/theme.ts`              | Colour and font size tokens.                                                                    |
