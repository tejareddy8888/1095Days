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
