import HealthKit from 'react-native-health';
import { Platform } from 'react-native';
import { Workout, HeartRateReading } from '@/types';
import { HealthActivity, HealthPermission, HealthUnit } from 'react-native-health';

/**
 * Wrapper to convert callback-based HealthKit methods to Promises
 * Fixed to handle the specific callback signatures
 */
const callHealthKitMethod = <T>(method: any, options: any): Promise<T> => {
  return new Promise((resolve, reject) => {
    method(options, (error: string, result: T) => {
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

  return new Promise((resolve) => {
    HealthKit.isAvailable((error: Object, available: boolean) => {
      if (error || !available) {
        console.error('HealthKit is not available on this device');
        resolve(false);
        return;
      }

      const permissions = {
        permissions: {
          read: [
            HealthPermission.Workout,
            HealthPermission.ActiveEnergyBurned,
            HealthPermission.HeartRate,
            HealthPermission.HeartRateVariability,
            HealthPermission.BodyMass,
            HealthPermission.Weight
          ],
          write: [
            HealthPermission.Workout,
            HealthPermission.ActiveEnergyBurned,
            HealthPermission.HeartRate,
            HealthPermission.HeartRateVariability,
            HealthPermission.BodyMass,
            HealthPermission.Weight
          ]
        }
      };

      HealthKit.initHealthKit(permissions, (initError: string) => {
        if (initError) {
          console.error('Error requesting HealthKit permissions:', initError);
          resolve(false);
        } else {
          resolve(true);
        }
      });
    });
  });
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
      energyBurned: workout.calories || 0,
      metadata: {
        source: 'FitnessTrackerApp',
        notes: workout.notes || '',
      },
    };

    await callHealthKitMethod<any>(HealthKit.saveWorkout, workoutData);

    // Also save as a separate sample for the activity chart in Health app
    if (workout.calories !== undefined && workout.calories > 0) {
      await callHealthKitMethod<any>((HealthKit as any).saveQuantitySample, {
        type: 'ActiveEnergyBurned',
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        quantity: workout.calories,
        unit: HealthUnit.kilocalorie,
      });
    }

    if (workout.heartRateReadings && workout.heartRateReadings.length > 0) {
      await saveHeartRateSamplesInBatches(workout.heartRateReadings);
    }

    if (workout.hrvRMSSD !== undefined && workout.hrvRMSSD > 0) {
      await callHealthKitMethod<any>((HealthKit as any).saveQuantitySample, {
        type: 'HeartRateVariability',
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        quantity: workout.hrvRMSSD / 1000,
        unit: HealthUnit.second,
      });
    }

    return true;
  } catch (error) {
    console.error('Error saving workout to HealthKit:', error);
    return false;
  }
};

/**
 * Save heart rate samples in batches efficiently
 */
const saveHeartRateSamplesInBatches = async (
  readings: HeartRateReading[]
): Promise<void> => {
  const batchSize = 50;
  for (let i = 0; i < readings.length; i += batchSize) {
    const batch = readings.slice(i, i + batchSize);
    await Promise.all(
      batch.map((reading) => 
        callHealthKitMethod<any>((HealthKit as any).saveQuantitySample, {
          type: 'HeartRate',
          startDate: new Date(reading.timestamp).toISOString(),
          endDate: new Date(reading.timestamp).toISOString(),
          quantity: reading.hr,
          unit: HealthUnit.count,
        })
      )
    );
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
      unit: unit === 'kg' ? 'kg' : HealthUnit.pound,
      startDate: new Date(date).toISOString(),
      endDate: new Date(date).toISOString(),
    };

    await callHealthKitMethod<any>(HealthKit.saveWeight, options);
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
