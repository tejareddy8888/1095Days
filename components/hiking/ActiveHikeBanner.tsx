import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useHikingStore } from '@/stores/hikingStore';
import { useBLEStore } from '@/stores/bleStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { formatDistanceWithUnit } from '@/utils/gps';

export default function ActiveHikeBanner() {
  const router = useRouter();
  const { activeHike } = useHikingStore();
  const { heartRate, connectedDevice } = useBLEStore();
  const { userProfile } = useSettingsStore();
  const [, setTick] = useState(0);

  useEffect(() => {
    if (activeHike && !activeHike.isPaused) {
      const interval = setInterval(() => {
        setTick((t) => t + 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [activeHike, activeHike?.isPaused]);

  if (!activeHike) return null;

  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;

    const formattedM = m < 10 ? `0${m}` : m;
    const formattedS = s < 10 ? `0${s}` : s;

    if (h > 0) {
      return `${h}:${formattedM}:${formattedS}`;
    }
    return `${m}:${formattedS}`;
  };

  const elapsed = activeHike.isPaused
    ? (activeHike.pausedAt || Date.now()) - activeHike.startedAt - activeHike.totalPausedDuration
    : Date.now() - activeHike.startedAt - activeHike.totalPausedDuration;

  const distText = formatDistanceWithUnit(activeHike.totalDistance, userProfile.distanceUnit);

  return (
    <Pressable 
      style={styles.container} 
      onPress={() => router.push('/active-hike')}
    >
      <View style={styles.left}>
        <View style={[styles.iconContainer, activeHike.isPaused && styles.pausedIconContainer]}>
          <Ionicons 
            name={activeHike.isPaused ? "pause" : "trail-sign"} 
            size={20} 
            color={colors.textInverse} 
          />
        </View>
        <View>
          <Text style={styles.title}>
            {activeHike.name || 'Hiking'} {activeHike.isPaused ? '(Paused)' : ''}
          </Text>
          <Text style={styles.timer}>
            {formatTime(elapsed)} | {distText}
          </Text>
        </View>
      </View>
      
      <View style={styles.right}>
        {connectedDevice && heartRate > 0 && !activeHike.isPaused && (
          <View style={styles.hrContainer}>
            <Ionicons name="heart" size={16} color={colors.primary} />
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
    backgroundColor: '#10B981', // green for hiking
    justifyContent: 'center',
    alignItems: 'center',
  },
  pausedIconContainer: {
    backgroundColor: colors.textTertiary,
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
