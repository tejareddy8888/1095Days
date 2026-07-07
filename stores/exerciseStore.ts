/**
 * Exercise store — manages the exercise library.
 *
 * Uses Zustand with persist middleware (AsyncStorage) so custom exercises
 * survive app restarts. Seed exercises are merged on initialization.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Exercise, ExerciseCategory, MuscleGroup, EquipmentType, ExerciseType } from '@/types';
import { seedExercises } from '@/data/exercises';
import { useSyncStore, registerPullHandler } from './syncStore';

// ─── Filter types ──────────────────────────────────────────────────

export interface ExerciseFilters {
  search: string;
  category: ExerciseCategory | 'all';
  muscleGroup: MuscleGroup | 'all';
  equipment: EquipmentType | 'all';
  exerciseType: ExerciseType | 'all';
}

const defaultFilters: ExerciseFilters = {
  search: '',
  category: 'all',
  muscleGroup: 'all',
  equipment: 'all',
  exerciseType: 'all',
};

// ─── Store interface ───────────────────────────────────────────────

interface ExerciseStore {
  /** All exercises (seed + custom) */
  exercises: Exercise[];
  /** Custom exercises only (persisted) */
  customExercises: Exercise[];
  /** Active filters */
  filters: ExerciseFilters;
  /** Whether the store has been hydrated from storage */
  hydrated: boolean;

  // Actions
  setFilter: <K extends keyof ExerciseFilters>(key: K, value: ExerciseFilters[K]) => void;
  resetFilters: () => void;
  addCustomExercise: (exercise: Omit<Exercise, 'id' | 'isCustom' | 'images' | 'updatedAt'>) => Exercise;
  deleteCustomExercise: (id: string) => void;
  getExerciseById: (id: string) => Exercise | undefined;
  getFilteredExercises: () => Exercise[];
  setHydrated: () => void;
  initializeSync: () => void;
}

/** Generate a unique ID for custom exercises */
function generateId(): string {
  return `custom_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/** Filter exercises by current filters */
function applyFilters(exercises: Exercise[], filters: ExerciseFilters): Exercise[] {
  let result = exercises;

  // Text search
  if (filters.search.trim()) {
    const query = filters.search.toLowerCase().trim();
    result = result.filter(
      (ex) =>
        ex.name.toLowerCase().includes(query) ||
        ex.primaryMuscles.some((m) => m.toLowerCase().includes(query)) ||
        ex.equipment?.toLowerCase().includes(query)
    );
  }

  // Category filter
  if (filters.category !== 'all') {
    result = result.filter((ex) => ex.category === filters.category);
  }

  // Muscle group filter
  if (filters.muscleGroup !== 'all') {
    result = result.filter(
      (ex) =>
        ex.primaryMuscles.includes(filters.muscleGroup as MuscleGroup) ||
        ex.secondaryMuscles.includes(filters.muscleGroup as MuscleGroup)
    );
  }

  // Equipment filter
  if (filters.equipment !== 'all') {
    result = result.filter((ex) => ex.equipment === filters.equipment);
  }

  // Exercise type filter
  if (filters.exerciseType !== 'all') {
    result = result.filter((ex) => ex.exerciseType === filters.exerciseType);
  }

  // Sort alphabetically
  result.sort((a, b) => a.name.localeCompare(b.name));

  return result;
}

export const useExerciseStore = create<ExerciseStore>()(
  persist(
    (set, get) => ({
      exercises: seedExercises,
      customExercises: [],
      filters: defaultFilters,
      hydrated: false,

      setFilter: (key, value) => {
        set((state) => ({
          filters: { ...state.filters, [key]: value },
        }));
      },

      resetFilters: () => {
        set({ filters: defaultFilters });
      },

      addCustomExercise: (exerciseData) => {
        const newExercise: Exercise = {
          ...exerciseData,
          id: generateId(),
          isCustom: true,
          images: [],
          updatedAt: Date.now(),
        };

        set((state) => ({
          customExercises: [...state.customExercises, newExercise],
          exercises: [...seedExercises, ...state.customExercises, newExercise],
        }));

        useSyncStore.getState().enqueue('exercises', 'upsert', newExercise.id, newExercise as unknown as Record<string, unknown>);

        return newExercise;
      },

      deleteCustomExercise: (id) => {
        set((state) => {
          const updated = state.customExercises.filter((ex) => ex.id !== id);
          return {
            customExercises: updated,
            exercises: [...seedExercises, ...updated],
          };
        });
        useSyncStore.getState().enqueue('exercises', 'delete', id, undefined);
      },

      getExerciseById: (id) => {
        return get().exercises.find((ex) => ex.id === id);
      },

      getFilteredExercises: () => {
        const { exercises, filters } = get();
        return applyFilters(exercises, filters);
      },

      setHydrated: () => {
        // Merge seed + persisted custom exercises after hydration
        const { customExercises } = get();
        set({
          hydrated: true,
          exercises: [...seedExercises, ...customExercises],
        });
      },

      initializeSync: () => {
        registerPullHandler('exercises', (updates: any) => {
          if (!updates || updates.length === 0) return;
          set((state) => {
            let changed = false;
            const newCustom = [...state.customExercises];
            for (const update of updates) {
              const idx = newCustom.findIndex(e => e.id === update.recordId);
              if (update.operation === 'delete') {
                if (idx >= 0) {
                  newCustom.splice(idx, 1);
                  changed = true;
                }
              } else {
                const payload = update.payload as Exercise;
                if (idx >= 0) {
                  const currentUpdatedAt = newCustom[idx].updatedAt || 0;
                  const newUpdatedAt = payload.updatedAt || 0;
                  if (newUpdatedAt > currentUpdatedAt) {
                    newCustom[idx] = payload;
                    changed = true;
                  }
                } else {
                  newCustom.push(payload);
                  changed = true;
                }
              }
            }
            if (!changed) return state;
            return {
              customExercises: newCustom,
              exercises: [...seedExercises, ...newCustom],
            };
          });
        });
      },
    }),
    {
      name: 'exercise-store',
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist custom exercises, not the full list or filters
      partialize: (state) => ({
        customExercises: state.customExercises,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);
