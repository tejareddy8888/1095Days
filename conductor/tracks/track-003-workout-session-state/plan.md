# Implementation Plan: Workout Session State

## Step 1: Update `workoutStore.ts`
- Add a `isDraft` property to the `Workout` type and `activeWorkout` state.
- Implement a `pauseWorkout` and `resumeWorkout` function.
- Add a `draftWorkouts` array to `workoutStore` for sessions that were interrupted.

## Step 2: Implement Session Auto-Save
- Use `AppState` to monitor app transitions to the background or "inactive" states.
- If a workout is active when the app is backgrounded, automatically transition it to a "paused/draft" state.

## Step 3: Resume Prompt
- When the app is opened, check for any existing draft sessions.
- If a draft exists, display a UI component (e.g., a modal or banner) asking the user if they want to resume the session.

## Step 4: Testing & Validation
- Start a workout and forcefully kill the app.
- Re-open the app and verify the "Resume Workout" prompt appears.
- Verify that the duration calculation accounts for the time spent in draft mode (i.e., time between kill and re-open should not be included).
