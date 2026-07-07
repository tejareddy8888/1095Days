import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Task, TaskStatus } from '@/types';
import { useSyncStore, registerPullHandler } from './syncStore';
import { generateId } from '@/utils/ids';
import { applyLwwUpdate } from '@/utils/storeHelpers';
import { scheduleTaskReminder, cancelTaskReminder } from '@/utils/notifications';

interface TaskStore {
  tasks: Task[];
  hydrated: boolean;

  createTask: (taskData: Partial<Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'status'>> & { title: string }) => string;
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

      createTask: (taskData) => {
        const id = generateId('tsk');
        const now = Date.now();
        const newTask: Task = {
          ...taskData,
          id,
          status: 'todo',
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          tasks: [...state.tasks, newTask],
        }));

        useSyncStore.getState().enqueue('tasks', 'upsert', id, newTask);
        
        if (newTask.reminderAt) {
          scheduleTaskReminder(newTask);
        }
        
        return id;
      },

      updateTask: (id, updates) => {
        set((state) => {
          const tasks = [...state.tasks];
          const idx = tasks.findIndex((t) => t.id === id);
          if (idx !== -1) {
            const oldTask = tasks[idx];
            tasks[idx] = {
              ...oldTask,
              ...updates,
              updatedAt: Date.now(),
            };
            useSyncStore.getState().enqueue('tasks', 'upsert', id, tasks[idx]);
            
            if (updates.status === 'done' || updates.status === 'dropped') {
              cancelTaskReminder(id);
            } else if (updates.status === 'todo' && oldTask.status !== 'todo' && tasks[idx].reminderAt) {
              scheduleTaskReminder(tasks[idx]);
            } else if (updates.reminderAt !== undefined) {
              if (updates.reminderAt === null) {
                cancelTaskReminder(id);
              } else if (updates.reminderAt !== oldTask.reminderAt) {
                scheduleTaskReminder(tasks[idx]);
              }
            } else if (updates.title && oldTask.reminderAt) {
              scheduleTaskReminder(tasks[idx]);
            }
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
            useSyncStore.getState().enqueue('tasks', 'upsert', id, tasks[idx]);
            cancelTaskReminder(id);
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
            useSyncStore.getState().enqueue('tasks', 'upsert', id, tasks[idx]);
            cancelTaskReminder(id);
          }
          return { tasks };
        });
      },

      setHydrated: () => set({ hydrated: true }),

      initializeSync: () => {
        registerPullHandler('tasks', (row: Record<string, unknown>) => {
          set((state) => {
            const nextItems = applyLwwUpdate(state.tasks, row);
            return nextItems ? { tasks: nextItems } : state;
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
