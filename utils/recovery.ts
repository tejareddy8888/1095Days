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
