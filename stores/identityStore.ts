import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NorthStar } from '@/types';
import { useSyncStore, registerPullHandler } from './syncStore';

interface IdentityStore {
  northStar: NorthStar | null;
  updatedAt: number; // epoch ms of last local mutation — drives LWW
  hydrated: boolean;

  setNorthStar: (ns: NorthStar) => void;
  applyRemote: (ns: NorthStar | null, remoteUpdatedAt: number) => void;
  setHydrated: () => void;
}

export const useIdentityStore = create<IdentityStore>()(
  persist(
    (set, get) => ({
      northStar: null,
      updatedAt: 0,
      hydrated: false,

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
      typeof row.updated_at === 'number' ? row.updated_at : 0,
    );
});
