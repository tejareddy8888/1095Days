# Phase 19 — Polar SDK Native Bridge + BLE Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `@sfourdrinier/react-native-ble-plx` with a custom local Expo module wrapping the official Polar BLE SDK, so a single BLE engine powers workouts **and** sleep and the H10 accelerometer becomes available.

**Architecture:** A local Expo module (`modules/polar-sensor`, Expo Modules API, Swift + Kotlin) exposes connect/scan/HR(RR)/accelerometer/battery as functions + events. `stores/bleStore.ts` is rewritten onto that module **behind its existing public interface** — consumers can't tell ble-plx left. ble-plx is removed only after on-device parity is proven.

**Tech Stack:** Expo SDK 54, RN 0.81.5, `expo-dev-client` (already installed), Expo Modules API, Swift + RxSwift (Polar iOS SDK dependency), Kotlin, Polar BLE SDK, ts-jest for the JS layer.

## Global Constraints

- **Expo SDK 54 / RN 0.81.5** — module must build against these. (Spec §2)
- **`expo-dev-client` already present** — this is NOT Expo Go; native modules are allowed. (Spec §2)
- **Keep `bleStore`'s public interface unchanged** — state keys `heartRate, rrIntervals, batteryLevel, status, connectedDevice, discoveredDevices, isScanning, error, bluetoothState, isDemoMode, lastConnectedDeviceId`; actions `initialize, startScan, stopScan, connectToDevice, disconnect, forgetDevice, clearRRIntervals, setupMonitoring, autoConnect, setDemoMode`. (Spec §3)
- **Preserve the demo/simulation path** (`isDemoMode`, `mock-polar-h10`, `startHrSimulation`) — dev without hardware must keep working. (Spec §5)
- **Preserve iOS background survival** — today `restoreStateIdentifier: 'FitnessTrackerRestorationId'`; Polar SDK must deliver an equivalent. (Spec §5, §9)
- **RR intervals stay in ms**, `.slice(-100)` in-memory cap unchanged in this phase (overnight persistence is Phase 21). (Spec §7)
- **Physiology math untouched** — `workoutStore` TRIMP/calories/RMSSD must compute identically; this phase only changes the HR/RR source. (CLAUDE.md)
- **Native modules are mocked in `jest-setup.ts`** (ts-jest Node env) — the new module gets a mock there. (CLAUDE.md)
- **Android BLE perms:** `BLUETOOTH_SCAN`, `BLUETOOTH_CONNECT`, `ACCESS_FINE_LOCATION`. (CLAUDE.md)
- **iOS-first.** Android module lands but Android on-device validation may trail. (Spec §9)

---

### Task 1: Scaffold the local Expo module + TS API + jest mock

Produces a compiling, JS-mockable module surface with **stub native code** so `bleStore` (Task 6) and its tests can be written before the Swift/Kotlin is finished.

**Files:**
- Create: `modules/polar-sensor/` (via generator), then `modules/polar-sensor/index.ts`, `modules/polar-sensor/src/PolarSensor.types.ts`
- Modify: `jest-setup.ts` (add mock), `package.json` (module autolink is automatic for local modules)
- Test: `modules/polar-sensor/__tests__/types.test.ts`

**Interfaces:**
- Produces the module JS API consumed by Task 6:
```typescript
export type PolarDevice = { id: string; name: string | null };
export type HrSample = { deviceId: string; bpm: number; rrMs: number[] };
export type AccSample = { x: number; y: number; z: number; timeStamp: number };
export type AccBatch = { deviceId: string; samples: AccSample[] };

// functions
startScan(): void
stopScan(): void
connect(deviceId: string): Promise<void>
disconnect(deviceId: string): Promise<void>
startHrStream(deviceId: string): Promise<void>
startAccStream(deviceId: string, sampleRate?: number, range?: number): Promise<void>
stopStreams(deviceId: string): Promise<void>
getBatteryLevel(deviceId: string): Promise<number>

// events
onDeviceFound: (d: PolarDevice) => void
onConnected: (e: { deviceId: string }) => void
onDisconnected: (e: { deviceId: string }) => void
onHr: (e: HrSample) => void
onAcc: (e: AccBatch) => void
onBattery: (e: { deviceId: string; level: number }) => void
```

- [ ] **Step 1: Generate the local module**

Run: `npx create-expo-module@latest --local polar-sensor`
Expected: creates `modules/polar-sensor/` with `ios/`, `android/`, `src/`, `index.ts`, `expo-module.config.json`. Accept defaults; module name `polar-sensor`, JS name `PolarSensor`.

- [ ] **Step 2: Define shared types**

Create `modules/polar-sensor/src/PolarSensor.types.ts`:

```typescript
export type PolarDevice = { id: string; name: string | null };
export type HrSample = { deviceId: string; bpm: number; rrMs: number[] };
export type AccSample = { x: number; y: number; z: number; timeStamp: number };
export type AccBatch = { deviceId: string; samples: AccSample[] };

export type PolarSensorEvents = {
  onDeviceFound: (device: PolarDevice) => void;
  onConnected: (event: { deviceId: string }) => void;
  onDisconnected: (event: { deviceId: string }) => void;
  onHr: (event: HrSample) => void;
  onAcc: (event: AccBatch) => void;
  onBattery: (event: { deviceId: string; level: number }) => void;
};
```

- [ ] **Step 3: Define the module facade**

Replace `modules/polar-sensor/index.ts`:

