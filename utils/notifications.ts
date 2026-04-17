import notifee, { AndroidColor, AndroidImportance, TriggerType, RepeatFrequency, TimestampTrigger } from '@notifee/react-native';
import { Platform } from 'react-native';

const CHANNEL_ID = 'workout-session';
const REMINDER_CHANNEL_ID = 'daily-reminders';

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

export async function startWorkoutForegroundService(workoutName: string, heartRate?: number) {
  if (Platform.OS === 'web') return;

  try {
    const body = heartRate ? `HR: ${heartRate} BPM | Tracking session...` : 'Tracking your session...';
    
    // Create a channel (required for Android)
    await notifee.createChannel({
      id: CHANNEL_ID,
      name: 'Active Workout Session',
      lights: false,
      vibration: false,
      importance: AndroidImportance.DEFAULT,
    });

    // Request permissions (required for iOS/Android 13+)
    await notifee.requestPermission();

    // Display notification as a foreground service
    await notifee.displayNotification({
      id: 'workout-notification',
      title: workoutName || 'Workout in Progress',
      body,
      android: {
        channelId: CHANNEL_ID,
        asForegroundService: true,
        foregroundServiceTypes: ['health'], // Required for Android 14+
        color: AndroidColor.RED,
        colorized: true,
        ongoing: true,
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
