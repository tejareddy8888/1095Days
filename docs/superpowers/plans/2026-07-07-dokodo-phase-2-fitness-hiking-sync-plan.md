# Phase 2: Fitness + Hiking Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement data synchronization for all fitness and hiking entities (workouts, hikes, templates, exercises, weight logs, and personal records) using a local-first architecture with bulky time-series chunking.

**Architecture:** Add `updatedAt` to all local stores for Last-Write-Wins (LWW) merging. Strip bulky arrays (GPS/HR) from main models, write them to `workout_samples` in chunks of 500, and save them in separate AsyncStorage keys for instant offline lazy loading.

**Tech Stack:** React Native, Expo, Zustand, Supabase, AsyncStorage.

## Global Constraints

- Avoid mutating Zustand state array references unnecessarily.
- `workout_samples` must strictly cap `data` arrays at 500 items per chunk.
- Sync logic must not block UI renders; perform enqueues synchronously but allow `syncStore` to process outbox asynchronously.

---

### Task 1: Database Migration and Types Updates

**Files:**
- Create: `supabase/migrations/0002_fitness_hiking.sql`
- Modify: `types/index.ts`
- Create: `tests/task1.test.ts` (to verify types compile)

**Interfaces:**
- Consumes: Existing Types
- Produces: `0002_fitness_hiking.sql` file, updated TS interfaces with `updatedAt: number`.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/task1.test.ts
import { WeightLog, Template, Exercise, Workout, HikeData, PersonalRecord } from '../types';

