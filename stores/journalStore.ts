import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { JournalEntry, ResistanceTag } from '@/types';
import { useSyncStore, registerPullHandler } from './syncStore';
import { generateId } from '@/utils/ids';
import { applyLwwUpdate } from '@/utils/storeHelpers';

interface JournalStore {
  entries: JournalEntry[];
  hydrated: boolean;

  addEntry: (input: { body: string; resistance?: ResistanceTag; promptId?: string }) => string;
  updateEntry: (id: string, updates: Partial<Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>>) => void;
  removeEntry: (id: string) => void;
  setHydrated: () => void;
  initializeSync: () => void;
}

/** Entries newest-first — the shape the history list renders. */
export function sortEntriesDesc(entries: JournalEntry[]): JournalEntry[] {
  return [...entries].sort((a, b) => b.date - a.date);
}

export const useJournalStore = create<JournalStore>()(
  persist(
    (set, get) => ({
      entries: [],
      hydrated: false,

      addEntry: ({ body, resistance = 'none', promptId }) => {
        const id = generateId('jr');
        const now = Date.now();
        const entry: JournalEntry = {
          id,
          date: now,
          promptId,
          body,
          resistance,
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          entries: [...state.entries, entry],
        }));

        useSyncStore.getState().enqueue('journal_entries', 'upsert', id, entry);
        return id;
      },

      updateEntry: (id, updates) => {
        set((state) => {
          const entries = [...state.entries];
          const idx = entries.findIndex((e) => e.id === id);
          if (idx !== -1) {
            entries[idx] = {
              ...entries[idx],
              ...updates,
              updatedAt: Date.now(),
            };
            useSyncStore.getState().enqueue('journal_entries', 'upsert', id, entries[idx]);
          }
          return { entries };
        });
      },

      removeEntry: (id) => {
        set((state) => ({
          entries: state.entries.filter((e) => e.id !== id),
        }));
        useSyncStore.getState().enqueue('journal_entries', 'delete', id, undefined);
      },

      setHydrated: () => set({ hydrated: true }),

      initializeSync: () => {
        registerPullHandler('journal_entries', (row: Record<string, unknown>) => {
          set((state) => {
            const nextItems = applyLwwUpdate(state.entries, row);
            return nextItems ? { entries: nextItems } : state;
          });
        });
      },
    }),
    {
      name: 'journal-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);
