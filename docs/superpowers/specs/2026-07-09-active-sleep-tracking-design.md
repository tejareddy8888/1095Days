# Active Sleep Tracking — Design (2026-07-09)

Approved in brainstorm session 2026-07-09. Replaces the demo-only `importSampleNight` flow with real overnight capture feeding the existing `sleepStore.addSession` → staging → RMSSD → recovery pipeline.

## Decisions (locked)

1. **Capture: both, phased.** Phase 1 = live overnight BLE streaming (reuses workout background infra). Phase 2 = H10 offline recording (strap internal memory, phone-free) as reliability upgrade.
2. **Start: auto-start heuristic.** Zero-touch onset detection inside a user-configured night window.
3. **End: smart end** — wake signature, sustained disconnect, or window-end grace; manual override always available.
4. **Empty over fake.** Insufficient data → empty metrics (`recovery.category: 'insufficient'`) or discarded with notice. No synthesized values. "Import Sample Night" removed from production UI (kept for tests only).

## Phase 1 — Live overnight tracking

### Sleep window (settings)
- `UserProfile` gains `sleepWindow: { bedtimeMin: number; wakeMin: number }` (minutes-of-day; defaults 1320 = 22:00, 480 = 08:00). Window may cross midnight (bedtimeMin > wakeMin is the normal case).
- Settings screen: "Sleep Window" row with two 15-min steppers (bed / wake), same stepper pattern as BlockEditorSheet.

### Onset detection (auto-start)
Armed when ALL hold: current time inside sleep window, H10 connected, no `activeWorkout`, no `activeHike`, no active sleep session.
- Monitor consumes the existing `bleStore` `onHr` events (bpm + rrMs).
- Rolling 20-minute buffer of HR samples. Onset when the rolling median HR ≤ night threshold AND RR variability has shifted to sleep-level for the same period.
- Night threshold: `nightHrThreshold = 0.62 × (220 − age)` when profile has age, else fixed 58 bpm. Constant lives in the detector module with a `ponytail:` note naming the upgrade path (learned per-user baseline).
- Sleep-level HRV shift: rolling RMSSD over the same 20-min buffer ≥ 1.15 × the evening baseline (first 10 min after arming). If baseline can't be computed, HR criterion alone decides.
- On trigger: `beginLiveSession(onsetTimestamp)` — onset backdated to the start of the qualifying 20-min period; local notification "Sleep tracking started HH:MM".

### Recording
- `sleepStore.activeLiveSession: { startedAt: number; rr: number[]; lastSampleAt: number } | null` (persisted, so a killed app resumes/finalizes on relaunch — same recoverability principle as workouts).
- All RR from `onHr` appended while session active (~8h ≈ 35k numbers, trivially small).
- Disconnect gaps stay gaps; auto-reconnect (existing bleStore behavior) resumes appending.
- Android: dedicated Notifee foreground service (`startSleepForegroundService`) mirroring the workout FGS; iOS: existing background BLE + state restoration suffices.

### Smart end
Finalize on the FIRST of:
- **(a) Wake signature:** rolling 20-min median HR > nightHrThreshold + 10 AND accelerometer movement magnitude above rest threshold for the same period (ACC stream started at session begin, low rate 26 Hz).
- **(b) Sustained disconnect ≥ 30 min** (strap unclipped).
- **(c) Window end + 2h grace.**
- Manual "End Sleep" button on the Sleep screen.
Finalize = `addSession({ startedAt, endedAt, rrIntervals })` → existing scoring; morning notification with recovery category. Then clear `activeLiveSession` and stop FGS/ACC stream.

### Insufficient data
- Captured span < 60 min or < 1000 RR intervals → do NOT call addSession; discard with notification "Not enough data for last night". (Existing pipeline's 'insufficient'/'calibrating' categories still handle borderline scored nights.)

### UI (Sleep screen)
- Status card replaces "Import Sample Night": Idle ("Monitoring starts 22:00 · wear your strap"), Armed ("Watching for sleep…"), Recording ("Recording since 23:41 · HR 52"), plus manual Start/End override buttons.
- `importSampleNight` button removed from UI; store function kept for tests.

## Phase 2 — H10 offline recording

- Native `polar-sensor` module additions (iOS Swift + Android Kotlin, PolarBleSdk exercise/offline recording API): `startOfflineRecording(deviceId)`, `stopOfflineRecording(deviceId)`, `listOfflineRecordings(deviceId)`, `fetchOfflineRecording(deviceId, entryId)` + events.
- Evening (window start, strap connected): app arms strap-internal RR recording; phone can be off all night.
- Morning (strap reconnects): auto-list, fetch recordings overlapping the past window, feed `addSession`, then delete from strap.
- **Dedupe:** if a live session was also captured for the same night (overlapping > 50%), the live session wins; offline recording discarded.

## Non-goals
- No sleep-quality ML, no snore/audio, no Apple Watch/HealthKit sleep import, no automatic nap detection outside the window.

## Testing
- Detectors are pure functions (`utils/sleepDetection.ts`): unit tests with synthetic HR/RR/ACC curves (falling-asleep curve, TV-watching false positive, morning wake, unclip).
- Store lifecycle tests: begin → append → finalize path lands a scored session; insufficient path discards; persistence resume.
- BLE/native mocked per `jest-setup.ts`; no native tests in Phase 1.
