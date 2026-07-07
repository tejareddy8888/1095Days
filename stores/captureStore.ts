import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CaptureItem } from '@/types';
import { useSyncStore, registerPullHandler } from './syncStore';
import { generateId } from '@/utils/ids';
import { applyLwwUpdate } from '@/utils/storeHelpers';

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
        const id = generateId('cap');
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

        useSyncStore.getState().enqueue('captures', 'upsert', id, newItem);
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
            useSyncStore.getState().enqueue('captures', 'upsert', id, captures[idx]);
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
        registerPullHandler('captures', (row: Record<string, unknown>) => {
          set((state) => {
            const nextItems = applyLwwUpdate(state.captures, row);
            return nextItems ? { captures: nextItems } : state;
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
