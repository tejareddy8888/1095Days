# Implementation Plan: Apple Health Sync Fix

## Step 1: Analyze `utils/healthKit.ts`
- [x] Examine how permissions are being requested.
- [x] Check for common issues like missing `NSHealthUpdateUsageDescription` and `NSHealthShareUsageDescription` in `app.json`.

## Step 2: Fix Permission Flow
- [x] Correct the authorization request call.
- [x] Implement a check for whether HealthKit is available on the device.
- [x] Add logic to handle the result of the permission request.

## Step 3: Implement Sync Logic
- [x] Ensure that `workoutStore.ts` correctly calls `saveWorkoutToHealthKit` upon completion.
- [x] Verify that Heart Rate and RMSSD/HRV data are correctly formatted for HealthKit.

## Step 4: Testing & Validation
- [ ] Test on a physical iOS device (HealthKit is not available on simulators).
- [ ] Verify that data appears in the Apple Health app.
- [ ] Test the "Denied" scenario and how the app recovers.

## Phase: Review Fixes
- [x] Task: Apply review suggestions for HealthKit sync reliability 9016e8e
