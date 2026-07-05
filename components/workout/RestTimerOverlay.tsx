import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useWorkoutStore } from '@/stores/workoutStore';

export default function RestTimerOverlay() {
  const { restTimerEnd, restTimerDuration, clearRestTimer, startRestTimer } = useWorkoutStore();
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const notificationIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!restTimerEnd) {
      setTimeLeft(0);
      if (Platform.OS !== 'web' && notificationIdRef.current) {
        Notifications.cancelScheduledNotificationAsync(notificationIdRef.current);
        notificationIdRef.current = null;
      }
      return;
    }

    const scheduleNotification = async () => {
      if (Platform.OS === 'web') return;

      const now = Date.now();
      const secondsRemaining = Math.floor((restTimerEnd - now) / 1000);
      
      if (secondsRemaining > 0) {
        // Cancel any existing
        if (notificationIdRef.current) {
          await Notifications.cancelScheduledNotificationAsync(notificationIdRef.current);
        }
        
        // Schedule new one
        try {
          const id = await Notifications.scheduleNotificationAsync({
            content: {
              title: "Rest Over!",
              body: "Time for your next set.",
              sound: true,
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
              seconds: secondsRemaining,
            },
          });
          notificationIdRef.current = id;
        } catch (error) {
          console.warn('Failed to schedule notification:', error);
        }
      }
    };

    scheduleNotification();

    const updateTimer = () => {
      const now = Date.now();
      const difference = Math.ceil((restTimerEnd - now) / 1000);
      
      if (difference <= 0) {
        setTimeLeft(0);
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
        clearRestTimer();
      } else {
        setTimeLeft(difference);
      }
    };

    updateTimer(); // Initial call
    const interval = setInterval(updateTimer, 500); // 500ms for more responsive UI

    return () => {
      clearInterval(interval);
    };
  }, [restTimerEnd, clearRestTimer]);

  if (!restTimerEnd || timeLeft <= 0) return null;

  const m = Math.floor(timeLeft / 60);
  const s = timeLeft % 60;
  const timeString = `${m}:${s < 10 ? '0' : ''}${s}`;

  const handleAdjustTime = (seconds: number) => {
    // Modify existing remaining time (or adjust duration)
    // If we're adding 30s, we just push the timer end out 30s and update the duration
    if (restTimerDuration) {
      const newDuration = timeLeft + seconds;
      if (newDuration <= 0) {
        clearRestTimer();
      } else {
        startRestTimer(newDuration);
      }
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.timerBox}>
        <Ionicons name="timer-outline" size={24} color={colors.primary} />
        <Text style={styles.timeText}>{timeString}</Text>
        <Text style={styles.restLabel}>Resting</Text>
      </View>

      <View style={styles.actionsBox}>
        <Pressable style={styles.adjustBtn} onPress={() => handleAdjustTime(-30)}>
          <Text style={styles.adjustText}>-30s</Text>
        </Pressable>
        <Pressable style={styles.adjustBtn} onPress={() => handleAdjustTime(30)}>
          <Text style={styles.adjustText}>+30s</Text>
        </Pressable>
        <Pressable style={styles.skipBtn} onPress={clearRestTimer}>
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: spacing.lg,
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
    zIndex: 500, // Above content, below modals
  },
  timerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  timeText: {
    ...textStyles.h3,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  restLabel: {
    ...textStyles.label,
    color: colors.textSecondary,
    marginLeft: spacing.xs,
  },
  actionsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  adjustBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.md,
  },
  adjustText: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  skipBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.primaryMuted,
    borderRadius: borderRadius.md,
    marginLeft: spacing.xs,
  },
  skipText: {
    ...textStyles.bodySmall,
    color: colors.primary,
    fontWeight: '600',
  },
});