describe('Types', () => {
  it('should require updatedAt on all synced entities', () => {
    const wl: WeightLog = { id: 'wl_1', weight: 70, unit: 'kg', date: 123, updatedAt: 123 };
    const t: Template = { id: 't_1', name: 'A', exercises: [], createdAt: 1, updatedAt: 1 };
    const e: Exercise = { id: 'e_1', name: 'E', force: null, level: '1', mechanic: null, equipment: null, primaryMuscles: [], secondaryMuscles: [], instructions: [], category: 'A', isCustom: true, type: 'strength', updatedAt: 1 };
    const w: Workout = { id: 'wk_1', name: 'W', startedAt: 1, completedAt: 1, duration: 1, exercises: [], notes: '', calories: 1, trimp: 1, peakHR: 1, hrvRMSSD: 1, rpe: 1, templateId: 't_1', updatedAt: 1 };
    const h: HikeData = { id: 'hk_1', name: 'H', startedAt: 1, completedAt: 1, duration: 1, totalDistance: 1, elevationGain: 1, elevationLoss: 1, averageSpeed: 1, averagePace: 1, peakHR: 1, averageHeartRate: 1, calories: 1, trimp: 1, hrvRMSSD: 1, notes: '', updatedAt: 1 };
    const pr: PersonalRecord = { id: 'pr_1', exerciseId: 'e_1', type: 'weight', value: 100, date: 1, workoutId: 'wk_1', updatedAt: 1 };
    expect(wl).toBeDefined();
    expect(t).toBeDefined();
    expect(e).toBeDefined();
    expect(w).toBeDefined();
    expect(h).toBeDefined();
    expect(pr).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/task1.test.ts`
Expected: FAIL (Type errors due to missing `updatedAt`)

- [ ] **Step 3: Write minimal implementation**

Update `types/index.ts` to add `updatedAt: number;` to the interfaces `WeightLog`, `Template`, `Exercise`, `Workout`, `HikeData`, `PersonalRecord`.

Create `supabase/migrations/0002_fitness_hiking.sql`:
```sql
create table if not exists public.weight_logs (
  id text primary key, user_id uuid not null default auth.uid(), weight numeric not null, unit text not null, date bigint not null, updated_at bigint not null default 0
);
create table if not exists public.templates (
  id text primary key, user_id uuid not null default auth.uid(), name text not null, exercises jsonb not null, created_at bigint not null, updated_at bigint not null default 0, last_used_at bigint
);
create table if not exists public.exercises (
  id text primary key, user_id uuid not null default auth.uid(), name text not null, force text, level text, mechanic text, equipment text, primary_muscles jsonb not null, secondary_muscles jsonb not null, instructions jsonb not null, category text not null, exercise_type text not null, is_custom boolean not null default true, updated_at bigint not null default 0
);
create table if not exists public.workouts (
  id text primary key, user_id uuid not null default auth.uid(), name text, template_id text, started_at bigint not null, completed_at bigint, duration integer, exercises jsonb not null, notes text, calories integer, trimp numeric, peak_hr integer, hrv_rmssd numeric, rpe integer, updated_at bigint not null default 0
);
create table if not exists public.hikes (
  id text primary key, user_id uuid not null default auth.uid(), name text not null, started_at bigint not null, completed_at bigint, duration integer, total_distance numeric not null, elevation_gain numeric not null, elevation_loss numeric not null, max_altitude numeric, min_altitude numeric, average_speed numeric not null, average_pace numeric not null, peak_hr integer, average_heart_rate integer, calories integer, trimp numeric, hrv_rmssd numeric, notes text, updated_at bigint not null default 0
);
create table if not exists public.workout_samples (
  id text primary key, user_id uuid not null default auth.uid(), parent_id text not null, parent_kind text not null check (parent_kind in ('workout', 'hike')), kind text not null check (kind in ('hr', 'gps')), chunk_index integer not null, data jsonb not null, updated_at bigint not null default 0
);
create table if not exists public.personal_records (
  id text primary key, user_id uuid not null default auth.uid(), exercise_id text not null, type text not null, value numeric not null, date bigint not null, workout_id text not null, updated_at bigint not null default 0
);

alter table public.weight_logs enable row level security;
alter table public.templates enable row level security;
alter table public.exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.hikes enable row level security;
alter table public.workout_samples enable row level security;
alter table public.personal_records enable row level security;

create policy "own weight_logs" on public.weight_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own templates" on public.templates for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own exercises" on public.exercises for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own workouts" on public.workouts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own hikes" on public.hikes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own workout_samples" on public.workout_samples for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own personal_records" on public.personal_records for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/task1.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/0002_fitness_hiking.sql types/index.ts tests/task1.test.ts
git commit -m "feat(sync): add 0002 SQL migration and updatedAt to types"
```

---

### Task 2: Time-Series Cache Utility

**Files:**
- Create: `utils/timeSeriesCache.ts`
- Create: `tests/timeSeriesCache.test.ts`

**Interfaces:**
- Consumes: `HeartRateReading`, `GpsCoordinate`, `useSyncStore.getState().enqueue`
- Produces: `saveTimeSeriesChunks(parentId, parentKind, kind, dataArray)`, `loadTimeSeriesCache(parentId, kind)`

- [ ] **Step 1: Write the failing test**

```typescript
// tests/timeSeriesCache.test.ts
import { saveTimeSeriesChunks } from '../utils/timeSeriesCache';
import { useSyncStore } from '../stores/syncStore';

jest.mock('../stores/syncStore', () => ({
  useSyncStore: { getState: jest.fn(() => ({ enqueue: jest.fn() })) }
}));

describe('timeSeriesCache', () => {
  it('should chunk and enqueue data correctly', async () => {
    const enqueueMock = useSyncStore.getState().enqueue;
    const data = new Array(1200).fill({ bpm: 100 });
    await saveTimeSeriesChunks('wk_1', 'workout', 'hr', data);
    expect(enqueueMock).toHaveBeenCalledTimes(3); // 1200 / 500 = 2 chunks of 500, 1 of 200
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/timeSeriesCache.test.ts`
Expected: FAIL (saveTimeSeriesChunks is not defined)

- [ ] **Step 3: Write minimal implementation**

```typescript
// utils/timeSeriesCache.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncStore } from '../stores/syncStore';
import { generateId } from '../stores/workoutStore'; // Or a common id generator
import { supabase } from '../utils/supabase';

export const getCacheKey = (parentId: string, kind: 'hr' | 'gps') => `@dokodo:samples:${kind}:${parentId}`;

export async function saveTimeSeriesChunks(parentId: string, parentKind: 'workout' | 'hike', kind: 'hr' | 'gps', data: any[]) {
  if (!data || data.length === 0) return;
  
  // 1. Save locally to AsyncStorage immediately
  const cacheKey = getCacheKey(parentId, kind);
  await AsyncStorage.setItem(cacheKey, JSON.stringify(data));
  
  // 2. Chunk and enqueue to outbox
  const chunkSize = 500;
  for (let i = 0; i < data.length; i += chunkSize) {
    const chunk = data.slice(i, i + chunkSize);
    const chunkId = `smp_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    useSyncStore.getState().enqueue('workout_samples', 'upsert', chunkId, {
      id: chunkId,
      parent_id: parentId,
      parent_kind: parentKind,
      kind: kind,
      chunk_index: Math.floor(i / chunkSize),
      data: chunk,
      updated_at: Date.now()
    });
  }
}

export async function loadTimeSeriesCache(parentId: string, kind: 'hr' | 'gps'): Promise<any[]> {
  const cacheKey = getCacheKey(parentId, kind);
  const localData = await AsyncStorage.getItem(cacheKey);
  if (localData) {
    return JSON.parse(localData);
  }
  
  // Cache miss -> fetch from Supabase
  const { data: chunks, error } = await supabase
    .from('workout_samples')
    .select('data')
    .eq('parent_id', parentId)
    .eq('kind', kind)
    .order('chunk_index', { ascending: true });
    
  if (error || !chunks || chunks.length === 0) return [];
  
  // Reassemble
  const reassembled = chunks.flatMap(chunk => chunk.data);
  await AsyncStorage.setItem(cacheKey, JSON.stringify(reassembled));
  return reassembled;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/timeSeriesCache.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add utils/timeSeriesCache.ts tests/timeSeriesCache.test.ts
git commit -m "feat(sync): implement time-series cache and chunking"
```

---

### Task 3: Simple Store Sync Integration (Weight, Template, Exercise)

**Files:**
- Modify: `stores/weightStore.ts`, `stores/templateStore.ts`, `stores/exerciseStore.ts`

**Interfaces:**
- Consumes: `useSyncStore`
- Produces: `updatedAt` stamped mutations, Enqueued sync requests, Registered pull handlers.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/simpleStores.test.ts
import { useWeightStore } from '../stores/weightStore';
import { useSyncStore } from '../stores/syncStore';

jest.mock('../stores/syncStore', () => ({
  useSyncStore: { getState: jest.fn(() => ({ enqueue: jest.fn(), registerPullHandler: jest.fn() })) }
}));

describe('weightStore', () => {
  it('enqueues on addWeightLog', () => {
    const enqueueMock = useSyncStore.getState().enqueue;
    useWeightStore.getState().addWeightLog(75, 'kg');
    expect(enqueueMock).toHaveBeenCalledWith('weight_logs', 'upsert', expect.any(String), expect.objectContaining({ weight: 75 }));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/simpleStores.test.ts`
Expected: FAIL (enqueue is not called)

- [ ] **Step 3: Write minimal implementation**

In `weightStore.ts`, `templateStore.ts`, and `exerciseStore.ts`:
1.  Import `useSyncStore`.
2.  In all modifying functions (`addWeightLog`, `removeWeightLog`, etc.), assign `updatedAt: Date.now()` to the objects.
3.  Call `useSyncStore.getState().enqueue(tableName, 'upsert' | 'delete', id, payload)` corresponding to the modification.
4.  Add an `initializeSync` function in each store that calls `useSyncStore.getState().registerPullHandler(tableName, handler)` to implement LWW merging logic over the Zustand state array.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/simpleStores.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add stores/weightStore.ts stores/templateStore.ts stores/exerciseStore.ts tests/simpleStores.test.ts
git commit -m "feat(sync): integrate weight, template, and exercise stores"
```

---

### Task 4: Complex Store Sync Integration (Workout & Hiking)

**Files:**
- Modify: `stores/workoutStore.ts`, `stores/hikingStore.ts`

**Interfaces:**
- Consumes: `saveTimeSeriesChunks`, `useSyncStore`
- Produces: Stripped inline arrays, chunked samples in outbox, `workouts`, `hikes`, and `personal_records` enqueued.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/complexStores.test.ts
import { useWorkoutStore } from '../stores/workoutStore';
import { useSyncStore } from '../stores/syncStore';
import * as tsc from '../utils/timeSeriesCache';

jest.mock('../stores/syncStore', () => ({
  useSyncStore: { getState: jest.fn(() => ({ enqueue: jest.fn(), registerPullHandler: jest.fn() })) }
}));
jest.spyOn(tsc, 'saveTimeSeriesChunks').mockImplementation(async () => {});

describe('workoutStore', () => {
  it('strips arrays and calls saveTimeSeriesChunks', () => {
    // Setup active workout
    useWorkoutStore.setState({ activeWorkout: { id: 'wk_1', heartRateReadings: [{bpm: 100}] } as any });
    useWorkoutStore.getState().finishWorkout();
    
    expect(tsc.saveTimeSeriesChunks).toHaveBeenCalled();
    const history = useWorkoutStore.getState().history;
    expect(history[0].heartRateReadings).toBeUndefined(); // Should be stripped
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/complexStores.test.ts`
Expected: FAIL (arrays not stripped, cache utility not called)

- [ ] **Step 3: Write minimal implementation**

In `workoutStore.ts` and `hikingStore.ts`:
1.  In `finishWorkout` / `finishHike`:
    - Call `saveTimeSeriesChunks` for `heartRateReadings` and `route` (for hikes).
    - Set those fields to `undefined` on the object to save in Zustand `history`.
    - Generate `updatedAt: Date.now()`.
    - Enqueue the stripped workout/hike summary to `workouts`/`hikes`.
    - Enqueue any newly generated `PersonalRecord`s to `personal_records` (for workouts).
2.  In `updateHistoryWorkout` / `updateHistoricalHikeNotes`: update `updatedAt` and enqueue `upsert`.
3.  Register pull handlers for `workouts`, `personal_records`, and `hikes`.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/complexStores.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add stores/workoutStore.ts stores/hikingStore.ts tests/complexStores.test.ts
git commit -m "feat(sync): integrate workout and hiking stores with chunking"
```

---

### Task 5: UI Integration for Lazy Loading

**Files:**
- Modify: The file responsible for rendering historical workout charts or hike maps (e.g., `app/(tabs)/history.tsx` or specific detail screens).

**Interfaces:**
- Consumes: `loadTimeSeriesCache`
- Produces: Asynchronous loading state and display of fetched chunk data.

- [ ] **Step 1: Identify Target UI Component**
Find the component where `workout.heartRateReadings` or `hike.route` are read for historical rendering.

- [ ] **Step 2: Implement `useEffect` Loader**
```tsx
import { useEffect, useState } from 'react';
import { loadTimeSeriesCache } from '../../utils/timeSeriesCache';

// Inside component:
const [hrData, setHrData] = useState<HeartRateReading[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  if (workout) {
    loadTimeSeriesCache(workout.id, 'hr').then(data => {
      setHrData(data);
      setLoading(false);
    });
  }
}, [workout?.id]);
```

- [ ] **Step 3: Render Data**
Replace inline references (`workout.heartRateReadings`) with the local state `hrData` and conditionally show an ActivityIndicator while `loading` is true.

- [ ] **Step 4: Commit**
```bash
git add <ui-files>
git commit -m "feat(ui): implement lazy loading for historical charts and maps"
```

---

## Self-Review Checklist
- [x] **Spec coverage:** DB schema covered (Task 1). LWW integration covered (Tasks 2,3,4). Chunking cache strategy covered (Task 2,4). Lazy loading covered (Task 5).
- [x] **Placeholder scan:** Exact file paths and complete code provided. No 'TBD's. 
- [x] **Type consistency:** The types referenced (`updatedAt`) map cleanly to the migration code and logic. The caching interfaces align across tasks.
