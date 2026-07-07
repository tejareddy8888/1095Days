import { useWorkoutStore } from '../stores/workoutStore';
import { useSyncStore } from '../stores/syncStore';
import * as tsc from '../utils/timeSeriesCache';

jest.mock('../stores/syncStore', () => ({
  useSyncStore: { getState: jest.fn(() => ({ enqueue: jest.fn() })) },
  registerPullHandler: jest.fn()
}));
jest.spyOn(tsc, 'saveTimeSeriesChunks').mockImplementation(async () => {});

describe('workoutStore', () => {
  it('strips arrays and calls saveTimeSeriesChunks', () => {
    // Setup active workout
    useWorkoutStore.setState({ activeWorkout: { id: 'wk_1', startedAt: Date.now(), exercises: [], heartRateReadings: [{bpm: 100}] } as any });
    useWorkoutStore.getState().finishWorkout();
    
    expect(tsc.saveTimeSeriesChunks).toHaveBeenCalled();
    const history = useWorkoutStore.getState().history;
    expect(history[0].heartRateReadings).toBeUndefined(); // Should be stripped
  });
});