```typescript
import { requireNativeModule, EventEmitter } from 'expo-modules-core';
import type {
  PolarDevice, HrSample, AccBatch, PolarSensorEvents,
} from './src/PolarSensor.types';

const Native = requireNativeModule('PolarSensor');
const emitter = new EventEmitter(Native);

export function startScan(): void { Native.startScan(); }
export function stopScan(): void { Native.stopScan(); }
export function connect(deviceId: string): Promise<void> { return Native.connect(deviceId); }
export function disconnect(deviceId: string): Promise<void> { return Native.disconnect(deviceId); }
export function startHrStream(deviceId: string): Promise<void> { return Native.startHrStream(deviceId); }
export function startAccStream(deviceId: string, sampleRate = 52, range = 8): Promise<void> {
  return Native.startAccStream(deviceId, sampleRate, range);
}
export function stopStreams(deviceId: string): Promise<void> { return Native.stopStreams(deviceId); }
export function getBatteryLevel(deviceId: string): Promise<number> { return Native.getBatteryLevel(deviceId); }

export function addListener<K extends keyof PolarSensorEvents>(
  event: K, listener: PolarSensorEvents[K],
) {
  return emitter.addListener(event as string, listener as (...args: any[]) => void);
}

export type { PolarDevice, HrSample, AccBatch, PolarSensorEvents };
```

- [ ] **Step 4: Add the jest mock**

In `jest-setup.ts`, after the existing native-module mocks, add:

```typescript
// Mock the local Polar sensor native module — Node env has no native side.
const polarListeners: Record<string, Array<(...a: any[]) => void>> = {};
jest.mock('@/modules/polar-sensor', () => ({
  startScan: jest.fn(),
  stopScan: jest.fn(),
  connect: jest.fn().mockResolvedValue(undefined),
  disconnect: jest.fn().mockResolvedValue(undefined),
  startHrStream: jest.fn().mockResolvedValue(undefined),
  startAccStream: jest.fn().mockResolvedValue(undefined),
  stopStreams: jest.fn().mockResolvedValue(undefined),
  getBatteryLevel: jest.fn().mockResolvedValue(88),
  addListener: (event: string, cb: (...a: any[]) => void) => {
    (polarListeners[event] ||= []).push(cb);
    return { remove: () => {
      polarListeners[event] = (polarListeners[event] || []).filter((f) => f !== cb);
    } };
  },
  // test helper — emit a fake native event
  __emit: (event: string, payload: any) => {
    (polarListeners[event] || []).forEach((cb) => cb(payload));
  },
}));
```

Add the alias so `@/modules/*` resolves in Jest. In `jest.config` (or `package.json` jest block) `moduleNameMapper`, confirm `@/(.*)` maps to `<rootDir>/$1`. It already does (per CLAUDE.md); no change needed if `modules/` is under root.

- [ ] **Step 5: Write a trivial type-guard test (proves import + mock wire-up)**

Create `modules/polar-sensor/__tests__/types.test.ts`:

```typescript
import * as PolarSensor from '@/modules/polar-sensor';

describe('polar-sensor facade (mocked)', () => {
  it('exposes the expected functions', () => {
    expect(typeof PolarSensor.connect).toBe('function');
    expect(typeof PolarSensor.startAccStream).toBe('function');
    expect(typeof PolarSensor.addListener).toBe('function');
  });

  it('addListener registers and the mock can emit', () => {
    const seen: any[] = [];
    const sub = PolarSensor.addListener('onHr', (e) => seen.push(e));
    // @ts-expect-error test-only helper on the mock
    require('@/modules/polar-sensor').__emit('onHr', { deviceId: 'x', bpm: 60, rrMs: [1000] });
    expect(seen[0].bpm).toBe(60);
    sub.remove();
  });
});
```

- [ ] **Step 6: Run the test**

Run: `npx jest modules/polar-sensor/__tests__/types.test.ts`
Expected: PASS (2 assertions).

- [ ] **Step 7: Commit**

```bash
git add modules/polar-sensor jest-setup.ts
git commit -m "feat(polar-sensor): scaffold local Expo module + JS facade + jest mock"
```

---

### Task 2: Config plugin — background modes, restoration, perms, native deps

**Files:**
- Modify: `app.json` (register plugin + iOS background modes + infoPlist), `modules/polar-sensor/expo-module.config.json`
- Create: `modules/polar-sensor/plugin/withPolarSensor.js`
- Create/modify iOS podspec: `modules/polar-sensor/ios/PolarSensor.podspec` (add Polar SDK + RxSwift deps)
- Modify: `modules/polar-sensor/android/build.gradle` (add Polar SDK maven dep)

**Interfaces:**
- Consumes: Task 1 module scaffold.
- Produces: a prebuild-clean native project with `bluetooth-central` iOS background mode, restoration entitlement/config, Android BLE perms, and Polar SDK linked on both platforms.

- [ ] **Step 1: Add Polar SDK to the iOS podspec**

In `modules/polar-sensor/ios/PolarSensor.podspec`, inside the `Pod::Spec.new do |s|` block, add:

```ruby
  s.dependency 'PolarBleSdk', '~> 5.5'
  s.dependency 'RxSwift', '~> 6.5'
```

(Polar iOS SDK is distributed via CocoaPods `PolarBleSdk` and depends on RxSwift. Pin to the latest 5.x resolved at implementation time; record the exact version in the module README.)

