import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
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

// One sync at a time — NetInfo fires an immediate callback on subscribe,
// which would otherwise race the explicit initialize() sync.
let syncing = false;

interface SyncStore {
  outbox: OutboxEntry[];
  nextSeq: number;
  lastSyncAt: number | null;
  online: boolean;      // ephemeral, refreshed by NetInfo listener on launch
  authState: AuthState; // ephemeral, refreshed by initialize()

  enqueue: <T>(
    table: string,
    op: 'upsert' | 'delete',
    rowId: string,
    payload?: T,
  ) => void;
  drain: () => Promise<void>;
  sync: () => Promise<void>;
  initialize: () => void;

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
            { seq: state.nextSeq, table, op, rowId, payload: payload as Record<string, unknown>, ts: Date.now() },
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

      sync: async () => {
        const db = sync.getSupabase();
        if (!db || syncing) return; // local-only mode, or a sync is already in flight
        syncing = true;
        try {
          try {
            const { data } = await db.auth.getSession();
            if (!data.session) {
              const { error } = await db.auth.signInAnonymously();
              if (error) {
                set({ authState: 'signedOut' }); // offline or cloud down — retry on reconnect
                return;
              }
            }
          } catch {
            set({ authState: 'signedOut' }); // auth unreachable — never throw into callers
            return;
          }
          set({ authState: 'signedIn' });
          try {
            await get().drain();
            const row = await sync.pullProfile(db);
            if (row) getPullHandler('profiles')?.(row);
            set({ lastSyncAt: Date.now() });
          } catch {
            // Post-auth step failed (drain/pull/handler): session is still valid,
            // so stay signedIn; lastSyncAt is not stamped. Retry on next trigger.
          }
        } finally {
          syncing = false;
        }
      },

      initialize: () => {
        NetInfo.addEventListener((state) => {
          const online = !!state.isConnected;
          set({ online });
          if (online) get().sync();
        });
        get().sync(); // fire-and-forget; splash gates on local hydration only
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
