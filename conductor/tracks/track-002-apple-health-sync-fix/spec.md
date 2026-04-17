# Specification: Apple Health Sync Fix

## Problem
Apple Health Sync doesn't work. The app shows a pop-up to enable Apple HealthKit that doesn't exist in settings. It should correctly ask to read/write specific data types (Workouts, Heart Rate, Calories, HRV).

## Proposed Solution
- Re-examine the `utils/healthKit.ts` file and its initialization logic.
- Implement a clear and standard HealthKit permission request flow.
- Ensure that the app handles the "Denied" or "Not Determined" states correctly.
- Add error logging or user feedback for sync failures.

## Requirements
- Correct request for `HKWorkoutType`, `HKQuantityTypeIdentifierHeartRate`, `HKQuantityTypeIdentifierActiveEnergyBurned`, and `HKQuantityTypeIdentifierHeartRateVariabilitySDNN` (RMSSD).
- Provide a clear UI/Setting to re-trigger the permission request if the user previously denied it.
- Ensure workout data is synced to HealthKit upon finishing a workout.
- Verify that historical data can be manually synced if a workout fails to sync automatically.