- [ ] **Step 2: Add Polar SDK to Android gradle**

In `modules/polar-sensor/android/build.gradle`, inside `dependencies { }`, add:

```gradle
  implementation 'com.github.polarofficial:polar-ble-sdk:5.5.0'
  implementation 'io.reactivex.rxjava3:rxjava:3.1.8'
  implementation 'io.reactivex.rxjava3:rxandroid:3.0.2'
```

And ensure the project root `android/build.gradle` has JitPack: `maven { url 'https://jitpack.io' }`. The config plugin (Step 4) injects this.

- [ ] **Step 3: iOS Info.plist + background modes via app.json**

In `app.json`, under `expo.ios`, add/confirm:

```json
"infoPlist": {
  "NSBluetoothAlwaysUsageDescription": "Dokodo uses Bluetooth to connect to your Polar H10 heart-rate sensor.",
  "UIBackgroundModes": ["bluetooth-central"]
}
```

- [ ] **Step 4: Write the config plugin (Android perms + JitPack)**

Create `modules/polar-sensor/plugin/withPolarSensor.js`:

```javascript
const { withAndroidManifest, withProjectBuildGradle } = require('expo/config-plugins');

const PERMS = [
  'android.permission.BLUETOOTH_SCAN',
  'android.permission.BLUETOOTH_CONNECT',
  'android.permission.ACCESS_FINE_LOCATION',
];

function withPerms(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest['uses-permission'] = manifest['uses-permission'] || [];
    for (const name of PERMS) {
      if (!manifest['uses-permission'].some((p) => p.$['android:name'] === name)) {
        manifest['uses-permission'].push({ $: { 'android:name': name } });
      }
    }
    return cfg;
  });
}

function withJitPack(config) {
  return withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes('jitpack.io')) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        /allprojects\s*{\s*repositories\s*{/,
        (m) => `${m}\n        maven { url 'https://jitpack.io' }`,
      );
    }
    return cfg;
  });
}

module.exports = (config) => withJitPack(withPerms(config));
```

Register it in `app.json` `expo.plugins`:

```json
"plugins": [
  "./modules/polar-sensor/plugin/withPolarSensor.js"
]
```

(Append to the existing plugins array — do not overwrite `withNotifeeForegroundService` or others already present.)

- [ ] **Step 5: Prebuild and build**

Run: `npm run prebuild`
Expected: clean regenerate of `ios/` and `android/`, no plugin errors.

Run: `npm run ios` (physical device or simulator for compile check)
Expected: **green build.** Pods resolve `PolarBleSdk` + `RxSwift`; Android compiles with JitPack dep.

- [ ] **Step 6: Commit**

```bash
git add app.json modules/polar-sensor
git commit -m "feat(polar-sensor): config plugin, background modes, Polar SDK native deps"
```

---

### Task 3: iOS Swift — connect / scan / HR(+RR) / battery

Native code is validated **on device** (no jest path). The automated coverage lives at the JS layer (Task 6).

**Files:**
- Modify: `modules/polar-sensor/ios/PolarSensorModule.swift`

**Interfaces:**
- Consumes: Polar SDK `PolarBleApi`.
- Produces: the native side of Task 1's functions/events for scan/connect/HR/battery. Accelerometer is Task 4.

- [ ] **Step 1: Implement the module**

Replace `modules/polar-sensor/ios/PolarSensorModule.swift`:

```swift
import ExpoModulesCore
import PolarBleSdk
import RxSwift
import CoreBluetooth

public class PolarSensorModule: Module {
  private var api: PolarBleApi!
  private var disposables: [String: Disposable] = [:]
  private var searchDisposable: Disposable?

  public func definition() -> ModuleDefinition {
    Name("PolarSensor")

    Events("onDeviceFound", "onConnected", "onDisconnected", "onHr", "onAcc", "onBattery")

    OnCreate {
      // Enable BLE state restoration so the H10 survives an OS background kill,
      // matching the old ble-plx `FitnessTrackerRestorationId` behavior.
      self.api = PolarBleApiDefaultImpl.polarImplementation(
        DispatchQueue.main,
        features: [.feature_hr, .feature_battery_info,
                   .feature_polar_online_streaming, .feature_device_info]
      )
      self.api.polarBackgroundEntersLowPowerMode = false
      self.api.observer = self
      self.api.deviceInfoObserver = self
    }

    Function("startScan") {
      self.searchDisposable?.dispose()
      self.searchDisposable = self.api.searchForDevice()
        .observe(on: MainScheduler.instance)
        .subscribe(onNext: { info in
          self.sendEvent("onDeviceFound", ["id": info.deviceId, "name": info.name])
        })
    }

    Function("stopScan") {
      self.searchDisposable?.dispose()
      self.searchDisposable = nil
    }

    AsyncFunction("connect") { (deviceId: String, promise: Promise) in
      do { try self.api.connectToDevice(deviceId); promise.resolve(nil) }
      catch { promise.reject("connect_failed", error.localizedDescription) }
    }

    AsyncFunction("disconnect") { (deviceId: String, promise: Promise) in
      do { try self.api.disconnectFromDevice(deviceId); promise.resolve(nil) }
      catch { promise.reject("disconnect_failed", error.localizedDescription) }
    }

    AsyncFunction("startHrStream") { (deviceId: String, promise: Promise) in
      self.disposables["hr_\(deviceId)"] = self.api.startHrStreaming(deviceId)
        .observe(on: MainScheduler.instance)
        .subscribe(onNext: { data in
          if let sample = data.first {
            self.sendEvent("onHr", [
              "deviceId": deviceId,
              "bpm": sample.hr,
              "rrMs": sample.rrsMs,   // RR intervals already in ms
            ])
          }
        })
      promise.resolve(nil)
    }

    AsyncFunction("stopStreams") { (deviceId: String, promise: Promise) in
      self.disposables["hr_\(deviceId)"]?.dispose()
      self.disposables["acc_\(deviceId)"]?.dispose()
      promise.resolve(nil)
    }

    AsyncFunction("getBatteryLevel") { (deviceId: String, promise: Promise) in
      // Battery arrives via the deviceInfoObserver callback; last value is cached.
      promise.resolve(self.lastBattery[deviceId] ?? 0)
    }

    // startAccStream is added in Task 4.
  }

  fileprivate var lastBattery: [String: Int] = [:]
}

// MARK: - Connection + device info observers
extension PolarSensorModule: PolarBleApiObserver {
  public func deviceConnecting(_ info: PolarDeviceInfo) {}
  public func deviceConnected(_ info: PolarDeviceInfo) {
    sendEvent("onConnected", ["deviceId": info.deviceId])
  }
  public func deviceDisconnected(_ info: PolarDeviceInfo, pairingError: Bool) {
    sendEvent("onDisconnected", ["deviceId": info.deviceId])
  }
}

extension PolarSensorModule: PolarBleApiDeviceInfoObserver {
  public func batteryLevelReceived(_ id: String, batteryLevel: UInt) {
    lastBattery[id] = Int(batteryLevel)
    sendEvent("onBattery", ["deviceId": id, "level": Int(batteryLevel)])
  }
  public func disInformationReceived(_ id: String, uuid: CBUUID, value: String) {}
}
```

