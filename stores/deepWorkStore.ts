import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeepWorkSession } from '@/types';
import { generateId } from '@/utils/ids';
import { useSyncStore, registerPullHandler } from './syncStore';
import { startDeepWorkForegroundService, stopDeepWorkForegroundService } from '@/utils/notifications';

interface DeepWorkStore {
  activeSession: DeepWorkSession | null;
  history: DeepWorkSession[];
  hydrated: boolean;

  startSession: (blockId?: string) => string;
  stopSession: () => string | undefined;
  setHydrated: () => void;
}

export const useDeepWorkStore = create<DeepWorkStore>()(
  persist(
    (set, get) => ({
      activeSession: null,
      history: [],
      hydrated: false,

      startSession: (blockId) => {
        const existing = get().activeSession;
        if (existing) return existing.id; // already running — idempotent

        const now = Date.now();
        const session: DeepWorkSession = {
          id: generateId('dw'),
          blockId,
          startedAt: now,
          durationSeconds: 0,
          status: 'active',
          updatedAt: now,
        };

        set({ activeSession: session });
        startDeepWorkForegroundService(now).catch(console.error);

        return session.id;
      },

      stopSession: () => {
        const { activeSession, history } = get();
        if (!activeSession) return undefined;

        const now = Date.now();
        const finished: DeepWorkSession = {
          ...activeSession,
          endedAt: now,
          durationSeconds: Math.max(0, Math.floor((now - activeSession.startedAt) / 1000)),
          status: 'completed',
          updatedAt: now,
        };

        set({ activeSession: null, history: [finished, ...history] });
        useSyncStore.getState().enqueue('deep_work_sessions', 'upsert', finished.id, finished);
        stopDeepWorkForegroundService().catch(console.error);

        return finished.id;
      },

      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: 'deep-work-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);

// A rehydrated activeSession keeps accruing: elapsed is always derived live
// from startedAt (Date.now() - startedAt), never from a stored tick counter,
// so surviving reload mid-session needs no special-case merge logic here.

registerPullHandler('deep_work_sessions', (row) => {
  const { history } = useDeepWorkStore.getState();
  const incoming = row as unknown as DeepWorkSession;
  const idx = history.findIndex((s) => s.id === incoming.id);

  if (idx >= 0) {
    const currentUpdatedAt = history[idx].updatedAt || 0;
    if ((incoming.updatedAt || 0) > currentUpdatedAt) {
      const newHistory = [...history];
      newHistory[idx] = incoming;
      useDeepWorkStore.setState({ history: newHistory });
    }
  } else {
    useDeepWorkStore.setState({ history: [incoming, ...history] });
  }
});
