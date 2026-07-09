/**
 * Phase 23 — coarse sleep staging (wake / NREM / REM) from a night's RR series.
 *
 * // ponytail: this is an estimation-grade heuristic over 5-min HR/HRV windows,
 * //           not PSG (polysomnography) or even actigraphy-grade. It cannot see
 * //           movement, so a still-but-awake person reads as NREM. Upgrade path:
 * //           accelerometer-based wake detection (Phase 19 native module) to
 * //           correct wake windows, then real ML staging (Phase 24).
 */
import { timeDomain } from './recovery';
import type { SleepStage, SleepStageType } from '@/types';

const WINDOW_MS = 5 * 60 * 1000; // 5-min staging window
const WAKE_HR_DEVIATION = 0.08; // >8% above the night's own median HR reads as wake
const REM_ELIGIBLE_FRACTION = 0.5; // REM only considered in the back half of the night

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function classifyWindow(
  meanHR: number,
  rmssd: number,
  nightMedianHR: number,
  nightMedianRmssd: number,
  timeFraction: number,
): SleepStageType {
  if (meanHR === 0) return 'wake'; // no beats in the window — signal dropout reads as movement/wake

  const hrDeviation = nightMedianHR > 0 ? (meanHR - nightMedianHR) / nightMedianHR : 0;
  if (hrDeviation > WAKE_HR_DEVIATION) return 'wake';

  const highRmssd = nightMedianRmssd > 0 && rmssd >= nightMedianRmssd;
  if (hrDeviation <= 0 && highRmssd) return 'nrem';

  if (timeFraction >= REM_ELIGIBLE_FRACTION && hrDeviation > 0) return 'rem';

  return 'nrem';
}

/**
 * Stage a night into contiguous, non-overlapping 5-min-ish windows. Windows are
 * sized to the RR beats actually assigned to them (their own elapsed time), so the
 * stages always cover exactly the input's total duration with no gaps.
 */
export function stageNight(rr: number[], startedAt: number): SleepStage[] {
  if (rr.length === 0) return [];

  const totalMs = rr.reduce((a, b) => a + b, 0);
  const windowCount = Math.max(1, Math.ceil(totalMs / WINDOW_MS));

  const windows: number[][] = Array.from({ length: windowCount }, () => []);
  let elapsed = 0;
  for (const beat of rr) {
    const idx = Math.min(windowCount - 1, Math.floor(elapsed / WINDOW_MS));
    windows[idx].push(beat);
    elapsed += beat;
  }

  const metrics = windows.map((w) => timeDomain(w));
  const nightMedianHR = median(metrics.map((m) => m.meanHR).filter((v) => v > 0));
  const nightMedianRmssd = median(metrics.map((m) => m.rmssd).filter((v) => v > 0));

  const stages: SleepStage[] = [];
  let cursorMs = startedAt;
  for (let i = 0; i < windowCount; i++) {
    const durationMs = windows[i].reduce((a, b) => a + b, 0) || WINDOW_MS;
    const stage = classifyWindow(
      metrics[i].meanHR,
      metrics[i].rmssd,
      nightMedianHR,
      nightMedianRmssd,
      i / windowCount,
    );
    const startMs = cursorMs;
    const endMs = startMs + durationMs;
    stages.push({ startMs, endMs, stage });
    cursorMs = endMs;
  }

  return stages;
}

export interface SleepScoreResult {
  score: number;
  nremPct: number;
  remPct: number;
  wakePct: number;
}

// Research reference bands (see task brief). This 3-stage model can't isolate
// deep (N3) sleep from light NREM, so the literal 15-17% "deep sleep" figure
// isn't directly applicable to the combined NREM bucket — we score total NREM
// against a broader typical band instead, and score REM against its literal
// research band since REM is a stage this heuristic actually detects.
const NREM_TARGET: [number, number] = [0.65, 0.85];
const REM_TARGET: [number, number] = [0.21, 0.25];
const TARGET_SLEEP_MS = 7.5 * 60 * 60 * 1000;

function bandScore(pct: number, [min, max]: [number, number]): number {
  if (pct >= min && pct <= max) return 1;
  const dist = pct < min ? min - pct : pct - max;
  return Math.max(0, 1 - dist / 0.25);
}

/**
 * Coarse 0..100 sleep score blending amount (vs. a 7.5h target), continuity
 * (inverse of wake fraction), and regeneration (NREM/REM mix vs. research
 * reference bands, see note above). Experimental — a directional signal, not
 * a clinical sleep-quality metric.
 */
export function sleepScore(stages: SleepStage[], totalSleepMs: number): SleepScoreResult {
  const totalStageMs = stages.reduce((acc, s) => acc + (s.endMs - s.startMs), 0);
  if (totalStageMs === 0) return { score: 0, nremPct: 0, remPct: 0, wakePct: 0 };

  const durationOf = (stage: SleepStageType) =>
    stages.filter((s) => s.stage === stage).reduce((acc, s) => acc + (s.endMs - s.startMs), 0);

  const nremFrac = durationOf('nrem') / totalStageMs;
  const remFrac = durationOf('rem') / totalStageMs;
  const wakeFrac = durationOf('wake') / totalStageMs;

  const amountScore = Math.max(0, Math.min(1, totalSleepMs / TARGET_SLEEP_MS));
  const continuityScore = Math.max(0, Math.min(1, 1 - wakeFrac));
  const regenerationScore = (bandScore(nremFrac, NREM_TARGET) + bandScore(remFrac, REM_TARGET)) / 2;

  const score = Math.round(
    100 * (0.4 * amountScore + 0.3 * continuityScore + 0.3 * regenerationScore),
  );

  return {
    score: Math.max(0, Math.min(100, score)),
    nremPct: Math.round(nremFrac * 100),
    remPct: Math.round(remFrac * 100),
    wakePct: Math.round(wakeFrac * 100),
  };
}
