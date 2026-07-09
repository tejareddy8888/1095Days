import notifee, { AndroidColor, AndroidImportance, TriggerType, RepeatFrequency, TimestampTrigger, EventType, AndroidAction, AndroidForegroundServiceType } from '@notifee/react-native';
import { Platform } from 'react-native';
import { Task } from '@/types';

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
    const { pressAction, notification } = detail;

    if (type === EventType.ACTION_PRESS) {
      if (
        pressAction?.id === NOTIFICATION_ACTIONS.PAUSE ||
        pressAction?.id === NOTIFICATION_ACTIONS.RESUME ||
        pressAction?.id === NOTIFICATION_ACTIONS.FINISH
      ) {
        // Use dynamic import to avoid circular dependency with workoutStore
        const { useWorkoutStore } = await import('@/stores/workoutStore');
        const store = useWorkoutStore.getState();

        if (pressAction?.id === NOTIFICATION_ACTIONS.PAUSE) {
          store.pauseWorkout();
        } else if (pressAction?.id === NOTIFICATION_ACTIONS.RESUME) {
          // Resume the most recent draft
          if (store.draftWorkouts.length > 0) {
            store.resumeWorkout(store.draftWorkouts[0].id);
          }
        } else if (pressAction?.id === NOTIFICATION_ACTIONS.FINISH) {
          store.finishWorkout();
        }
      } else if (
        pressAction?.id === HIKING_NOTIFICATION_ACTIONS.PAUSE ||
        pressAction?.id === HIKING_NOTIFICATION_ACTIONS.RESUME ||
        pressAction?.id === HIKING_NOTIFICATION_ACTIONS.FINISH
      ) {
        // Use dynamic import to avoid circular dependency with hikingStore
        const { useHikingStore } = await import('@/stores/hikingStore');
        const store = useHikingStore.getState();

        if (pressAction?.id === HIKING_NOTIFICATION_ACTIONS.PAUSE) {
          store.pauseHike();
        } else if (pressAction?.id === HIKING_NOTIFICATION_ACTIONS.RESUME) {
          store.resumeHike();
        } else if (pressAction?.id === HIKING_NOTIFICATION_ACTIONS.FINISH) {
          store.finishHike();
        }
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

/** Weekly Governance reminder — fires every Sunday at 18:00 local time. */
export async function scheduleGovernanceReminder() {
  if (Platform.OS === 'web') return;

  try {
    const date = new Date();
    const daysUntilSunday = (7 - date.getDay()) % 7; // 0 if already Sunday
    date.setDate(date.getDate() + daysUntilSunday);
    date.setHours(18, 0, 0, 0);

    // If it's already past 18:00 this Sunday, push to next Sunday.
    if (date.getTime() <= Date.now()) {
      date.setDate(date.getDate() + 7);
    }

    await notifee.createChannel({
      id: REMINDER_CHANNEL_ID,
      name: 'Daily Reminders',
      importance: AndroidImportance.HIGH,
    });

    const trigger: TimestampTrigger = {
      type: TriggerType.TIMESTAMP,
      timestamp: date.getTime(),
      repeatFrequency: RepeatFrequency.WEEKLY,
      alarmManager: true, // Required for exact timing on Android
    };

    await notifee.createTriggerNotification(
      {
        id: 'governance-reminder',
        title: 'Weekly Governance',
        body: 'Reflect on your week, drop what isn’t working, and reschedule the rest.',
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
    console.error('Failed to schedule governance reminder:', error);
  }
}

export async function cancelGovernanceReminder() {
  if (Platform.OS === 'web') return;
  try {
    await notifee.cancelNotification('governance-reminder');
  } catch (error) {
    console.error('Failed to cancel governance reminder:', error);
  }
}

export async function scheduleDailyGoalReminder() {
  if (Platform.OS === 'web') return;

  try {
    const { evaluateDailyGoals } = await import('@/utils/goalEvaluator');
    
    // We can evaluate it now, but for a recurring trigger, Notifee triggers at the specified time unconditionally.
    // So we'll schedule a recurring 8 PM trigger. 
    // Wait, if it fires unconditionally, we need to handle the action in a background event to check if we should actually show the notification.
    // Unfortunately, local trigger notifications always display. A common workaround is to schedule it every day at 8 PM, 
    // and whenever tasks change, if `evaluateDailyGoals()` is true, we `cancelDailyGoalReminder()`.
    // If it's false, we `scheduleDailyGoalReminder()`.

    const date = new Date();
    date.setHours(20, 0, 0, 0); // 8 PM

    if (date.getTime() <= Date.now()) {
      date.setDate(date.getDate() + 1);
    }

    await notifee.createChannel({
      id: REMINDER_CHANNEL_ID,
      name: 'Daily Reminders',
      importance: AndroidImportance.HIGH,
    });

    const trigger: TimestampTrigger = {
      type: TriggerType.TIMESTAMP,
      timestamp: date.getTime(),
      repeatFrequency: RepeatFrequency.DAILY,
      alarmManager: true,
    };

    await notifee.createTriggerNotification(
      {
        id: 'daily-goal-reminder',
        title: 'Daily Goals Check-in',
        body: 'You have unfinished daily goals. Time to crush them!',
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
    console.error('Failed to schedule daily goal reminder:', error);
  }
}

export async function cancelDailyGoalReminder() {
  if (Platform.OS === 'web') return;
  try {
    await notifee.cancelNotification('daily-goal-reminder');
  } catch (error) {
    console.error('Failed to cancel daily goal reminder:', error);
  }
}

export async function startWorkoutForegroundService(
  workoutName: string, 
  heartRate?: number, 
  isPaused = false, 
  bodyOverride?: string,
  startedAt?: number
) {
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
        foregroundServiceTypes: [AndroidForegroundServiceType.FOREGROUND_SERVICE_TYPE_HEALTH], // Required for Android 14+
        color: isPaused ? AndroidColor.GRAY : AndroidColor.RED,
        colorized: true,
        ongoing: true,
        showChronometer: !isPaused && !!startedAt,
        timestamp: startedAt,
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

// ─── Hiking Foreground Service ─────────────────────────────────────

const HIKING_CHANNEL_ID = 'hiking-session';

export const HIKING_NOTIFICATION_ACTIONS = {
  PAUSE: 'pause-hike',
  RESUME: 'resume-hike',
  FINISH: 'finish-hike',
};

export async function startHikingForegroundService(
  hikeName: string,
  heartRate?: number,
  isPaused = false,
  distance?: string,
  elevation?: string,
) {
  if (Platform.OS === 'web') return;

  try {
    let body = 'Starting hike...';
    if (isPaused) {
      body = 'Hike Paused';
    } else {
      const parts: string[] = [];
      if (heartRate) parts.push(`HR: ${heartRate} BPM`);
      if (distance) parts.push(distance);
      if (elevation) parts.push(`↑ ${elevation}`);
      body = parts.length > 0 ? parts.join(' | ') : 'Tracking your hike...';
    }

    await notifee.createChannel({
      id: HIKING_CHANNEL_ID,
      name: 'Active Hiking Session',
      lights: false,
      vibration: false,
      importance: AndroidImportance.LOW,
    });

    await notifee.requestPermission();

    const actions: AndroidAction[] = [];
    if (isPaused) {
      actions.push({
        title: 'Resume',
        pressAction: { id: HIKING_NOTIFICATION_ACTIONS.RESUME },
      });
    } else {
      actions.push({
        title: 'Pause',
        pressAction: { id: HIKING_NOTIFICATION_ACTIONS.PAUSE },
      });
    }
    actions.push({
      title: 'Finish',
      pressAction: { id: HIKING_NOTIFICATION_ACTIONS.FINISH },
    });

    await notifee.displayNotification({
      id: 'hiking-notification',
      title: `🥾 ${hikeName || 'Hiking'}`,
      body,
      android: {
        channelId: HIKING_CHANNEL_ID,
        asForegroundService: true,
        foregroundServiceTypes: [
          AndroidForegroundServiceType.FOREGROUND_SERVICE_TYPE_HEALTH,
          AndroidForegroundServiceType.FOREGROUND_SERVICE_TYPE_LOCATION,
        ],
        color: isPaused ? AndroidColor.GRAY : AndroidColor.GREEN,
        colorized: true,
        ongoing: true,
        showChronometer: !isPaused,
        timestamp: Date.now(),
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
    console.error('Failed to start hiking foreground service:', error);
  }
}

export async function updateHikingNotification(
  hikeName: string,
  heartRate?: number,
  distance?: string,
  elevation?: string,
) {
  if (Platform.OS === 'web') return;

  try {
    const parts: string[] = [];
    if (heartRate) parts.push(`HR: ${heartRate} BPM`);
    if (distance) parts.push(distance);
    if (elevation) parts.push(`↑ ${elevation}`);
    const body = parts.length > 0 ? parts.join(' | ') : 'Tracking your hike...';

    await notifee.displayNotification({
      id: 'hiking-notification',
      title: `🥾 ${hikeName || 'Hiking'}`,
      body,
      android: {
        channelId: HIKING_CHANNEL_ID,
        asForegroundService: true,
        foregroundServiceTypes: [
          AndroidForegroundServiceType.FOREGROUND_SERVICE_TYPE_HEALTH,
          AndroidForegroundServiceType.FOREGROUND_SERVICE_TYPE_LOCATION,
        ],
        color: AndroidColor.GREEN,
        colorized: true,
        ongoing: true,
        showChronometer: true,
        timestamp: Date.now(),
        pressAction: {
          id: 'default',
        },
        actions: [
          {
            title: 'Pause',
            pressAction: { id: HIKING_NOTIFICATION_ACTIONS.PAUSE },
          },
          {
            title: 'Finish',
            pressAction: { id: HIKING_NOTIFICATION_ACTIONS.FINISH },
          },
        ],
      },
      ios: {
        categoryId: 'workout_active',
        foregroundPresentationOptions: {
          badge: true,
          sound: false,
          banner: false,
          list: true,
        },
      },
    });
  } catch (error) {
    console.error('Failed to update hiking notification:', error);
  }
}

export async function stopHikingForegroundService() {
  if (Platform.OS === 'web') return;

  try {
    await notifee.stopForegroundService();
    await notifee.cancelNotification('hiking-notification');
  } catch (error) {
    console.error('Failed to stop hiking foreground service:', error);
  }
}

// ─── Task Reminders ────────────────────────────────────────────────

export async function scheduleTaskReminder(task: Task) {
  if (Platform.OS === 'web') return;

  if (!task.reminderAt || task.reminderAt <= Date.now()) return;

  try {
    const trigger: TimestampTrigger = {
      type: TriggerType.TIMESTAMP,
      timestamp: task.reminderAt,
      alarmManager: true, // Required for exact timing on Android
    };

    await notifee.createChannel({
      id: REMINDER_CHANNEL_ID,
      name: 'Daily Reminders',
      importance: AndroidImportance.HIGH,
    });

    await notifee.createTriggerNotification(
      {
        id: `task-reminder-${task.id}`,
        title: 'Task Reminder',
        body: task.title,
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
    console.error('Failed to schedule task reminder:', error);
  }
}

export async function cancelTaskReminder(taskId: string) {
  if (Platform.OS === 'web') return;
  try {
    await notifee.cancelNotification(`task-reminder-${taskId}`);
  } catch (error) {
    console.error('Failed to cancel task reminder:', error);
  }
}

// ─── Deep Work Foreground Service ──────────────────────────────────

const DEEP_WORK_CHANNEL_ID = 'deep-work-session';

export async function startDeepWorkForegroundService(startedAt?: number) {
  if (Platform.OS === 'web') return;

  try {
    await notifee.createChannel({
      id: DEEP_WORK_CHANNEL_ID,
      name: 'Deep Work Session',
      lights: false,
      vibration: false,
      importance: AndroidImportance.LOW,
    });

    await notifee.requestPermission();

    await notifee.displayNotification({
      id: 'deep-work-notification',
      title: '戦 Deep Work',
      body: 'Focus session in progress...',
      android: {
        channelId: DEEP_WORK_CHANNEL_ID,
        asForegroundService: true,
        // ponytail: reuses the HEALTH foreground service type already declared in the
        // manifest (plugins/withNotifeeForegroundService.js) instead of wiring a new
        // Android 14+ type + permission, which would need an expo prebuild. Revisit if
        // Play Store policy flags the type/purpose mismatch for a productivity timer.
        foregroundServiceTypes: [AndroidForegroundServiceType.FOREGROUND_SERVICE_TYPE_HEALTH],
        color: AndroidColor.RED,
        colorized: true,
        ongoing: true,
        showChronometer: !!startedAt,
        timestamp: startedAt,
        pressAction: {
          id: 'default',
        },
      },
      ios: {
        foregroundPresentationOptions: {
          badge: true,
          sound: false,
          banner: true,
          list: true,
        },
      },
    });
  } catch (error) {
    console.error('Failed to start deep work foreground service:', error);
  }
}

export async function stopDeepWorkForegroundService() {
  if (Platform.OS === 'web') return;

  try {
    await notifee.stopForegroundService();
    await notifee.cancelNotification('deep-work-notification');
  } catch (error) {
    console.error('Failed to stop deep work foreground service:', error);
  }
}
