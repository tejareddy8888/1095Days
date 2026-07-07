import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OutboxEntry } from '@/types';
import * as sync from '@/utils/sync';

type AuthState = 'unknown' | 'signedIn' | 'signedOut';

// Feature stores register how a pulled row merges into their state.
// Inverts the dependency: syncStore never imports feature stores.
type PullHandler = (row: Record<string, unknown>) => void;
const pullHandlers: Record<string, PullHandler> = {};
export function registerPullHandler(table: string, handler: PullHandler): void {
  pullHandlers[table] = handler;
}
export function getPullHandler(table: string): PullHandler | undefined {
  return pullHandlers[table];
}

interface SyncStore {
  outbox: OutboxEntry[];
  nextSeq: number;
  lastSyncAt: number | null;
  online: boolean;      // ephemeral, refreshed by NetInfo listener on launch
  authState: AuthState; // ephemeral, refreshed by initialize()

  enqueue: (
    table: string,
    op: 'upsert' | 'delete',
    rowId: string,
    payload?: Record<string, unknown>,
  ) => void;
  drain: () => Promise<void>;

  hydrated: boolean;
  setHydrated: () => void;
}

export const useSyncStore = create<SyncStore>()(
  persist(
    (set, get) => ({
      outbox: [],
      nextSeq: 1,
      lastSyncAt: null,
      online: false,
      authState: 'unknown',
      hydrated: false,

      enqueue: (table, op, rowId, payload) => {
        set((state) => ({
          outbox: [
            ...state.outbox,
            { seq: state.nextSeq, table, op, rowId, payload, ts: Date.now() },
          ],
          nextSeq: state.nextSeq + 1,
        }));
      },

      drain: async () => {
        const db = sync.getSupabase();
        const { outbox } = get();
        if (!db || outbox.length === 0) return;
        const { drained } = await sync.drainOutbox(db, outbox);
        if (drained.length > 0) {
          const done = new Set(drained);
          set((state) => ({ outbox: state.outbox.filter((e) => !done.has(e.seq)) }));
        }
      },

      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: 'sync-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    },
  ),
);
