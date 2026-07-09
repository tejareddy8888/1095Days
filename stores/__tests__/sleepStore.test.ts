import { useSleepStore } from '../sleepStore';

const initialState = useSleepStore.getState();

// A ~1h night with enough beats/variability for computeNightlyRecovery to be
// non-degenerate (matches the pattern used in utils/__tests__/recovery.test.ts).
function plausibleNightRR(beats = 4000): number[] {
  return Array.from({ length: beats }, (_, i) => 900 + 40 * Math.sin(i / 3));
}

describe('sleepStore', () => {
  beforeEach(() => {
    useSleepStore.setState(initialState);
  });

  it('persists under the sleep-store name (sessions + baseline)', () => {
    expect(useSleepStore.persist.getOptions().name).toBe('sleep-store');
  });

  it('addSession computes recovery, stages and score, and updates the baseline', () => {
    const rr = plausibleNightRR();
    const startedAt = 1_700_000_000_000;
    const totalMs = rr.reduce((a, b) => a + b, 0);

    const session = useSleepStore.getState().addSession({
      startedAt,
      endedAt: startedAt + totalMs,
      rrIntervals: rr,
    });

    expect(session.id).toMatch(/^sl_/);
    expect(Object.keys(session).sort()).toEqual(
      [
        'createdAt',
        'endedAt',
        'id',
        'recovery',
        'rrIntervals',
        'sleepScore',
        'stages',
        'startedAt',
        'updatedAt',
      ].sort()
    );

    // No baseline yet -> cold-start, so 'calibrating', not 'insufficient'.
    expect(session.recovery.category).toBe('calibrating');
    expect(session.recovery.category).not.toBe('insufficient');
    expect(session.stages.length).toBeGreaterThan(0);
    expect(session.sleepScore).toBeGreaterThanOrEqual(0);
    expect(session.sleepScore).toBeLessThanOrEqual(100);

    const state = useSleepStore.getState();
    expect(state.sessions).toHaveLength(1);
    expect(state.sessions[0].id).toBe(session.id);
    // A non-insufficient night folds into the (previously null) baseline.
    expect(state.baseline).not.toBeNull();
    expect(state.baseline?.nights).toBe(1);
    expect(state.baseline?.meanHR).toBeCloseTo(session.recovery.meanHR, 5);
  });

  it('does not corrupt an existing baseline with an empty/insufficient night', () => {
    const rr = plausibleNightRR();
    const startedAt = 1_700_000_000_000;
    useSleepStore.getState().addSession({ startedAt, endedAt: startedAt + 1000, rrIntervals: rr });

    const baselineAfterFirstNight = useSleepStore.getState().baseline;
    expect(baselineAfterFirstNight).not.toBeNull();

    const insufficientSession = useSleepStore.getState().addSession({
      startedAt: startedAt + 86_400_000,
      endedAt: startedAt + 86_400_000,
      rrIntervals: [],
    });

    expect(insufficientSession.recovery.category).toBe('insufficient');
    expect(insufficientSession.stages).toEqual([]);

    // Baseline must be untouched by the degenerate night.
    expect(useSleepStore.getState().baseline).toEqual(baselineAfterFirstNight);
    // But the session itself is still recorded.
    expect(useSleepStore.getState().sessions).toHaveLength(2);
  });

  it('removeSession deletes a session', () => {
    const rr = plausibleNightRR();
    const session = useSleepStore.getState().addSession({
      startedAt: 1_700_000_000_000,
      endedAt: 1_700_000_000_000 + 1000,
      rrIntervals: rr,
    });
    expect(useSleepStore.getState().sessions).toHaveLength(1);

    useSleepStore.getState().removeSession(session.id);

    expect(useSleepStore.getState().sessions).toHaveLength(0);
  });

  it('importSampleNight synthesizes a plausible ~7.5h night and adds it', () => {
    useSleepStore.getState().importSampleNight();

    const state = useSleepStore.getState();
    expect(state.sessions).toHaveLength(1);
    const session = state.sessions[0];
    expect(session.rrIntervals.length).toBeGreaterThan(0);
    const nightMs = session.endedAt - session.startedAt;
    // Roughly 7.5h (allow generation slack from the HR model's rounding).
    expect(nightMs).toBeGreaterThan(7 * 60 * 60 * 1000);
    expect(nightMs).toBeLessThan(8 * 60 * 60 * 1000);
    expect(session.stages.length).toBeGreaterThan(0);
  });
});
