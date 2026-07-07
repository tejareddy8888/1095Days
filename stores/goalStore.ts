import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Goal, GoalScope, GoalStatus } from '@/types';
import { useSyncStore, registerPullHandler } from './syncStore';
import { useTaskStore } from './taskStore';

interface GoalStore {
  goals: Goal[];
  hydrated: boolean;

  createGoal: (title: string, scope: GoalScope, periodStart: string, periodEnd: string, pillarId?: string, parentGoalId?: string) => string;
  updateGoal: (id: string, updates: Partial<Omit<Goal, 'id' | 'createdAt' | 'updatedAt'>>) => void;
  deleteGoal: (id: string) => void;
  getGoalProgress: (id: string) => number; // Derived from linked tasks
  setHydrated: () => void;
  initializeSync: () => void;
}

export const useGoalStore = create<GoalStore>()(
  persist(
    (set, get) => ({
      goals: [],
      hydrated: false,

      createGoal: (title, scope, periodStart, periodEnd, pillarId, parentGoalId) => {
        const id = `goal_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        const now = Date.now();
        const newGoal: Goal = {
          id,
          title,
          scope,
          pillarId,
          parentGoalId,
          periodStart,
          periodEnd,
          status: 'active',
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({
          goals: [...state.goals, newGoal],
        }));

        useSyncStore.getState().enqueue('goals', 'upsert', id, newGoal as unknown as Record<string, unknown>);
        return id;
      },

      updateGoal: (id, updates) => {
        set((state) => {
          const goals = [...state.goals];
          const idx = goals.findIndex((g) => g.id === id);
          if (idx !== -1) {
            goals[idx] = {
              ...goals[idx],
              ...updates,
              updatedAt: Date.now(),
            };
            if (updates.status === 'done') goals[idx].completedAt = Date.now();
            if (updates.status === 'dropped') goals[idx].droppedAt = Date.now();
            
            useSyncStore.getState().enqueue('goals', 'upsert', id, goals[idx] as unknown as Record<string, unknown>);
          }
          return { goals };
        });
      },

      deleteGoal: (id) => {
        set((state) => ({
          goals: state.goals.filter((g) => g.id !== id),
        }));
        useSyncStore.getState().enqueue('goals', 'delete', id, undefined);
      },

      getGoalProgress: (id) => {
        const taskStore = useTaskStore.getState();
        const linkedTasks = taskStore.tasks.filter((t) => t.goalId === id && t.status !== 'dropped');
        if (linkedTasks.length === 0) return 0;
        
        const completedTasks = linkedTasks.filter((t) => t.status === 'done');
        return completedTasks.length / linkedTasks.length;
      },

      setHydrated: () => set({ hydrated: true }),

      initializeSync: () => {
        registerPullHandler('goals', (updates: any) => {
          if (!updates || updates.length === 0) return;
          set((state) => {
            let changed = false;
            const items = [...state.goals];
            for (const update of updates) {
              const idx = items.findIndex((g) => g.id === update.recordId);
              if (update.operation === 'delete') {
                if (idx >= 0) {
                  items.splice(idx, 1);
                  changed = true;
                }
              } else {
                const payload = update.payload as Goal;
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
            return { goals: items };
          });
        });
      },
    }),
    {
      name: 'goal-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);
