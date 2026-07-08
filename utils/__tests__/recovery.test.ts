import { computeRMSSD, cleanRR, timeDomain, estimateBreathingRate } from '../recovery';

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
