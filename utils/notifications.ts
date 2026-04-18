import notifee, { AndroidColor, AndroidImportance, TriggerType, RepeatFrequency, TimestampTrigger, EventType, AndroidAction } from '@notifee/react-native';
import { Platform } from 'react-native';

const CHANNEL_ID = 'workout-session';
const REMINDER_CHANNEL_ID = 'daily-reminders';

export const NOTIFICATION_ACTIONS = {
  PAUSE: 'pause-workout',
  RESUME: 'resume-workout',
  FINISH: 'finish-workout',
};

export async function setupNotifications() {
  if (Platform.OS === 'ios') {
    await notifee.setNotificationCategories([
      {
        id: 'workout_active',
        actions: [
          {
            id: NOTIFICATION_ACTIONS.PAUSE,
            title: 'Pause',
          },
          {
            id: NOTIFICATION_ACTIONS.FINISH,
            title: 'Finish',
            destructive: true,
          },
        ],
      },
      {
        id: 'workout_paused',
        actions: [
          {
            id: NOTIFICATION_ACTIONS.RESUME,
            title: 'Resume',
          },
          {
            id: NOTIFICATION_ACTIONS.FINISH,
            title: 'Finish',
            destructive: true,
          },
        ],
      },
    ]);
  }
}

// Register background event handler
if (Platform.OS !== 'web') {
  notifee.onBackgroundEvent(async ({ type, detail }) => {
    const { action, notification } = detail;

    if (type === EventType.ACTION_PRESS) {
      // Use dynamic import to avoid circular dependency with workoutStore
      const { useWorkoutStore } = await import('@/stores/workoutStore');
      const store = useWorkoutStore.getState();

      if (action?.id === NOTIFICATION_ACTIONS.PAUSE) {
        store.pauseWorkout();
      } else if (action?.id === NOTIFICATION_ACTIONS.RESUME) {
        // Resume the most recent draft
        if (store.draftWorkouts.length > 0) {
          store.resumeWorkout(store.draftWorkouts[0].id);
        }
      } else if (action?.id === NOTIFICATION_ACTIONS.FINISH) {
        store.finishWorkout();
      }
    }
  });
}

export async function scheduleWeightReminder(time: string) {
  if (Platform.OS === 'web') return;

  try {
    const [hours, minutes] = time.split(':').map(Number);
    const date = new Date();
    date.setHours(hours, minutes, 0, 0);

    // If time has already passed today, schedule for tomorrow
    if (date.getTime() <= Date.now()) {
      date.setDate(date.getDate() + 1);
    }

    // Create a channel for reminders
    await notifee.createChannel({
      id: REMINDER_CHANNEL_ID,
      name: 'Daily Reminders',
      importance: AndroidImportance.HIGH,
    });

    const trigger: TimestampTrigger = {
      type: TriggerType.TIMESTAMP,
      timestamp: date.getTime(),
      repeatFrequency: RepeatFrequency.DAILY,
      alarmManager: true, // Required for exact timing on Android
    };

    await notifee.createTriggerNotification(
      {
        id: 'weight-reminder',
        title: 'Time to Weigh In! ⚖️',
        body: 'Keep track of your progress. Take a moment to record your weight today.',
        android: {
          channelId: REMINDER_CHANNEL_ID,
          pressAction: {
            id: 'default',
          },
        },
      },
      trigger,
    );
  } catch (error) {
    console.error('Failed to schedule weight reminder:', error);
  }
}

export async function cancelWeightReminder() {
  if (Platform.OS === 'web') return;
  try {
    await notifee.cancelNotification('weight-reminder');
  } catch (error) {
    console.error('Failed to cancel weight reminder:', error);
  }
}

export async function startWorkoutForegroundService(workoutName: string, heartRate?: number, isPaused = false, bodyOverride?: string) {
  if (Platform.OS === 'web') return;

  try {
    const body = isPaused ? 'Workout Paused' : (bodyOverride || (heartRate ? `HR: ${heartRate} BPM | Tracking session...` : 'Tracking your session...'));
    
    // Create a channel (required for Android)
    await notifee.createChannel({
      id: CHANNEL_ID,
      name: 'Active Workout Session',
      lights: false,
      vibration: false,
      importance: AndroidImportance.LOW, // Use LOW to avoid intrusive sounds while workout is active
    });

    // Request permissions (required for iOS/Android 13+)
    await notifee.requestPermission();

    const actions: AndroidAction[] = [];
    
    if (isPaused) {
      actions.push({
        title: 'Resume',
        pressAction: { id: NOTIFICATION_ACTIONS.RESUME },
      });
    } else {
      actions.push({
        title: 'Pause',
        pressAction: { id: NOTIFICATION_ACTIONS.PAUSE },
      });
    }

    actions.push({
      title: 'Finish',
      pressAction: { id: NOTIFICATION_ACTIONS.FINISH },
    });

    // Display notification as a foreground service
    await notifee.displayNotification({
      id: 'workout-notification',
      title: workoutName || 'Workout in Progress',
      body,
      android: {
        channelId: CHANNEL_ID,
        asForegroundService: true,
        foregroundServiceTypes: ['health'], // Required for Android 14+
        color: isPaused ? AndroidColor.GREY : AndroidColor.RED,
        colorized: true,
        ongoing: true,
        pressAction: {
          id: 'default',
        },
        actions,
      },
      ios: {
        categoryId: isPaused ? 'workout_paused' : 'workout_active',
        foregroundPresentationOptions: {
          badge: true,
          sound: false,
          banner: true,
          list: true,
        },
      },
    });
  } catch (error) {
    console.error('Failed to start foreground service:', error);
  }
}

export async function stopWorkoutForegroundService() {
  if (Platform.OS === 'web') return;
  
  try {
    await notifee.stopForegroundService();
    await notifee.cancelNotification('workout-notification');
  } catch (error) {
    console.error('Failed to stop foreground service:', error);
  }
}
