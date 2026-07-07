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
import { useBLEStore } from './bleStore';
import { startWorkoutForegroundService, stopWorkoutForegroundService } from '@/utils/notifications';
import { saveWorkoutToHealthKit } from '@/utils/healthKit';
import { saveTimeSeriesChunks } from '@/utils/timeSeriesCache';
import { useSyncStore, registerPullHandler } from './syncStore';

interface WorkoutStore {
  activeWorkout: Workout | null;
  history: Workout[];
  draftWorkouts: Workout[];
  personalRecords: PersonalRecord[];
  lastFinishedWorkoutId: string | null;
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
  reorderExercises: (exercises: WorkoutExercise[]) => void;
  updateSet: (workoutExerciseId: string, setId: string, updates: Partial<WorkoutSet>) => void;
  autoFillFromPrevious: (workoutExerciseId: string, previousExercise: WorkoutExercise) => void;
  addSet: (workoutExerciseId: string) => void;
  removeSet: (workoutExerciseId: string, setId: string) => void;
  pauseWorkout: () => void;
  resumeWorkout: (workoutId: string) => void;
  discardDraft: (workoutId: string) => void;
  finishWorkout: () => string | undefined;
  discardWorkout: () => void;
  updateHistoryWorkout: (workoutId: string, updates: Partial<Workout>) => void;
  addHeartRateReading: (reading: HeartRateReading) => void;
  clearLastFinishedWorkout: () => void;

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
      draftWorkouts: [],
      personalRecords: [],
      lastFinishedWorkoutId: null,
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
          updatedAt: Date.now(),
        };
        set({ activeWorkout: newWorkout, restTimerEnd: null, restTimerDuration: null });
        startWorkoutForegroundService('Empty Workout').catch(console.error);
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
          updatedAt: Date.now(),
        };

        set({ activeWorkout: newWorkout, restTimerEnd: null, restTimerDuration: null });
        startWorkoutForegroundService(template.name).catch(console.error);
      },

      updateActiveWorkout: (updates) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;
        set({ activeWorkout: { ...activeWorkout, ...updates } });
      },

      autoFillFromPrevious: (workoutExerciseId, previousExercise) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

        const newExercises = activeWorkout.exercises.map((ex) => {
          if (ex.id !== workoutExerciseId) return ex;
          
          const newSets: WorkoutSet[] = previousExercise.sets.map((ps, i) => ({
            id: generateId('set'),
            setNumber: i + 1,
            reps: ps.reps,
            weight: ps.weight,
            weightUnit: ps.weightUnit,
            weightString: ps.weightString,
            duration: ps.duration,
            distance: ps.distance,
            completed: false,
            isWarmup: ps.isWarmup,
            type: ps.type,
          }));

          return { ...ex, sets: newSets };
        });

        set({
          activeWorkout: {
            ...activeWorkout,
            exercises: newExercises,
          },
        });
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

      reorderExercises: (exercises) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;

        // Ensure order field is correct
        const reordered = exercises.map((ex, i) => ({ ...ex, order: i }));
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

      pauseWorkout: () => {
        const { activeWorkout, draftWorkouts } = get();
        if (!activeWorkout) return;

        const pausedWorkout: Workout = {
          ...activeWorkout,
          isDraft: true,
          pausedAt: Date.now(),
        };

        set({
          activeWorkout: null,
          draftWorkouts: [pausedWorkout, ...draftWorkouts],
          restTimerEnd: null,
          restTimerDuration: null,
        });

        startWorkoutForegroundService(
          pausedWorkout.name || 'Workout', 
          undefined, 
          true, 
          undefined, 
          pausedWorkout.startedAt + (pausedWorkout.totalPausedDuration || 0)
        ).catch(console.error);
      },

      resumeWorkout: (workoutId) => {
        const { draftWorkouts, activeWorkout } = get();
        const workoutToResume = draftWorkouts.find(w => w.id === workoutId);
        
        if (!workoutToResume) return;

        // If there's already an active workout, pause it first
        if (activeWorkout) {
          get().pauseWorkout();
        }

        const now = Date.now();
        const pausedDuration = workoutToResume.pausedAt 
          ? now - workoutToResume.pausedAt 
          : 0;

        const resumedWorkout: Workout = {
          ...workoutToResume,
          isDraft: false,
          pausedAt: undefined,
          totalPausedDuration: (workoutToResume.totalPausedDuration || 0) + pausedDuration,
        };

        set({
          activeWorkout: resumedWorkout,
          draftWorkouts: get().draftWorkouts.filter(w => w.id !== workoutId),
        });

        const readings = resumedWorkout.heartRateReadings || [];
        const lastHR = readings.length > 0 ? readings[readings.length - 1].hr : undefined;
        startWorkoutForegroundService(
          resumedWorkout.name || 'Empty Workout', 
          lastHR, 
          false, 
          undefined, 
          resumedWorkout.startedAt + (resumedWorkout.totalPausedDuration || 0)
        ).catch(console.error);
      },

      discardDraft: (workoutId) => {
        set({
          draftWorkouts: get().draftWorkouts.filter(w => w.id !== workoutId),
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
        const durationSeconds = Math.floor((completedAt - activeWorkout.startedAt - (activeWorkout.totalPausedDuration || 0)) / 1000);

        const readings = activeWorkout.heartRateReadings || [];
        let peakHR = 0;
        if (readings.length > 0) {
          peakHR = Math.max(...readings.map((r) => r.hr));
        }

        // Calculate HRV (RMSSD) from all RR intervals collected
        let hrvRMSSD = 0;
        const allRR = readings.flatMap((r) => r.rrIntervals || []);
        if (allRR.length > 1) {
          let sumSquaredDiffs = 0;
          for (let i = 1; i < allRR.length; i++) {
            const diff = allRR[i] - allRR[i - 1];
            sumSquaredDiffs += diff * diff;
          }
          hrvRMSSD = Math.sqrt(sumSquaredDiffs / (allRR.length - 1));
        }

        const finishedWorkout: Workout = {
          ...activeWorkout,
          completedAt,
          duration: durationSeconds,
          exercises: cleanedExercises,
          calories: activeWorkout.calories ? Math.round(activeWorkout.calories) : 0,
          trimp: activeWorkout.trimp ? Math.round(activeWorkout.trimp * 10) / 10 : 0,
          peakHR,
          hrvRMSSD: Math.round(hrvRMSSD * 10) / 10,
        };

        // Sync to HealthKit if enabled
        const { userProfile } = useSettingsStore.getState();
        if (userProfile.healthKitEnabled) {
          saveWorkoutToHealthKit(finishedWorkout).catch(console.error);
        }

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
                id: existingPR ? existingPR.id : generateId('pr'),
                exerciseId,
                type,
                value,
                date: completedAt,
                workoutId: finishedWorkout.id,
                updatedAt: Date.now(),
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

        const hrReadings = finishedWorkout.heartRateReadings || [];
        if (hrReadings.length > 0) {
          saveTimeSeriesChunks(finishedWorkout.id, 'workout', 'hr', hrReadings).catch(console.error);
        }

        const strippedWorkout = {
          ...finishedWorkout,
          heartRateReadings: undefined,
          updatedAt: Date.now(),
        };

        useSyncStore.getState().enqueue('workouts', 'upsert', strippedWorkout.id, strippedWorkout as any);

        updatedPRs.forEach(pr => {
          if (pr.workoutId === finishedWorkout.id) {
            useSyncStore.getState().enqueue('personal_records', 'upsert', pr.id, pr as any);
          }
        });

        set({
          history: [strippedWorkout, ...history],
          activeWorkout: null,
          personalRecords: updatedPRs,
          lastFinishedWorkoutId: finishedWorkout.id,
        });

        stopWorkoutForegroundService().catch(console.error);

        return finishedWorkout.id;
      },

      updateHistoryWorkout: (workoutId, updates) => {
        const { history } = get();
        const updatedHistory = history.map((wk) => {
          if (wk.id === workoutId) {
            const updated = { ...wk, ...updates, updatedAt: Date.now() };
            const strippedWorkout = {
              ...updated,
              heartRateReadings: undefined,
            };
            useSyncStore.getState().enqueue('workouts', 'upsert', strippedWorkout.id, strippedWorkout as any);
            return updated;
          }
          return wk;
        });
        set({ history: updatedHistory });
      },

      addHeartRateReading: (reading) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;

        const readings = activeWorkout.heartRateReadings || [];
        const newReadings = [...readings, reading];
        
        let liveCalories = activeWorkout.calories || 0;
        let liveTrimp = activeWorkout.trimp || 0;

        if (newReadings.length > 1) {
          const lastReading = newReadings[newReadings.length - 2];
          const timeDiffMins = (reading.timestamp - lastReading.timestamp) / 60000;
          
          if (timeDiffMins > 0 && timeDiffMins < 5) {
            const { userProfile } = useSettingsStore.getState();
            const age = userProfile.age || 30;
            const weight = userProfile.weight || 70;
            const gender = userProfile.gender || 'male';
            const rhr = userProfile.restingHeartRate || 60;
            const mhr = userProfile.maxHeartRate || (220 - age);

            let calDiff = 0;
            if (gender === 'male') {
              calDiff = ((-55.0969 + (0.6309 * reading.hr) + (0.1988 * weight) + (0.2017 * age)) / 4.184) * timeDiffMins;
            } else {
              calDiff = ((-20.4022 + (0.4472 * reading.hr) - (0.1263 * weight) + (0.074 * age)) / 4.184) * timeDiffMins;
            }
            if (calDiff > 0) liveCalories += calDiff;

            // Intensity calculation using Karvonen formula if RHR is available
            const hrr = mhr - rhr;
            const intensity = hrr > 0 ? (reading.hr - rhr) / hrr : (reading.hr / mhr);
            
            let zoneWeight = 0;
            if (intensity >= 0.9) zoneWeight = 5;
            else if (intensity >= 0.8) zoneWeight = 4;
            else if (intensity >= 0.7) zoneWeight = 3;
            else if (intensity >= 0.6) zoneWeight = 2;
            else if (intensity >= 0.5) zoneWeight = 1;
            
            liveTrimp += zoneWeight * timeDiffMins;
          }
        }

        set({
          activeWorkout: {
            ...activeWorkout,
            heartRateReadings: newReadings,
            calories: liveCalories,
            trimp: liveTrimp,
          },
        });
      },

      discardWorkout: () => {
        set({ activeWorkout: null });
        stopWorkoutForegroundService().catch(console.error);
      },

      clearLastFinishedWorkout: () => {
        set({ lastFinishedWorkoutId: null });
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

// ─── Background-safe HR recording ──────────────────────────────────────
// Record heart-rate into the active workout on every Polar H10 notification
// (throttled to ~5s). This is driven by the BLE store rather than a screen
// timer, so it keeps recording while the app is backgrounded (iOS
// `bluetooth-central` mode wakes us for each notification). Throttling is keyed
// off the last recorded reading, so it resets naturally per workout.
const HR_RECORD_INTERVAL_MS = 5000;
useBLEStore.subscribe((state, prev) => {
  const hr = state.heartRate;
  if (hr <= 0 || hr === prev.heartRate) return;

  const active = useWorkoutStore.getState().activeWorkout;
  if (!active) return;

  const readings = active.heartRateReadings || [];
  const last = readings[readings.length - 1];
  const now = Date.now();
  if (last && now - last.timestamp < HR_RECORD_INTERVAL_MS) return;

  const { rrIntervals, clearRRIntervals } = useBLEStore.getState();
  useWorkoutStore.getState().addHeartRateReading({
    timestamp: now,
    hr,
    rrIntervals: [...rrIntervals],
  });
  clearRRIntervals();
});

registerPullHandler('workouts', (row) => {
  const { history } = useWorkoutStore.getState();
  const existingIndex = history.findIndex((w) => w.id === row.id);
  const incoming = row as unknown as Workout;
  
  if (existingIndex >= 0) {
    const existing = history[existingIndex];
    const currentUpdatedAt = existing.updatedAt || 0;
    const newUpdatedAt = incoming.updatedAt || 0;
    if (newUpdatedAt > currentUpdatedAt) {
      const newHistory = [...history];
      newHistory[existingIndex] = { ...existing, ...incoming };
      useWorkoutStore.setState({ history: newHistory });
    }
  } else {
    useWorkoutStore.setState({ history: [incoming, ...history] });
  }
});

registerPullHandler('personal_records', (row) => {
  const { personalRecords } = useWorkoutStore.getState();
  const existingIndex = personalRecords.findIndex((pr) => pr.id === row.id);
  const incoming = row as unknown as PersonalRecord;
  
  if (existingIndex >= 0) {
    const existing = personalRecords[existingIndex];
    const currentUpdatedAt = existing.updatedAt || 0;
    const newUpdatedAt = incoming.updatedAt || 0;
    if (newUpdatedAt > currentUpdatedAt) {
      const newRecords = [...personalRecords];
      newRecords[existingIndex] = { ...existing, ...incoming };
      useWorkoutStore.setState({ personalRecords: newRecords });
    }
  } else {
    useWorkoutStore.setState({ personalRecords: [incoming, ...personalRecords] });
  }
});
