# Dokodo (独行道) — Personal Operating System V1.1 — Design (Supabase edition)

**Date:** 2026-07-05
**Status:** Approved — ready for implementation planning
**Supersedes:** `2026-06-26-dokodo-personal-os-design.md` (Firebase edition) and the app identity
"1095 Days" / FitnessTrackerWithPolarH10.

> **Why V1.1:** after the V1.0 spec was approved, two things changed. (1) The codebase gained a full
> **hiking capability** (`hikingStore.ts`, GPS tracking via `expo-location`/`expo-sensors`, `react-native-maps`,
> HealthKit hike sync) that the V1.0 spec never knew about. (2) The backend decision moved from
> **Firebase to Supabase**. Together with an explicit decision to accept loss of existing on-device data,
> this rewrites the architecture (§4), data layer (§5 storage mapping), scope (§8), and roadmap (§9).
> Vision, identity, the core loop, protocols, and metrics carry over from V1.0 unchanged.

**Decisions locked 2026-07-05 (with user):**
- **Supabase over Firebase** (cloud free tier, supabase.com project).
- **Offline strategy:** Zustand + `persist`/AsyncStorage remains the on-device source of truth; cloud sync is
  an **outbox layer**, not a working store.
- **Full rebrand now, data loss accepted:** new bundle identifier; existing on-device workout/hike history is
  disposable. The V1.0 migration phases (2a/2b dual-write + AsyncStorage→cloud copy) are **deleted**.
- **Hiking is in scope:** hikes sync to the cloud from cutover onward (GPS tracks chunked like HR).
- **iOS-only V1:** Android config stays in the repo but is unbuilt/untested in V1.

---

## 1. Vision

Dokodo turns the existing fitness app into a **Personal Operating System (POS)**: a single local-first
(cloud-synced) machine for planning, executing, and reflecting on a self-directed life. The physiology engine
already built (HR, TRIMP, calories, HRV via Polar H10 — and now GPS-tracked hiking) becomes **one pillar** —
the body's recovery/execution-capacity layer — sitting beneath a planning-and-reflection **spine**.

The system synthesizes three thinkers, each owning a phase of the daily loop:

- **Newport (Structure):** Deep Work, multi-scale planning, time-blocking, metrics that track *output* not *busy-ness*.
- **Musashi (Execution):** "Do nothing which is of no use." Zero-choice execution, ruthless elimination of low-value tasks.
- **Jung (Integration):** "Until you make the unconscious conscious, it will direct your life." Shadow logging and evening reflection.

The name is the thesis: **Dokkōdō (独行道)**, "The Way of Walking Alone," is Miyamoto Musashi's 21-precept
code of conduct written a week before his death — the literal Identity Layer of the system.

### Core principles
- **Local-first with cloud sync (Supabase).** The device is the working store: every read and every write hits
  Zustand + AsyncStorage exactly as the app works today, so **everything — including BLE workout and GPS hike
  recording — works with zero network**. A background **outbox** pushes mutations to Supabase Postgres when
  online and pulls on launch. Losing the network never blocks a feature; losing the device loses at most what
  hasn't drained from the outbox.
- **Anonymous, passwordless accounts.** Supabase **anonymous sign-in** (`signInAnonymously()`) assigns a
  per-install `uid` that scopes all rows and powers RLS — no email, no password. The session is cached in
  AsyncStorage, so after the first successful online sign-in the app never needs the network to launch.
  *First cold install offline* → the app runs in **local-only mode** (everything works, outbox accumulates)
  and signs in whenever the network first appears; the splash never blocks on the cloud.
  Cross-device recovery via **identity linking later** (`linkIdentity()` with Apple/Google, preserving the
  same `uid` + data) is designed-for but deferred to a later track.
- **State stays in Zustand stores** (`stores/`), each persisted to AsyncStorage via `persist` — **unchanged
  from today**. Stores additionally enqueue synced mutations to the outbox. The `hydrated` flag pattern is
  retained as-is. The live `activeWorkout` / `activeHike` (and their per-second HR/GPS readings) are never
  enqueued during a session — one batched sync on finalize (see §4).
