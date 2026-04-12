/**
 * Workout store — manages the active workout session and workout history.
 *
 * Persisted to AsyncStorage via Zustand to survive app restarts and backgrounding.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Workout, WorkoutExercise, WorkoutSet, Template, PersonalRecord, PRType, HeartRateReading } from '@/types';
import { useSettingsStore } from './settingsStore';

interface WorkoutStore {
  activeWorkout: Workout | null;
  history: Workout[];
  personalRecords: PersonalRecord[];
  hydrated: boolean;

  // Rest Timer State
  restTimerEnd: number | null;
  restTimerDuration: number | null;

  // Active Workout Actions
  startEmptyWorkout: () => void;
  startWorkoutFromTemplate: (template: Template) => void;
  updateActiveWorkout: (updates: Partial<Workout>) => void;
  addExerciseToActiveWorkout: (exerciseId: string, defaultSets?: number, defaultReps?: number, defaultDuration?: number) => void;
  removeExerciseFromActiveWorkout: (workoutExerciseId: string) => void;
  updateSet: (workoutExerciseId: string, setId: string, updates: Partial<WorkoutSet>) => void;
  addSet: (workoutExerciseId: string) => void;
  removeSet: (workoutExerciseId: string, setId: string) => void;
  finishWorkout: () => string | undefined;
  discardWorkout: () => void;
  updateHistoryWorkout: (workoutId: string, updates: Partial<Workout>) => void;
  addHeartRateReading: (reading: HeartRateReading) => void;

  startRestTimer: (seconds: number) => void;
  clearRestTimer: () => void;

  setHydrated: () => void;
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

export const useWorkoutStore = create<WorkoutStore>()(
  persist(
    (set, get) => ({
      activeWorkout: null,
      history: [],
      personalRecords: [],
      hydrated: false,
      restTimerEnd: null,
      restTimerDuration: null,

      startRestTimer: (seconds) => {
        set({ 
          restTimerDuration: seconds,
          restTimerEnd: Date.now() + seconds * 1000,
        });
      },

      clearRestTimer: () => {
        set({ restTimerEnd: null, restTimerDuration: null });
      },

      startEmptyWorkout: () => {
        const newWorkout: Workout = {
          id: generateId('wk'),
          startedAt: Date.now(),
          exercises: [],
          name: 'Empty Workout',
        };
        set({ activeWorkout: newWorkout, restTimerEnd: null, restTimerDuration: null });
      },

      startWorkoutFromTemplate: (template) => {
        const exercises: WorkoutExercise[] = template.exercises.map((tplEx, i) => {
          const sets: WorkoutSet[] = Array.from({ length: tplEx.defaultSets }).map((_, j) => ({
            id: generateId('set'),
            setNumber: j + 1,
            reps: tplEx.defaultReps,
            duration: tplEx.defaultDuration,
            completed: false,
            isWarmup: false,
          }));

          return {
            id: generateId('wkex'),
            exerciseId: tplEx.exerciseId,
            order: i,
            sets,
          };
        });

        const newWorkout: Workout = {
          id: generateId('wk'),
          name: template.name,
          templateId: template.id,
          startedAt: Date.now(),
          exercises,
        };

        set({ activeWorkout: newWorkout, restTimerEnd: null, restTimerDuration: null });
      },

      updateActiveWorkout: (updates) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;
        set({ activeWorkout: { ...activeWorkout, ...updates } });
      },

      addExerciseToActiveWorkout: (exerciseId, defaultSets = 3, defaultReps, defaultDuration) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;

        const sets: WorkoutSet[] = Array.from({ length: defaultSets }).map((_, j) => ({
          id: generateId('set'),
          setNumber: j + 1,
          reps: defaultReps,
          duration: defaultDuration,
          completed: false,
          isWarmup: false,
        }));

        const newExercise: WorkoutExercise = {
          id: generateId('wkex'),
          exerciseId,
          order: activeWorkout.exercises.length,
          sets,
        };

        set({
          activeWorkout: {
            ...activeWorkout,
            exercises: [...activeWorkout.exercises, newExercise],
          },
        });
      },

      removeExerciseFromActiveWorkout: (workoutExerciseId) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;

        const newExercises = activeWorkout.exercises.filter((ex) => ex.id !== workoutExerciseId);
        // re-order
        const reordered = newExercises.map((ex, i) => ({ ...ex, order: i }));

        set({
          activeWorkout: {
            ...activeWorkout,
            exercises: reordered,
          },
        });
      },

      updateSet: (workoutExerciseId, setId, updates) => {
        const { activeWorkout, startRestTimer } = get();
        if (!activeWorkout) return;

        let triggerRestTimer = false;

        const newExercises = activeWorkout.exercises.map((ex) => {
          if (ex.id !== workoutExerciseId) return ex;
          
          const newSets = ex.sets.map((s) => {
            if (s.id === setId) {
              const prevCompleted = s.completed;
              const nextCompleted = updates.completed ?? s.completed;
              if (!prevCompleted && nextCompleted) {
                triggerRestTimer = true;
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
              }
              return { ...s, ...updates };
            }
            return s;
          });

          return { ...ex, sets: newSets };
        });

        set({
          activeWorkout: {
            ...activeWorkout,
            exercises: newExercises,
          },
        });

        // Trigger rest timer after a successful completion mark
        if (triggerRestTimer) {
          const { userProfile } = useSettingsStore.getState();
          startRestTimer(userProfile.restTimerDefault);
        }
      },

      addSet: (workoutExerciseId) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

        const newExercises = activeWorkout.exercises.map((ex) => {
          if (ex.id !== workoutExerciseId) return ex;
          const lastSet = ex.sets[ex.sets.length - 1];
          const newSet: WorkoutSet = {
            id: generateId('set'),
            setNumber: ex.sets.length + 1,
            reps: lastSet?.reps,
            weight: lastSet?.weight,
            duration: lastSet?.duration,
            completed: false,
            isWarmup: false,
          };
          return { ...ex, sets: [...ex.sets, newSet] };
        });

        set({
          activeWorkout: {
            ...activeWorkout,
            exercises: newExercises,
          },
        });
      },

      removeSet: (workoutExerciseId, setId) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;

        const newExercises = activeWorkout.exercises.map((ex) => {
          if (ex.id !== workoutExerciseId) return ex;
          const filteredSets = ex.sets.filter((s) => s.id !== setId);
          // Re-number
          const renumbered = filteredSets.map((s, i) => ({ ...s, setNumber: i + 1 }));
          return { ...ex, sets: renumbered };
        });

        set({
          activeWorkout: {
            ...activeWorkout,
            exercises: newExercises,
          },
        });
      },

      finishWorkout: () => {
        const { activeWorkout, history, personalRecords } = get();
        if (!activeWorkout) return undefined;

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

        // Clean up empty sets (not completed) before saving
        const cleanedExercises = activeWorkout.exercises.map(ex => ({
          ...ex,
          sets: ex.sets.filter(s => s.completed)
        })).filter(ex => ex.sets.length > 0);

        const completedAt = Date.now();
        const durationSeconds = Math.floor((completedAt - activeWorkout.startedAt) / 1000);

        // Calculate Average Heart Rate and Calories
        let avgHR = 0;
        let calories = 0;
        const readings = activeWorkout.heartRateReadings || [];
        
        if (readings.length > 0) {
          avgHR = readings.reduce((acc, r) => acc + r.hr, 0) / readings.length;
          
          const { userProfile } = useSettingsStore.getState();
          const age = userProfile.age || 30;
          const weight = userProfile.weight || 70;
          const gender = userProfile.gender || 'male';
          const durationMin = durationSeconds / 60;

          // Keytel formula
          if (gender === 'male') {
            calories = ((-55.0969 + (0.6309 * avgHR) + (0.1988 * weight) + (0.2017 * age)) / 4.184) * durationMin;
          } else {
            calories = ((-20.4022 + (0.4472 * avgHR) - (0.1263 * weight) + (0.074 * age)) / 4.184) * durationMin;
          }
        }

        const finishedWorkout: Workout = {
          ...activeWorkout,
          completedAt,
          duration: durationSeconds,
          exercises: cleanedExercises,
          calories: Math.round(calories),
        };

        // Calculate PRs
        let updatedPRs = [...personalRecords];
        
        cleanedExercises.forEach(ex => {
          const exerciseId = ex.exerciseId;
          
          let maxWeight = 0;
          let maxReps = 0;
          let maxDuration = 0;
          
          ex.sets.forEach(set => {
            if (set.weight && set.weight > maxWeight) maxWeight = set.weight;
            if (set.reps && set.reps > maxReps) maxReps = set.reps;
            if (set.duration && set.duration > maxDuration) maxDuration = set.duration;
          });

          const checkAndUpdatePR = (type: PRType, value: number) => {
            if (value <= 0) return;
            const existingPR = updatedPRs.find(pr => pr.exerciseId === exerciseId && pr.type === type);
            if (!existingPR || value > existingPR.value) {
              const newPR: PersonalRecord = {
                id: generateId('pr'),
                exerciseId,
                type,
                value,
                date: completedAt,
                workoutId: finishedWorkout.id,
              };
              if (existingPR) {
                updatedPRs = updatedPRs.map(pr => pr.id === existingPR.id ? newPR : pr);
              } else {
                updatedPRs.push(newPR);
              }
            }
          };

          checkAndUpdatePR('maxWeight', maxWeight);
          checkAndUpdatePR('maxReps', maxReps);
          checkAndUpdatePR('maxDuration', maxDuration);
        });

        set({
          history: [finishedWorkout, ...history],
          activeWorkout: null,
          personalRecords: updatedPRs,
        });

        return finishedWorkout.id;
      },

      updateHistoryWorkout: (workoutId, updates) => {
        const { history } = get();
        const updatedHistory = history.map((wk) =>
          wk.id === workoutId ? { ...wk, ...updates } : wk
        );
        set({ history: updatedHistory });
      },

      addHeartRateReading: (reading) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;

        const readings = activeWorkout.heartRateReadings || [];
        set({
          activeWorkout: {
            ...activeWorkout,
            heartRateReadings: [...readings, reading],
          },
        });
      },

      discardWorkout: () => {
        set({ activeWorkout: null });
      },

      setHydrated: () => {
        set({ hydrated: true });
      },
    }),
    {
      name: 'workout-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);
