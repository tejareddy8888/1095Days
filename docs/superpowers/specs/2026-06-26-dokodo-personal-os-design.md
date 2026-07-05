# Dokodo (独行道) — Personal Operating System V1.0 — Design

**Date:** 2026-06-26 (hardened 2026-06-27 after multi-agent verification)
**Status:** Approved — ready for implementation planning
**Supersedes app identity:** "1095 Days" / FitnessTrackerWithPolarH10

> **Verification:** reviewed by three parallel agents before approval — (1) architecture / codebase-fit,
> (2) Expo + Firebase native feasibility, (3) TypeScript data-model. Their findings are folded in: first-launch
> offline fallback, the per-second HR write/echo exemption, the Phase 2a/2b migration split, the iOS
> `useFrameworks: static` build config (Expo SDK 54 / RN 0.81), iOS-17 full calendar access,
> `ignoreUndefinedProperties`, HR `hrChunks`, the date-representation rule, and phase reordering.

---

## 1. Vision

Dokodo turns the existing fitness app into a **Personal Operating System (POS)**: a single local-first
(cloud-synced) machine for planning, executing, and reflecting on a self-directed life. The physiology engine
already built (HR, TRIMP, calories, HRV via Polar H10) becomes **one pillar** — the body's
recovery/execution-capacity layer — sitting beneath a planning-and-reflection **spine**.

The system synthesizes three thinkers, each owning a phase of the daily loop:

- **Newport (Structure):** Deep Work, multi-scale planning, time-blocking, metrics that track *output* not *busy-ness*.
- **Musashi (Execution):** "Do nothing which is of no use." Zero-choice execution, ruthless elimination of low-value tasks.
- **Jung (Integration):** "Until you make the unconscious conscious, it will direct your life." Shadow logging and evening reflection.

The name is the thesis: **Dokkōdō (独行道)**, "The Way of Walking Alone," is Miyamoto Musashi's 21-precept
code of conduct written a week before his death — the literal Identity Layer of the system.

### Core principles
- **Local-first with cloud sync (Firebase).** Cloud Firestore's on-device offline cache is the working
  store — reads/writes are instant and fully offline-capable, syncing to the cloud automatically. **BLE
  workout recording works with no network** (writes queue offline and sync on reconnect). After the first
  successful signed-in launch, `auth().currentUser` is cached on-device, so subsequent launches work fully
  offline. *First cold install needs one online moment* to create the anonymous account; if it's unreachable,
  the app must fall through to a **local-only mode** (see §4 "Bootstrap & lifecycle"), never block the splash.
- **Anonymous, passwordless accounts.** Firebase **Anonymous Auth** assigns a per-install `uid` that scopes
  all data and powers Firestore security rules — no email, no password. Optional device metadata
  (model / OS / `identifierForVendor`) is stored on the user doc for reference. *Tradeoffs to accept
  explicitly:* (a) the account is tied to the install — a lost/replaced device **or a same-device reinstall**
  cannot recover its data; (b) Firebase **auto-deletes anonymous accounts after 30 days of inactivity** by
  default — this must be disabled in the Firebase console (Phase 1) or a dormant user's data is orphaned.
  Cross-device recovery via **linking Apple/Google later** (`linkWithCredential`, which preserves the same
  `uid` + data) is designed-for but deferred to a later track.
- **State stays in Zustand stores** (`stores/`), but each store becomes a **Firestore sync layer**: snapshot
  listeners hydrate the store; mutations write through to Firestore (optimistic via the local cache). The
  `hydrated` flag pattern is retained; `persist`/AsyncStorage is removed. **Exception:** the live `activeWorkout`
  (and its per-second HR readings) stays Zustand-only during a session and is written to Firestore once, on
  finalize — never streamed write-by-write (see §4).
- **`app/` is presentational**; physiology math and business logic live in stores and `utils/`.
- **Styling via `constants/theme.ts` tokens** — no hardcoded hex.
- The existing **fitness features keep working throughout**, and their data is **migrated from AsyncStorage to
  Firestore** as part of the foundation (no loss of workouts, history, PRs, or weight logs).

---

## 2. Identity & Aesthetic