- **`app/` is presentational**; physiology math and business logic live in stores and `utils/`.
- **Styling via `constants/theme.ts` tokens** — no hardcoded hex.
- The existing **fitness and hiking features keep working throughout** every phase.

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

### Interaction & component decisions (locked 2026-07-05, visual-companion session)

Reference screenshots (Structured, Focus To-Do) live in `docs/superpowers/specs/goal_modals/`. Four decisions
made against rendered mockup comparisons:

1. **Skin — "hybrid: Structured's softness, Dokodo's soul."** Keep the dark charcoal + vermillion + kanji
   identity, but graft on Structured's warmth: large corner radii (~18–24), full-pill primary buttons, soft
   elevated cards (shadow, no hard borders), roomy spacing, friendly hierarchy. Kanji stays a quiet accent,
   never decoration-spam. This softening applies app-wide (fitness screens migrate to it gradually).
2. **Task adding — two-stage, no wizard.** Stage 1: a one-line **quick-add bar** (type title, enter = saved
   to the inbox/strip — zero mandatory choices). Stage 2: a **detail sheet** opened by tapping a task:
   header (icon + title), rows for **Duration / Date / Reminder / Repeat**, subtask affordance, **notes**
   area, pill CTA. Structured's page-per-question wizard is rejected for task creation (onboarding-only
   pattern). Reminder and notes are sheet rows — no dedicated screens.
3. **Plan day view — timeline + inbox strip.** Vertical time-axis timeline (icon bubbles on a connecting
   line, visible gaps, "spare time" rows) is the day's spine; a horizontal **unscheduled-chips strip** pinned
   above it stages quick-captured tasks; **tap-to-place** onto the timeline in V1 (drag-to-place deferred).
   Device-calendar events render **ghosted** (dashed border, 📅 tag, read-only) inline on the timeline.
4. **Deep Work timer — sumi-e ink immersion.** Full-bleed charcoal ink-wash, vermillion ring burning down
   (plain conic ring in Phase 12; Skia brush-stroke ring arrives with Phase 17 polish), faint 戦 watermark,
   task pill on top, and a **hanko stamp (完) as the finish affordance**. No stock scenery, no white-noise /
   strict modes in V1. Exact control placement (pause/stamp) to be tuned in implementation — mockup placement
   was approved as direction, not pixels. Same layout is the template for a future workout rest-timer.

### Rebrand depth (decided)
Phase 0 is a **full** rebrand: display name, slug, scheme, icon direction, and a **new `bundleIdentifier`**.
This makes the device treat Dokodo as a new app — the old install's AsyncStorage (workout/hike history) is
**intentionally abandoned**. Update `app.json` iOS permission strings ("Days 1095" → "Dokodo") in the same pass.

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

### Data layer (Supabase)

- **Package:** `@supabase/supabase-js` — pure JavaScript, no native module, **no config plugin, no
  `useFrameworks: static`, no Podfile workarounds, no prebuild coupling**. Session storage backed by
  AsyncStorage (`auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true }`).
  Plus `@react-native-community/netinfo` for reconnect detection (outbox drain trigger).
- **Hosting:** Supabase cloud **free tier**. Known caveat: the project pauses after ~1 week of inactivity;
  the outbox absorbs this (data stays safe on-device, drain retries), but the first sync after a pause lags
  until the instance wakes. Acceptable for a solo user; upgrade path is a paid tier, no code change.
- **Auth:** anonymous sign-in → `auth.uid()` scopes all rows. Attempted at launch when no cached session
  exists; retried on connectivity changes. Optional device metadata (model/OS via `expo-device`) stored on
  the `profiles` row. Design for future `linkIdentity()` (Apple/Google) — same-`uid` upgrade, deferred.
  *Tradeoff accepted:* until linking ships, a lost device or reinstall cannot recover cloud data
  (rows are orphaned under the old `uid`).
