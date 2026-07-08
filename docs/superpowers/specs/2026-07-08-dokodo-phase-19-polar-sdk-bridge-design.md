# Phase 19 — Polar SDK Native Bridge + BLE Migration (Branch C)

**Status:** Design approved 2026-07-08. Implementation deferred until Phases 11–13 land.
**Type:** Foundational spike + core-loop migration. Gates all downstream sleep phases (21, 23, 24).
**Depends on:** nothing. **Blocks:** 21 (overnight capture), 23 (staging), 24 (ML + sync).

## 1. Purpose

Replace `@sfourdrinier/react-native-ble-plx` entirely. The Polar BLE SDK becomes the **only** H10 stack — powering both live workouts and overnight sleep. This is **Branch C (full migration)**, chosen over handoff/coexist.

Why C:
- One BLE engine — no two-`CBCentralManager`-fighting-over-one-peripheral risk, no session handoff coordination.
- Accelerometer available everywhere (unlocks accel-in-workout later, not just sleep).
- Clean end-state.

Cost, stated plainly: C touches the **app's core loop** (live workout recording currently runs through ble-plx). The spike must therefore prove *full parity*, not merely stream accelerometer.

## 2. Context — what exists today

- `stores/bleStore.ts` wraps `@sfourdrinier/react-native-ble-plx` `^3.7.10`.
- Standard GATT: HR service `180d`, HR char `2a37` (decodes bpm **+ RR intervals**), battery `180f`.
- Auto-connects `lastConnectedDeviceId` when Bluetooth becomes `PoweredOn`.
- iOS state restoration id `FitnessTrackerRestorationId` (survives OS kill in background).
- A simulate-RR dev branch for running without hardware.
- RR buffer capped `.slice(-100)` in-memory.
- `workoutStore.ts` consumes `bleStore` state (heartRate, rrIntervals) to compute TRIMP / calories / RMSSD.
- Environment: **Expo SDK 54, RN 0.81.5, `expo-dev-client` ~6.0.20 already installed**, Notifee `^9.1.8`, Skia `2.2.12`.

Community wrappers evaluated and rejected as dependencies (reference only):
- `josephlarralde/react-native-polar-ble-sdk` — Carthage-based, 1 star, unknown maintenance, internal-recording not exposed. Won't drop into Expo 54 / RN 0.81.
- `rn-polar-ble-sdk` (npm v1.0.7) — stale.
- `MAKman1/RN-Polar-BLE-SDK` — fork, unmaintained.

**Decision: roll our own custom Expo module** wrapping the official `polar-ble-sdk` (Swift via SPM/CocoaPods on iOS, Kotlin/Gradle on Android).

## 3. Containment strategy (the lazy part)

Keep `bleStore`'s **public interface unchanged**. Swap the engine underneath. Consumers (`workoutStore` and all screens) must not be able to tell ble-plx left.

Preserved public surface:
```
state:   heartRate, rrIntervals, batteryLevel, status, connectedDevice,
         discoveredDevices, isScanning, error
actions: initialize(), connect(deviceId), disconnect(), scan(),
         clearRRIntervals()
```

The custom native module sits *below* `bleStore`; `bleStore` translates module events into the same store shape it exposes today.

## 4. Native module surface

Custom Expo module (`modules/polar-sensor/`, Expo Modules API):

```
connect(deviceId: string): Promise<void>
disconnect(): Promise<void>
startScan() / stopScan()          → emits `deviceFound` events
startHrStream()                    → emits `hr` events { bpm, rrMs: number[] }
startAccStream(config)             → emits `acc` events { x, y, z, ts } (new capability)
stopStreams()
getBatteryLevel(): Promise<number>
```

Config plugin adds:
- iOS: `bluetooth-central` background mode, restoration identifier, Polar SDK dependency (SPM/CocoaPods)
- Android: `BLUETOOTH_SCAN` / `BLUETOOTH_CONNECT` / `ACCESS_FINE_LOCATION`, foreground-service perms, Polar SDK Gradle dependency

## 5. Parity checklist — spike MUST prove all of these

Grep-verified against current `bleStore.ts`. Each maps ble-plx → Polar SDK:

| Capability | Today (ble-plx) | Polar SDK path |
|---|---|---|
| HR bpm live | `2a37` monitor | `startHrStream` |
| RR intervals live | `2a37` decode | `startHrStream` rrMs |
| **Accelerometer** | — (not available) | `startAccStream` (new) |
| Battery level | `180f` read | `getBatteryLevel` (Polar deviceInfo/battery) |
| Scan / discover | ble-plx scan | `startScan` + `deviceFound` |
| Auto-reconnect on PoweredOn | ble-plx + `lastConnectedDeviceId` | module reconnect + persisted id |
| iOS state restoration (survive OS kill) | `FitnessTrackerRestorationId` | Polar SDK restoration — **confirm equivalent** |
| Disconnect / cleanup | ble-plx destroy | `disconnect` |
| Simulator mock path | simulate-RR dev branch | **preserved** — dev without hardware still works |

## 6. Deliverables

1. Custom Expo module (Swift + Kotlin) wrapping `polar-ble-sdk`.
2. Config plugin (background modes, restoration id, perms, native deps).
3. `bleStore` rewritten onto the module behind its existing interface.
4. `@sfourdrinier/react-native-ble-plx` removed from `package.json` — **only after** parity proven.

## 7. Explicitly NOT in scope

Overnight RR/accel persistence, recovery math, sleep staging, readiness UI, Supabase sync. Those are Phases 20–24. P19 is bridge + migration only.

## 8. Validation — physical device (mandatory)

Matches the project's Phase-0 device-build-gate convention. All must pass on a real iPhone with a real H10:

- Green iOS dev-client build with the new native module; ble-plx removed.
- **Full workout recorded end-to-end on Polar SDK** — HR + RR land, TRIMP / calories / RMSSD compute identically to before. This is core-loop parity, not a stream print.
- Live accelerometer values stream.
- Auto-reconnect after the strap drops while the app is backgrounded.
- All existing `stores/__tests__` green; `npm run typecheck` + `npm run lint` clean.

## 9. Risks & open questions

- **Polar SDK iOS state restoration** — must confirm it delivers the same "survive OS kill in background" behavior as ble-plx's `FitnessTrackerRestorationId`. If weaker, background reconnect degrades.
- **Internal recording** — Polar SDK exposes H10 internal recording (one slot, RR / 1s / 5s HR). Decide during the spike whether to expose it now (an alternative to live overnight streaming for P21) or defer. Not required for P19 sign-off.
- **Battery drain** — measure a short backgrounded run; full 8h characterization is P21's problem.
- **Android parity** — spike targets iOS first (project's primary target); Android module stubs land but Android device validation can trail.

## 10. Effort & sequencing

- Highest-risk phase; gates 21/23/24.
- Build **in parallel with Phase 20** (recovery math, zero native dependency).
- Implementation starts only after roadmap Phases 11–13 land (user directive 2026-07-08).