### Naming & voice
- **App name:** Dokodo. **Wordmark:** 独行道.
- **Full immersion** voice: named features, the three thinkers' framing, contextual quotes, shadow-acknowledgement
  prompts, and zero-choice nudges. Copy is opinionated and in-character.
- Voice ownership by phase: **Musashi** → Capture/Execution/Elimination; **Newport** → Goals/Schedule/Deep Work/Metrics;
  **Jung** → Journal/Shadow/Weekly Reflection.

### Visual language (anime / sumi-e)
- **Base:** retain the dark charcoal "Heart-Rate Instrument" surfaces.
- **Accent:** shift the primary anchor toward **vermillion seal-red (朱, `shu`)** — the samurai signature color —
  used alongside the existing coral `live` for HR contexts.
- **Motifs:** ink-brush strokes; a **hanko (seal) stamp** as the "done" affordance; **kanji section headers**
  (捕 capture · 道 way · 戦 execute · 心 reflect); manga-panel card framing; full-bleed cinematic hero moments.
- **Motion (Reanimated):** decisive, cinematic transitions; a **sword-cut "strike"** animation when a task is
  eliminated as "no-use."
- **The 1095-day arc** is rendered as a "training arc" journey with milestone reveals.
- Typography: keep JetBrains Mono numerics + Inter body; add a calligraphic/brush accent face for kanji headers.
- **Detailed visual exploration is deferred to Phase 0**, executed via the `frontend-design` skill. This document
  fixes the *direction*, not the pixels.

---

## 3. The Core Loop

```
                ┌─────────────────────────────────────────────┐
                │            NORTH STAR (独行道)               │
                │  Strategy Statement · 3 Pillars · 21 Precepts│
                └───────────────────┬─────────────────────────┘
                                    │ aligns
                ┌───────────────────▼─────────────────────────┐
   Musashi      │  CAPTURE (Inbox) → externalize "mental RAM"  │
                └───────────────────┬─────────────────────────┘
                                    │ process
                ┌───────────────────▼─────────────────────────┐
   Newport      │  TASKS ↔ GOALS (monthly → weekly)            │
                └───────────────────┬─────────────────────────┘
                                    │ schedule ("if it's not on the calendar, it doesn't exist")
                ┌───────────────────▼─────────────────────────┐
   Newport      │  DAILY PLAN — time-block timeline            │
                │  + synced device-calendar events (read-only) │
                └───────────────────┬─────────────────────────┘
                                    │ execute (zero-choice)
                ┌───────────────────▼─────────────────────────┐
   Musashi      │  EXECUTION — Deep Work timer · check off ·   │
                │  eliminate "no-use"                          │
                └───────────────────┬─────────────────────────┘
                                    │ reflect
                ┌───────────────────▼─────────────────────────┐
   Jung         │  EVENING INTEGRATION — journal · shadow log  │
                └───────────────────┬─────────────────────────┘
                                    │ weekly
                ┌───────────────────▼─────────────────────────┐
   All three    │  WEEKLY GOVERNANCE (Sun 18:00)               │
                │  Reflect → Optimize → Schedule → updates Goals│
                └─────────────────────────────────────────────┘
```

Metrics (Deep Work Hours, Goal Completion) are computed from execution data and surfaced on the
Command Center dashboard.

---

## 4. Architecture

### Data layer (Firebase)

- **Packages:** `@react-native-firebase/app`, `@react-native-firebase/auth`, `@react-native-firebase/firestore`
  — the **native** SDK (the Firebase **JS SDK is unsuitable on RN: its Firestore build is memory-only**, so
  persistence does not survive relaunch — do not "simplify" to it). Use the **modular API** (`initializeFirestore`,
  `doc`, `setDoc`, `onSnapshot`), not the deprecated namespaced API. Install via `npx expo install`.
- **iOS build config (Expo SDK 54 / RN 0.81 — required, see Phase 1):** Firebase's iOS SDK forces
  `use_frameworks`, which collides with Expo 54 prebuilt-core linking. Configure `expo-build-properties` with
  `ios.useFrameworks: "static"`, `ios.buildReactNativeFromSource: true`, and `forceStaticLinking` for the
  RNFirebase modules; budget for a Podfile `post_install` workaround
  (`CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES = YES`) for the known non-modular-header errors.
  The RNFirebase config plugin composes alongside the existing `withNotifeeForegroundService` plugin.
