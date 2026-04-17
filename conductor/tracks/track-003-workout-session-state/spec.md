# Specification: Workout Session State

## Problem
The workout timer session runs continuously even if the app is closed. This should only run continuously if the session tracking is going on. If the app is closed, tracking should halt and be placed in draft mode.

## Proposed Solution
- Implement a "Draft Mode" for workouts in `workoutStore.ts`.
- Use `AppState` or `expo-background-fetch` (if needed) to detect when the app is backgrounded or killed.
- Ensure the timer can be paused and resumed correctly.
- Persist the current workout state (including partially completed sets) to `AsyncStorage` (via `zustand-persist`).

## Requirements
- Halt the workout timer and session tracking when the app is closed.
- Automatically save the session as a draft when the app is closed/killed.
- Upon re-opening the app, prompt the user to resume the draft workout or discard it.
- Correctly calculate total workout duration based on active (non-paused) time.
