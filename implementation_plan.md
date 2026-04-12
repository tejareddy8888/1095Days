# FitnessTracker with Polar H10 — Implementation Plan

## Idea Review & Critique

### What the Idea Document Gets Right
The Idea.md is well-structured around the **Plan → Record → Review** loop, which is the essential UX cycle for workout apps. The explicit exclusion of authentication/cloud sync is smart — it keeps scope tight and means we get a fully offline-first, privacy-respecting app.

### Gaps & Ambiguities I Noticed

> [!IMPORTANT]
> The following gaps need your input before we start building.

| Gap | Question |
|-----|----------|
| **VO2 Max estimation** | ✅ **RESOLVED**: Two-tier approach: (1) "Silent" baseline estimate using `15.3 × (HRmax / HRrest)` from user profile, shown by default. (2) A "VO2 Max Test" button that guides a 15-min steady-state run/walk using Rockport/Cooper test formulas. GPS-based estimation deferred to later. |
| **Calorie calculation** | ✅ **RESOLVED**: Yes — user profile screen collects **age, weight, height, gender**. HR-based calorie formula uses these inputs. |
| **Exercise database source** | ✅ **RESOLVED**: Seed from public dataset (exercisedb.io or equivalent). |
| **Units** | ✅ **RESOLVED**: User-selectable — **kg, lbs, or "machine number"** (unitless for machine-based exercises). |
| **Plate Calculator specifics** | ✅ **RESOLVED**: Configurable bar weight (default 20 kg). Standard plate set. |
| **Target platforms** | ✅ **RESOLVED**: **iOS first**. Android support later. |

---

## Design Analysis from Inspiration

Your inspiration images are from two apps:

### App 1: Hevy (IMG_8076 → IMG_8078, older dark theme)
- **Dark theme** with black background, cyan/blue accent buttons
- Routine-centric: list of routines with "Start Routine" as primary action
- Set/Rep logging in a clean table layout (SET | KG | REPS columns)
- Custom exercises marked with a "Custom" badge
- Bottom tab bar: Home | Workout | Profile

### App 2: Strong App (IMG_8084 → IMG_8091, dark blue-gray theme)
- **Darker blue-gray** background — more premium feel
- 5-tab bottom nav: Profile | History | Start Workout (center, prominent +) | Exercises | Store
- Template cards in a grid layout with exercise previews
- Exercise detail modal with tabs: **About | History | Charts | Records**
- Exercise images showing muscle group illustrations
- Workout summary cards grouped by month
- Progress charts (Total Volume, Max Reps, etc.)
- Personal Records section (Max Reps, Max Weight Added, Max Volume Added)

### Online Inspiration (webp)
- Premium glassmorphism UI with muted dark tones
- Active session showing Distance, Avg Pace, Duration, Calories
- Profile page with tracking cards (Total Distance, Total Activities, Monthly Goal, Achievements)

### Design Direction I'll Follow
- **Dark theme** as primary (near-black with blue-gray cards, similar to Strong)
- **Cyan/electric blue** as primary accent color (from both apps)
- **Bottom tab navigation**: Home (Dashboard) | History | Workout (+) | Exercises | Settings
- **Card-based layouts** with subtle elevation
- Clean table-style set logging
- Exercise illustrations where possible

---

## Technical Architecture

### Framework & Tooling

| Choice | Rationale |
|--------|-----------|
| **Expo SDK 52+** with dev-client | Faster DX, OTA updates for non-native code. Dev-client needed for BLE native module. |
| **Expo Router** (file-based routing) | Tab + stack navigation with minimal config |
| **TypeScript** (strict mode) | As requested |
| **Zustand** | Lightweight state management, perfect for workout session state |
| **MMKV** (`react-native-mmkv`) | Fast synchronous key-value storage for settings, auto-save |
| **WatermelonDB** | High-performance SQLite-based DB for exercises, workouts, history. Offline-first by design. |
| **react-native-ble-plx** | The industry-standard BLE library for React Native. Connects to Polar H10 via standard GATT Heart Rate Service (0x180D). |
| **react-native-reanimated** | Smooth animations for rest timer, session transitions |
| **Victory Native** or **react-native-chart-kit** | Charts for progress visualization |
| **date-fns** | Lightweight date formatting |

### Polar H10 Integration Strategy

> [!WARNING]
> The official `polar-ble-sdk` is **native-only** (Kotlin/Swift). There is **no official React Native wrapper**. 