- **Auth:** Anonymous Auth → `uid` is the unique per-install identifier (no email/password). Disable the
  Firebase console's **30-day anonymous-account cleanup**. Design for future `linkWithCredential`.
- **Firestore settings:** enable on-disk offline persistence (default on for the native SDK) **before any
  Firestore call**; set `ignoreUndefinedProperties: true` (Firestore rejects `undefined` writes — the codebase
  is full of optional fields that serialize to `undefined`), backed by a small `stripUndefined()` write helper.
- **Firestore layout (per user):**
  - `users/{uid}` — `UserProfile` + embedded `NorthStar` (with its `Pillar[]` / `Precept[]`) + device metadata
    + the `migrated` flag. (NorthStar/Pillar/Precept are **embedded fields**, not their own documents.)
  - `users/{uid}/captures/{id}`, `.../tasks/{id}`, `.../goals/{id}`, `.../timeblocks/{id}`,
    `.../deepWorkSessions/{id}`, `.../journal/{id}`
  - `users/{uid}/workouts/{id}` (summary + embedded `exercises`/`sets` — bounded, stay inline) plus
    `.../weightLogs/{id}`, `.../personalRecords/{id}`, `.../templates/{id}`
  - **HR readings** → `users/{uid}/workouts/{id}/hrChunks/{i}`, each chunk doc holding an array of ≤500
    `HeartRateReading`s. Keeps every doc well under the 1 MB limit, bounds doc count (~15 docs for a 2 h
    workout), and is read lazily only by the workout-summary chart and HealthKit export. **Written once, in a
    batched pass on `finishWorkout()` — never per-second.**
- **Security rules (explicit, recursive):**
  ```
  match /users/{uid}/{document=**} { allow read, write: if request.auth != null && request.auth.uid == uid; }
  ```
  Auth-only isolation; **no data-shape validation in V1** (known hardening gap — see §11).
- **Store sync pattern:** each store exposes `attach()` / `detach()` (mirroring `bleStore.initialize()`).
  `attach()` registers `onSnapshot` listeners → hydrates the store and flips its `hydrated` flag; it stores the
  unsubscribe fn for `detach()` (teardown on sign-out / hot-reload). Mutations call `setDoc`/`updateDoc`/
  `deleteDoc` (optimistic via the local cache). `onSnapshot` events carry `metadata.fromCache` /
  `hasPendingWrites` for optimistic-UI. **Per-second `activeWorkout` HR mutations are exempt** (Zustand-only
  until finalize) to avoid write/echo churn.
- **Bootstrap & lifecycle (`app/_layout.tsx`):** on launch, ensure auth (cached `currentUser`, else
  `signInAnonymously`) → call each store's `attach()`. A central **`useFirebaseReady()`** hook gates the splash
  on *all* critical stores being hydrated (not just `settingsStore` as today). **Timeout fallback:** if auth or
  the first snapshots don't resolve within ~3 s on a cold install, proceed in local-only mode (`hydrated = true`)
  with a "cloud unavailable" banner — the splash must never deadlock offline.
- **Migration:** a one-time **background, batched** pass (≤500 ops per `WriteBatch`, with a UI indicator,
  non-blocking) copies existing AsyncStorage data into Firestore. Idempotent via stable `generateId` doc ids;
  guarded by the `migrated` flag **stored on `users/{uid}` in Firestore** (not AsyncStorage); legacy data is
  retained until migration is confirmed.

### New Zustand stores (each a Firestore sync layer; `attach()`/`detach()` + `hydrated` flag)

| Store | Responsibility |
|-------|----------------|
| `identityStore` | North Star (embedded on user doc): Strategy Statement, Pillars, 21-precept Code of Conduct, 1095-day horizon |
| `captureStore` | Inbox items (raw captures) before processing |
| `taskStore` | Tasks/to-dos: CRUD, status, links to goals/pillars, scheduling, reminders |
| `goalStore` | Monthly & weekly goals; progress derived from linked tasks |
| `planStore` | Time-blocks per day, Deep Work sessions, daily-metric derivation |
| `journalStore` | Integration entries, Shadow log, Weekly Governance outputs |

