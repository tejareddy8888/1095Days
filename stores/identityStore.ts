import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NorthStar, Pillar } from '@/types';
import { DOKKODO_PRECEPTS } from '@/data/dokkodo';
import { useSyncStore, registerPullHandler } from './syncStore';

interface IdentityStore {
  northStar: NorthStar | null;
  updatedAt: number; // epoch ms of last local mutation — drives LWW
  hydrated: boolean;
  
  currentStreak: number;
  streakWarningCount: number;
  lastEvaluatedDate: string | null;

  setNorthStar: (ns: NorthStar) => void;
  applyRemote: (ns: NorthStar | null, remoteUpdatedAt: number) => void;
  initializeNorthStar: () => void;
  updateStrategyStatement: (stmt: string) => void;
  updatePillars: (pillars: Pillar[]) => void;
  updateStreak: (streak: number, warnings: number, date: string) => void;
  setHydrated: () => void;
}

export const useIdentityStore = create<IdentityStore>()(
  persist(
    (set, get) => ({
      northStar: null,
      updatedAt: 0,
      hydrated: false,
      currentStreak: 0,
      streakWarningCount: 0,
      lastEvaluatedDate: null,

      setNorthStar: (ns) => {
        const updatedAt = Date.now();
        set({ northStar: ns, updatedAt });
        // Full-row LWW payload; user_id is filled server-side by auth.uid().
        useSyncStore.getState().enqueue('profiles', 'upsert', 'profile', {
          north_star: ns,
          updated_at: updatedAt,
        });
      },

      applyRemote: (ns, remoteUpdatedAt) => {
        if (remoteUpdatedAt > get().updatedAt) {
          set({ northStar: ns, updatedAt: remoteUpdatedAt });
        }
      },

      initializeNorthStar: () => {
        if (!get().northStar) {
          get().setNorthStar({
            strategyStatement: '',
            pillars: [],
            codeOfConduct: DOKKODO_PRECEPTS,
            horizonStartDate: Date.now(),
            horizonDays: 1095,
          });
        }
      },
      updateStrategyStatement: (stmt) => {
        const ns = get().northStar;
        if (ns) get().setNorthStar({ ...ns, strategyStatement: stmt });
      },
      updatePillars: (pillars) => {
        const ns = get().northStar;
        if (ns) get().setNorthStar({ ...ns, pillars });
      },

      updateStreak: (currentStreak, streakWarningCount, lastEvaluatedDate) => {
        set({ currentStreak, streakWarningCount, lastEvaluatedDate });
      },

      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: 'identity-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    },
  ),
);

// Merge pulled profiles rows (module import registers this once).
registerPullHandler('profiles', (row) => {
  useIdentityStore
    .getState()
    .applyRemote(
      (row.north_star as NorthStar | null) ?? null,
      Number(row.updated_at) || 0,
    );
});
