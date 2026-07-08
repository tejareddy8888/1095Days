import { computeRMSSD, cleanRR } from '../recovery';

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