### New / reused utilities
- `utils/deviceCalendar.ts` — **new**, wraps `expo-calendar`: imports device-calendar events (includes any
  Google calendars already synced to the OS) for read-only overlay on the timeline. **iOS 17+ has no read-only
  scope** — reading events needs **full** calendar access (`NSCalendarsFullAccessUsageDescription`); set the
  plugin's `writeOnlyAccess: false`. Android needs `READ_CALENDAR`.
- `utils/notifications.ts` — **reused** for per-task local-notification reminders and the Sunday 18:00
  Governance reminder (extends existing Notifee setup).
- `utils/metrics.ts` — **new**, pure selectors: `deepWorkHoursForDate/Week`, `goalCompletion`, streaks.
- `utils/dates.ts` — **new**, the single `toLocalDateKey(epochMs) → 'YYYY-MM-DD'` (device-local) helper that
  reconciles instant-typed fields with day-keyed fields (see §5 "Date & time representation").

### New routes (`app/`, expo-router)
- A restructured tab bar: **Today (Command Center)** · **Plan** · **Goals** · **Reflect** · **Body (existing fitness)** · **Settings**.
- `app/north-star.tsx`, `app/capture.tsx` (or a global capture modal), `app/governance.tsx` (weekly wizard),
  plus detail routes for tasks/goals/journal. Exact route list finalized per phase.

### Dependencies to add
- `@react-native-firebase/app`, `@react-native-firebase/auth`, `@react-native-firebase/firestore` (via
  `npx expo install`; native modules — config plugin + iOS build config above; re-run `prebuild`).
- `expo-calendar` (device calendar, full access — see above).
- `expo-application` (device metadata); `expo-device` is **already installed**.
- `@shopify/react-native-skia` — for the sumi-e/ink-brush visuals (brush strokes, hanko stamp, ink textures).
  **`@expo/ui` is *not* the path** for this custom aesthetic; it renders stock OS components. Use RN +
  Reanimated (already installed) for layout/motion and Skia for the bespoke brushwork.

---

## 5. Data Model (key types)

> Final field names confirmed during implementation; this fixes the shape. IDs use prefixed `generateId`
> helpers — **call `generateId('tsk')` (no trailing underscore)**; the helper appends `_${ts}_${rand}`, yielding
> `tsk_…`. Prefixes: `tsk`, `cap`, `goal`, `blk`, `dws`, `jrn`, `pil`, `prc`, `hr`.
>
> Collection-backed interfaces (`CaptureItem`, `Task`, `Goal`, `TimeBlock`, `DeepWorkSession`, `JournalEntry`,
> and existing `Workout`/`WeightLog`/`PersonalRecord`/`Template`) are **Firestore documents** under
> `users/{uid}/<collection>/{id}`, with the prefixed id stored both as the doc id and an `id` field.
> `UserProfile`, `NorthStar`, `Pillar`, `Precept` are **embedded on the `users/{uid}` doc**, not separate
> documents (their `id`s are array keys).

**Date & time representation (rule):** mixed by design, reconciled through one helper.
- **Instants → epoch-ms `number`** (matches the entire existing codebase + all physiology math):
  `createdAt`, `completedAt`, `droppedAt`, `reminderAt`, `startedAt`, `endedAt`, `timestamp`, `horizonStartDate`.
  Keep numbers — **do not introduce Firestore `Timestamp`** (avoids a conversion layer that churns every formula).
- **Calendar days → `'YYYY-MM-DD'` device-local strings** (tz-stable, compare/group by string):
  `scheduledDate`, `Goal.periodStart/End`, `TimeBlock.date`, `JournalEntry.date`.
- Metrics/streaks bridge the two via `utils/dates.ts` `toLocalDateKey(epochMs)` — the **only** place ms→day-key
  happens, pinning everything to device-local tz (prevents the streak/day-grouping timezone bug).

