# Phase 20 — Recovery Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `utils/recovery.ts` — pure functions that turn a night's RR-interval array into an ANS recovery score (HR + RMSSD + breathing rate vs a rolling 28-day baseline), mirroring Polar Nightly Recharge's ANS-charge.

**Architecture:** One focused pure-function module, no I/O, no BLE, no native. Small composable units (`cleanRR`, `timeDomain`, `estimateBreathingRate`, `updateBaseline`, `ansScore`) plus one orchestrator (`computeNightlyRecovery`). The existing inline RMSSD calc in `workoutStore.ts` is extracted here and re-imported so there is one RMSSD implementation.

**Tech Stack:** TypeScript, ts-jest (Node env), `@/` path alias. No new dependencies.

## Global Constraints

- **No new dependencies.** Pure TS/stdlib only. (Spec §1, §9)
- **Pure functions only** — no I/O, no side effects, no store access. RR array in, metrics out. (Spec §7)
- **`@/` alias** maps to repo root in `tsconfig.json` and Jest `moduleNameMapper`. Tests import via relative `../recovery`.
- **Styling/theme, IDs, hydration** — N/A here (no UI, no store, no persisted entity in this phase).
- **Physiology formulas are research-backed — preserve cited math.** RMSSD is the existing Banister-adjacent calc; do not alter its numeric result during extraction. (CLAUDE.md)
- **Cold-start:** < 7 nights of baseline → `category: 'calibrating'`, no scaled score. (Spec §5)
- **Weight ordering** `w_hr > w_rmssd > w_breathing`. (Spec §3.5)

---

### Task 1: Extract shared RMSSD (kill the duplication)

**Files:**
- Create: `utils/recovery.ts`
- Modify: `stores/workoutStore.ts:406-416`
- Test: `utils/__tests__/recovery.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `computeRMSSD(rr: number[]): number` — root-mean-square of successive differences of an RR array (ms). Returns `0` for arrays of length < 2.

- [ ] **Step 1: Write the failing test**

```typescript
// utils/__tests__/recovery.test.ts
import { computeRMSSD } from '../recovery';

