# Task 1 Report: Extract shared RMSSD (kill the duplication)

## Files Changed
- **Created**: `utils/recovery.ts` — new RMSSD extraction module
- **Created**: `utils/__tests__/recovery.test.ts` — unit tests for computeRMSSD
- **Modified**: `stores/workoutStore.ts` — refactored to use shared computeRMSSD function

## Steps Completed

### Step 1: Write the failing test
✓ Created `utils/__tests__/recovery.test.ts` with two test cases:
  - Edge case: arrays shorter than 2 elements return 0
  - Arithmetic: [800, 820, 810, 840] yields ~21.6024

### Step 2: Verify test fails
```bash
npx jest utils/__tests__/recovery.test.ts -t computeRMSSD
```
**Output:** FAIL — "Cannot find module '../recovery'"
✓ As expected, test failed before implementation

### Step 3: Write minimal implementation
✓ Created `utils/recovery.ts` with `computeRMSSD(rr: number[]): number` — calculates root-mean-square of successive RR-interval differences. Returns 0 for arrays < 2 elements.

### Step 4: Verify test passes
```bash
npx jest utils/__tests__/recovery.test.ts -t computeRMSSD
```
**Output:**
```
Test Suites: 1 passed, 1 total
Tests:       2 passed, 2 total
Snapshots:   0 total
Time:        0.637 s, estimated 1 s
```
✓ Both tests pass

### Step 5: Refactor workoutStore
✓ Added import: `import { computeRMSSD } from '@/utils/recovery';`
✓ Replaced lines 406–416 (11-line inline RMSSD calculation) with 2-line call:
```typescript
const allRR = readings.flatMap((r) => r.rrIntervals || []);
const hrvRMSSD = computeRMSSD(allRR);
```

### Step 6: Verify regression + typecheck
```bash
npx jest stores/__tests__/workoutStore.test.ts
```
**Output:**
```
Test Suites: 1 passed, 1 total
Tests:       12 passed, 12 total
Snapshots:   0 total
Time:        0.779 s
```
✓ All existing workout tests pass (no regression)

```bash
npm run typecheck
```
**Output:** Clean, no errors
✓ TypeScript type checking passes

### Step 7: Commit
```bash
git add utils/recovery.ts utils/__tests__/recovery.test.ts stores/workoutStore.ts
git commit -m "refactor(recovery): extract shared computeRMSSD from workoutStore"
```
**Commit hash:** `45948e1`
✓ Commit created successfully

## Summary
- **Test Coverage**: 2 unit tests for computeRMSSD, all passing
- **Regression**: 12 existing workout tests still pass (RMSSD calculation is byte-identical)
- **TypeCheck**: Clean
- **Diff Size**: 30 insertions, 9 deletions across 3 files (net 21 lines added)
- **Code Quality**: Extracted function is well-documented with formula context

## Concerns
None. The refactoring is complete, verified, and committed.
