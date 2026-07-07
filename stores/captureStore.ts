import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CaptureItem } from '@/types';
import { useSyncStore, registerPullHandler } from './syncStore';

interface CaptureStore {
  captures: CaptureItem[];
  hydrated: boolean;

  addCapture: (text: string) => void;
  markProcessed: (id: string, taskId?: string) => void;
  deleteCapture: (id: string) => void;
  setHydrated: () => void;
  initializeSync: () => void;
}

export const useCaptureStore = create<CaptureStore>()(
  persist(
    (set, get) => ({
      captures: [],
      hydrated: false,

      addCapture: (text) => {
        const id = `cap_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        const now = Date.now();
        const newItem: CaptureItem = {
          id,
          text,
          createdAt: now,
          updatedAt: now,
          processed: false,
        };

        set((state) => ({
          captures: [...state.captures, newItem],
        }));

        useSyncStore.getState().enqueue('captures', 'upsert', id, newItem as unknown as Record<string, unknown>);
      },

      markProcessed: (id, taskId) => {
        set((state) => {
          const captures = [...state.captures];
          const idx = captures.findIndex((c) => c.id === id);
          if (idx !== -1) {
            const now = Date.now();
            captures[idx] = {
              ...captures[idx],
              processed: true,
              processedAt: now,
              taskId,
              updatedAt: now,
            };
            useSyncStore.getState().enqueue('captures', 'upsert', id, captures[idx] as unknown as Record<string, unknown>);
          }
          return { captures };
        });
      },

      deleteCapture: (id) => {
        set((state) => ({
          captures: state.captures.filter((c) => c.id !== id),
        }));
        useSyncStore.getState().enqueue('captures', 'delete', id, undefined);
      },

      setHydrated: () => set({ hydrated: true }),

      initializeSync: () => {
        registerPullHandler('captures', (updates: any) => {
          if (!updates || updates.length === 0) return;
          set((state) => {
            let changed = false;
            const items = [...state.captures];
            for (const update of updates) {
              const idx = items.findIndex((c) => c.id === update.recordId);
              if (update.operation === 'delete') {
                if (idx >= 0) {
                  items.splice(idx, 1);
                  changed = true;
                }
              } else {
                const payload = update.payload as CaptureItem;
                if (idx >= 0) {
                  const currentUpdatedAt = items[idx].updatedAt || 0;
                  const newUpdatedAt = payload.updatedAt || 0;
                  if (newUpdatedAt > currentUpdatedAt) {
                    items[idx] = payload;
                    changed = true;
                  }
                } else {
                  items.push(payload);
                  changed = true;
                }
              }
            }
            if (!changed) return state;
            return { captures: items };
          });
        });
      },
    }),
    {
      name: 'capture-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);
