import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Goal, GoalScope, GoalStatus } from '@/types';
import { useSyncStore, registerPullHandler } from './syncStore';
import { generateId } from '@/utils/ids';
import { applyLwwUpdate } from '@/utils/storeHelpers';

interface GoalStore {
  goals: Goal[];
  hydrated: boolean;

  createGoal: (title: string, scope: GoalScope, periodStart: string, periodEnd: string, pillarId?: string, parentGoalId?: string) => string;
  updateGoal: (id: string, updates: Partial<Omit<Goal, 'id' | 'createdAt' | 'updatedAt'>>) => void;
  deleteGoal: (id: string) => void;
  setHydrated: () => void;
  initializeSync: () => void;
}

export const useGoalStore = create<GoalStore>()(
  persist(
    (set, get) => ({
      goals: [],
      hydrated: false,

      createGoal: (title, scope, periodStart, periodEnd, pillarId, parentGoalId) => {
        const id = generateId('goal');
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

        useSyncStore.getState().enqueue('goals', 'upsert', id, newGoal);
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
            
            useSyncStore.getState().enqueue('goals', 'upsert', id, goals[idx]);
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


      setHydrated: () => set({ hydrated: true }),

      initializeSync: () => {
        registerPullHandler('goals', (row: Record<string, unknown>) => {
          set((state) => {
            const nextItems = applyLwwUpdate(state.goals, row);
            return nextItems ? { goals: nextItems } : state;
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
