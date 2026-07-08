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
