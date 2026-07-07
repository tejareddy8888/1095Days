# Task 2 Report: Time-Series Cache Utility

## What I Implemented
- Created `utils/timeSeriesCache.ts` with `saveTimeSeriesChunks` and `loadTimeSeriesCache`.
- Replaced `import { supabase } from '../utils/supabase'` with `import { getSupabase } from './sync'` since `utils/supabase.ts` was not found but a factory was provided by `getSupabase()`.
- Added mock initialization logic to tests so the repeated `.getState()` calls return the same initialized enqueue mock.
- Saved data immediately to AsyncStorage using `@dokodo:samples:{kind}:{parentId}`.
- Chunked arrays of sample data and enqueued each chunk via `useSyncStore.getState().enqueue`.
- Fetched locally first from AsyncStorage before falling back to Supabase.

## What I Tested and Test Results
- Tested that calling `saveTimeSeriesChunks` chunks data successfully.
- For 1200 items in a chunk size of 500, it enqueues 3 chunks (2 of 500, 1 of 200).
- Used Jest runner (`npm run test -- tests/timeSeriesCache.test.ts`).

## TDD Evidence
**RED:**
```
FAIL tests/timeSeriesCache.test.ts
  timeSeriesCache
    ✕ should chunk and enqueue data correctly (3 ms)

  ● timeSeriesCache › should chunk and enqueue data correctly
    expect(jest.fn()).toHaveBeenCalledTimes(expected)
    Expected number of calls: 3
    Received number of calls: 0
```

**GREEN:**
```
PASS tests/timeSeriesCache.test.ts
  timeSeriesCache
    ✓ should chunk and enqueue data correctly (2 ms)

Test Suites: 1 passed, 1 total
```

## Files Changed
- `utils/timeSeriesCache.ts` (created)
- `tests/timeSeriesCache.test.ts` (created)

## Self-Review Findings
- The chunk generation properly calculates `Math.floor(i / chunkSize)` to generate the right chunk index.
- Local AsyncStorage acts as the primary cache location allowing immediate reads for time-series data without hitting Supabase unless needed.
- Using `useSyncStore.getState().enqueue` allows the background sync worker to sync the chunks properly.
- Reusing `getSupabase()` is the correct approach to check if we are in local-only mode (returning null) or cloud mode. 
- When in local-only mode, if `getSupabase()` returns null, we gracefully return `[]` avoiding crashes.

## Issues or Concerns
- The initial task brief suggested `import { supabase } from '../utils/supabase'`, but I adapted it to use `import { getSupabase } from './sync'` based on existing codebase conventions.

## Reviewer Fixes (2026-07-07)
### Issues Addressed
1. **Synchronous Enqueues:** Moved the `await AsyncStorage.setItem` call until *after* the chunk loop so that chunk generation and outbox enqueues happen synchronously, preventing any event loop yields prior to enqueuing.
2. **Explicit Types for Data:** Defined `TimeSeriesData` union type referencing `HeartRateReading | GpsCoordinate` from `../types`.
3. **Promise Types:** Updated `saveTimeSeriesChunks` and `loadTimeSeriesCache` generic `<T extends TimeSeriesData>` signatures so parameters and return types accurately reflect `Promise<T[]>` instead of `Promise<any[]>`.

### Test Summary
Ran tests covering the amended code successfully using `npm test`.
- **Test Suites:** 10 passed, 10 total
- **Tests:** 73 passed, 73 total
- **Snapshots:** 0 total
- All `timeSeriesCache` functions properly handled chunks synchronously and matched explicit TS types safely.