```ts
// identityStore — embedded on users/{uid}
interface NorthStar {
  strategyStatement: string;            // Musashi-style single statement
  pillars: Pillar[];                    // e.g. Blockchain/Sygnum, Physical Integrity, Scientific Exploration
  codeOfConduct: Precept[];             // seeded from Dokkōdō's 21 precepts, editable
  horizonStartDate: number;             // epoch ms; drives the 1095-day countdown
  horizonDays: number;                  // default 1095
}
interface Pillar  { id: string; order: number; name: string; description?: string; }
interface Precept { id: string; order: number; text: string; }

// captureStore — the real "inbox"
interface CaptureItem {
  id: string; text: string; createdAt: number;
  processed: boolean; processedAt?: number; taskId?: string; // taskId = resulting task (audit/undo)
}

// taskStore
type TaskStatus = 'todo' | 'doing' | 'done' | 'dropped';   // 'dropped' = eliminated as "no-use"
interface Task {
  id: string; title: string; notes?: string;
  status: TaskStatus;                  // canonical; *At timestamps are written atomically alongside it
  goalId?: string; pillarId?: string;  // if goalId set, the goal's pillar wins; pillarId only for goal-less tasks
  scheduledDate?: string;   // 'YYYY-MM-DD'
  // NOTE: block membership is owned by TimeBlock.taskIds (single source of truth, carries order) — no blockId here
  reminderAt?: number;      // epoch ms
  isDeepWork?: boolean;
  estimateMin?: number;
  createdAt: number; startedAt?: number; completedAt?: number; droppedAt?: number;
}

// goalStore
type GoalScope = 'monthly' | 'weekly';
type GoalStatus = 'active' | 'done' | 'dropped';
interface Goal {
  id: string; title: string; scope: GoalScope;
  pillarId?: string;
  parentGoalId?: string;               // ONLY when scope==='weekly', must point at a 'monthly' goal (validate in store)
  periodStart: string; periodEnd: string;      // 'YYYY-MM-DD'
  status: GoalStatus;
  createdAt: number; updatedAt: number; completedAt?: number; droppedAt?: number;
}
// progress = completed linked tasks / total linked tasks (computed selector)

// planStore
type BlockType = 'deep' | 'shallow' | 'rest' | 'fuel' | 'train';
interface TimeBlock {
  id: string; date: string;        // 'YYYY-MM-DD'
  startMin: number; endMin: number; // minutes from midnight
  label: string; type: BlockType;
  taskIds: string[];               // single source of truth for block↔task membership + ordering
  workoutId?: string;              // when type==='train', links to the Body workout it represents
  calendarEventId?: string;        // present if mirrored from a synced device event (read-only)
}
interface DeepWorkSession {        // no pause model in V1 (unlike Workout); durationSec is the authoritative final value
  id: string; blockId?: string; taskId?: string;
  startedAt: number; endedAt?: number; durationSec: number;
}

// journalStore
type JournalType = 'integration' | 'shadow' | 'governance';
interface JournalEntry {
  id: string; date: string;        // 'YYYY-MM-DD'
  type: JournalType;
  prompt?: string; body: string;
  resistanceTag?: string;          // Jungian "where did I feel resistance"
  createdAt: number;
}
```

**Existing-type changes (fitness migration):**
- `HeartRateReading` gains an `id` (subcollection/array doc id; don't key on `timestamp` — RR-driven readings
  collide within a ms): `{ id: string; timestamp: number; hr: number; rrIntervals?: number[] }`.
- `Workout`'s persisted Firestore shape **drops** the inline `heartRateReadings`; introduce
  `interface ActiveWorkout extends Workout { heartRateReadings: HeartRateReading[] }` as the **in-memory only**
  active session. HR is sourced from the `hrChunks` subcollection (lazy) for the summary chart + HealthKit export.
- `Workout.exercises`/`sets` and `Template.exercises` **stay embedded** (bounded, ~KB — atomic single-doc r/w).

---

## 6. Protocols (UX of the loop)

- **Daily (Newport/Musashi/Jung):** Morning = 90-min Deep Work block protected before comms. Mid-day = execute the
  pre-defined block list (zero choice). Evening = 5-minute Integration journal entry.
