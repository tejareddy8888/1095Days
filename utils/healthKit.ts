import HealthKit from 'react-native-health';
import { Platform } from 'react-native';
import { Workout, HeartRateReading, HikeData } from '@/types';
import { HealthActivity, HealthPermission } from 'react-native-health';

/**
 * Wrapper to convert callback-based HealthKit methods to Promises.
 * Using 'any' for the result type to avoid strict matching issues with the library's
 * inconsistent callback signatures across different methods.
 */
const callHealthKitMethod = (method: any, options: any): Promise<any> => {
  return new Promise((resolve, reject) => {
    method(options, (error: string, result: any) => {
      if (error) {
        reject(new Error(error));
      } else {
        resolve(result);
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

    // Use FunctionalStrengthTraining as a default for gym workouts
    const workoutType = HealthActivity.FunctionalStrengthTraining;

    const workoutData = {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      type: workoutType,
      energyBurned: workout.calories || 0,
      energyBurnedUnit: 'kilocalorie',
      metadata: {
        source: 'FitnessTrackerApp',
        notes: workout.notes || '',
      },
    };

    // saveWorkout automatically handles energyBurned and creates the workout entry
    await callHealthKitMethod(HealthKit.saveWorkout, workoutData);

    // Save individual heart rate samples collected during the workout
    if (workout.heartRateReadings && workout.heartRateReadings.length > 0) {
      await saveHeartRateSamplesInBatches(workout.heartRateReadings);
    }

    return true;
  } catch (error) {
    console.error('Error saving workout to HealthKit:', error);
    return false;
  }
};

/**
 * Save a hike to HealthKit
 * @param hike The hike object to save
 */
export const saveHikeToHealthKit = async (
  hike: HikeData
): Promise<boolean> => {
  if (Platform.OS !== 'ios') return false;

  try {
    const hasPermissions = await requestHealthKitPermissions();
    if (!hasPermissions) return false;

    const startDate = new Date(hike.startedAt);
    const endDate = hike.completedAt 
      ? new Date(hike.completedAt) 
      : new Date(Date.now());

    const workoutType = HealthActivity.Hiking;

    const workoutData = {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      type: workoutType,
      energyBurned: hike.calories || 0,
      energyBurnedUnit: 'kilocalorie',
      distance: hike.totalDistance || 0,
      distanceUnit: 'meter',
      metadata: {
        source: 'FitnessTrackerApp',
        notes: hike.notes || '',
      },
    };

    // saveWorkout automatically handles energyBurned/distance and creates the workout entry
    await callHealthKitMethod(HealthKit.saveWorkout, workoutData);

    // Save individual heart rate samples collected during the hike
    if (hike.heartRateReadings && hike.heartRateReadings.length > 0) {
      await saveHeartRateSamplesInBatches(hike.heartRateReadings);
    }

    return true;
  } catch (error) {
    console.error('Error saving hike to HealthKit:', error);
    return false;
  }
};


/**
 * Save heart rate samples in batches efficiently using the dedicated method.
 */
const saveHeartRateSamplesInBatches = async (
  readings: HeartRateReading[]
): Promise<void> => {
  const batchSize = 50;
  for (let i = 0; i < readings.length; i += batchSize) {
    const batch = readings.slice(i, i + batchSize);
    // Use the native saveHeartRateSample method
    await Promise.all(
      batch.map((reading) => 
        callHealthKitMethod(HealthKit.saveHeartRateSample, {
          value: reading.hr,
          date: new Date(reading.timestamp).toISOString(),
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

    // Both 'kg' and 'pound' are valid strings accepted by the native implementation.
    const options = {
      value: weight,
      unit: unit === 'kg' ? 'kg' : 'pound',
      startDate: new Date(date).toISOString(),
      endDate: new Date(date).toISOString(),
    };

    await callHealthKitMethod(HealthKit.saveWeight, options);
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
