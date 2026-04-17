# Specification: Notification Controls

## Problem
The current workout notification should show the active exercise and workout time. It should also include buttons for "Pause" and "Cancel" (Finish). Pause should place the workout session into a draft mode, and Cancel should end/finish it normally.

## Proposed Solution
- Use `notifee` interactive notification actions.
- Update `utils/notifications.ts` to include `AndroidAction` and `IOSAction` configurations.
- Implement background event listeners for these actions to interact with `workoutStore.ts`.
- Update the notification body/title in real-time if possible (every minute/exercise change).

## Requirements
- Display current exercise name and elapsed time in the notification title or body.
- Add a "Pause" button that:
    - Stops the timer.
    - Transitions the workout into draft mode.
    - Updates the notification to "Paused".
- Add a "Finish" button that:
    - Finalizes the session.
    - Triggers the workout summary UI when the app is next opened.
- Support both Android (Notifee Actions) and iOS (Notification Categories).
