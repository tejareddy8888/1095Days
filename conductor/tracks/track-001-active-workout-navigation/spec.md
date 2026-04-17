# Specification: Active Workout Navigation

## Problem
The app does not let me go from the data entry page during a running workout, so I cannot re-connect my Polar Device or access other parts of the app (like settings).

## Proposed Solution
- Modify the `active-workout.tsx` UI to allow navigation away without dismissing the workout.
- Ensure the state is maintained through `workoutStore.ts`.
- Ensure navigation and state recovery (e.g., if user navigates back to active workout, the data is still there).

## Requirements
- Allow navigation to other tabs or pages (e.g., settings, workout history, etc.).
- Maintain a way for the user to return to the active workout session (e.g., a "Resume Workout" banner or by clicking the workout tab/active workout route).
- Ensure the state in `workoutStore.ts` persists correctly during navigation.
- Validate that timer and heart rate tracking continue in the background/other screens.
