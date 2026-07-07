# Phase 2: Fitness + Hiking Sync Design

## Architecture Overview
This phase introduces the data synchronization logic for all fitness and hiking entities. It follows a local-first architecture where the local Zustand stores remain the primary source of truth, and mutations are enqueued to a background sync outbox.

## 1. Database Schemas & RLS

A new migration file `0002_fitness_hiking.sql` will create the following tables. All tables strictly enforce Row-Level Security (RLS) to ensure users can only access their own data (`auth.uid() = user_id`).

- `weight_logs`
- `templates`
- `exercises` (only custom exercises)
- `workouts` (summary + embedded exercises/sets; no HR arrays)
- `hikes` (summary + stats; no HR/GPS arrays)
- `workout_samples` (batched time-series chunks of <= 500 samples)
- `personal_records`

*(Detailed SQL schema attached in implementation)*

## 2. Store Modifications & LWW Merging

We will use the **Direct Store Integration** pattern:
1.  **Model Updates:** Every synced interface (`WeightLog`, `Template`, `Exercise`, `Workout`, `HikeData`, `PersonalRecord`) receives an `updatedAt: number` timestamp.
2.  **Mutations:** Local action functions (e.g., `addWeightLog`, `finishWorkout`) update `updatedAt` to `Date.now()`, mutate the local Zustand state synchronously, and immediately call `useSyncStore.getState().enqueue(table, action, id, payload)`.
3.  **Pull Handlers:** Each feature store registers a pull handler with `useSyncStore`. When the sync engine pulls remote rows, it passes them to the handler, which merges them into local state using the Last-Write-Wins (LWW) strategy based on `updatedAt`.

## 3. Time-Series Chunking & Caching Strategy

To balance instant app startup with network resilience, time-series arrays (GPS routes, HR readings) are managed through a hybrid cache:

**On Finalize:**
- The bulky `route` and `heartRateReadings` arrays are stripped from the main store models before Zustand persists them.
- The arrays are split into chunks of at most 500 entries.
- Each chunk is enqueued to the `workout_samples` table in the sync outbox.
- The complete raw arrays are saved to separate local AsyncStorage keys (e.g., `@dokodo:samples:hr:<id>`).

**On Lazy Load (Viewing Details):**
- **Cache Hit:** If the AsyncStorage key exists, the app parses and displays the array instantly (offline capable).
- **Cache Miss:** If missing, the app shows a loading state, fetches the `workout_samples` chunks from Supabase, reassembles them, saves them to the AsyncStorage key permanently, and then displays the data.

## 4. Initialization & Sync Loop

- When the app launches and the user is signed in, `syncStore` runs a pull for all tables *except* `workout_samples` (which are lazily loaded to conserve bandwidth).
- Outbox processing happens in the background, flushing queued changes sequentially.