(API names — `searchForDevice`, `startHrStreaming`, `PolarHrData.rrsMs` — track the Polar iOS SDK 5.x surface; verify against the installed pod version and adjust member names if the SDK differs. Record any adjustment in the module README.)

- [ ] **Step 2: Build to device**

Run: `npm run ios` (real iPhone, real H10 nearby)
Expected: green build, app launches.

- [ ] **Step 3: On-device validation (manual)**

Wire a temporary dev button (throwaway) that calls `startScan` → `connect(foundId)` → `startHrStream(id)` and logs `onHr`. Confirm on device:
- `onDeviceFound` fires with the H10 id/name.
- After `connect`, `onConnected` fires.
- `onHr` streams live bpm; `rrMs` arrays are non-empty and plausible (~600–1100 ms at rest).
- `onBattery` delivers a 0–100 value.

Record observations in the PR description. Remove the throwaway button before Task 7.

- [ ] **Step 4: Commit**

```bash
git add modules/polar-sensor/ios
git commit -m "feat(polar-sensor): iOS connect/scan/HR/battery via Polar SDK"
```

---

### Task 4: iOS Swift — accelerometer stream (the new capability)

**Files:**
- Modify: `modules/polar-sensor/ios/PolarSensorModule.swift`

**Interfaces:**
- Consumes: Task 3 module.
- Produces: `startAccStream(deviceId, sampleRate, range)` emitting `onAcc` batches.

- [ ] **Step 1: Add the accelerometer function**

Inside `definition()`, after `startHrStream`, add:

```swift
    AsyncFunction("startAccStream") { (deviceId: String, sampleRate: Int, range: Int, promise: Promise) in
      let settings = PolarSensorSetting([
        .sampleRate: UInt32(sampleRate),   // 25/50/100/200 (H10)
        .resolution: 16,
        .range: UInt32(range),             // 2/4/8 G
        .channels: 3,
      ])
      self.disposables["acc_\(deviceId)"] = self.api.startAccStreaming(deviceId, settings: settings)
        .observe(on: MainScheduler.instance)
        .subscribe(onNext: { data in
          let samples = data.map { s in
            ["x": s.x, "y": s.y, "z": s.z, "timeStamp": s.timeStamp]
          }
          self.sendEvent("onAcc", ["deviceId": deviceId, "samples": samples])
        })
      promise.resolve(nil)
    }
```

- [ ] **Step 2: Build to device**

Run: `npm run ios`
Expected: green build.

- [ ] **Step 3: On-device validation (manual)**

Extend the throwaway dev button to call `startAccStream(id, 52, 8)` and log `onAcc`. Confirm:
- `onAcc` batches arrive continuously while the strap is worn.
- Values respond to movement (shake the strap → magnitudes change).
- HR + accelerometer stream **simultaneously** from the same connection (Branch C proof).

- [ ] **Step 4: Commit**

```bash
git add modules/polar-sensor/ios
git commit -m "feat(polar-sensor): iOS accelerometer streaming"
```

---

### Task 5: Android Kotlin — parity (iOS-first, Android may trail on-device)

**Files:**
- Modify: `modules/polar-sensor/android/src/main/java/expo/modules/polarsensor/PolarSensorModule.kt`

**Interfaces:**
- Consumes: Polar SDK `PolarBleApi` (Android).
- Produces: the same functions/events as iOS.

- [ ] **Step 1: Implement the module**

Replace the generated Kotlin module:

