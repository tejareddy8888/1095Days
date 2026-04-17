import HealthKit from 'react-native-health';
import { Platform } from 'react-native';
import { Workout, HeartRateReading } from '@/types';
import { HealthActivity, HealthPermission, HealthUnit } from 'react-native-health';

/**
 * Wrapper to convert callback-based HealthKit methods to Promises
 * Fixed to handle the specific callback signatures
 */
const callHealthKitMethod = <T>(method: (options: any, callback: (error: string, result: T) => void) => void, options: any): Promise<T> => {
  return new Promise((resolve, reject) => {
    method(options, (error, result) => {
      if (error) {
        reject(new Error(error));
      } else {
        resolve(result as T);
      }
    });
  });
};

/**
 * Request permissions for HealthKit data types we need
 */
export const requestHealthKitPermissions = async (): Promise<boolean> => {
  if (Platform.OS !== 'ios') return false;

  try {
    // Define the data types we want to access
    const permissions = {
      permissions: {
        read: [
          HealthPermission.Workout,
          HealthPermission.ActiveEnergyBurned,
          HealthPermission.HeartRate,
          HealthPermission.HeartRateVariability,
          HealthPermission.BodyMass
        ],
        write: [
          HealthPermission.Workout,
          HealthPermission.ActiveEnergyBurned,
          HealthPermission.HeartRate,
          HealthPermission.HeartRateVariability,
          HealthPermission.BodyMass
        ]
      }
    };

    // Request authorization using initHealthKit
    return new Promise((resolve) => {
      HealthKit.initHealthKit(permissions, (error: any) => {
        if (error) {
          console.error('Error requesting HealthKit permissions:', error);
          resolve(false);
        } else {
          resolve(true);
        }
      });
    });
  } catch (error) {
    console.error('Error requesting HealthKit permissions:', error);
    return false;
  }
};

/**
 * Save a workout to HealthKit
 * @param workout The workout object to save
 */
export const saveWorkoutToHealthKit = async (
  workout: Workout
): Promise<boolean> => {
  if (Platform.OS !== 'ios') return false;

  try {
    const hasPermissions = await requestHealthKitPermissions();
    if (!hasPermissions) return false;

    const startDate = new Date(workout.startedAt);
    const endDate = workout.completedAt 
      ? new Date(workout.completedAt) 
      : new Date(Date.now());

    const workoutType = HealthActivity.FunctionalStrengthTraining;

    const workoutData = {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      type: workoutType,
      metadata: {
        source: 'FitnessTrackerApp',
        notes: workout.notes || '',
      },
    };

    await callHealthKitMethod<void>(HealthKit.saveWorkout, workoutData);

    if (workout.calories !== undefined && workout.calories > 0) {
      await callHealthKitMethod<void>(HealthKit.saveQuantitySample, {
        type: 'activeEnergyBurned',
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        quantity: workout.calories,
        unit: HealthUnit.kilocalorie,
        metadata: {
          source: 'FitnessTrackerApp',
          workoutName: workout.name || 'Workout',
        },
      });
    }

    if (workout.heartRateReadings && workout.heartRateReadings.length > 0) {
      await saveHeartRateSamplesInBatches(workout.heartRateReadings, startDate, endDate);
    }

    if (workout.hrvRMSSD !== undefined && workout.hrvRMSSD > 0) {
      await callHealthKitMethod<void>(HealthKit.saveQuantitySample, {
        type: 'heartRateVariabilitySDNN',
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        quantity: workout.hrvRMSSD / 1000,
        unit: HealthUnit.second,
        metadata: {
          source: 'FitnessTrackerApp',
        },
      });
    }

    return true;
  } catch (error) {
    console.error('Error saving workout to HealthKit:', error);
    return false;
  }
};

/**
 * Save heart rate samples in batches
 */
const saveHeartRateSamplesInBatches = async (
  readings: HeartRateReading[],
  startDate: Date,
  endDate: Date
): Promise<void> => {
  const batchSize = 20;
  for (let i = 0; i < readings.length; i += batchSize) {
    const batch = readings.slice(i, i + batchSize);
    for (const reading of batch) {
      await callHealthKitMethod<void>(HealthKit.saveQuantitySample, {
        type: 'heartRate',
        startDate: new Date(reading.timestamp).toISOString(),
        endDate: new Date(reading.timestamp).toISOString(),
        quantity: reading.hr,
        unit: HealthUnit.count,
        metadata: {
          source: 'FitnessTrackerApp',
        },
      });
    }
  }
};

/**
 * Save weight to HealthKit
 */
export const saveWeightToHealthKit = async (
  weight: number,
  unit: 'kg' | 'lbs',
  date: number = Date.now()
): Promise<boolean> => {
  if (Platform.OS !== 'ios') return false;

  try {
    const hasPermissions = await requestHealthKitPermissions();
    if (!hasPermissions) return false;

    const options = {
      value: weight,
      unit: unit === 'kg' ? HealthUnit.kg : HealthUnit.pound,
      startDate: new Date(date).toISOString(),
      endDate: new Date(date).toISOString(),
    };

    await callHealthKitMethod<void>(HealthKit.saveWeight, options);
    return true;
  } catch (error) {
    console.error('Error saving weight to HealthKit:', error);
    return false;
  }
};

/**
 * Save multiple weight logs to HealthKit
 */
export const syncWeightHistoryToHealthKit = async (
  logs: any[]
): Promise<number> => {
  if (Platform.OS !== 'ios') return 0;
  try {
    const hasPermissions = await requestHealthKitPermissions();
    if (!hasPermissions) return 0;

    let count = 0;
    for (const log of logs) {
      try {
        await saveWeightToHealthKit(log.weight, log.unit as 'kg' | 'lbs', log.date);
        count++;
      } catch (e) {
        console.error(`Failed to sync weight log ${log.id}:`, e);
      }
    }
    return count;
  } catch (error) {
    console.error('Error syncing weight history:', error);
    return 0;
  }
};

/**
 * Save multiple workouts to HealthKit
 */
export const syncWorkoutHistoryToHealthKit = async (
  workouts: Workout[]
): Promise<number> => {
  if (Platform.OS !== 'ios') return 0;
  try {
    const hasPermissions = await requestHealthKitPermissions();
    if (!hasPermissions) return 0;

    let count = 0;
    for (const workout of workouts) {
      try {
        await saveWorkoutToHealthKit(workout);
        count++;
      } catch (e) {
        console.error(`Failed to sync workout ${workout.id}:`, e);
      }
    }
    return count;
  } catch (error) {
    console.error('Error syncing workout history:', error);
    return 0;
  }
};
