# Phase 20 — Recovery Engine (Tier A math)

**Status:** Design approved 2026-07-08. Implementation deferred until Phases 11–13 land.
**Type:** Pure computation. No BLE, no native, no side effects.
**Depends on:** nothing native — **builds in parallel with Phase 19**. **Blocks:** 22 (readiness UI), 24 (sync).

## 1. Purpose

RR intervals in → nightly ANS recovery score out. Everything lives in `utils/recovery.ts` as pure functions. Mirrors Polar Nightly Recharge's **ANS-charge** component (heart rate + RMSSD + breathing rate vs a rolling 28-day baseline) — the scientifically defensible payload of an ECG chest strap. Full HRV-based sleep *staging* is deliberately excluded here (that is Phase 23, best-effort, clearly labelled experimental).

## 2. Reuse before writing (ponytail rung 2)

RMSSD already exists inline in `workoutStore.ts` (~L406–415):
```
sumSquaredDiffs of successive RR diffs → sqrt(sum / (n-1))
```
**Extract it into `utils/recovery.ts` and have `workoutStore` import it.** Removes the duplication. Post-extraction test must confirm the workout-finish RMSSD value is unchanged.

## 3. Pipeline — small pure units, each independently testable

```
cleanRR(rr)              → rr[]          artifact/ectopic removal
timeDomain(rr)           → { meanHR, meanRR, rmssd, sdnn, pnn50 }
estimateBreathingRate(rr)→ number        breaths/min via RSA
updateBaseline(base, n)  → baseline      28-day EMA per metric
ansScore(n, base, w)     → { raw, scaled, category }
```

### 3.1 `cleanRR(rr)`
Artifacts destroy RMSSD, so clean first.
- Physiological gate: drop RR < 300 ms or > 2000 ms.
- Neighbor gate: drop any beat differing > 20% from the median of its neighbors.
- `// ponytail: threshold filter, not Kubios-grade. Ceiling: swap to Malik/Kubios correction if artifact rate high.`
- **Calibration knobs:** the two thresholds.

### 3.2 `timeDomain(rr)`
Standard time-domain HRV:
- `meanRR` = mean(rr); `meanHR` = 60000 / meanRR
- `rmssd` = sqrt(mean of squared successive differences) — the extracted shared function
- `sdnn` = stddev(rr)
- `pnn50` = % of successive |diff| > 50 ms

### 3.3 `estimateBreathingRate(rr)`
Respiration from respiratory sinus arrhythmia (RR oscillates with breath).
- `// ponytail: naive detrend + zero-crossing/peak count of the RR oscillation → breaths/min. Ceiling: FFT respiratory-band (0.1–0.4 Hz) if accuracy matters.`
- The fuzzy unit — leave the knob, expect tuning against real nights.

### 3.4 `updateBaseline(baseline, nightly)`
Rolling 28-day **EMA** per metric (HR, RMSSD, breathing), α = 2/(28+1) = 2/29. Persisted (owner: `sleepStore`, Phase 21). Pure here — takes prior baseline + nightly, returns new baseline.

### 3.5 `ansScore(nightly, baseline, weights)`
```
HR_norm, RMSSD_norm, BR_norm = normalized deviation of nightly vs baseline
raw    = w1·(−HR_norm) + w2·(RMSSD_norm) + w3·(−BR_norm)     with w1 > w2 > w3
scaled = clamp(raw → −10..+10)
category ∈ { very poor, poor, compromised, ok, good, very good }
```
Weight ordering follows Polar's stated priority: HR heaviest, breathing lightest. **Weights = calibration knobs.**

## 4. Measurement window

First ~4 h after sleep onset (Nightly Recharge rationale — early sleep carries the autonomic recovery signal); full night if total sleep < 4 h. **P20 only consumes the window's RR array** — detecting sleep onset and choosing the window is Phase 21's responsibility, not P20's.

## 5. Cold-start guard

Baselines need warm-up. With < 7 nights of baseline data, `ansScore` returns `category: "calibrating"` and no scaled number, rather than a misleading readiness verdict.

## 6. Output

Plain nightly-metrics object — persisted and rendered downstream:
```
{ meanHR, rmssd, sdnn, pnn50, breathingRate, ansRaw, ansScaled, category }
```

## 7. Explicitly NOT in scope

- RR source / overnight capture — Phase 21.
- Sleep staging (wake/NREM/REM) — Phase 23.
- Readiness UI — Phase 22.
- Supabase sync — Phase 24.

Boundary is exact: **RR array in, metrics out.** No I/O.

## 8. Testing — one runnable check per non-trivial unit

`utils/__tests__/recovery.test.ts`:
- `timeDomain`: hand-computed RMSSD / SDNN / pNN50 on a small known RR array.
- `estimateBreathingRate`: synthetic RSA-modulated RR series with a known breathing rate → result within tolerance.
- `updateBaseline`: EMA convergence toward a constant input.
- `ansScore`: monotonicity — higher RMSSD → higher score; < 7 nights → "calibrating".
- Regression: workout-finish RMSSD unchanged after extraction.

## 9. Effort & sequencing

- Pure math, no native dependency — implementable immediately, in parallel with the Phase 19 spike.
- Real shippable value even if the native bridge slips.
- Implementation starts after roadmap Phases 11–13 land (user directive 2026-07-08).
