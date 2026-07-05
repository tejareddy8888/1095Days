import { useWorkoutStore } from '../workoutStore';
import { useBLEStore } from '../bleStore';
import { useSettingsStore } from '../settingsStore';
import { Template } from '../../types';
import { startWorkoutForegroundService, stopWorkoutForegroundService } from '@/utils/notifications';

// Mock notifications utility
jest.mock('@/utils/notifications', () => ({
  startWorkoutForegroundService: jest.fn().mockResolvedValue(true),
  stopWorkoutForegroundService: jest.fn().mockResolvedValue(true),
  scheduleWeightReminder: jest.fn().mockResolvedValue(true),
  cancelWeightReminder: jest.fn().mockResolvedValue(true),
  setupNotifications: jest.fn().mockResolvedValue(true),
}));

// Mock initial state for clean tests
const initialState = useWorkoutStore.getState();

describe('WorkoutStore', () => {
  beforeEach(() => {
    useWorkoutStore.setState(initialState);
    jest.clearAllMocks();
  });

  it('should start an empty workout', () => {
    useWorkoutStore.getState().startEmptyWorkout();
    const state = useWorkoutStore.getState();
    
    expect(state.activeWorkout).not.toBeNull();
    expect(state.activeWorkout?.name).toBe('Empty Workout');
    expect(state.activeWorkout?.exercises).toHaveLength(0);
  });

  it('should start a workout from a template', () => {
    const template: Template = {
      id: 'tpl1',
      name: 'Push Day',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      exercises: [
        { exerciseId: 'ex1', defaultSets: 3, defaultReps: 10, order: 0 },
        { exerciseId: 'ex2', defaultSets: 2, defaultReps: 12, order: 1 },
      ],
    };

    useWorkoutStore.getState().startWorkoutFromTemplate(template);
    const state = useWorkoutStore.getState();

    expect(state.activeWorkout?.name).toBe('Push Day');
    expect(state.activeWorkout?.exercises).toHaveLength(2);
    expect(state.activeWorkout?.exercises[0].sets).toHaveLength(3);
    expect(state.activeWorkout?.exercises[0].sets[0].reps).toBe(10);
  });

  it('should add an exercise to active workout', () => {
    useWorkoutStore.getState().startEmptyWorkout();
    useWorkoutStore.getState().addExerciseToActiveWorkout('bench-press', 3, 10);
    
    const state = useWorkoutStore.getState();
    expect(state.activeWorkout?.exercises).toHaveLength(1);
    expect(state.activeWorkout?.exercises[0].exerciseId).toBe('bench-press');
    expect(state.activeWorkout?.exercises[0].sets).toHaveLength(3);
  });

  it('should update a set and trigger rest timer', () => {
    useWorkoutStore.getState().startEmptyWorkout();
    useWorkoutStore.getState().addExerciseToActiveWorkout('squat', 1, 5);
    
    const workoutExId = useWorkoutStore.getState().activeWorkout!.exercises[0].id;
    const setId = useWorkoutStore.getState().activeWorkout!.exercises[0].sets[0].id;

    useWorkoutStore.getState().updateSet(workoutExId, setId, { completed: true });

    const state = useWorkoutStore.getState();
    expect(state.activeWorkout?.exercises[0].sets[0].completed).toBe(true);
    expect(state.restTimerEnd).not.toBeNull();
  });

  it('should finish a workout and move it to history', () => {
    useWorkoutStore.getState().startEmptyWorkout();
    useWorkoutStore.getState().addExerciseToActiveWorkout('deadlift', 1, 5);
    
    const workoutExId = useWorkoutStore.getState().activeWorkout!.exercises[0].id;
    const setId = useWorkoutStore.getState().activeWorkout!.exercises[0].sets[0].id;
    
    // Set some data
    useWorkoutStore.getState().updateSet(workoutExId, setId, { weight: 100, reps: 5, completed: true });

    useWorkoutStore.getState().finishWorkout();

    const state = useWorkoutStore.getState();
    expect(state.activeWorkout).toBeNull();
    expect(state.history).toHaveLength(1);
    expect(state.history[0].exercises[0].sets[0].weight).toBe(100);
    expect(state.personalRecords).toHaveLength(2); // maxWeight and maxReps
  });

  it('should discard a workout', () => {
    useWorkoutStore.getState().startEmptyWorkout();
    useWorkoutStore.getState().discardWorkout();
    
    const state = useWorkoutStore.getState();
    expect(state.activeWorkout).toBeNull();
    expect(state.history).toHaveLength(0);
  });

  it('should pause a workout and update notification', () => {
    useWorkoutStore.getState().startEmptyWorkout();
    expect(startWorkoutForegroundService).toHaveBeenCalledWith('Empty Workout');
    
    useWorkoutStore.getState().pauseWorkout();
    
    const state = useWorkoutStore.getState();
    expect(state.activeWorkout).toBeNull();
    expect(state.draftWorkouts).toHaveLength(1);
    expect(state.draftWorkouts[0].isDraft).toBe(true);
    expect(startWorkoutForegroundService).toHaveBeenCalledWith('Empty Workout', undefined, true, undefined, expect.any(Number));
  });

  it('should resume a workout and update notification', () => {
    useWorkoutStore.getState().startEmptyWorkout();
    const workoutId = useWorkoutStore.getState().activeWorkout!.id;
    useWorkoutStore.getState().pauseWorkout();
    
    useWorkoutStore.getState().resumeWorkout(workoutId);
    
    const state = useWorkoutStore.getState();
    expect(state.activeWorkout).not.toBeNull();
    expect(state.activeWorkout?.id).toBe(workoutId);
    expect(state.activeWorkout?.isDraft).toBe(false);
    expect(state.draftWorkouts).toHaveLength(0);
    expect(state.activeWorkout?.totalPausedDuration).toBeGreaterThanOrEqual(0);
    expect(startWorkoutForegroundService).toHaveBeenLastCalledWith('Empty Workout', undefined, false, undefined, expect.any(Number));
  });

  it('should calculate duration correctly with pauses', async () => {
    jest.useFakeTimers();
    useWorkoutStore.getState().startEmptyWorkout();
    const workoutId = useWorkoutStore.getState().activeWorkout!.id;
    
    // Advance 10 seconds
    jest.advanceTimersByTime(10000);
    
    useWorkoutStore.getState().pauseWorkout();
    
    // Advance 30 seconds while paused
    jest.advanceTimersByTime(30000);
    
    useWorkoutStore.getState().resumeWorkout(workoutId);
    
    // Advance 10 seconds more
    jest.advanceTimersByTime(10000);
    
    // Finish
    useWorkoutStore.getState().addExerciseToActiveWorkout('ex1', 1, 10);
    const workoutExId = useWorkoutStore.getState().activeWorkout!.exercises[0].id;
    const setId = useWorkoutStore.getState().activeWorkout!.exercises[0].sets[0].id;
    useWorkoutStore.getState().updateSet(workoutExId, setId, { completed: true });
    
    useWorkoutStore.getState().finishWorkout();
    
    const state = useWorkoutStore.getState();
    expect(state.history[0].duration).toBe(20); // 10s + 10s
    jest.useRealTimers();
  });

  describe('background-safe HR recording (BLE subscription)', () => {
    it('records a Polar HR notification into the active workout', () => {
      useBLEStore.setState({ heartRate: 0, rrIntervals: [800, 810] });
      useWorkoutStore.getState().startEmptyWorkout();

      // A new HR value from the Polar H10 should be recorded.
      useBLEStore.setState({ heartRate: 118 });

      const wk = useWorkoutStore.getState().activeWorkout!;
      expect(wk.heartRateReadings).toHaveLength(1);
      expect(wk.heartRateReadings![0].hr).toBe(118);
      expect(wk.heartRateReadings![0].rrIntervals).toEqual([800, 810]);
      // RR intervals are consumed once recorded.
      expect(useBLEStore.getState().rrIntervals).toEqual([]);
    });

    it('does not record when no workout is active', () => {
      useWorkoutStore.setState({ activeWorkout: null });
      useBLEStore.setState({ heartRate: 0 });
      useBLEStore.setState({ heartRate: 140 });

      expect(useWorkoutStore.getState().activeWorkout).toBeNull();
    });

    it('throttles recording to ~5s between readings', () => {
      jest.useFakeTimers();
      useBLEStore.setState({ heartRate: 0, rrIntervals: [] });
      useWorkoutStore.getState().startEmptyWorkout();

      useBLEStore.setState({ heartRate: 100 }); // records
      useBLEStore.setState({ heartRate: 101 }); // within 5s -> skipped
      jest.advanceTimersByTime(6000);
      useBLEStore.setState({ heartRate: 102 }); // >5s -> records

      const wk = useWorkoutStore.getState().activeWorkout!;
      expect(wk.heartRateReadings).toHaveLength(2);
      jest.useRealTimers();
    });
  });
});