describe('computeRMSSD', () => {
  it('returns 0 for arrays shorter than 2', () => {
    expect(computeRMSSD([])).toBe(0);
    expect(computeRMSSD([800])).toBe(0);
  });

  it('matches the hand-computed RMSSD', () => {
    // diffs: 20, -10, 30 -> squares: 400,100,900 -> mean over (n-1)=3 -> 466.66..
    // sqrt(466.66..) = 21.6024...
    expect(computeRMSSD([800, 820, 810, 840])).toBeCloseTo(21.6024, 3);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest utils/__tests__/recovery.test.ts -t computeRMSSD`
Expected: FAIL — cannot find module `../recovery`.

- [ ] **Step 3: Write minimal implementation**

```typescript
// utils/recovery.ts

/**
 * RMSSD (ms): root mean square of successive RR-interval differences.
 * The primary time-domain HRV marker. Returns 0 for arrays shorter than 2.
 * Preserves the exact calculation previously inlined in workoutStore.
 */
export function computeRMSSD(rr: number[]): number {
  if (rr.length < 2) return 0;
  let sumSquaredDiffs = 0;
  for (let i = 1; i < rr.length; i++) {
    const diff = rr[i] - rr[i - 1];
    sumSquaredDiffs += diff * diff;
  }
  return Math.sqrt(sumSquaredDiffs / (rr.length - 1));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest utils/__tests__/recovery.test.ts -t computeRMSSD`
Expected: PASS (2 assertions).

- [ ] **Step 5: Refactor workoutStore to use the shared function**

In `stores/workoutStore.ts`, add to the imports at the top of the file:

```typescript
import { computeRMSSD } from '@/utils/recovery';
```

Replace lines 406-416 (the inline RMSSD block):

```typescript
        // Calculate HRV (RMSSD) from all RR intervals collected
        let hrvRMSSD = 0;
        const allRR = readings.flatMap((r) => r.rrIntervals || []);
        if (allRR.length > 1) {
          let sumSquaredDiffs = 0;
          for (let i = 1; i < allRR.length; i++) {
            const diff = allRR[i] - allRR[i - 1];
            sumSquaredDiffs += diff * diff;
          }
          hrvRMSSD = Math.sqrt(sumSquaredDiffs / (allRR.length - 1));
        }
```

with:

```typescript
        // Calculate HRV (RMSSD) from all RR intervals collected
        const allRR = readings.flatMap((r) => r.rrIntervals || []);
        const hrvRMSSD = computeRMSSD(allRR);
```

- [ ] **Step 6: Verify workout RMSSD is unchanged (regression) and typecheck**

Run: `npx jest stores/__tests__/workoutStore.test.ts && npm run typecheck`
Expected: workoutStore tests PASS unchanged, typecheck clean. (If no RMSSD-specific workout test exists, the existing finalize test must still pass — the value is byte-identical because the extracted function is the same arithmetic.)

- [ ] **Step 7: Commit**

```bash
git add utils/recovery.ts utils/__tests__/recovery.test.ts stores/workoutStore.ts
git commit -m "refactor(recovery): extract shared computeRMSSD from workoutStore"
```

---

### Task 2: `cleanRR` — artifact removal

**Files:**
- Modify: `utils/recovery.ts`
- Test: `utils/__tests__/recovery.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `cleanRR(rr: number[], opts?: CleanRROptions): number[]` where
  `interface CleanRROptions { minMs?: number; maxMs?: number; neighborPct?: number }`.
  Drops beats outside `[minMs, maxMs]` (defaults 300/2000), then drops beats
  differing more than `neighborPct` (default 0.2) from the mean of their two
  surviving neighbors. First/last beat compared against their single neighbor.

- [ ] **Step 1: Write the failing test**

```typescript
import { cleanRR } from '../recovery';

describe('cleanRR', () => {
  it('drops non-physiological beats', () => {
    expect(cleanRR([800, 100, 810, 5000, 820])).toEqual([800, 810, 820]);
  });

  it('drops a spike differing >20% from neighbors', () => {
    // 1500 is >20% off its ~800 neighbours -> removed
    expect(cleanRR([800, 810, 1500, 805, 815])).toEqual([800, 810, 805, 815]);
  });

  it('keeps a clean series intact', () => {
    expect(cleanRR([800, 812, 805, 820, 808])).toEqual([800, 812, 805, 820, 808]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest utils/__tests__/recovery.test.ts -t cleanRR`
Expected: FAIL — `cleanRR` is not exported.

- [ ] **Step 3: Write minimal implementation**

Append to `utils/recovery.ts`:

```typescript
export interface CleanRROptions {
  minMs?: number;
  maxMs?: number;
  neighborPct?: number;
}

/**
 * Remove ectopic beats / artifacts before any HRV metric is computed —
 * artifacts inflate RMSSD badly. Two gates:
 *  1. physiological range [minMs, maxMs]
 *  2. neighbor gate: drop a beat differing more than neighborPct from the
 *     mean of its surviving neighbors.
 * // ponytail: threshold filter, not Kubios-grade. Ceiling: swap to a
 * //           Malik/Kubios correction if the measured artifact rate is high.
 */
export function cleanRR(rr: number[], opts: CleanRROptions = {}): number[] {
  const minMs = opts.minMs ?? 300;
  const maxMs = opts.maxMs ?? 2000;
  const neighborPct = opts.neighborPct ?? 0.2;

  const inRange = rr.filter((v) => v >= minMs && v <= maxMs);
  if (inRange.length < 3) return inRange;

  return inRange.filter((v, i) => {
    const prev = inRange[i - 1];
    const next = inRange[i + 1];
    const neighbors = [prev, next].filter((n) => n !== undefined) as number[];
    const ref = neighbors.reduce((a, b) => a + b, 0) / neighbors.length;
    return Math.abs(v - ref) / ref <= neighborPct;
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest utils/__tests__/recovery.test.ts -t cleanRR`
Expected: PASS (3 assertions).

- [ ] **Step 5: Commit**

```bash
git add utils/recovery.ts utils/__tests__/recovery.test.ts
git commit -m "feat(recovery): add cleanRR artifact removal"
```

---

### Task 3: `timeDomain` — time-domain HRV metrics

**Files:**
- Modify: `utils/recovery.ts`
- Test: `utils/__tests__/recovery.test.ts`

**Interfaces:**
- Consumes: `computeRMSSD` (Task 1).
- Produces: `timeDomain(rr: number[]): TimeDomainMetrics` where
  `interface TimeDomainMetrics { meanHR: number; meanRR: number; rmssd: number; sdnn: number; pnn50: number }`.
  `meanHR` bpm = 60000/meanRR; `sdnn` = population stddev of RR (ms);
  `pnn50` = percentage (0..100) of successive |diff| > 50 ms. Zero-safe:
  empty input → all zeros.

- [ ] **Step 1: Write the failing test**

```typescript
import { timeDomain } from '../recovery';

describe('timeDomain', () => {
  it('computes mean HR, mean RR, SDNN and pNN50', () => {
    const rr = [800, 900, 850, 820];
    const m = timeDomain(rr);
    expect(m.meanRR).toBeCloseTo(842.5, 1);
    expect(m.meanHR).toBeCloseTo(60000 / 842.5, 1);
    // successive diffs: 100, -50, -30 -> |diff|>50 : first only -> 1/3 = 33.33%
    expect(m.pnn50).toBeCloseTo(33.333, 2);
    // population stddev of [800,900,850,820] = 37.0810...
    expect(m.sdnn).toBeCloseTo(37.081, 2);
  });

  it('returns zeros for empty input', () => {
    expect(timeDomain([])).toEqual({ meanHR: 0, meanRR: 0, rmssd: 0, sdnn: 0, pnn50: 0 });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest utils/__tests__/recovery.test.ts -t timeDomain`
Expected: FAIL — `timeDomain` not exported.

- [ ] **Step 3: Write minimal implementation**

Append to `utils/recovery.ts`:

```typescript
export interface TimeDomainMetrics {
  meanHR: number;
  meanRR: number;
  rmssd: number;
  sdnn: number;
  pnn50: number;
}

/** Standard time-domain HRV metrics over a cleaned RR array (ms). */
export function timeDomain(rr: number[]): TimeDomainMetrics {
  if (rr.length === 0) {
    return { meanHR: 0, meanRR: 0, rmssd: 0, sdnn: 0, pnn50: 0 };
  }
  const meanRR = rr.reduce((a, b) => a + b, 0) / rr.length;
  const meanHR = meanRR > 0 ? 60000 / meanRR : 0;
  const variance = rr.reduce((a, b) => a + (b - meanRR) ** 2, 0) / rr.length;
  const sdnn = Math.sqrt(variance);

  let over50 = 0;
  const diffs = rr.length - 1;
  for (let i = 1; i < rr.length; i++) {
    if (Math.abs(rr[i] - rr[i - 1]) > 50) over50++;
  }
  const pnn50 = diffs > 0 ? (over50 / diffs) * 100 : 0;

  return { meanHR, meanRR, rmssd: computeRMSSD(rr), sdnn, pnn50 };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest utils/__tests__/recovery.test.ts -t timeDomain`
Expected: PASS (2 assertions).

- [ ] **Step 5: Commit**

```bash
git add utils/recovery.ts utils/__tests__/recovery.test.ts
git commit -m "feat(recovery): add timeDomain HRV metrics"
```

---

### Task 4: `estimateBreathingRate` — RSA-derived respiration

**Files:**
- Modify: `utils/recovery.ts`
- Test: `utils/__tests__/recovery.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `estimateBreathingRate(rr: number[]): number` — breaths per minute,
  from respiratory sinus arrhythmia (RR oscillates with the breath cycle).
  Returns 0 for arrays shorter than 4.

- [ ] **Step 1: Write the failing test**

```typescript
import { estimateBreathingRate } from '../recovery';

describe('estimateBreathingRate', () => {
  it('recovers a known respiratory rate from a synthetic RSA series', () => {
    // 60 beats of ~1000ms (~60s total) modulated by 10 full sine cycles
    // -> ~10 breaths/min.
    const rr: number[] = [];
    const cycles = 10;
    const beats = 60;
    for (let i = 0; i < beats; i++) {
      const phase = (i / beats) * cycles * 2 * Math.PI;
      rr.push(1000 + 100 * Math.sin(phase));
    }
    expect(estimateBreathingRate(rr)).toBeCloseTo(10, 0); // within ~1 bpm
  });

  it('returns 0 for tiny inputs', () => {
    expect(estimateBreathingRate([800, 810])).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest utils/__tests__/recovery.test.ts -t estimateBreathingRate`
Expected: FAIL — not exported.

- [ ] **Step 3: Write minimal implementation**

Append to `utils/recovery.ts`:

```typescript
/**
 * Estimate breathing rate (breaths/min) from RR-interval oscillation
 * (respiratory sinus arrhythmia). Detrend by the mean, count zero crossings
 * of the oscillation; a full breath cycle = 2 crossings. Rate = cycles per
 * minute of elapsed time (sum of RR).
 * // ponytail: naive detrend + zero-crossing count. Ceiling: FFT of the
 * //           respiratory band (0.1-0.4 Hz) if this proves too noisy on
 * //           real nights.
 */
export function estimateBreathingRate(rr: number[]): number {
  if (rr.length < 4) return 0;
  const mean = rr.reduce((a, b) => a + b, 0) / rr.length;
  const centered = rr.map((v) => v - mean);

  let crossings = 0;
  for (let i = 1; i < centered.length; i++) {
    const a = centered[i - 1];
    const b = centered[i];
    if ((a <= 0 && b > 0) || (a >= 0 && b < 0)) crossings++;
  }
  const cycles = crossings / 2;
  const durationMin = rr.reduce((a, b) => a + b, 0) / 60000;
  if (durationMin <= 0) return 0;
  return cycles / durationMin;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest utils/__tests__/recovery.test.ts -t estimateBreathingRate`
Expected: PASS (2 assertions).

- [ ] **Step 5: Commit**

```bash
git add utils/recovery.ts utils/__tests__/recovery.test.ts
git commit -m "feat(recovery): add RSA breathing-rate estimator"
```

---

### Task 5: `updateBaseline` — rolling 28-day EMA

**Files:**
- Modify: `utils/recovery.ts`
- Test: `utils/__tests__/recovery.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  `interface RecoveryBaseline { meanHR: number; rmssd: number; breathingRate: number; nights: number }`
  and `interface NightlyInput { meanHR: number; rmssd: number; breathingRate: number }`
  and `updateBaseline(baseline: RecoveryBaseline | null, nightly: NightlyInput): RecoveryBaseline`.
  First call (`baseline === null`) seeds the baseline to the nightly values with
  `nights = 1`. Subsequent calls apply EMA `α = 2/(28+1)` per metric and
  increment `nights`.

- [ ] **Step 1: Write the failing test**

```typescript
import { updateBaseline } from '../recovery';

describe('updateBaseline', () => {
  it('seeds from the first night', () => {
    const b = updateBaseline(null, { meanHR: 60, rmssd: 40, breathingRate: 14 });
    expect(b).toEqual({ meanHR: 60, rmssd: 40, breathingRate: 14, nights: 1 });
  });

  it('EMA converges toward a constant input', () => {
    let b = updateBaseline(null, { meanHR: 50, rmssd: 40, breathingRate: 14 });
    for (let i = 0; i < 100; i++) {
      b = updateBaseline(b, { meanHR: 60, rmssd: 40, breathingRate: 14 });
    }
    expect(b.meanHR).toBeCloseTo(60, 1);
    expect(b.nights).toBe(101);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest utils/__tests__/recovery.test.ts -t updateBaseline`
Expected: FAIL — not exported.

- [ ] **Step 3: Write minimal implementation**

Append to `utils/recovery.ts`:

```typescript
export interface RecoveryBaseline {
  meanHR: number;
  rmssd: number;
  breathingRate: number;
  nights: number;
}

export interface NightlyInput {
  meanHR: number;
  rmssd: number;
  breathingRate: number;
}

const BASELINE_ALPHA = 2 / (28 + 1);

/** Fold one night into the rolling 28-day EMA baseline. */
export function updateBaseline(
  baseline: RecoveryBaseline | null,
  nightly: NightlyInput,
): RecoveryBaseline {
  if (!baseline) {
    return { ...nightly, nights: 1 };
  }
  const ema = (prev: number, next: number) => prev + BASELINE_ALPHA * (next - prev);
  return {
    meanHR: ema(baseline.meanHR, nightly.meanHR),
    rmssd: ema(baseline.rmssd, nightly.rmssd),
    breathingRate: ema(baseline.breathingRate, nightly.breathingRate),
    nights: baseline.nights + 1,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest utils/__tests__/recovery.test.ts -t updateBaseline`
Expected: PASS (2 assertions).

- [ ] **Step 5: Commit**

```bash
git add utils/recovery.ts utils/__tests__/recovery.test.ts
git commit -m "feat(recovery): add 28-day EMA baseline"
```

---

### Task 6: `ansScore` — composite recovery score + cold-start

**Files:**
- Modify: `utils/recovery.ts`
- Test: `utils/__tests__/recovery.test.ts`

**Interfaces:**
- Consumes: `RecoveryBaseline`, `NightlyInput` (Task 5).
- Produces:
  `type RecoveryCategory = 'calibrating' | 'very poor' | 'poor' | 'compromised' | 'ok' | 'good' | 'very good'`,
  `interface AnsWeights { hr: number; rmssd: number; breathing: number }`,
  `const DEFAULT_ANS_WEIGHTS: AnsWeights`,
  `interface AnsScoreResult { raw: number; scaled: number; category: RecoveryCategory }`,
  `ansScore(nightly: NightlyInput, baseline: RecoveryBaseline, weights?: AnsWeights): AnsScoreResult`.
  Below `COLD_START_NIGHTS` (7) baseline nights → `{ raw: 0, scaled: 0, category: 'calibrating' }`.
  Otherwise relative deviations vs baseline, weighted (HR & breathing negative,
  RMSSD positive), scaled to −10..+10, mapped to a category.

- [ ] **Step 1: Write the failing test**

```typescript
import { ansScore, updateBaseline, DEFAULT_ANS_WEIGHTS } from '../recovery';
import type { RecoveryBaseline } from '../recovery';

function warmBaseline(): RecoveryBaseline {
  // 10 identical nights -> nights=10 (past cold-start), stable baseline
  let b = updateBaseline(null, { meanHR: 60, rmssd: 40, breathingRate: 14 });
  for (let i = 0; i < 9; i++) b = updateBaseline(b, { meanHR: 60, rmssd: 40, breathingRate: 14 });
  return b;
}

describe('ansScore', () => {
  it('returns calibrating before 7 nights', () => {
    const b = updateBaseline(null, { meanHR: 60, rmssd: 40, breathingRate: 14 }); // nights=1
    const r = ansScore({ meanHR: 55, rmssd: 55, breathingRate: 12 }, b);
    expect(r.category).toBe('calibrating');
    expect(r.scaled).toBe(0);
  });

  it('is monotonic in RMSSD: higher RMSSD -> higher score', () => {
    const b = warmBaseline();
    const low = ansScore({ meanHR: 60, rmssd: 30, breathingRate: 14 }, b);
    const high = ansScore({ meanHR: 60, rmssd: 55, breathingRate: 14 }, b);
    expect(high.scaled).toBeGreaterThan(low.scaled);
  });

  it('scores a well-recovered night positive (low HR, high RMSSD, low breathing)', () => {
    const b = warmBaseline();
    const r = ansScore({ meanHR: 52, rmssd: 55, breathingRate: 12 }, b, DEFAULT_ANS_WEIGHTS);
    expect(r.scaled).toBeGreaterThan(0);
    expect(['good', 'very good', 'ok']).toContain(r.category);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest utils/__tests__/recovery.test.ts -t ansScore`
Expected: FAIL — not exported.

- [ ] **Step 3: Write minimal implementation**

Append to `utils/recovery.ts`:

```typescript
export type RecoveryCategory =
  | 'calibrating'
  | 'very poor'
  | 'poor'
  | 'compromised'
  | 'ok'
  | 'good'
  | 'very good';

export interface AnsWeights {
  hr: number;
  rmssd: number;
  breathing: number;
}

// Polar's stated priority: HR heaviest, breathing lightest.
export const DEFAULT_ANS_WEIGHTS: AnsWeights = { hr: 0.5, rmssd: 0.35, breathing: 0.15 };

export interface AnsScoreResult {
  raw: number;
  scaled: number;
  category: RecoveryCategory;
}

const COLD_START_NIGHTS = 7;
// Fractional deviations are small (~0.1); scale so a 10% swing ≈ 5 points.
const ANS_SCALE = 50;

function categorize(scaled: number): RecoveryCategory {
  if (scaled >= 5) return 'very good';
  if (scaled >= 2) return 'good';
  if (scaled >= -1) return 'ok';
  if (scaled >= -4) return 'compromised';
  if (scaled >= -7) return 'poor';
  return 'very poor';
}

/**
 * Composite ANS recovery score in [-10, +10], mirroring Nightly Recharge's
 * ANS-charge: lower HR & breathing and higher RMSSD than personal baseline
 * indicate better recovery. Weights are calibration knobs.
 */
export function ansScore(
  nightly: NightlyInput,
  baseline: RecoveryBaseline,
  weights: AnsWeights = DEFAULT_ANS_WEIGHTS,
): AnsScoreResult {
  if (baseline.nights < COLD_START_NIGHTS) {
    return { raw: 0, scaled: 0, category: 'calibrating' };
  }
  const rel = (n: number, base: number) => (base > 0 ? (n - base) / base : 0);
  const hrNorm = rel(nightly.meanHR, baseline.meanHR);
  const rmssdNorm = rel(nightly.rmssd, baseline.rmssd);
  const brNorm = rel(nightly.breathingRate, baseline.breathingRate);

  const raw =
    weights.hr * -hrNorm + weights.rmssd * rmssdNorm + weights.breathing * -brNorm;
  const scaled = Math.max(-10, Math.min(10, raw * ANS_SCALE));
  return { raw, scaled, category: categorize(scaled) };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest utils/__tests__/recovery.test.ts -t ansScore`
Expected: PASS (3 assertions).

- [ ] **Step 5: Commit**

```bash
git add utils/recovery.ts utils/__tests__/recovery.test.ts
git commit -m "feat(recovery): add ANS composite score with cold-start guard"
```

---

### Task 7: `computeNightlyRecovery` — orchestrator

**Files:**
- Modify: `utils/recovery.ts`
- Test: `utils/__tests__/recovery.test.ts`

**Interfaces:**
- Consumes: `cleanRR`, `timeDomain`, `estimateBreathingRate`, `ansScore`,
  `RecoveryBaseline`, `AnsWeights`.
- Produces:
  `interface NightlyRecovery { meanHR: number; rmssd: number; sdnn: number; pnn50: number; breathingRate: number; ansRaw: number; ansScaled: number; category: RecoveryCategory }`
  and `computeNightlyRecovery(rr: number[], baseline: RecoveryBaseline | null, weights?: AnsWeights): NightlyRecovery`.
  Cleans RR, computes time-domain + breathing, then scores against baseline
  (null baseline → treated as 0 nights → `calibrating`).

- [ ] **Step 1: Write the failing test**

```typescript
import { computeNightlyRecovery } from '../recovery';

describe('computeNightlyRecovery', () => {
  it('produces a full metrics object and is calibrating with no baseline', () => {
    const rr = Array.from({ length: 300 }, (_, i) => 900 + 40 * Math.sin(i / 3));
    const out = computeNightlyRecovery(rr, null);
    expect(out.rmssd).toBeGreaterThan(0);
    expect(out.breathingRate).toBeGreaterThan(0);
    expect(out.category).toBe('calibrating');
    expect(out).toHaveProperty('sdnn');
    expect(out).toHaveProperty('pnn50');
    expect(out).toHaveProperty('ansScaled');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest utils/__tests__/recovery.test.ts -t computeNightlyRecovery`
Expected: FAIL — not exported.

- [ ] **Step 3: Write minimal implementation**

Append to `utils/recovery.ts`:

```typescript
export interface NightlyRecovery {
  meanHR: number;
  rmssd: number;
  sdnn: number;
  pnn50: number;
  breathingRate: number;
  ansRaw: number;
  ansScaled: number;
  category: RecoveryCategory;
}

const EMPTY_BASELINE: RecoveryBaseline = { meanHR: 0, rmssd: 0, breathingRate: 0, nights: 0 };

/**
 * End-to-end: RR array (the recovery window, chosen upstream in Phase 21) ->
 * cleaned metrics + ANS score against the rolling baseline. A null baseline is
 * treated as 0 nights, so the score is 'calibrating'.
 */
export function computeNightlyRecovery(
  rr: number[],
  baseline: RecoveryBaseline | null,
  weights: AnsWeights = DEFAULT_ANS_WEIGHTS,
): NightlyRecovery {
  const clean = cleanRR(rr);
  const td = timeDomain(clean);
  const breathingRate = estimateBreathingRate(clean);
  const score = ansScore(
    { meanHR: td.meanHR, rmssd: td.rmssd, breathingRate },
    baseline ?? EMPTY_BASELINE,
    weights,
  );
  return {
    meanHR: td.meanHR,
    rmssd: td.rmssd,
    sdnn: td.sdnn,
    pnn50: td.pnn50,
    breathingRate,
    ansRaw: score.raw,
    ansScaled: score.scaled,
    category: score.category,
  };
}
```

- [ ] **Step 4: Run test + full suite + typecheck + lint**

Run: `npx jest utils/__tests__/recovery.test.ts && npm run typecheck && npm run lint`
Expected: all recovery tests PASS, typecheck clean, lint clean.

- [ ] **Step 5: Commit**

```bash
git add utils/recovery.ts utils/__tests__/recovery.test.ts
git commit -m "feat(recovery): add computeNightlyRecovery orchestrator"
```

---

## Self-Review

**Spec coverage:**
- §2 reuse/extract RMSSD → Task 1 ✅
- §3.1 cleanRR → Task 2 ✅
- §3.2 timeDomain → Task 3 ✅
- §3.3 estimateBreathingRate → Task 4 ✅
- §3.4 updateBaseline EMA → Task 5 ✅
- §3.5 ansScore + weight ordering → Task 6 ✅
- §5 cold-start guard → Task 6 ✅
- §6 output object → Task 7 ✅
- §8 all five test cases → Tasks 1,3,4,5,6 ✅
- §4 measurement window: explicitly out of P20 scope (Phase 21 picks the window). No task — correct.
- §7 no I/O / no sync: honored — module is pure, no store or persistence added here.

**Placeholder scan:** none — every step has runnable code/commands.

**Type consistency:** `NightlyInput`, `RecoveryBaseline`, `AnsWeights`, `RecoveryCategory`, `NightlyRecovery` defined once and reused; `computeRMSSD`/`cleanRR`/`timeDomain`/`estimateBreathingRate`/`updateBaseline`/`ansScore`/`computeNightlyRecovery` names consistent across consumer references.

**Note:** persisting the baseline and calling this engine live are deliberately deferred to Phase 21 (`sleepStore` owns the baseline; Phase 20 stays pure).
