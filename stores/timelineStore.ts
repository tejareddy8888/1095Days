import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TimeBlock, Protocol, BlockType } from '@/types';
import { useSyncStore, registerPullHandler } from './syncStore';

interface TimelineStore {
  blocks: TimeBlock[];
  protocols: Protocol[];
  hydrated: boolean;

  createBlock: (date: string, startMin: number, endMin: number, label: string, type: BlockType) => string;
  updateBlock: (id: string, updates: Partial<Omit<TimeBlock, 'id' | 'createdAt' | 'updatedAt'>>) => void;
  deleteBlock: (id: string) => void;
  
  createProtocol: (name: string, description: string, templates: Protocol['blocks']) => string;
  updateProtocol: (id: string, updates: Partial<Omit<Protocol, 'id' | 'createdAt' | 'updatedAt'>>) => void;
  deleteProtocol: (id: string) => void;
  
  setHydrated: () => void;
  initializeSync: () => void;
}

export const useTimelineStore = create<TimelineStore>()(
  persist(
    (set, get) => ({
      blocks: [],
      protocols: [],
      hydrated: false,

      createBlock: (date, startMin, endMin, label, type) => {
        const id = `blk_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        const now = Date.now();
        const newBlock: TimeBlock = {
          id,
          date,
          startMin,
          endMin,
          label,
          type,
          taskIds: [],
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          blocks: [...state.blocks, newBlock],
        }));

        useSyncStore.getState().enqueue('time_blocks', 'upsert', id, newBlock as unknown as Record<string, unknown>);
        return id;
      },

      updateBlock: (id, updates) => {
        set((state) => {
          const blocks = [...state.blocks];
          const idx = blocks.findIndex((b) => b.id === id);
          if (idx !== -1) {
            blocks[idx] = {
              ...blocks[idx],
              ...updates,
              updatedAt: Date.now(),
            };
            useSyncStore.getState().enqueue('time_blocks', 'upsert', id, blocks[idx] as unknown as Record<string, unknown>);
          }
          return { blocks };
        });
      },

      deleteBlock: (id) => {
        set((state) => ({
          blocks: state.blocks.filter((b) => b.id !== id),
        }));
        useSyncStore.getState().enqueue('time_blocks', 'delete', id, undefined);
      },

      createProtocol: (name, description, templates) => {
        const id = `prt_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        const now = Date.now();
        const newProtocol: Protocol = {
          id,
          name,
          description,
          blocks: templates,
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          protocols: [...state.protocols, newProtocol],
        }));

        useSyncStore.getState().enqueue('protocols', 'upsert', id, newProtocol as unknown as Record<string, unknown>);
        return id;
      },

      updateProtocol: (id, updates) => {
        set((state) => {
          const protocols = [...state.protocols];
          const idx = protocols.findIndex((p) => p.id === id);
          if (idx !== -1) {
            protocols[idx] = {
              ...protocols[idx],
              ...updates,
              updatedAt: Date.now(),
            };
            useSyncStore.getState().enqueue('protocols', 'upsert', id, protocols[idx] as unknown as Record<string, unknown>);
          }
          return { protocols };
        });
      },

      deleteProtocol: (id) => {
        set((state) => ({
          protocols: state.protocols.filter((p) => p.id !== id),
        }));
        useSyncStore.getState().enqueue('protocols', 'delete', id, undefined);
      },

      setHydrated: () => set({ hydrated: true }),

      initializeSync: () => {
        registerPullHandler('time_blocks', (updates: any) => {
          if (!updates || updates.length === 0) return;
          set((state) => {
            let changed = false;
            const items = [...state.blocks];
            for (const update of updates) {
              const idx = items.findIndex((b) => b.id === update.recordId);
              if (update.operation === 'delete') {
                if (idx >= 0) {
                  items.splice(idx, 1);
                  changed = true;
                }
              } else {
                const payload = update.payload as TimeBlock;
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
            return { blocks: items };
          });
        });

        registerPullHandler('protocols', (updates: any) => {
          if (!updates || updates.length === 0) return;
          set((state) => {
            let changed = false;
            const items = [...state.protocols];
            for (const update of updates) {
              const idx = items.findIndex((p) => p.id === update.recordId);
              if (update.operation === 'delete') {
                if (idx >= 0) {
                  items.splice(idx, 1);
                  changed = true;
                }
              } else {
                const payload = update.payload as Protocol;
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
            return { protocols: items };
          });
        });
      },
    }),
    {
      name: 'timeline-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);
