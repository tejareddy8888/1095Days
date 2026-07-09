import { stageNight, sleepScore } from '../sleepStaging';
import type { SleepStage } from '@/types';

describe('stageNight', () => {
  it('returns [] for an empty night', () => {
    expect(stageNight([], 0)).toEqual([]);
  });

  it('produces contiguous non-overlapping stages covering the whole night', () => {
    const startedAt = 1_000_000;
    // 3600 beats * 1000ms = 3,600,000ms = 60min -> 12 windows of 5min each.
    const rr = Array.from({ length: 3600 }, () => 1000);
    const stages = stageNight(rr, startedAt);

    expect(stages.length).toBeGreaterThan(0);
    expect(stages[0].startMs).toBe(startedAt);

    // No gaps and no overlaps: each stage's end is the next one's start.
    for (let i = 0; i < stages.length - 1; i++) {
      expect(stages[i].endMs).toBe(stages[i + 1].startMs);
      expect(stages[i].endMs).toBeGreaterThan(stages[i].startMs);
    }

    const totalMs = rr.reduce((a, b) => a + b, 0);
    const last = stages[stages.length - 1];
    expect(last.endMs).toBe(startedAt + totalMs);
  });

  it('stages a flat, low-HR synthetic night as mostly NREM', () => {
    // 60bpm-ish with tiny alternating jitter so RMSSD > 0 but HR stays flat,
    // so every window reads at-or-below the night median HR.
    const rr: number[] = [];
    for (let i = 0; i < 2400; i++) rr.push(i % 2 === 0 ? 995 : 1005); // ~40min
    const stages = stageNight(rr, 0);

    const nremCount = stages.filter((s) => s.stage === 'nrem').length;
    expect(nremCount / stages.length).toBeGreaterThanOrEqual(0.9);
  });

  it('flags an elevated-HR window as wake relative to the night median', () => {
    // Two 5-min windows: a calm one (~60bpm) then a fast/wake one (~90bpm).
    const calmBeats = Array.from({ length: 300 }, () => 1000); // 5min @ 60bpm
    const wakeBeats = Array.from({ length: 450 }, () => 667); // ~5min @ ~90bpm
    const stages = stageNight([...calmBeats, ...wakeBeats], 0);

    expect(stages[0].stage).not.toBe('wake');
    expect(stages[stages.length - 1].stage).toBe('wake');
  });
});

describe('sleepScore', () => {
  it('returns zeroed output for no stages', () => {
    expect(sleepScore([], 0)).toEqual({ score: 0, nremPct: 0, remPct: 0, wakePct: 0 });
  });

  it('percentages sum to ~100 and score is bounded 0..100', () => {
    const HOUR = 60 * 60 * 1000;
    const stages: SleepStage[] = [
      { startMs: 0, endMs: 0.5 * HOUR, stage: 'wake' },
      { startMs: 0.5 * HOUR, endMs: 5.5 * HOUR, stage: 'nrem' }, // 5h
      { startMs: 5.5 * HOUR, endMs: 7 * HOUR, stage: 'rem' }, // 1.5h
    ];
    const totalSleepMs = 6.5 * HOUR; // nrem + rem
    const result = sleepScore(stages, totalSleepMs);

    expect(result.nremPct + result.remPct + result.wakePct).toBeGreaterThanOrEqual(98);
    expect(result.nremPct + result.remPct + result.wakePct).toBeLessThanOrEqual(102);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
    // A near-full, mostly-continuous, well-mixed night should score decently.
    expect(result.score).toBeGreaterThan(50);
  });

  it('scores a short, fragmented night lower than a full, continuous one', () => {
    const HOUR = 60 * 60 * 1000;
    const good: SleepStage[] = [
      { startMs: 0, endMs: 6 * HOUR, stage: 'nrem' },
      { startMs: 6 * HOUR, endMs: 7.5 * HOUR, stage: 'rem' },
    ];
    const bad: SleepStage[] = [
      { startMs: 0, endMs: 1 * HOUR, stage: 'wake' },
      { startMs: 1 * HOUR, endMs: 2 * HOUR, stage: 'nrem' },
      { startMs: 2 * HOUR, endMs: 2.5 * HOUR, stage: 'wake' },
      { startMs: 2.5 * HOUR, endMs: 3 * HOUR, stage: 'nrem' },
    ];

    const goodScore = sleepScore(good, 7.5 * HOUR).score;
    const badScore = sleepScore(bad, 1.5 * HOUR).score;
    expect(goodScore).toBeGreaterThan(badScore);
  });
});