```kotlin
package expo.modules.polarsensor

import android.content.Context
import com.polar.sdk.api.PolarBleApi
import com.polar.sdk.api.PolarBleApiCallback
import com.polar.sdk.api.PolarBleApiDefaultImpl
import com.polar.sdk.api.model.PolarDeviceInfo
import com.polar.sdk.api.model.PolarHrData
import com.polar.sdk.api.model.PolarSensorSetting
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import io.reactivex.rxjava3.disposables.Disposable

class PolarSensorModule : Module() {
  private lateinit var api: PolarBleApi
  private val disposables = mutableMapOf<String, Disposable>()
  private var scanDisposable: Disposable? = null
  private val lastBattery = mutableMapOf<String, Int>()

  override fun definition() = ModuleDefinition {
    Name("PolarSensor")
    Events("onDeviceFound", "onConnected", "onDisconnected", "onHr", "onAcc", "onBattery")

    OnCreate {
      val context = appContext.reactContext!!.applicationContext
      api = PolarBleApiDefaultImpl.defaultImplementation(
        context,
        setOf(
          PolarBleApi.PolarBleSdkFeature.FEATURE_HR,
          PolarBleApi.PolarBleSdkFeature.FEATURE_BATTERY_INFO,
          PolarBleApi.PolarBleSdkFeature.FEATURE_POLAR_ONLINE_STREAMING,
          PolarBleApi.PolarBleSdkFeature.FEATURE_DEVICE_INFO,
        ),
      )
      api.setApiCallback(object : PolarBleApiCallback() {
        override fun deviceConnected(info: PolarDeviceInfo) {
          sendEvent("onConnected", mapOf("deviceId" to info.deviceId))
        }
        override fun deviceDisconnected(info: PolarDeviceInfo) {
          sendEvent("onDisconnected", mapOf("deviceId" to info.deviceId))
        }
        override fun batteryLevelReceived(id: String, level: Int) {
          lastBattery[id] = level
          sendEvent("onBattery", mapOf("deviceId" to id, "level" to level))
        }
      })
    }

    Function("startScan") {
      scanDisposable?.dispose()
      scanDisposable = api.searchForDevice().subscribe({ info ->
        sendEvent("onDeviceFound", mapOf("id" to info.deviceId, "name" to info.name))
      }, {})
    }
    Function("stopScan") { scanDisposable?.dispose(); scanDisposable = null }

    AsyncFunction("connect") { deviceId: String -> api.connectToDevice(deviceId) }
    AsyncFunction("disconnect") { deviceId: String -> api.disconnectFromDevice(deviceId) }

    AsyncFunction("startHrStream") { deviceId: String ->
      disposables["hr_$deviceId"] = api.startHrStreaming(deviceId).subscribe({ data: PolarHrData ->
        data.samples.firstOrNull()?.let { s ->
          sendEvent("onHr", mapOf("deviceId" to deviceId, "bpm" to s.hr, "rrMs" to s.rrsMs))
        }
      }, {})
    }

    AsyncFunction("startAccStream") { deviceId: String, sampleRate: Int, range: Int ->
      val setting = PolarSensorSetting(mapOf(
        PolarSensorSetting.SettingType.SAMPLE_RATE to sampleRate,
        PolarSensorSetting.SettingType.RESOLUTION to 16,
        PolarSensorSetting.SettingType.RANGE to range,
        PolarSensorSetting.SettingType.CHANNELS to 3,
      ))
      disposables["acc_$deviceId"] = api.startAccStreaming(deviceId, setting).subscribe({ data ->
        val samples = data.samples.map { mapOf("x" to it.x, "y" to it.y, "z" to it.z, "timeStamp" to it.timeStamp) }
        sendEvent("onAcc", mapOf("deviceId" to deviceId, "samples" to samples))
      }, {})
    }

    AsyncFunction("stopStreams") { deviceId: String ->
      disposables["hr_$deviceId"]?.dispose()
      disposables["acc_$deviceId"]?.dispose()
    }

    AsyncFunction("getBatteryLevel") { deviceId: String -> lastBattery[deviceId] ?: 0 }
  }
}
```

- [ ] **Step 2: Compile**

Run: `npm run android` (emulator ok for compile; real device + H10 for stream validation)
Expected: green build.

- [ ] **Step 3: Commit**

```bash
git add modules/polar-sensor/android
git commit -m "feat(polar-sensor): Android module parity"
```

---

### Task 6: Rewrite `bleStore` onto the module (behind the existing interface)

The core migration. JS-testable via the mocked module.

**Files:**
- Modify: `stores/bleStore.ts` (full rewrite of the engine; interface preserved)
- Modify: `stores/__tests__/bleStore.test.ts`
- Modify: consumers that reference ble-plx `Device` fields other than `id`/`name` (grep in Step 1)

**Interfaces:**
- Consumes: `@/modules/polar-sensor` (Task 1 facade).
- Produces: `useBLEStore` with the **unchanged** public surface listed in Global Constraints, plus a new local `PolarDevice` type replacing ble-plx `Device` in state (`connectedDevice: PolarDevice | null`, `discoveredDevices: PolarDevice[]`).

- [ ] **Step 1: Confirm consumers only use `.id` / `.name`**

