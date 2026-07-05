# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**1095 Days** (`package.json` name `1095Days`) is an offline-first React Native (Expo) fitness tracker built around the **Polar H10** heart rate monitor. No accounts, no cloud sync — all data lives on-device in AsyncStorage. The core loop is Plan → Record → Review, with professional-grade physiological metrics (TRIMP, calories, HRV, VO2 max).

Note: a companion `GEMINI.md` exists with overlapping architecture notes; keep both in sync when changing structure.

## Commands

```bash
npm start            # expo start (Metro bundler)
npm run ios          # expo run:ios (native build, required for BLE on device)
npm run android      # expo run:android
npm run web          # expo start --web
npm run lint         # eslint . --ext .ts,.tsx
npm run typecheck    # tsc --noEmit
npm test             # jest

npm run prebuild     # expo prebuild --clean (regenerate native dirs after native/config changes)
npm run clean:ios    # remove ios/ and DerivedData
```

Run a single test file or test:

```bash
npx jest stores/__tests__/workoutStore.test.ts
npx jest -t "calculates TRIMP"
```

Tests run under **ts-jest in a Node environment** (not jest-expo), so native modules must be mocked in `jest-setup.ts` (e.g. `react-native-ble-plx`). The `@/*` path alias maps to repo root in both `tsconfig.json` and Jest's `moduleNameMapper`.

## Architecture

State lives entirely in **Zustand stores** (`stores/`), each persisted to AsyncStorage via the `persist` middleware. The `app/` directory is **expo-router** file-based routing and is mostly presentational — business logic, physiology math, and side effects belong in stores and `utils/`.

### Stores (`stores/`)
- **`bleStore.ts`** — BLE lifecycle. Must be started via `initialize()` in `app/_layout.tsx`. Persists `lastConnectedDeviceId` and auto-connects when Bluetooth becomes `PoweredOn`. Decodes HR + RR intervals from Base64 GATT data. Uses standard UUIDs (HR service `180d`, HR char `2a37`, battery `180f`) and iOS state restoration id `FitnessTrackerRestorationId`.
- **`workoutStore.ts`** — core workout engine. Tracks `activeWorkout`, `history`, `personalRecords`. Computes **TRIMP** (Banister/Edwards, Karvonen HR-reserve zones) and **calories** (Keytel et al.) in real time, and **HRV (RMSSD)** from collected RR intervals when a workout finishes. Drives the foreground service via `utils/notifications.ts`.
- **`templateStore.ts`** — workout routines (seed + user-created).
- **`exerciseStore.ts`** — exercise library = static `seedExercises` (`data/exercises.ts`) merged with persisted `customExercises`.
- **`settingsStore.ts`** — user profile (age, weight, gender, HR zones), units, onboarding state.
- **`weightStore.ts`** — body-weight history.

### Other layers
- **`app/`** — routes. `(tabs)/` is the main UI (dashboard `index.tsx`, history, exercises, workout, settings); `active-workout.tsx` is the in-workout screen; `_layout.tsx` initializes BLE and handles hydration-gated redirects (onboarding).
- **`utils/healthKit.ts`** — Apple Health integration (workouts, HR, calories, HRV).
- **`utils/notifications.ts`** — local notifications + Notifee foreground service for active workouts.
- **`plugins/withNotifeeForegroundService.js`** — custom Expo config plugin; native behavior depends on it, so re-run `prebuild` after editing.
- **`constants/theme.ts`** — single source of styling truth ("Heart-Rate Instrument" system: charcoal surfaces, coral `live`/`primary` anchor, HR-zone spectrum, `setTypeColors`). Fonts (Space Grotesk display / JetBrains Mono numerics / Inter body) load via `@expo-google-fonts` in `app/_layout.tsx` behind a splash gate. Signature components: `BpmHero`, `ZoneSpectrumBar`, `StatTile`, `DayCounter`; shared HR-zone math in `utils/hrZones.ts`.
- **`components/`** — `ble/`, `workout/`, `exercises/`, `ui/`.

## Conventions

- **Hydration is async.** Stores expose a `hydrated` flag — gate any logic that must run right after load on it (see `app/_layout.tsx`).
- **IDs** use `generateId` helpers with prefixes: `wk_` workout, `wkex_` workout exercise, `set_` set, `tpl_` template, `ex_` custom exercise.
- **Styling** — use tokens from `constants/theme.ts` (`colors.primary`, etc.); don't hardcode hex.
- **BLE on Android** requires `ACCESS_FINE_LOCATION` (older) and `BLUETOOTH_SCAN`/`BLUETOOTH_CONNECT` (newer).
- Physiology formulas are research-backed (Keytel, Karvonen, Uth–Sørensen, Cole, Banister) — preserve the cited math when refactoring `workoutStore.ts`.