- **Weekly Governance (Sunday 18:00):** a guided wizard — **Reflect** (review logs, tag resistance) →
  **Optimize** (eliminate "no-use" tasks → status `dropped`) → **Schedule** (move surviving high-value items into
  next week's blocks). Output saved as a `governance` journal entry; updates goal statuses.
- **Zero-Choice protocols (Musashi):** named presets (e.g., "Standard Training Day", "Fuel Plan") that inject a
  predefined set of blocks/tasks into a day, so routine is executed, not re-decided.

---

## 7. Metrics

Track **output, not busy-ness**:
- **Deep Work Hours** — sum of `DeepWorkSession.durationSec` per day/week.
- **Goal Completion** — % of linked tasks done per goal; rolled up per pillar.
- **Streaks** — consecutive days the daily loop was closed (plan + at least one deep-work session + evening entry).

All computed by pure selectors in `utils/metrics.ts` and unit-tested against fixture data.

---

## 8. Scope / YAGNI

**In V1:** Firebase foundation (Anonymous Auth + Firestore + security rules + store sync layer), migration of
existing fitness data off AsyncStorage, North Star, Capture, Tasks, Goals (monthly→weekly), time-block Daily
Plan, device-calendar overlay (read-only behavior; full calendar access on iOS), Deep Work timer, task
reminders, metrics, Integration/Shadow journal, Weekly Governance wizard, Zero-Choice presets, Command Center,
full-immersion voice/anime polish.

**Explicitly deferred to later tracks (each its own spec):**
- **Sleep & Recovery via Polar H10** (overnight HR/HRV → morning readiness) — independent BLE track.
- **Cross-device recovery** — linking Apple/Google to the anonymous account (`linkWithCredential`). Designed as
  a non-breaking same-`uid` upgrade, but not built in V1, and **not free in all cases**: if that Apple/Google
  identity already belongs to another Firebase account (e.g. reinstall on a new device), linking fails with
  `credential-already-in-use` and data must be merged manually. *Consequence in V1:* a lost device, a new
  device, **or a same-device reinstall** cannot recover its data; and anonymous accounts are auto-pruned after
  30 days of inactivity unless that cleanup is disabled (Phase 1).
- **Writing time-blocks back** to the device calendar (V1 is read-only import).
- **Firestore data-shape validation rules** — V1 rules enforce auth-only isolation; schema validation is a later
  hardening pass.
- Heavy gamification/XP economy beyond the 1095-day arc + streaks.

---

## 9. Phased Roadmap (testable increments)

Each phase is independently shippable and verifiable; the existing fitness app keeps working throughout.

| # | Phase | Deliverable | Acceptance test |
|---|-------|-------------|-----------------|
| 0 | **Rebrand & foundation** | App renamed to Dokodo; vermillion/sumi-e theme tokens; `@shopify/react-native-skia` added; new tab scaffold (frontend-design pass) | App boots with new identity; all existing fitness screens still load |
| 1 | **Firebase foundation** | RNFirebase (modular API) + config plugin + **iOS `useFrameworks: static` build config**; Anonymous Auth (uid = device identity, 30-day cleanup disabled); Firestore (offline persistence, `ignoreUndefinedProperties`) + recursive security rules; the `attach()/detach()` sync-layer pattern proven on a **new, isolated reference store** (the `identityStore` user-doc stub — never an existing fitness store); `useFirebaseReady()` splash gating + offline timeout fallback | Anonymous sign-in; doc round-trips; offline write queues then syncs; **iOS build green across BLE/Notifee/health/screens on a physical device**; splash does not deadlock with no network on first launch |
| 2a | **Fitness dual-write + migration** | Fitness stores write to **both** AsyncStorage and Firestore; one-time **background, batched** (≤500-op) migration with UI indicator; `migrated` flag on `users/{uid}`; HR readings → `hrChunks` (batched on `finishWorkout`) | Existing workouts/history/PRs/weight appear in Firestore; app fully functional; offline workout recording still works |
| 2b | **Fitness Firestore-only cutover** | Remove `persist`; fitness stores read solely from Firestore via `onSnapshot`; lazy `hrChunks` read for summary chart + HealthKit export | Cold-boot with AsyncStorage cleared → data loads from Firestore; offline recording intact |
| 3 | **North Star / Identity** | `identityStore` + screen; Strategy Statement, Pillars, seeded 21 precepts, 1095-day countdown | Create/edit/persist North Star; survives reload; store unit tests |
| 4 | **Capture / Inbox** | `captureStore` + global quick-capture (FAB/modal); inbox list with badge | Dump items; persist; badge = unprocessed (`processed === false`) count |
| 5 | **Tasks engine** | `taskStore` CRUD + statuses; process capture → task (`taskId` backlink) | Store unit tests for create/complete/drop; capture→task conversion |
| 6 | **Task reminders** | Per-task local notifications via existing `utils/notifications.ts` (no new infra) | Scheduled `reminderAt` fires at the set time |
| 7 | **Goals** | `goalStore`; monthly+weekly goals linked to pillars; weekly→monthly `parentGoalId` validated; task↔goal linking | Goal progress % equals linked-tasks-done (unit test) |
| 8 | **Daily Plan (Today list)** | Assign tasks to a day; ordered "Today" checklist | Assign a task to today; appears in Today; check off |
| 9 | **Time-block timeline** | Vertical day timeline; create blocks; assign tasks (`TimeBlock.taskIds` owns membership/order) | Create blocks; assign tasks; timeline renders correctly |
| 10 | **Zero-Choice protocols** | Named presets that inject blocks/tasks into a day | Apply a preset → expected blocks/tasks appear |
| 11 | **Device calendar sync** | `utils/deviceCalendar.ts` + `expo-calendar` (iOS full access); read-only event overlay | With access granted, real events appear on the timeline |
| 12 | **Deep Work timer** | `DeepWorkSession` start/stop tied to a block; foreground service (Notifee) | Run a session; duration accrues and persists across reload |
| 13 | **Integration + Shadow journal** | `journalStore`; 5-min evening entry, prompts, resistance tag | Write entry; persists; appears in history |
| 14 | **Metrics engine** | `utils/metrics.ts`: Deep Work Hours, Goal Completion, streaks (via `toLocalDateKey`) | Computed values match fixture logs (unit tests) |
| 15 | **Weekly Governance wizard** | Sunday 18:00 reminder + Reflect→Optimize→Schedule flow | Completing the wizard drops "no-use" tasks and reschedules survivors |
| 16 | **Command Center dashboard** | "Today" home: countdown, today's blocks, deep-work, goal progress, capture | Full daily loop reachable end-to-end from one screen |
| 17 | **Full-immersion voice & anime polish** | In-character copy, contextual quotes, shadow prompts, Skia sword-cut strike animation | Prompts/animations trigger in the right contexts |
| 18 | **E2E loop tests** | Maestro flows (`.maestro/`) + reminder polish | capture → plan → execute → reflect flow passes E2E |

---

## 10. Testing strategy

- **Store logic & metrics:** ts-jest unit tests (Node env) under `stores/__tests__/` and `utils/__tests__/`,
  following the existing pattern; native modules (`@react-native-firebase/*`, `expo-calendar`, BLE, Notifee)
  mocked in `jest-setup.ts`. The Firestore sync layer is unit-tested against the mocked SDK; security rules can
  optionally be validated against the Firebase emulator.
- **Pure physiology/metric math:** fixture-driven unit tests.
- **End-to-end loop:** Maestro flows in `.maestro/`.
- **Physical-device build check (Phase 1):** the Firebase native modules, BLE, and the Notifee foreground
  service can't be exercised in a Node/Simulator context — Phase 1 must produce a green iOS build run on a
  real device before feature work proceeds.
- Every phase lands with `npm run typecheck`, `npm run lint`, and `npm test` green.

---

## 11. Open questions for later tracks

- Sleep & Recovery: overnight Polar H10 feasibility (battery, comfort, BLE background) — separate spec.
- Whether Governance should optionally write next-week blocks back to the device calendar.
- How aggressively the "Shadow" prompts should intervene (frequency tuning) — settle during Phase 17.
- When to introduce optional Apple/Google linking for cross-device recovery (and how to prompt for it).
- Firestore cost/quota monitoring (negligible for a solo user, but worth a glance) and whether to run the
  Firebase emulator in CI.