**Recommended approach**: Use `react-native-ble-plx` to connect to the Polar H10 via the **standard Bluetooth Heart Rate Service (UUID 0x180D)**. This gives us:
- ✅ Real-time HR streaming
- ✅ RR-interval data (for HRV / VO2 estimation)
- ✅ Battery level (via 0x180F)
- ❌ ECG streaming (requires proprietary Polar SDK — could add as a native module later)
- ❌ Accelerometer (requires proprietary Polar SDK)

For the MVP, standard HR + RR-intervals via GATT is sufficient for HR display, calorie calculation, and basic VO2 estimation.

### Data Model (High Level)

```
Exercise { id, name, category, muscleGroup, type (strength|cardio|bodyweight), isCustom, instructions }
Template { id, name, exercises[], createdAt }
Workout { id, templateId?, startedAt, completedAt, duration, notes, rpe }
WorkoutExercise { id, workoutId, exerciseId, order }
Set { id, workoutExerciseId, setNumber, reps?, weight?, duration?, distance?, completed, restTime }
HeartRateReading { id, workoutId, timestamp, hr, rrInterval }
PersonalRecord { id, exerciseId, type (maxWeight|maxReps|maxVolume), value, date }
UserProfile { weight, age, gender, unitPreference }
```

---

## Phased Delivery Plan

### Phase 0: Project Scaffolding & Design System
**Goal**: Bootable app with navigation shell and reusable design tokens.

| Task | Agent | Details |
|------|-------|---------|
| 0.1 Init Expo project with TypeScript | Agent A | `npx create-expo-app@latest ./ --template tabs` |
| 0.2 Configure ESLint + Prettier | Agent A | Strict TS config |
| 0.3 Design system: colors, spacing, typography | Agent B | 🔀 **Parallel** — Create `theme.ts` with dark theme tokens, custom fonts |
| 0.4 Bottom tab navigator with 5 tabs (placeholders) | Agent A | Home, History, Workout, Exercises, Settings |
| 0.5 Reusable UI components: Button, Card, Input, Badge | Agent B | 🔀 **Parallel** — Storybook-style component library |

**Deliverable**: App runs with 5-tab navigation, dark theme, and component library.

---

### Phase 1: Exercise Database & Exercise List Screen
**Goal**: Browsable, searchable exercise library.

| Task | Agent | Details |
|------|-------|---------|
| 1.1 Define Exercise data model + WatermelonDB schema | Agent A | Schema migration for `exercises` table |
| 1.2 Seed exercise database (JSON → DB) | Agent A | ~100 exercises across Strength, Cardio, Bodyweight categories |
| 1.3 Exercise List screen | Agent B | 🔀 **Parallel** — Search bar, filters (body part, category), alphabetical index sidebar |
| 1.4 Exercise Detail screen | Agent B | 🔀 **Parallel** — About tab with instructions + muscle group info |
| 1.5 Add Custom Exercise flow | Agent A | Modal form: name, category, muscle group, type |

**Deliverable**: Exercises tab fully functional with search, filter, detail view, and custom exercise creation.

---

### Phase 2: Workout Templates (Plan Phase)
**Goal**: Users can create, edit and save reusable workout templates.

| Task | Agent | Details |
|------|-------|---------|
| 2.1 Define Template + TemplateExercise data models | Agent A | WatermelonDB schema |
| 2.2 Template List screen | Agent B | 🔀 **Parallel** — Card grid with template name, exercise previews, "Start Routine" button |
| 2.3 Template Builder screen | Agent A | Add/remove/reorder exercises, set default sets/reps per exercise |
| 2.4 Edit & Delete template | Agent B | 🔀 **Parallel** — Swipe-to-delete, edit mode |
| 2.5 Pre-seed 3-5 example templates | Agent A | "Push Day", "Pull Day", "Leg Day", "Full Body", "Cardio" |

**Deliverable**: Workout tab shows templates. Users can CRUD templates.

---

### Phase 3: Active Workout Session — Core Logging (Record Phase)
**Goal**: The critical "gym-brain" screen. Log sets, reps, weight.

| Task | Agent | Details |
|------|-------|---------|
| 3.1 Define Workout + WorkoutExercise + Set data models | Agent A | WatermelonDB schema |
| 3.2 Active Session screen layout | Agent B | 🔀 **Parallel** — Exercise cards with Set/Reps/Weight table, swipe complete, add set button |
| 3.3 "Start Empty Workout" flow | Agent A | Creates a new workout, navigates to active session |
| 3.4 "Start from Template" flow | Agent A | Clones template structure into a live workout |
| 3.5 Set completion + quick-entry inputs | Agent B | 🔀 **Parallel** — Tap-to-edit numeric inputs, checkbox per set |
| 3.6 Previous lift reference | Agent A | Query last workout's data for each exercise, show as ghost text |
| 3.7 Auto-save (live persistence) | Agent A | Persist workout state to MMKV on every change, recover on crash |
| 3.8 Finish/Discard workout | Agent B | 🔀 **Parallel** — Confirmation modal, workout summary |