- **Postgres layout (one table per collection-backed type), all with `id text primary key`
  (the app's prefixed `generateId` id), `user_id uuid not null default auth.uid()`, `updated_at bigint`
  (epoch ms, app-written, drives last-write-wins):**
  - `profiles` — one row per `uid`: `UserProfile` fields + **`north_star jsonb`** (the embedded
    `NorthStar` with its `Pillar[]`/`Precept[]`) + device metadata. Keyed by `user_id`.
  - `captures`, `tasks`, `goals`, `time_blocks`, `deep_work_sessions`, `journal_entries`
  - `workouts` (summary + embedded `exercises`/`sets` as jsonb — bounded, stay inline),
    `hikes` (summary + stats; **no inline GPS/HR arrays**), `weight_logs`, `personal_records`, `templates`,
    `exercises` (user-created custom exercises only; seed library stays static in the app)
  - **Bulky time series** → one shared **`workout_samples`** table:
    `(id text pk, user_id uuid, parent_id text, parent_kind text check in ('workout','hike'), kind text
    check in ('hr','gps'), chunk_index int, data jsonb, updated_at bigint)` — each row holds an array of
    ≤500 `HeartRateReading`s or `GpsCoordinate`s. Written **once, batched, on finalize** (`finishWorkout()` /
    `finishHike()`) — never per-second. Read lazily only by summary charts, the hike map, and HealthKit export.
  - Entity payloads live as typed columns for queried/indexed fields (`status`, `scheduled_date`, `date`,
    `scope`, …) plus a `data jsonb` column for the rest of the TS shape — exact column split finalized per
    table during implementation; the TS interfaces in §5 are the contract, Postgres is storage.
- **Security (RLS, every table):**
  ```sql
  alter table <t> enable row level security;
  create policy "own rows" on <t> for all
    using (auth.uid() = user_id) with check (auth.uid() = user_id);
  ```
  Auth-only isolation; **no data-shape validation in V1** (known hardening gap — see §11).
  Anonymous users are not auto-deleted by Supabase; stale-account cleanup is a non-issue for V1.
- **Schema management:** SQL migration files checked into the repo (`supabase/migrations/`), applied via the
  Supabase CLI (or dashboard SQL editor for the first pass). Setup steps for the project (create project, grab
  URL + anon key, enable anonymous sign-ins) are delivered as a checklist at Phase 1 start.
  URL + anon key ship in the app binary (they are public by design; RLS is the security boundary), read from
  `app.json` `extra` via `expo-constants`.

### Sync layer (outbox pattern)

The single new infrastructure piece. Design goals: additive (no store rewrites), offline-first, ordered,
idempotent.

- **`utils/sync.ts` + `syncStore.ts`** — a persisted queue of mutations plus a drainer:
  ```ts
  interface OutboxEntry {
    seq: number;                  // monotonic, preserves order
    table: string;                // e.g. 'tasks', 'workout_samples'
    op: 'upsert' | 'delete';
    rowId: string;                // prefixed generateId id
    payload?: Record<string, unknown>;  // full row for upsert (LWW — no partial patches)
    ts: number;                   // epoch ms, written into updated_at
  }
  ```
- **Enqueue:** each synced store mutation writes Zustand state (exactly as today) **and** appends an
  `OutboxEntry`. A tiny helper (`enqueue(table, op, rowId, payload)`) keeps call sites one-line.
- **Drain:** on app launch, on NetInfo reconnect, and after finalize events — entries are pushed in `seq`
  order as Supabase `upsert`s (`onConflict: 'id'`) / `delete`s, batched per table where possible
  (`workout_samples` chunks go up in one bulk upsert). Success removes the entry; failure stops the drain
  (retry on next trigger). Upserts are idempotent → at-least-once delivery is safe.
- **Pull:** on launch (when online), `select * where user_id = uid` per synced table; rows merge into the
  Zustand stores with **last-write-wins on `updated_at`** (local entity newer → keep local, it's in the
  outbox anyway; remote newer → overwrite). Solo user, one device → conflicts are near-zero; LWW is enough.
  `workout_samples` are **not** pulled wholesale — fetched lazily by `parent_id` when a summary/map/export
  needs them, then cached in memory.
- **Per-second exemption:** `activeWorkout` / `activeHike` mutate Zustand only. `finishWorkout()` /
  `finishHike()` enqueue the summary row + chunked samples in one pass.
- **Sync status surface:** `syncStore` exposes `{ pendingCount, lastSyncAt, online, authState }` for a small
  indicator (Settings + Command Center); "cloud unavailable" is a banner state, never a blocker.

### Stores

**Existing stores (fitness/hiking — unchanged logic, gain outbox enqueues in Phase 2):**
`workoutStore`, `hikingStore`, `weightStore`, `templateStore`, `exerciseStore` (custom exercises sync;
seed exercises stay static), `settingsStore` (profile fields sync to `profiles`), `bleStore` (device-local,
**never synced**).

**New Zustand stores (same `persist` + `hydrated` pattern, synced via outbox):**

| Store | Responsibility |
|-------|----------------|
| `identityStore` | North Star (jsonb on `profiles`): Strategy Statement, Pillars, 21-precept Code of Conduct, 1095-day horizon |
| `captureStore` | Inbox items (raw captures) before processing |
| `taskStore` | Tasks/to-dos: CRUD, status, links to goals/pillars, scheduling, reminders |
| `goalStore` | Monthly & weekly goals; progress derived from linked tasks |
| `planStore` | Time-blocks per day, Deep Work sessions, daily-metric derivation |
| `journalStore` | Integration entries, Shadow log, Weekly Governance outputs |
| `syncStore` | Outbox queue, drain state, auth/session state, sync status |

### New / reused utilities
- `utils/sync.ts` — **new**, the outbox drainer + pull/merge + Supabase client factory (see above).
- `utils/deviceCalendar.ts` — **new**, wraps `expo-calendar`: imports device-calendar events (includes any
  Google calendars already synced to the OS) for read-only overlay on the timeline. **iOS 17+ has no read-only
  scope** — reading events needs **full** calendar access (`NSCalendarsFullAccessUsageDescription`); set the
  plugin's `writeOnlyAccess: false`.
- `utils/notifications.ts` — **reused** for per-task local-notification reminders and the Sunday 18:00
  Governance reminder (extends existing Notifee setup).
- `utils/metrics.ts` — **new**, pure selectors: `deepWorkHoursForDate/Week`, `goalCompletion`, streaks.
- `utils/dates.ts` — **new**, the single `toLocalDateKey(epochMs) → 'YYYY-MM-DD'` (device-local) helper that
  reconciles instant-typed fields with day-keyed fields (see §5 "Date & time representation").

### Bootstrap & lifecycle (`app/_layout.tsx`)
On launch: stores hydrate from AsyncStorage exactly as today (splash gates on `hydrated` flags — **local
hydration only**, never on the network). In parallel, `syncStore.initialize()`: restore cached session or
`signInAnonymously()` (when online), register the NetInfo listener, drain the outbox, run the pull/merge.
Cloud failures degrade to local-only mode with a banner; the splash can never deadlock offline.

### New routes (`app/`, expo-router)
- A restructured tab bar: **Today (Command Center)** · **Plan** · **Goals** · **Reflect** · **Body (existing
  fitness + hiking)** · **Settings**.
- `app/north-star.tsx`, `app/capture.tsx` (or a global capture modal), `app/governance.tsx` (weekly wizard),
  plus detail routes for tasks/goals/journal. Exact route list finalized per phase.

### Dependencies to add
- `@supabase/react-native` is **not** needed — `@supabase/supabase-js` alone (pure JS) + existing AsyncStorage.
- `@react-native-community/netinfo` — reconnect detection for the outbox drainer.
- `expo-calendar` (device calendar, full access — see above).
- `@shopify/react-native-skia` — for the sumi-e/ink-brush visuals (brush strokes, hanko stamp, ink textures).
  **`@expo/ui` is *not* the path** for this custom aesthetic; it renders stock OS components. Use RN +
  Reanimated (already installed) for layout/motion and Skia for the bespoke brushwork.
- **Removed vs V1.0:** all `@react-native-firebase/*` packages, `expo-application`, the iOS
  static-frameworks build config, and the Firebase config plugin.

---

## 5. Data Model (key types)

> Final field names confirmed during implementation; this fixes the shape. IDs use prefixed `generateId`
> helpers — **call `generateId('tsk')` (no trailing underscore)**; the helper appends `_${ts}_${rand}`, yielding
> `tsk_…`. Prefixes: `tsk`, `cap`, `goal`, `blk`, `dws`, `jrn`, `pil`, `prc`, `hr`, `smp` (sample chunk).
>
> Collection-backed interfaces (`CaptureItem`, `Task`, `Goal`, `TimeBlock`, `DeepWorkSession`, `JournalEntry`,
> and existing `Workout`/`HikeData`/`WeightLog`/`PersonalRecord`/`Template`) are **Postgres rows** in their
> table, with the prefixed id as primary key and an `id` field in the TS shape. `UserProfile`, `NorthStar`,
> `Pillar`, `Precept` live **on the `profiles` row** (NorthStar as jsonb), not separate tables.
>
> **Every synced entity gains `updatedAt: number`** (epoch ms) — written on every mutation, drives LWW merge.

**Date & time representation (rule):** mixed by design, reconciled through one helper.
- **Instants → epoch-ms `number`** (matches the entire existing codebase + all physiology math):
  `createdAt`, `updatedAt`, `completedAt`, `droppedAt`, `reminderAt`, `startedAt`, `endedAt`, `timestamp`,
  `horizonStartDate`. Keep numbers — **do not introduce Postgres `timestamptz` in the TS layer** (bigint
  epoch-ms columns; avoids a conversion layer that churns every formula).
- **Calendar days → `'YYYY-MM-DD'` device-local strings** (tz-stable, compare/group by string):
  `scheduledDate`, `Goal.periodStart/End`, `TimeBlock.date`, `JournalEntry.date`.
- Metrics/streaks bridge the two via `utils/dates.ts` `toLocalDateKey(epochMs)` — the **only** place ms→day-key
  happens, pinning everything to device-local tz (prevents the streak/day-grouping timezone bug).

```ts
// identityStore — north_star jsonb on profiles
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
  id: string; text: string; createdAt: number; updatedAt: number;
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
  createdAt: number; updatedAt: number;
  startedAt?: number; completedAt?: number; droppedAt?: number;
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
  workoutId?: string;              // when type==='train', links to the Body workout/hike it represents
  calendarEventId?: string;        // present if mirrored from a synced device event (read-only)
  createdAt: number; updatedAt: number;
}
interface DeepWorkSession {        // no pause model in V1 (unlike Workout); durationSec is the authoritative final value
  id: string; blockId?: string; taskId?: string;
  startedAt: number; endedAt?: number; durationSec: number;
  createdAt: number; updatedAt: number;
}

// journalStore
type JournalType = 'integration' | 'shadow' | 'governance';
interface JournalEntry {
  id: string; date: string;        // 'YYYY-MM-DD'
  type: JournalType;
  prompt?: string; body: string;
  resistanceTag?: string;          // Jungian "where did I feel resistance"
  createdAt: number; updatedAt: number;
}

// syncStore — persisted outbox
interface OutboxEntry {
  seq: number; table: string; op: 'upsert' | 'delete';
  rowId: string; payload?: Record<string, unknown>; ts: number;
}
```

**Existing-type changes (fitness + hiking sync):**
- All synced fitness/hiking entities (`Workout`, `HikeData`, `WeightLog`, `PersonalRecord`, `Template`,
  custom `Exercise`) gain `updatedAt: number`.
- `HeartRateReading` gains an `id` (chunk-array element id; don't key on `timestamp` — RR-driven readings
  collide within a ms): `{ id: string; timestamp: number; hr: number; rrIntervals?: number[] }`.
- `Workout`'s synced shape **drops** inline `heartRateReadings`; `HikeData`'s synced shape **drops** inline
  GPS/HR arrays. In-memory-only `ActiveWorkout` / `ActiveHike` keep the live arrays during a session.
  Series data lives in `workout_samples` chunk rows (≤500 readings/coords per chunk, `smp_` ids), written
  batched on finalize, fetched lazily for summary charts, the hike map, and HealthKit export.
- `Workout.exercises`/`sets` and `Template.exercises` **stay embedded** (bounded, ~KB — atomic single-row r/w).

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

**In V1:** Supabase foundation (anonymous auth + Postgres tables + RLS + outbox sync layer), fitness **and
hiking** stores synced (fresh start — no legacy-data migration), North Star, Capture, Tasks, Goals
(monthly→weekly), time-block Daily Plan, device-calendar overlay (read-only; full calendar access on iOS),
Deep Work timer, task reminders, metrics, Integration/Shadow journal, Weekly Governance wizard, Zero-Choice
presets, Command Center, full-immersion voice/anime polish. **iOS only.**

**Explicitly deferred to later tracks (each its own spec):**
- **Sleep & Recovery via Polar H10** (overnight HR/HRV → morning readiness) — independent BLE track.
- **Cross-device recovery** — `linkIdentity()` (Apple/Google) on the anonymous account. Non-breaking
  same-`uid` upgrade, not built in V1. *Consequence in V1:* a lost device or reinstall cannot recover cloud
  data (rows orphan under the old `uid`).
- **Writing time-blocks back** to the device calendar (V1 is read-only import).
- **Postgres data-shape validation** (constraints/triggers beyond RLS) — later hardening pass.
- **Android build/testing** — config remains in-repo, unverified in V1.
- **Conflict resolution beyond LWW** — multi-device editing is out of scope until identity linking exists.
- Heavy gamification/XP economy beyond the 1095-day arc + streaks.

**Deleted from V1.0 (not deferred — gone):** AsyncStorage→cloud migration of existing data (dual-write,
`migrated` flag, batched copy). Data loss at rebrand is accepted; sync starts fresh.

---

## 9. Phased Roadmap (testable increments)

Each phase is independently shippable and verifiable; fitness + hiking keep working throughout.

| # | Phase | Deliverable | Acceptance test |
|---|-------|-------------|-----------------|
| 0 | **Rebrand & foundation** | Full rebrand: name Dokodo, **new bundle id**, updated permission strings, vermillion/sumi-e theme tokens, `@shopify/react-native-skia` added, new tab scaffold (frontend-design pass) | Fresh install boots with new identity on a physical iPhone; all existing fitness/hiking screens load |
| 1 | **Supabase foundation** | Project setup checklist (create project, anon-sign-in toggle, URL/anon key into `app.json` extra); `@supabase/supabase-js` + netinfo; `syncStore` + `utils/sync.ts` (outbox enqueue/drain/pull, LWW merge); anonymous auth with cached session; RLS migration SQL for `profiles`; pattern proven on **`identityStore`** (North Star round-trip) | Anonymous sign-in; North Star round-trips device↔Postgres; airplane-mode write queues then drains on reconnect; cold install offline runs local-only, splash never deadlocks |
| 2 | **Fitness + hiking sync** | `workouts`, `hikes`, `weight_logs`, `personal_records`, `templates`, custom exercises + `workout_samples` tables; finalize-time batched chunk writes (HR + GPS); lazy sample fetch for summary chart, hike map, HealthKit export | Record workout + hike offline → rows land in Supabase after reconnect; summary chart + hike map render from lazily fetched chunks; per-second recording writes nothing to the outbox |
| 3 | **North Star / Identity screen** | `identityStore` UI: Strategy Statement, Pillars, seeded 21 precepts, 1095-day countdown | Create/edit/persist North Star; survives reload; store unit tests |
| 4 | **Capture / Inbox** | `captureStore` + global **quick-add bar** (one line, enter = saved, zero mandatory choices); inbox list with badge | Dump items; persist; badge = unprocessed (`processed === false`) count |
| 5 | **Tasks engine** | `taskStore` CRUD + statuses; process capture → task (`taskId` backlink); **task detail sheet** (Duration/Date/Reminder/Repeat rows + notes) | Store unit tests for create/complete/drop; capture→task conversion; edit fields via sheet |
| 6 | **Task reminders** | Per-task local notifications via existing `utils/notifications.ts` (no new infra) | Scheduled `reminderAt` fires at the set time |
| 7 | **Goals** | `goalStore`; monthly+weekly goals linked to pillars; weekly→monthly `parentGoalId` validated; task↔goal linking | Goal progress % equals linked-tasks-done (unit test) |
| 8 | **Daily Plan (Today list)** | Assign tasks to a day; ordered "Today" checklist | Assign a task to today; appears in Today; check off |
| 9 | **Time-block timeline** | Vertical day timeline (icon bubbles, visible gaps/spare-time rows); **unscheduled-chips strip** above it; **tap-to-place** onto timeline (drag deferred); create blocks; assign tasks (`TimeBlock.taskIds` owns membership/order) | Create blocks; place a strip task onto the timeline; timeline renders correctly |
| 10 | **Zero-Choice protocols** | Named presets that inject blocks/tasks into a day | Apply a preset → expected blocks/tasks appear |
| 11 | **Device calendar sync** | `utils/deviceCalendar.ts` + `expo-calendar` (iOS full access); read-only event overlay | With access granted, real events appear on the timeline |
| 12 | **Deep Work timer** | `DeepWorkSession` start/stop tied to a block; foreground service (Notifee); **sumi-e ink timer UI** (charcoal ink-wash, vermillion conic ring, 戦 watermark, hanko 完 finish stamp — Skia brush ring waits for Phase 17) | Run a session; duration accrues and persists across reload |
| 13 | **Integration + Shadow journal** | `journalStore`; 5-min evening entry, prompts, resistance tag | Write entry; persists; appears in history |
| 14 | **Metrics engine** | `utils/metrics.ts`: Deep Work Hours, Goal Completion, streaks (via `toLocalDateKey`) | Computed values match fixture logs (unit tests) |
| 15 | **Weekly Governance wizard** | Sunday 18:00 reminder + Reflect→Optimize→Schedule flow | Completing the wizard drops "no-use" tasks and reschedules survivors |
| 16 | **Command Center dashboard** | "Today" home: countdown, today's blocks, deep-work, goal progress, capture; sync-status indicator | Full daily loop reachable end-to-end from one screen |
| 17 | **Full-immersion voice & anime polish** | In-character copy, contextual quotes, shadow prompts, Skia sword-cut strike animation | Prompts/animations trigger in the right contexts |
| 18 | **E2E loop tests** | Maestro flows (`.maestro/`) + reminder polish | capture → plan → execute → reflect flow passes E2E |

Note vs V1.0: Firebase-specific Phase 1 hardening (static frameworks, physical-device build gate for native
Firebase modules) is gone — `supabase-js` is pure JS. The only new native modules are Skia (Phase 0) and
netinfo (Phase 1, small and battle-tested); each lands with a device-build check in its phase. Phases 2a/2b
collapsed into the new Phase 2 (sync, no migration).

---

## 10. Testing strategy

- **Store logic & metrics:** ts-jest unit tests (Node env) under `stores/__tests__/` and `utils/__tests__/`,
  following the existing pattern; native modules (BLE, Notifee, `expo-calendar`, netinfo) mocked in
  `jest-setup.ts`. `@supabase/supabase-js` is plain JS — mock the client factory in `utils/sync.ts` with a
  stub (far simpler than the RNFirebase mocks V1.0 required).
- **Sync layer:** the outbox is the highest-risk new logic — unit-test enqueue ordering, drain
  batching/retry-on-failure, idempotent re-drain, and LWW merge (local-newer vs remote-newer) against a fake
  Supabase client with fixture rows.
- **Pure physiology/metric math:** fixture-driven unit tests.
- **End-to-end loop:** Maestro flows in `.maestro/`.
- **Physical-device build check (Phase 0):** Skia + rebrand land together — Phase 0 must produce a green iOS
  build on a real device (BLE/Notifee/HealthKit/hiking all still working) before feature work proceeds.
- Every phase lands with `npm run typecheck`, `npm run lint`, and `npm test` green.

---

## 11. Open questions for later tracks

- Sleep & Recovery: overnight Polar H10 feasibility (battery, comfort, BLE background) — separate spec.
- Whether Governance should optionally write next-week blocks back to the device calendar.
- How aggressively the "Shadow" prompts should intervene (frequency tuning) — settle during Phase 17.
- When to introduce `linkIdentity()` (Apple/Google) for cross-device recovery (and how to prompt for it).
- Outbox growth bounds: a very long offline stretch accumulates entries — V1 accepts unbounded queue
  (AsyncStorage limits are far away for a solo user); revisit if `pendingCount` ever matters.
- Free-tier pause behavior in practice (wake-up latency after inactive weeks); paid tier if it grates.
- Whether `GEMINI.md`/`CLAUDE.md` architecture notes need a documentation pass post-cutover (yes — do it in
  Phase 2 when the sync layer stabilizes).
