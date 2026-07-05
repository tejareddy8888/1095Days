import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useWorkoutStore } from '@/stores/workoutStore';
import { useBLEStore } from '@/stores/bleStore';

export default function ActiveWorkoutBanner() {
  const router = useRouter();
  const { activeWorkout } = useWorkoutStore();
  const { heartRate, connectedDevice } = useBLEStore();
  const [, setTick] = useState(0);

  useEffect(() => {
    if (activeWorkout) {
      const interval = setInterval(() => {
        setTick((t) => t + 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [activeWorkout]);

  if (!activeWorkout) return null;

  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const elapsed = Date.now() - activeWorkout.startedAt - (activeWorkout.totalPausedDuration || 0);

  return (
    <Pressable 
      style={styles.container} 
      onPress={() => router.push('/active-workout')}
      testID="active-workout-banner"
    >
      <View style={styles.left}>
        <View style={styles.iconContainer}>
          <Ionicons name="fitness" size={20} color={colors.textInverse} />
        </View>
        <View>
          <Text style={styles.title}>{activeWorkout.name || 'Active Workout'}</Text>
          <Text style={styles.timer}>{formatTime(elapsed)} elapsed</Text>
        </View>
      </View>
      
      <View style={styles.right}>
        {connectedDevice && heartRate > 0 && (
          <View style={styles.hrContainer}>
            <Ionicons name="heart" size={16} color={colors.error} />
            <Text style={styles.hrText}>{heartRate}</Text>
          </View>
        )}
        <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.backgroundSecondary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...textStyles.bodySmall,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  timer: {
    ...textStyles.labelSmall,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  hrContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.backgroundTertiary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
  },
  hrText: {
    ...textStyles.labelSmall,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
});