**Deliverable**: Full workout logging flow. Start → Log → Complete. Crash-safe.

---

### Phase 4: Rest Timer
**Goal**: Automated rest timer between sets.

| Task | Agent | Details |
|------|-------|---------|
| 4.1 Rest Timer component (countdown) | Agent A | Circular progress animation with `react-native-reanimated` |
| 4.2 Auto-trigger on set completion | Agent A | Configurable default (60s, 90s, 120s, custom) |
| 4.3 Timer notification (background alert) | Agent B | 🔀 **Parallel** — Local notification when timer ends + vibration |
| 4.4 Settings: default rest time per exercise type | Agent B | 🔀 **Parallel** — Strength: 90s, Cardio: 30s etc. |

**Deliverable**: Rest timer appears after each completed set, counts down, notifies when done.

---

### Phase 5: Cardio & Duration/Distance Support
**Goal**: Support non-lifting exercises (running, cycling, swimming).

| Task | Agent | Details |
|------|-------|---------|
| 5.1 Toggle exercise type (Reps/Weight ↔ Time/Distance) | Agent A | Per-exercise configuration in template + active session |
| 5.2 Duration/Distance input fields in active session | Agent A | Replaces Reps/Weight columns for cardio exercises |
| 5.3 RPE slider (1-10) at workout end | Agent B | 🔀 **Parallel** — Slider component on workout completion screen |
| 5.4 Workout summary screen | Agent B | 🔀 **Parallel** — Total volume, total duration, exercise count, RPE |

**Deliverable**: App supports both strength and cardio logging with RPE tracking.

---

### Phase 6: History & Workout Log (Review Phase)
**Goal**: Browse past workouts.

| Task | Agent | Details |
|------|-------|---------|
| 6.1 History List screen | Agent A | Reverse-chronological list/calendar grouped by month |
| 6.2 Workout Detail screen | Agent B | 🔀 **Parallel** — Full breakdown of exercises, sets, reps, weights, duration |
| 6.3 Calendar view toggle | Agent A | Month grid showing workout days highlighted |
| 6.4 Exercise History tab (on Exercise Detail) | Agent B | 🔀 **Parallel** — Show all past sessions for a specific exercise |

**Deliverable**: History tab fully functional. Calendar + list views. Drill-down into individual workouts.

---

### Phase 7: Progress Visualization & Personal Records
**Goal**: Charts and PRs — the reward system.

| Task | Agent | Details |
|------|-------|---------|
| 7.1 Volume chart (total weight per week/month) | Agent A | Line/bar chart using Victory Native |
| 7.2 Exercise-specific charts (best set, total reps, volume) | Agent B | 🔀 **Parallel** — Charts tab on Exercise Detail |
| 7.3 Personal Records detection | Agent A | Auto-detect when a set is a PR (max weight, max reps, max volume) |
| 7.4 PR badges/highlights in active session | Agent B | 🔀 **Parallel** — 🏆 icon next to PR sets, celebration animation |
| 7.5 Records tab on Exercise Detail | Agent A | Max Reps, Max Weight, Max Volume with dates |
| 7.6 Dashboard (Home tab) | Agent B | 🔀 **Parallel** — Workouts per week chart, total volume, streak |

**Deliverable**: Charts on exercise detail, PR detection + badges, home dashboard.

---

### Phase 8: Polar H10 BLE Integration
**Goal**: Connect to Polar H10 and stream live heart rate.

| Task | Agent | Details |
|------|-------|---------|
| 8.1 BLE permissions setup (iOS + Android) | Agent A | Request Bluetooth permissions, handle denial gracefully |
| 8.2 BLE device scanning | Agent A | Scan for nearby Polar devices (filter by name prefix "Polar") |
| 8.3 Device connection + HR streaming | Agent A | Connect via GATT, subscribe to HR characteristic (0x2A37) |
| 8.4 Live HR display in active session | Agent B | 🔀 **Parallel** — Heart icon with BPM, pulsing animation |
| 8.5 HR zone indicator | Agent B | 🔀 **Parallel** — Color-coded zones (Rest, Fat Burn, Cardio, Peak) |
| 8.6 HR data persistence | Agent A | Log HR readings every 5s during workout to DB |
| 8.7 HR chart on workout summary | Agent B | 🔀 **Parallel** — Time-series HR chart post-workout |
| 8.8 Calorie estimation from HR | Agent A | HR-based formula using user profile (age, weight, gender) |
| 8.9 Battery level display | Agent B | 🔀 **Parallel** — Show Polar H10 battery % in UI |