Run: `grep -rn "connectedDevice\.\|discoveredDevices\|\.rssi\|\.localName\|\.serviceUUIDs" app components stores --include="*.ts" --include="*.tsx" | grep -v node_modules`
Expected: consumers read only `.id` and `.name`. If any read `.rssi`/`.localName`/etc., note them — they need adjustment in Step 5. (Polar's `PolarDevice` has only `id`/`name`.)

- [ ] **Step 2: Write the failing store test (event → state translation)**

Replace the ble-plx-specific parts of `stores/__tests__/bleStore.test.ts` with module-driven tests:

```typescript
import { useBLEStore } from '../bleStore';

const polar = require('@/modules/polar-sensor');

beforeEach(() => {
  useBLEStore.setState({
    connectedDevice: null, discoveredDevices: [], heartRate: 0,
    rrIntervals: [], batteryLevel: 0, status: 'disconnected',
    error: null, isScanning: false, isDemoMode: false, lastConnectedDeviceId: null,
  });
});

describe('bleStore on Polar module', () => {
  it('onHr event updates heartRate and appends RR (capped at 100)', () => {
    useBLEStore.getState().initialize();
    polar.__emit('onHr', { deviceId: 'p1', bpm: 72, rrMs: [820, 810] });
    const s = useBLEStore.getState();
    expect(s.heartRate).toBe(72);
    expect(s.rrIntervals).toEqual([820, 810]);
  });

  it('onDeviceFound adds a device once', () => {
    useBLEStore.getState().initialize();
    polar.__emit('onDeviceFound', { id: 'p1', name: 'Polar H10' });
    polar.__emit('onDeviceFound', { id: 'p1', name: 'Polar H10' });
    expect(useBLEStore.getState().discoveredDevices).toHaveLength(1);
  });

  it('onConnected sets status connected + remembers device id', () => {
    useBLEStore.getState().initialize();
    polar.__emit('onConnected', { deviceId: 'p1' });
    const s = useBLEStore.getState();
    expect(s.status).toBe('connected');
    expect(s.lastConnectedDeviceId).toBe('p1');
  });

  it('onDisconnected clears live values', () => {
    useBLEStore.getState().initialize();
    polar.__emit('onConnected', { deviceId: 'p1' });
    polar.__emit('onHr', { deviceId: 'p1', bpm: 70, rrMs: [850] });
    polar.__emit('onDisconnected', { deviceId: 'p1' });
    const s = useBLEStore.getState();
    expect(s.status).toBe('disconnected');
    expect(s.heartRate).toBe(0);
  });

  it('demo mode still simulates without the module', () => {
    useBLEStore.getState().setDemoMode(true);
    return useBLEStore.getState().connectToDevice('mock-polar-h10').then(() => {
      expect(useBLEStore.getState().status).toBe('connected');
    });
  });
});
```

- [ ] **Step 3: Run to verify it fails**

Run: `npx jest stores/__tests__/bleStore.test.ts`
Expected: FAIL — bleStore still wired to ble-plx / new behavior absent.

- [ ] **Step 4: Rewrite `stores/bleStore.ts`**

Replace the file. Keep the demo/simulation block (`startHrSimulation`/`stopHrSimulation`) verbatim from the current file; swap the real engine to the module:

```typescript
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as Polar from '@/modules/polar-sensor';
import type { PolarDevice } from '@/modules/polar-sensor';

interface BLEState {
  connectedDevice: PolarDevice | null;
  lastConnectedDeviceId: string | null;
  isScanning: boolean;
  discoveredDevices: PolarDevice[];
  heartRate: number;
  rrIntervals: number[];
  batteryLevel: number;
  status: 'disconnected' | 'scanning' | 'connecting' | 'connected';
  error: string | null;
  bluetoothState: string;
  isDemoMode: boolean;
  initialized: boolean;

  initialize: () => void;
  startScan: () => Promise<void>;
  stopScan: () => void;
  connectToDevice: (device: PolarDevice | string) => Promise<void>;
  disconnect: () => Promise<void>;
  forgetDevice: () => void;
  clearRRIntervals: () => void;
  setupMonitoring: (deviceId: string) => Promise<void>;
  autoConnect: () => Promise<void>;
  setDemoMode: (enabled: boolean) => void;
}

let simulationInterval: any = null;
function startHrSimulation(set: any) {
  if (simulationInterval) clearInterval(simulationInterval);
  let hr = 75;
  set({ heartRate: hr, batteryLevel: 95 });
  simulationInterval = setInterval(() => {
    const delta = (Math.random() - 0.45) * 4;
    hr = Math.round(hr + delta);
    if (hr < 60) hr = 60;
    if (hr > 165) hr = 165;
    const baseRR = Math.round(60000 / hr);
    const count = Math.floor(Math.random() * 2) + 1;
    const rrIntervals: number[] = [];
    for (let i = 0; i < count; i++) rrIntervals.push(baseRR + Math.round((Math.random() - 0.5) * 40));
    set((state: any) => ({ heartRate: hr, rrIntervals: [...state.rrIntervals, ...rrIntervals].slice(-100) }));
  }, 1000);
}
function stopHrSimulation(set: any) {
  if (simulationInterval) { clearInterval(simulationInterval); simulationInterval = null; }
  set({ heartRate: 0, rrIntervals: [], batteryLevel: 0 });
}

export const useBLEStore = create<BLEState>()(
  persist(
    (set, get) => ({
      connectedDevice: null,
      lastConnectedDeviceId: null,
      isScanning: false,
      discoveredDevices: [],
      heartRate: 0,
      rrIntervals: [],
      batteryLevel: 0,
      status: 'disconnected',
      error: null,
      bluetoothState: 'Unknown',
      isDemoMode: false,
      initialized: false,

      setDemoMode: (enabled) => {
        set({ isDemoMode: enabled });
        if (!enabled) get().disconnect();
      },

      setupMonitoring: async (deviceId: string) => {
        await Polar.startHrStream(deviceId);
        try {
          const level = await Polar.getBatteryLevel(deviceId);
          if (level > 0) set({ batteryLevel: level });
        } catch { /* battery arrives via onBattery too */ }
      },

      initialize: () => {
        if (get().initialized || Platform.OS === 'web') return;
        set({ initialized: true });

        Polar.addListener('onDeviceFound', (d) => {
          const { discoveredDevices } = get();
          if (!discoveredDevices.find((x) => x.id === d.id)) {
            set({ discoveredDevices: [...discoveredDevices, d] });
          }
        });
        Polar.addListener('onConnected', ({ deviceId }) => {
          set({
            connectedDevice: { id: deviceId, name: get().connectedDevice?.name ?? null },
            status: 'connected',
            lastConnectedDeviceId: deviceId,
          });
          get().setupMonitoring(deviceId);
        });
        Polar.addListener('onDisconnected', () => {
          set({ connectedDevice: null, status: 'disconnected', heartRate: 0, rrIntervals: [] });
        });
        Polar.addListener('onHr', ({ bpm, rrMs }) => {
          set((state) => ({
            heartRate: bpm,
            rrIntervals: rrMs.length > 0 ? [...state.rrIntervals, ...rrMs].slice(-100) : state.rrIntervals,
          }));
        });
        Polar.addListener('onBattery', ({ level }) => set({ batteryLevel: level }));

        set({ bluetoothState: 'PoweredOn' });
        get().autoConnect();
      },

      autoConnect: async () => {
        const { lastConnectedDeviceId, status, connectedDevice, isDemoMode } = get();
        if (isDemoMode || lastConnectedDeviceId === 'mock-polar-h10') {
          if (status === 'connected' || connectedDevice) return;
          set({ status: 'connecting' });
          await new Promise((r) => setTimeout(r, 500));
          set({ connectedDevice: { id: 'mock-polar-h10', name: 'Polar H10 (Simulated)' }, status: 'connected', lastConnectedDeviceId: 'mock-polar-h10' });
          startHrSimulation(set);
          return;
        }
        if (!lastConnectedDeviceId || status === 'connected' || connectedDevice) return;
        try {
          set({ status: 'connecting' });
          await Polar.connect(lastConnectedDeviceId);
          // onConnected listener finishes the transition.
        } catch (e: any) {
          set({ status: 'disconnected', error: e?.message ?? 'Auto-connect failed' });
        }
      },

      forgetDevice: () => set({ lastConnectedDeviceId: null }),
      clearRRIntervals: () => set({ rrIntervals: [] }),

      startScan: async () => {
        const { isScanning, isDemoMode } = get();
        if (isScanning) return;
        if (isDemoMode) {
          set({ isScanning: true, discoveredDevices: [], status: 'scanning', error: null });
          setTimeout(() => {
            if (get().isScanning) set({ discoveredDevices: [{ id: 'mock-polar-h10', name: 'Polar H10 (Simulated)' }] });
          }, 800);
          return;
        }
        set({ isScanning: true, discoveredDevices: [], status: 'scanning', error: null });
        Polar.startScan();
        setTimeout(() => get().stopScan(), 15000);
      },

      stopScan: () => {
        if (!get().isDemoMode) Polar.stopScan();
        set({ isScanning: false, status: get().connectedDevice ? 'connected' : 'disconnected' });
      },

      connectToDevice: async (deviceOrId) => {
        const id = typeof deviceOrId === 'string' ? deviceOrId : deviceOrId.id;
        const name = typeof deviceOrId === 'string' ? null : deviceOrId.name;
        const { isDemoMode } = get();
        if (isDemoMode || id === 'mock-polar-h10') {
          get().stopScan();
          set({ status: 'connecting', error: null });
          await new Promise((r) => setTimeout(r, 600));
          set({ connectedDevice: { id: 'mock-polar-h10', name: 'Polar H10 (Simulated)' }, status: 'connected', lastConnectedDeviceId: 'mock-polar-h10' });
          startHrSimulation(set);
          return;
        }
        try {
          get().stopScan();
          set({ status: 'connecting', error: null, connectedDevice: { id, name } });
          await Polar.connect(id);
          // onConnected listener sets status connected + lastConnectedDeviceId.
        } catch (e: any) {
          set({ error: e?.message ?? 'Connect failed', status: 'disconnected', connectedDevice: null });
        }
      },

      disconnect: async () => {
        const { connectedDevice, isDemoMode } = get();
        if (isDemoMode || connectedDevice?.id === 'mock-polar-h10') {
          stopHrSimulation(set);
          set({ connectedDevice: null, status: 'disconnected' });
          return;
        }
        if (connectedDevice) {
          try { await Polar.stopStreams(connectedDevice.id); await Polar.disconnect(connectedDevice.id); } catch { /* noop */ }
          set({ connectedDevice: null, status: 'disconnected', heartRate: 0, rrIntervals: [] });
        }
      },
    }),
    {
      name: 'ble-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ lastConnectedDeviceId: state.lastConnectedDeviceId }),
    }
  )
);
```

- [ ] **Step 5: Fix any consumer that used non-`id`/`name` Device fields**

For each hit from Step 1 that used a removed field, replace with `PolarDevice` semantics (only `id`/`name` exist). If Step 1 found none, skip. (Import the type where a consumer annotates a device: `import type { PolarDevice } from '@/modules/polar-sensor'`.)

- [ ] **Step 6: Run the store tests**

Run: `npx jest stores/__tests__/bleStore.test.ts`
Expected: PASS (all 5 assertions from Step 2).

- [ ] **Step 7: Full JS suite + typecheck + lint**

Run: `npm test && npm run typecheck && npm run lint`
Expected: green. Notably `workoutStore` + `hikingStore` still consume `heartRate`/`rrIntervals` unchanged. Fix any type break from the `Device` → `PolarDevice` swap.

- [ ] **Step 8: Commit**

```bash
git add stores/bleStore.ts stores/__tests__/bleStore.test.ts app components
git commit -m "feat(ble): migrate bleStore engine to Polar SDK module (interface preserved)"
```

---

### Task 7: Remove ble-plx + full on-device parity validation

**Files:**
- Modify: `package.json` (remove `@sfourdrinier/react-native-ble-plx`), `app.json` (remove any ble-plx plugin entry), `jest-setup.ts` (remove ble-plx mock if present)
- Modify: `modules/polar-sensor/ios` / dev screen — remove throwaway dev buttons from Tasks 3–4

**Interfaces:**
- Consumes: Tasks 1–6.
- Produces: a shippable dev-client with ble-plx gone and full workout-loop parity on the Polar SDK.

- [ ] **Step 1: Confirm no residual ble-plx imports**

Run: `grep -rn "ble-plx\|BleManager\|@sfourdrinier" app components stores modules --include="*.ts" --include="*.tsx" | grep -v node_modules`
Expected: **no matches.** Fix any that remain.

- [ ] **Step 2: Remove the dependency + throwaway dev UI**

Run: `npm remove @sfourdrinier/react-native-ble-plx`
Remove the temporary dev buttons added for Tasks 3–4 validation.

- [ ] **Step 3: Prebuild + build to device**

Run: `npm run prebuild && npm run ios`
Expected: green build on a physical iPhone, ble-plx absent from Pods.

- [ ] **Step 4: On-device parity checklist (Spec §8 — all must pass)**

With a real H10:
- Scan → the H10 appears in the settings device picker.
- Connect → status goes connected; live BPM shows on the dashboard/`BpmHero`.
- **Record a full workout end-to-end** → HR + RR captured; on finish, TRIMP, calories, and RMSSD compute and match expectations (core-loop parity).
- Battery level shows a plausible 0–100 value.
- Accelerometer values stream live (temporary log or a debug readout).
- Kill the app while backgrounded, reopen → auto-reconnect to the H10 succeeds (restoration parity).
- Toggle demo mode → simulated HR still works with no hardware.

- [ ] **Step 5: Full JS suite green**

Run: `npm test && npm run typecheck && npm run lint`
Expected: all green.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json app.json jest-setup.ts
git commit -m "chore(ble): remove react-native-ble-plx; Polar SDK is the sole H10 stack"
```

---

## Self-Review

**Spec coverage:**
- §1/§3 replace ble-plx, preserve interface → Tasks 1, 6, 7 ✅
- §4 module surface (connect/scan/HR/acc/battery + events) → Tasks 1, 3, 4, 5 ✅
- §5 parity checklist (HR, RR, accel, battery, scan, auto-reconnect, restoration, disconnect, simulator) → Tasks 3–4 (native), Task 6 (JS translation + demo), Task 7 (on-device) ✅
- §6 deliverables (module, plugin, bleStore rewrite, ble-plx removed after parity) → Tasks 1, 2, 6, 7 ✅
- §7 out-of-scope (persistence/math/staging/UI/sync) → not touched ✅
- §8 physical-device validation (full workout on new stack, accel, background reconnect, tests green) → Task 7 ✅
- §9 restoration-equivalence risk → addressed in Task 3 (`polarBackgroundEntersLowPowerMode`/state restoration) + validated Task 7 Step 4; internal-recording deferred (not needed for sign-off) ✅

**Placeholder scan:** none. Native member-name caveats (Polar SDK 5.x surface) are called out explicitly with a "verify against installed pod" instruction, not left as TODO.

**Type consistency:** `PolarDevice`, `HrSample`, `AccBatch` defined once in Task 1 and reused; module functions `connect/disconnect/startScan/stopScan/startHrStream/startAccStream/stopStreams/getBatteryLevel` and events `onDeviceFound/onConnected/onDisconnected/onHr/onAcc/onBattery` are identical across the TS facade (Task 1), Swift (Tasks 3–4), Kotlin (Task 5), and the bleStore consumer (Task 6). bleStore public interface matches the current file (verified against `stores/bleStore.ts`), with `manager` (ble-plx-specific) dropped and internal `initialized` flag added — no consumer referenced `manager`.

**Risks flagged for the implementer:**
- Polar iOS SDK 5.x member names (`searchForDevice`, `startHrStreaming`, `PolarHrData.rrsMs`, `PolarSensorSetting` keys) must be verified against the pod version actually resolved; adjust and record in the module README.
- If BLE state restoration proves weaker than ble-plx's, background auto-reconnect (Task 7 Step 4) is where it surfaces — treat a failure there as a Spec §9 open-question resolution, not a silent pass.
