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

  let inRange = rr.filter((v) => v >= minMs && v <= maxMs);
  if (inRange.length < 3) return inRange;

  // Iteratively remove worst outlier until all remaining beats pass threshold.
  while (inRange.length >= 3) {
    let maxDiff = 0;
    let maxIdx = -1;

    for (let i = 0; i < inRange.length; i++) {
      const prev = inRange[i - 1];
      const next = inRange[i + 1];
      const neighbors = [prev, next].filter((n) => n !== undefined) as number[];
      const ref = neighbors.reduce((a, b) => a + b, 0) / neighbors.length;
      const diff = Math.abs(inRange[i] - ref) / ref;

      if (diff > maxDiff) {
        maxDiff = diff;
        maxIdx = i;
      }
    }

    if (maxDiff <= neighborPct) break;
    inRange = inRange.filter((_, i) => i !== maxIdx);
  }

  return inRange;
}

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
  let lastSign = 0; // sign of the last non-zero centered sample
  for (let i = 0; i < centered.length; i++) {
    const s = centered[i] > 0 ? 1 : centered[i] < 0 ? -1 : 0;
    if (s !== 0) {
      if (lastSign !== 0 && s !== lastSign) crossings++;
      lastSign = s;
    }
  }
  const cycles = crossings / 2;
  const durationMin = rr.reduce((a, b) => a + b, 0) / 60000;
  if (durationMin <= 0) return 0;
  return cycles / durationMin;
}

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

export type RecoveryCategory =
  | 'calibrating'
  | 'very poor'
  | 'poor'
  | 'compromised'
  | 'ok'
  | 'good'
  | 'very good'
  | 'insufficient';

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

  // Guard degenerate nights (no beats / all artifacts): a zero HR would
  // otherwise read as far-below-baseline = great recovery and score high.
  if (clean.length < 4 || td.meanHR === 0) {
    return {
      meanHR: td.meanHR,
      rmssd: td.rmssd,
      sdnn: td.sdnn,
      pnn50: td.pnn50,
      breathingRate,
      ansRaw: 0,
      ansScaled: 0,
      category: 'insufficient',
    };
  }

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
