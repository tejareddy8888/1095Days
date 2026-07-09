/**
 * Sleep store — Phase 21 data model (minus live BLE capture) + Phase 23 staging.
 *
 * Owns the RecoveryBaseline (Phase 20's `updateBaseline` is pure; persisting the
 * result is this store's job) and a night's derived recovery/stages/score.
 * Live overnight RR capture is out of scope here — see `importSampleNight` for
 * a dev-only way to exercise this without the Phase 19 native module/hardware.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SleepSession } from '@/types';
import { computeNightlyRecovery, updateBaseline, RecoveryBaseline } from '@/utils/recovery';
import { stageNight, sleepScore } from '@/utils/sleepStaging';
import { generateId } from '@/utils/ids';
import { applyLwwUpdate } from '@/utils/storeHelpers';
import { useSyncStore, registerPullHandler } from './syncStore';

// Phase 20 spec §4: the recovery score is computed over the first ~4h after
// sleep onset (early sleep carries the autonomic recovery signal), or the
// full night if shorter. Choosing that window is explicitly Phase 21's job.
// ponytail: sleep onset = session start here; real onset detection needs the
// accelerometer (Phase 19) once live capture lands.
const RECOVERY_WINDOW_MS = 4 * 60 * 60 * 1000;

function recoveryWindow(rr: number[]): number[] {
  const windowed: number[] = [];
  let elapsed = 0;
  for (const beat of rr) {
    if (elapsed >= RECOVERY_WINDOW_MS) break;
    windowed.push(beat);
    elapsed += beat;
  }
  return windowed;
}

// Dev-only synthetic night so the sleep screen is demoable with no hardware.
// ponytail: plausible-looking, not physiologically validated. Real data comes
// from the Phase 19 native capture module.
function synthesizeSampleNight(startedAt = Date.now() - 7.5 * 60 * 60 * 1000) {
  const totalMs = 7.5 * 60 * 60 * 1000;
  const rr: number[] = [];
  let elapsed = 0;
  while (elapsed < totalMs) {
    const nightFrac = elapsed / totalMs;
    const baseHR = 62 - 8 * Math.sin(Math.PI * nightFrac); // nocturnal dip and recovery
    const remBoost = nightFrac > 0.55 ? 6 * Math.sin(elapsed / (12 * 60 * 1000)) : 0;
    const noise = (Math.random() - 0.5) * 6;
    let hr = Math.max(45, baseHR + remBoost + noise);
    // A short mid-night wake blip.
    if (elapsed > 3 * 60 * 60 * 1000 && elapsed < 3 * 60 * 60 * 1000 + 4 * 60 * 1000) {
      hr = baseHR + 20 + Math.random() * 10;
    }
    const beat = Math.round(60000 / hr);
    rr.push(beat);
    elapsed += beat;
  }
  return { startedAt, endedAt: startedAt + elapsed, rrIntervals: rr };
}

interface SleepStore {
  sessions: SleepSession[];
  baseline: RecoveryBaseline | null;
  hydrated: boolean;

  addSession: (input: { startedAt: number; endedAt: number; rrIntervals: number[] }) => SleepSession;
  removeSession: (id: string) => void;
  importSampleNight: () => void;
  setHydrated: () => void;
  initializeSync: () => void;
}

export const useSleepStore = create<SleepStore>()(
  persist(
    (set, get) => ({
      sessions: [],
      baseline: null,
      hydrated: false,

      addSession: ({ startedAt, endedAt, rrIntervals }) => {
        const { baseline, sessions } = get();
        const recovery = computeNightlyRecovery(recoveryWindow(rrIntervals), baseline);
        const stages = stageNight(rrIntervals, startedAt);
        const totalSleepMs = stages
          .filter((s) => s.stage !== 'wake')
          .reduce((acc, s) => acc + (s.endMs - s.startMs), 0);
        const { score } = sleepScore(stages, totalSleepMs);

        const now = Date.now();
        const session: SleepSession = {
          id: generateId('sl'),
          startedAt,
          endedAt,
          rrIntervals,
          recovery,
          stages,
          sleepScore: score,
          createdAt: now,
          updatedAt: now,
        };

        const newSessions = [session, ...sessions].sort((a, b) => b.startedAt - a.startedAt);
        // Degenerate nights (no beats / all artifacts) would otherwise drag a
        // good baseline toward zero — same guard as computeNightlyRecovery's
        // own 'insufficient' path, applied here before folding into baseline.
        const newBaseline =
          recovery.category === 'insufficient'
            ? baseline
            : updateBaseline(baseline, {
                meanHR: recovery.meanHR,
                rmssd: recovery.rmssd,
                breathingRate: recovery.breathingRate,
              });

        set({ sessions: newSessions, baseline: newBaseline });
        useSyncStore.getState().enqueue('sleep_sessions', 'upsert', session.id, session as unknown as Record<string, unknown>);
        return session;
      },

      removeSession: (id) => {
        set((state) => ({ sessions: state.sessions.filter((s) => s.id !== id) }));
        useSyncStore.getState().enqueue('sleep_sessions', 'delete', id, undefined);
      },

      importSampleNight: () => {
        get().addSession(synthesizeSampleNight());
      },

      setHydrated: () => set({ hydrated: true }),

      initializeSync: () => {
        registerPullHandler('sleep_sessions', (row) => {
          set((state) => {
            const next = applyLwwUpdate(state.sessions, row);
            if (!next) return state;
            return { sessions: next.sort((a, b) => b.startedAt - a.startedAt) };
          });
        });
      },
    }),
    {
      name: 'sleep-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);
