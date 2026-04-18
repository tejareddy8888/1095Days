# Implementation Plan: Notification Controls

## Step 1: Update `utils/notifications.ts`
- Modify the `createWorkoutNotification` function to include actions.
- Add an `onNotificationEvent` background listener using `notifee.onBackgroundEvent`.

## Step 2: Implement Background Handlers
- If "Pause" is clicked:
    - Invoke `workoutStore.getState().pauseWorkout()`.
    - Update the notification with "Resume" and "Finish" buttons.
- If "Finish" is clicked:
    - Invoke `workoutStore.getState().finishWorkout()`.
    - Cancel the notification.

## Step 3: Support iOS Notification Categories
- Ensure that the categories are correctly registered in the iOS project (via `app.json` or custom plugin).
- Add the corresponding `ios` specific logic in `utils/notifications.ts`.

## Step 4: Testing & Validation
- Start a workout and lock the device/background the app.
- Interact with the notification buttons.
- Verify that the app's internal state matches the notification actions (e.g., if paused in notification, it's paused in the app).

## Phase: Review Fixes
- [x] Task: Apply review suggestions 8dd0586

