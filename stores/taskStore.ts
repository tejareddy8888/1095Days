import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Task, TaskStatus } from '@/types';
import { useSyncStore, registerPullHandler } from './syncStore';
import { generateId } from '@/utils/ids';
import { applyLwwUpdate } from '@/utils/storeHelpers';
import { scheduleTaskReminder, cancelTaskReminder, scheduleDailyGoalReminder, cancelDailyGoalReminder } from '@/utils/notifications';
import { evaluateDailyGoals } from '@/utils/goalEvaluator';

interface TaskStore {
  tasks: Task[];
  hydrated: boolean;

  createTask: (taskData: Partial<Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'status'>> & { title: string }) => string;
  updateTask: (id: string, updates: Partial<Omit<Task, 'id' | 'createdAt' | 'updatedAt'>>) => void;
  completeTask: (id: string) => void;
  setTaskProgress: (id: string, pct: number) => void;
  dropTask: (id: string) => void;
  setHydrated: () => void;
  initializeSync: () => void;
  checkDailyGoals: () => void;
  generateRecurringTasks: (targetDate: string) => void;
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
        
        get().checkDailyGoals();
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
        get().checkDailyGoals();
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
              progressPct: 100,
              updatedAt: Date.now(),
            };
            useSyncStore.getState().enqueue('tasks', 'upsert', id, tasks[idx]);
            cancelTaskReminder(id);
          }
          return { tasks };
        });
        get().checkDailyGoals();
      },

      setTaskProgress: (id, pct) => {
        const clampedPct = Math.max(0, Math.min(100, pct));
        set((state) => {
          const tasks = [...state.tasks];
          const idx = tasks.findIndex((t) => t.id === id);
          if (idx !== -1) {
            const oldTask = tasks[idx];
            const isNowDone = clampedPct === 100;
            const wasDone = oldTask.status === 'done';
            
            const newStatus = isNowDone ? 'done' : (wasDone ? 'todo' : oldTask.status);
            const newCompletedAt = isNowDone ? (oldTask.completedAt || Date.now()) : undefined;

            tasks[idx] = {
              ...oldTask,
              progressPct: clampedPct,
              status: newStatus,
              completedAt: newCompletedAt,
              updatedAt: Date.now(),
            };

            useSyncStore.getState().enqueue('tasks', 'upsert', id, tasks[idx]);
            
            if (newStatus === 'done') {
              cancelTaskReminder(id);
            } else if (newStatus === 'todo' && wasDone && tasks[idx].reminderAt) {
              scheduleTaskReminder(tasks[idx]);
            }
          }
          return { tasks };
        });
        get().checkDailyGoals();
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
        get().checkDailyGoals();
      },

      checkDailyGoals: () => {
        // Use timeout to allow state to settle
        setTimeout(() => {
          if (evaluateDailyGoals()) {
            cancelDailyGoalReminder();
          } else {
            scheduleDailyGoalReminder();
          }
        }, 100);
      },

      generateRecurringTasks: (targetDate: string) => {
        set((state) => {
          const tasks = [...state.tasks];
          let changed = false;

          const hasTaskOnDate = (originalTask: Task, date: string) => {
            return tasks.some(t => t.title === originalTask.title && t.scheduledDate === date && t.repeat === originalTask.repeat);
          };

          const repeatingTasks = tasks.filter(t => !!t.repeat);
          const targetDateObj = new Date(targetDate + 'T12:00:00');

          const latestTasks = new Map<string, Task>();
          for (const t of repeatingTasks) {
            if (!t.scheduledDate || t.scheduledDate >= targetDate) continue;
            const key = `${t.title}-${t.repeat}`;
            const existing = latestTasks.get(key);
            if (!existing || t.scheduledDate > existing.scheduledDate!) {
              latestTasks.set(key, t);
            }
          }

          for (const t of latestTasks.values()) {
            if (hasTaskOnDate(t, targetDate)) continue;

            const tDate = new Date(t.scheduledDate! + 'T12:00:00');
            const diffDays = Math.round((targetDateObj.getTime() - tDate.getTime()) / (1000 * 60 * 60 * 24));

            let shouldCreate = false;
            if (t.repeat === 'daily' && diffDays >= 1) {
              shouldCreate = true;
            } else if (t.repeat === 'weekly' && diffDays % 7 === 0) {
              shouldCreate = true;
            } else if (t.repeat === 'monthly') {
              if (targetDateObj.getDate() === tDate.getDate()) {
                shouldCreate = true;
              }
            }

            if (shouldCreate) {
              const id = generateId('tsk');
              const now = Date.now();
              const clonedTask: Task = {
                ...t,
                id,
                scheduledDate: targetDate,
                status: 'todo',
                createdAt: now,
                updatedAt: now,
                startedAt: undefined,
                completedAt: undefined,
                droppedAt: undefined,
              };
              tasks.push(clonedTask);
              useSyncStore.getState().enqueue('tasks', 'upsert', id, clonedTask);
              changed = true;
            }
          }

          return changed ? { tasks } : state;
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
