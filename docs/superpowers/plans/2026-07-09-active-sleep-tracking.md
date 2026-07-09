# Active Sleep Tracking — Implementation Plan (2026-07-09)

Spec: `docs/superpowers/specs/2026-07-09-active-sleep-tracking-design.md` (binding; read its Phase 1/Phase 2 sections for exact thresholds and behavior).

## Global Constraints

- Styling: theme tokens only (`constants/theme.ts`). Sheet/stepper patterns from `components/timeline/BlockEditorSheet.tsx`.
- State via Zustand stores; persistence via existing `persist` middleware patterns; gate on `hydrated`.
- BLE access ONLY through `stores/bleStore.ts` / `modules/polar-sensor` — components never touch the native module directly.
- Physiology code (`utils/recovery.ts`, `stageNight`, RMSSD math) is research-backed — do not modify; only feed it.
- No synthesized data paths in production code. `synthesizeSampleNight`/`importSampleNight` must not gain new callers; remove the UI button (Task 4).
- Quality gate per task: `npm run typecheck` 0 errors, `npm run lint` 0 errors, relevant `npx jest` suites green.
- Commit only files your task touches; the tree may contain unrelated dirty files. Co-author trailer per repo convention.
- Touch & a11y (ui-ux-pro-max §1–2, binding): interactive elements ≥44×44pt effective target — stepper buttons copied from BlockEditorSheet (32×32 visual) MUST add `hitSlop`; `accessibilityRole`/`accessibilityLabel` on Start/End Sleep buttons and settings steppers.

## Phase 1

## Task 1: Sleep window in settings

**Files:** `types/index.ts` (UserProfile), `stores/settingsStore.ts` (DEFAULT_PROFILE), `app/(tabs)/settings.tsx`, test `stores/__tests__/settingsStore.sleepWindow.test.ts`.

- Add `sleepWindow?: { bedtimeMin: number; wakeMin: number }` to `UserProfile`; default `{ bedtimeMin: 1320, wakeMin: 480 }` in `DEFAULT_PROFILE`.
- Settings screen: "Sleep Window" section — two rows (Bedtime / Wake) with `‹ HH:MM ›` 15-min steppers (BlockEditorSheet stepper pattern), writing via `updateProfile`.
- Helper `isInSleepWindow(minuteOfDay, window): boolean` handling midnight crossing — pure, exported from `utils/sleepDetection.ts` (created here, grown in Task 2).
- Tests: midnight-crossing window membership (23:30 in, 12:00 out, wrap cases); default profile contains window.

## Task 2: Sleep detectors (pure)

**Files:** `utils/sleepDetection.ts`, test `utils/__tests__/sleepDetection.test.ts`.

- `RollingBuffer` of timestamped HR/RR samples pruned to 20 min.
- `detectOnset(buffer, baselineRmssd, nightHrThreshold): number | null` — returns backdated onset ts per spec (median HR ≤ threshold AND rmssd ≥ 1.15 × baseline; HR alone if baseline null).
- `detectWake(buffer, accMagnitudes, nightHrThreshold): boolean` — median HR > threshold + 10 AND movement above rest threshold, both sustained 20 min.
- `nightHrThresholdFor(age?: number): number` — `0.62 × (220 − age)` else 58. `ponytail:` comment naming per-user-baseline upgrade path.
- Tests: synthetic falling-asleep curve triggers with correct backdated onset; TV-watching (low HR, high movement, no HRV shift) does NOT trigger; morning wake curve triggers; unclip produces no wake (handled by disconnect path, not detector).

## Task 3: Live session lifecycle + monitor wiring

**Files:** `stores/sleepStore.ts`, `stores/bleStore.ts` (onHr/onAcc forwarding hooks), `utils/notifications.ts` (`startSleepForegroundService`/`stopSleepForegroundService`, session notifications), `app/_layout.tsx` (monitor init), test `stores/__tests__/sleepStore.live.test.ts`.

- `sleepStore` additions: persisted `activeLiveSession { startedAt, rr: number[], lastSampleAt } | null`; actions `beginLiveSession(ts)`, `appendLiveRR(rrMs[], ts)`, `finalizeLiveSession(endedAt)` (calls `addSession` only when span ≥ 60 min AND rr count ≥ 1000, else discard + notice), `discardLiveSession()`.
- Monitor (module-scope in sleepStore, initialized from `_layout` after hydration): subscribes to bleStore HR events; arms per spec conditions (window ∧ connected ∧ no activeWorkout/activeHike ∧ no active session); runs detectors; auto-begins/auto-ends; disconnect ≥ 30 min and window-end + 2h grace finalize paths.
- ACC stream started only during an active session (26 Hz), stopped on finalize.
- Android FGS mirrors `startWorkoutForegroundService`; iOS relies on existing background BLE.
- Relaunch recovery: on hydration, a stale `activeLiveSession` (lastSampleAt > 8h ago) finalizes immediately.
- Tests: full begin→append→finalize lands scored session (real store, mocked BLE per `jest-setup.ts`); insufficient discards; stale-resume finalizes; arming respects activeWorkout exclusion.

## Task 4: Sleep screen live UI

**Files:** `app/sleep.tsx`, test extension.

- Status card per spec states (Idle/Armed/Recording with live HR + started-at), manual Start Sleep / End Sleep buttons calling store actions.
- Remove "Import Sample Night" button + `importSampleNight` usage from UI (both call sites, lines ~126 and ~191); store fn stays for tests.
- Card styled like existing StatTile/card patterns; a11y labels on buttons.

## Phase 2

## Task 5: Native offline recording — iOS

**Files:** `modules/polar-sensor/ios/PolarSensorModule.swift`, `modules/polar-sensor/src/PolarSensor.types.ts`, `modules/polar-sensor/index.ts`.

- PolarBleSdk offline/exercise recording: `startOfflineRecording(deviceId)`, `stopOfflineRecording(deviceId)`, `listOfflineRecordings(deviceId): Promise<{ entryId, startTime, durationMs }[]>`, `fetchOfflineRecording(deviceId, entryId): Promise<{ startTime, rrMs: number[] }>`, `deleteOfflineRecording(deviceId, entryId)`.
- Errors surface as rejected promises; no silent failures. `npm run prebuild` note in report (config plugin untouched unless SDK requires background modes already present).

## Task 6: Native offline recording — Android

**Files:** `modules/polar-sensor/android/...` — same five APIs, same JS signatures as Task 5. JS surface must be identical cross-platform.

## Task 7: Offline sync flow + dedupe

**Files:** `stores/sleepStore.ts`, `stores/bleStore.ts` (connect hook), test.

- Window start + strap connected → arm strap recording (Phase 2 path; skip if unsupported/api error → fall back to live-only).
- On morning reconnect: list → fetch recordings overlapping the past window → `addSession` each → delete from strap.
- Dedupe per spec: >50% overlap with an existing (live) session for the night → discard offline copy.
- Tests: dedupe math; fetch-error fallback leaves live session untouched.

## Out of scope
HealthKit sleep import, nap detection, per-user learned thresholds (upgrade path noted in code), audio/snore.
