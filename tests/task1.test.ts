// tests/task1.test.ts
import { WeightLog, Template, Exercise, Workout, HikeData, PersonalRecord } from '../types';

describe('Types', () => {
  it('should require updatedAt on all synced entities', () => {
    const wl: WeightLog = { id: 'wl_1', weight: 70, unit: 'kg', date: 123, updatedAt: 123 };
    const t: Template = { id: 't_1', name: 'A', exercises: [], createdAt: 1, updatedAt: 1 };
    const e: Exercise = { id: 'e_1', name: 'E', force: null, level: 'beginner', mechanic: null, equipment: null, primaryMuscles: [], secondaryMuscles: [], instructions: [], category: 'strength', images: [], isCustom: true, exerciseType: 'strength', updatedAt: 1 };
    const w: Workout = { id: 'wk_1', name: 'W', startedAt: 1, completedAt: 1, duration: 1, exercises: [], notes: '', calories: 1, trimp: 1, peakHR: 1, hrvRMSSD: 1, rpe: 1, templateId: 't_1', updatedAt: 1 };
    const h: HikeData = { id: 'hk_1', name: 'H', startedAt: 1, completedAt: 1, duration: 1, totalDistance: 1, elevationGain: 1, elevationLoss: 1, averageSpeed: 1, averagePace: 1, peakHR: 1, averageHeartRate: 1, calories: 1, trimp: 1, hrvRMSSD: 1, notes: '', route: [], maxAltitude: null, minAltitude: null, currentAltitude: null, currentSpeed: 1, heartRateReadings: [], isPaused: false, totalPausedDuration: 0, updatedAt: 1 };
    const pr: PersonalRecord = { id: 'pr_1', exerciseId: 'e_1', type: 'maxWeight', value: 100, date: 1, workoutId: 'wk_1', updatedAt: 1 };
    expect(wl).toBeDefined();
    expect(t).toBeDefined();
    expect(e).toBeDefined();
    expect(w).toBeDefined();
    expect(h).toBeDefined();
    expect(pr).toBeDefined();
  });
});
