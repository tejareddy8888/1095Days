import { ansScore, computeRMSSD, cleanRR, timeDomain, estimateBreathingRate, updateBaseline, DEFAULT_ANS_WEIGHTS, computeNightlyRecovery } from '../recovery';
import type { RecoveryBaseline } from '../recovery';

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

describe('timeDomain', () => {
  it('computes mean HR, mean RR, SDNN and pNN50', () => {
    const rr = [800, 900, 850, 820];
    const m = timeDomain(rr);
    expect(m.meanRR).toBeCloseTo(842.5, 1);
    expect(m.meanHR).toBeCloseTo(60000 / 842.5, 1);
    // successive diffs: 100, -50, -30 -> |diff|>50 : first only -> 1/3 = 33.33%
    expect(m.pnn50).toBeCloseTo(33.333, 2);
    // population stddev of [800,900,850,820] = 37.6662...
    expect(m.sdnn).toBeCloseTo(37.666, 2);
  });

  it('returns zeros for empty input', () => {
    expect(timeDomain([])).toEqual({ meanHR: 0, meanRR: 0, rmssd: 0, sdnn: 0, pnn50: 0 });
  });
});

describe('estimateBreathingRate', () => {
  it('recovers a known respiratory rate from a synthetic RSA series', () => {
    // 60 beats of ~1000ms (~60s total) modulated by 10 full sine cycles
    // -> ~10 breaths/min. Sample 0 lands exactly on the mean (sin(0) = 0),
    // so the corrected sign-flip detector can score that boundary point
    // either way -> 9.5 or 10; toBeCloseTo(10, 0)'s exclusive <0.5 bound
    // ties exactly at 9.5, so use an inclusive range instead.
    const rr: number[] = [];
    const cycles = 10;
    const beats = 60;
    for (let i = 0; i < beats; i++) {
      const phase = (i / beats) * cycles * 2 * Math.PI;
      rr.push(1000 + 100 * Math.sin(phase));
    }
    expect(Math.abs(estimateBreathingRate(rr) - 10)).toBeLessThanOrEqual(0.5); // within ~1 bpm
  });

  it('returns 0 for tiny inputs', () => {
    expect(estimateBreathingRate([800, 810])).toBe(0);
  });

  it('does not count an exact zero-touch bounce as a crossing', () => {
    // rr mean = 1000 -> centered [-1, 0, -1, 2]: one genuine sign change, not two.
    // cycles = 0.5 over 4000ms -> 0.5 / (4000/60000) = 7.5 breaths/min
    expect(estimateBreathingRate([999, 1000, 999, 1002])).toBeCloseTo(7.5, 5);
  });
});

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

  it('does not score a zero-data night as recovered', () => {
    const warm = { meanHR: 60, rmssd: 40, breathingRate: 14, nights: 10 };
    const out = computeNightlyRecovery([], warm);
    expect(out.category).toBe('insufficient');
    expect(out.ansScaled).toBe(0);
  });

  it('exercises the scoring path against a warm baseline', () => {
    const warm = { meanHR: 60, rmssd: 40, breathingRate: 14, nights: 10 };
    const rr = Array.from({ length: 300 }, (_, i) => 900 + 40 * Math.sin(i / 3));
    const out = computeNightlyRecovery(rr, warm);
    expect(out.category).not.toBe('calibrating');
    expect(out.category).not.toBe('insufficient');
    expect(typeof out.ansScaled).toBe('number');
  });
});
