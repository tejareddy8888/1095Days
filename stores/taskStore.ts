import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Task, TaskStatus } from '@/types';
import { useSyncStore, registerPullHandler } from './syncStore';

interface TaskStore {
  tasks: Task[];
  hydrated: boolean;

  createTask: (title: string, notes?: string, goalId?: string, pillarId?: string) => string;
  updateTask: (id: string, updates: Partial<Omit<Task, 'id' | 'createdAt' | 'updatedAt'>>) => void;
  completeTask: (id: string) => void;
  dropTask: (id: string) => void;
  setHydrated: () => void;
  initializeSync: () => void;
}

export const useTaskStore = create<TaskStore>()(
  persist(
    (set, get) => ({
      tasks: [],
      hydrated: false,

      createTask: (title, notes, goalId, pillarId) => {
        const id = `tsk_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        const now = Date.now();
        const newTask: Task = {
          id,
          title,
          notes,
          goalId,
          pillarId,
          status: 'todo',
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          tasks: [...state.tasks, newTask],
        }));

        useSyncStore.getState().enqueue('tasks', 'upsert', id, newTask as unknown as Record<string, unknown>);
        return id;
      },

      updateTask: (id, updates) => {
        set((state) => {
          const tasks = [...state.tasks];
          const idx = tasks.findIndex((t) => t.id === id);
          if (idx !== -1) {
            tasks[idx] = {
              ...tasks[idx],
              ...updates,
              updatedAt: Date.now(),
            };
            useSyncStore.getState().enqueue('tasks', 'upsert', id, tasks[idx] as unknown as Record<string, unknown>);
          }
          return { tasks };
        });
      },

      completeTask: (id) => {
        set((state) => {
          const tasks = [...state.tasks];
          const idx = tasks.findIndex((t) => t.id === id);
          if (idx !== -1) {
            tasks[idx] = {
              ...tasks[idx],
              status: 'done',
              completedAt: Date.now(),
              updatedAt: Date.now(),
            };
            useSyncStore.getState().enqueue('tasks', 'upsert', id, tasks[idx] as unknown as Record<string, unknown>);
          }
          return { tasks };
        });
      },

      dropTask: (id) => {
        set((state) => {
          const tasks = [...state.tasks];
          const idx = tasks.findIndex((t) => t.id === id);
          if (idx !== -1) {
            tasks[idx] = {
              ...tasks[idx],
              status: 'dropped',
              droppedAt: Date.now(),
              updatedAt: Date.now(),
            };
            useSyncStore.getState().enqueue('tasks', 'upsert', id, tasks[idx] as unknown as Record<string, unknown>);
          }
          return { tasks };
        });
      },

      setHydrated: () => set({ hydrated: true }),

      initializeSync: () => {
        registerPullHandler('tasks', (updates: any) => {
          if (!updates || updates.length === 0) return;
          set((state) => {
            let changed = false;
            const items = [...state.tasks];
            for (const update of updates) {
              const idx = items.findIndex((t) => t.id === update.recordId);
              if (update.operation === 'delete') {
                if (idx >= 0) {
                  items.splice(idx, 1);
                  changed = true;
                }
              } else {
                const payload = update.payload as Task;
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
            return { tasks: items };
          });
        });
      },
    }),
    {
      name: 'task-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);
