# FitnessTrackerWithPolarH10 - AI Documentation

This document provides a high-level overview of the codebase, its architecture, and key caveats for AI agents working on this project.

## Project Overview
**Dokodo** is a specialized fitness tracking application built with **React Native (Expo)**, optimized for use with the **Polar H10** heart rate monitor. It features real-time heart rate tracking, TRIMP/calorie calculations, workout logging, and Apple Health integration.

## Technical Stack
- **Framework**: React Native 0.81.5 (Expo SDK 54)
- **Navigation**: `expo-router` (File-based routing)
- **State Management**: `zustand` with `persist` middleware using **AsyncStorage**.
- **BLE**: `@sfourdrinier/react-native-ble-plx`
- **Animations**: `react-native-reanimated`
- **Styling**: Vanilla `StyleSheet` with a centralized `constants/theme.ts` — the "Heart-Rate Instrument" design system (deep charcoal surfaces, coral `live` anchor, HR-zone spectrum as the functional color language). Type roles: Space Grotesk (display), JetBrains Mono (numeric readouts), Inter (body), loaded via `@expo-google-fonts` in `app/_layout.tsx`. Signature components: `BpmHero`, `ZoneSpectrumBar`, `StatTile`, `DayCounter`; zone logic in `utils/hrZones.ts`.
- **Notifications/Foreground Service**: `@notifee/react-native` (via custom Expo plugin).

## Architecture & Data Flow

### 1. State Management (Zustand Stores)
The app uses several persisted stores located in `stores/`:
- **`bleStore.ts`**: Manages BLE lifecycle. 
    - **Persistence**: Remembers `lastConnectedDeviceId`.
    - **Auto-connect**: Triggers `autoConnect()` when Bluetooth state becomes `PoweredOn`.
    - **Caveat**: Must be initialized via `initialize()` in the root layout to start the manager.
- **`workoutStore.ts`**: Core workout logic.
    - Tracks `activeWorkout`, `history`, and `personalRecords`.
    - Calculates **TRIMP** (Training Impulse) and **Calories** in real-time.
    - Calculates **HRV (RMSSD)** upon finishing a workout using collected RR intervals.
    - Manages foreground services for active workouts via `utils/notifications.ts`.
- **`templateStore.ts`**: Manages user-created and seed workout routines (e.g., PPL).
- **`exerciseStore.ts`**: Manages the exercise library, merging static `seedExercises` with persisted `customExercises`.
- **`settingsStore.ts`**: User profile (age, weight, gender, HR zones), units, and onboarding state.
- **`weightStore.ts`**: Body weight history tracking.

### 2. BLE Implementation
- **Standard UUIDs**: HR Service (`180d`), HR Characteristic (`2a37`), Battery (`180f`).
- **State Restoration**: Includes iOS state restoration with identifier `FitnessTrackerRestorationId` to survive background process termination.
- **Decoding**: Heart rate data is decoded from Base64 GATT format in `stores/bleStore.ts`, extracting BPM and RR intervals.

### 3. Physiology Calculations (`workoutStore.ts`)
- **Calories**: Uses gender-specific metabolic formulas (Keytel et al.) based on age, weight, and heart rate.
- **TRIMP**: Calculated using intensity zones (1-5) derived from heart rate reserve (Karvonen formula) or max HR.
- **HRV**: Calculates RMSSD (Root Mean Square of Successive Differences) from RR intervals at the end of the session.
- **Recovery/Readiness**: Estimated in `app/(tabs)/index.tsx` based on 7-day TRIMP load and last workout intensity.

## Directory Structure
- `app/`: Routing logic.
    - `(tabs)/`: Main dashboard, history, settings, etc.
    - `active-workout.tsx`: The primary "In-Workout" UI.
- `components/`:
    - `ble/`: `BleScannerModal` and `LiveHeartRate`.
    - `workout/`: Charts (Weight, Recovery), Plate Calculator, Rest Timer.
    - `ui/`: Common UI components (Button, Card, Input).
- `data/`: Static assets and seed data (e.g., `exercises.ts`).
- `types/`: TypeScript interfaces and types.
- `utils/`:
    - `healthKit.ts`: Apple Health integration (Workouts, HR, Calories, HRV).
    - `notifications.ts`: Local notifications and Notifee Foreground Service.
- `plugins/`: Custom Expo config plugins (e.g., `withNotifeeForegroundService.js`).

## Development Caveats & Rules

1. **BLE Initialization**: Always ensure `useBLEStore.getState().initialize()` is called early. It is currently in `app/_layout.tsx`.
2. **Persistence**: Stores are hydrated asynchronously. Use the `hydrated` flag from the stores if you need to perform actions immediately after the app loads (see `app/_layout.tsx` for navigation redirection logic).
3. **Android Permissions**: BLE requires `ACCESS_FINE_LOCATION` on older Android versions and `BLUETOOTH_SCAN`/`CONNECT` on newer ones.
4. **Mocking**: When writing tests, use `jest-setup.ts` to mock `react-native-ble-plx` as it contains native code that doesn't run in Node.
5. **Styling**: Follow the system in `constants/theme.ts`. Avoid hardcoding hex colors; use `colors.primary`, `colors.backgroundSecondary`, etc.
6. **IDs**: Use the `generateId` helpers in stores to maintain consistent ID prefixing:
    - `wk_`: Workout
    - `wkex_`: Workout Exercise
    - `set_`: Workout Set
    - `tpl_`: Template
    - `ex_`: Custom Exercise

## Core UI Patterns
- **Modals**: Used for exercise picking, BLE scanning, and plate calculation.
- **Charts**: Uses `react-native-chart-kit` for volume and weight tracking.
- **Haptics**: Heavily used for set completion, rest timer, and workout finish (`expo-haptics`).
