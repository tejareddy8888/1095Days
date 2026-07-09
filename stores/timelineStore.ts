import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TimeBlock, Protocol, BlockType } from '@/types';
import { useSyncStore, registerPullHandler } from './syncStore';
import { generateId } from '@/utils/ids';
import { applyLwwUpdate } from '@/utils/storeHelpers';
import { pushEventToCalendar, deleteEventFromCalendar } from '@/utils/deviceCalendar';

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
        const id = generateId('blk');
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

        useSyncStore.getState().enqueue('time_blocks', 'upsert', id, newBlock);

        // Async sync to Apple Calendar
        pushEventToCalendar(label, date, startMin, endMin - startMin).then((eventId) => {
          if (eventId) {
            // Need to update directly without triggering another calendar push
            set((state) => {
              const blocks = [...state.blocks];
              const idx = blocks.findIndex((b) => b.id === id);
              if (idx !== -1) {
                blocks[idx] = { ...blocks[idx], calendarEventId: eventId };
                useSyncStore.getState().enqueue('time_blocks', 'upsert', id, blocks[idx]);
              }
              return { blocks };
            });
          }
        });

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
            useSyncStore.getState().enqueue('time_blocks', 'upsert', id, blocks[idx]);

            const newBlock = blocks[idx];
            const needsCalendarSync = updates.label !== undefined || updates.startMin !== undefined || updates.endMin !== undefined || updates.date !== undefined;
            if (needsCalendarSync) {
              pushEventToCalendar(
                newBlock.label, 
                newBlock.date, 
                newBlock.startMin, 
                newBlock.endMin - newBlock.startMin, 
                newBlock.calendarEventId
              ).then((eventId) => {
                if (eventId && eventId !== newBlock.calendarEventId) {
                  set((innerState) => {
                    const innerBlocks = [...innerState.blocks];
                    const iIdx = innerBlocks.findIndex((b) => b.id === id);
                    if (iIdx !== -1) {
                      innerBlocks[iIdx] = { ...innerBlocks[iIdx], calendarEventId: eventId };
                      useSyncStore.getState().enqueue('time_blocks', 'upsert', id, innerBlocks[iIdx]);
                    }
                    return { blocks: innerBlocks };
                  });
                }
              });
            }
          }
          return { blocks };
        });
      },

      deleteBlock: (id) => {
        const block = get().blocks.find(b => b.id === id);
        if (block?.calendarEventId) {
          deleteEventFromCalendar(block.calendarEventId);
        }

        set((state) => ({
          blocks: state.blocks.filter((b) => b.id !== id),
        }));
        useSyncStore.getState().enqueue('time_blocks', 'delete', id, undefined);
      },

      createProtocol: (name, description, templates) => {
        const id = generateId('prt');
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

        useSyncStore.getState().enqueue('protocols', 'upsert', id, newProtocol);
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
            useSyncStore.getState().enqueue('protocols', 'upsert', id, protocols[idx]);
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
        registerPullHandler('time_blocks', (row: Record<string, unknown>) => {
          set((state) => {
            const nextItems = applyLwwUpdate(state.blocks, row);
            return nextItems ? { blocks: nextItems } : state;
          });
        });

        registerPullHandler('protocols', (row: Record<string, unknown>) => {
          set((state) => {
            const nextItems = applyLwwUpdate(state.protocols, row);
            return nextItems ? { protocols: nextItems } : state;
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