**Deliverable**: Connect to Polar H10, live HR during workouts, HR zones, calorie estimation, post-workout HR chart.

---

### Phase 9: Plate Calculator & Utilities
**Goal**: Quality-of-life tools.

| Task | Agent | Details |
|------|-------|---------|
| 9.1 Plate Calculator modal | Agent A | Input target weight → shows plates per side for standard Olympic bar |
| 9.2 Configurable bar weight | Agent A | Settings: 20kg (standard), 15kg, custom |
| 9.3 Unit conversion toggle (kg ↔ lbs) | Agent B | 🔀 **Parallel** — App-wide setting with live conversion |
| 9.4 User Profile screen (Settings) | Agent B | 🔀 **Parallel** — Age, weight, gender, preferred units, rest timer defaults |

**Deliverable**: Plate calculator, unit system, user profile.

---

### Phase 10: Polish & Offline Reliability
**Goal**: Production-grade reliability and UX polish.

| Task | Agent | Details |
|------|-------|---------|
| 10.1 Offline-first validation | Agent A | Test all flows in airplane mode |
| 10.2 Auto-save stress testing | Agent A | Kill app mid-workout, verify recovery |
| 10.3 Haptic feedback on key actions | Agent B | 🔀 **Parallel** — Set completion, PR, timer end |
| 10.4 Onboarding screen (first launch) | Agent B | 🔀 **Parallel** — Quick setup: name, units, optional Polar H10 pairing |
| 10.5 App icon + splash screen | Agent B | 🔀 **Parallel** — Branded assets |
| 10.6 Performance audit | Agent A | Large dataset testing (500+ workouts), scroll perf |

**Deliverable**: Production-ready app.

---

## Parallelization Summary

```mermaid
gantt
    title FitnessTracker Build Phases
    dateFormat  X
    axisFormat %s

    section Foundation
    Phase 0 - Scaffolding     :p0, 0, 2
    Phase 1 - Exercises        :p1, 2, 3
    
    section Core Loop
    Phase 2 - Templates        :p2, 3, 2
    Phase 3 - Active Session   :p3, 5, 3
    Phase 4 - Rest Timer       :p4, 8, 1
    Phase 5 - Cardio Support   :p5, 8, 1

    section Review
    Phase 6 - History          :p6, 9, 2
    Phase 7 - Charts & PRs     :p7, 9, 2

    section Hardware
    Phase 8 - Polar H10 BLE    :p8, 11, 3

    section Polish
    Phase 9 - Utilities        :p9, 11, 1
    Phase 10 - Polish          :p10, 14, 2
```

**Key parallel lanes**:
- **Agent A** focuses on: data models, business logic, BLE integration, persistence
- **Agent B** focuses on: UI components, screens, animations, charts, visual polish
- Phases 4 & 5 can run in parallel (after Phase 3)
- Phases 6 & 7 can run in parallel (both are read-only review features)
- Phases 8 & 9 can start concurrently

---

## Resolved Decisions

| Decision | Resolution |
|----------|------------|
| **VO2 Max** | Two-tier: silent HRmax/HRrest formula + guided Rockport/Cooper test |
| **Calorie model** | HR-based with user profile (age, weight, height, gender) |
| **Exercise seed data** | Public dataset (exercisedb.io) |
| **Units** | Selectable: kg, lbs, machine number |
| **Target platforms** | iOS first |
| **Framework** | Expo with dev-client |
| **ECG/Accelerometer** | Deferred past MVP (standard GATT is sufficient) |

---

## Verification Plan

### Automated Tests
- Unit tests for: calorie formula, plate calculator, PR detection, HR zone calculation, data model CRUD
- Integration tests for: template → workout flow, auto-save/recovery
- E2E with Maestro: template creation, workout logging, exercise search

### Manual Verification
- Each phase has an explicit deliverable that can be tested on a physical device
- Polar H10 integration (Phase 8) **requires a physical device** — cannot be verified in simulator
- Offline testing requires airplane mode verification on real hardware
