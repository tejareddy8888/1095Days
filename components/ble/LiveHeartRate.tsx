import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withRepeat, 
  withTiming, 
  Easing
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useBLEStore } from '@/stores/bleStore';
import { useSettingsStore } from '@/stores/settingsStore';

export default function LiveHeartRate() {
  const { heartRate, connectedDevice } = useBLEStore();
  const { userProfile } = useSettingsStore();

  const scale = useSharedValue(1);

  useEffect(() => {
    if (heartRate > 0) {
      // Adjust pulse speed based on heart rate
      const duration = Math.max(300, 60000 / heartRate / 2); 
      scale.value = withRepeat(
        withTiming(1.2, { duration, easing: Easing.bezier(0.4, 0, 0.2, 1) }),
        -1,
        true
      );
    } else {
      scale.value = withTiming(1);
    }
  }, [heartRate]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  if (!connectedDevice) return null;

  // Calculate HR Zone
  const age = userProfile.age || 30;
  const rhr = userProfile.restingHeartRate || 60;
  const maxHR = userProfile.maxHeartRate || (220 - age);
  
  // Intensity calculation using Karvonen formula if RHR is available
  const hrr = maxHR - rhr;
  const intensity = hrr > 0 ? (heartRate - rhr) / hrr : (heartRate / maxHR);
  const percent = intensity * 100;

  let zoneColor: string = colors.textTertiary;
  let zoneLabel = '---';

  if (heartRate > 0) {
    if (percent < 50) {
      zoneColor = colors.hrZone1;
      zoneLabel = 'Warmup';
    } else if (percent < 60) {
      zoneColor = colors.hrZone2;
      zoneLabel = 'Fat Burn';
    } else if (percent < 70) {
      zoneColor = colors.hrZone3;
      zoneLabel = 'Aerobic';
    } else if (percent < 80) {
      zoneColor = colors.hrZone4;
      zoneLabel = 'Anaerobic';
    } else {
      zoneColor = colors.hrZone5;
      zoneLabel = 'Peak';
    }
  }

  return (
    <View style={styles.container}>
      <Animated.View style={animatedStyle}>
        <Ionicons name="heart" size={24} color={heartRate > 0 ? zoneColor : colors.textTertiary} />
      </Animated.View>
      <View style={styles.info}>
        <View style={styles.row}>
          <Text style={[styles.bpmText, { color: zoneColor }]}>
            {heartRate > 0 ? heartRate : '--'}
          </Text>
          <Text style={styles.label}>BPM</Text>
        </View>
        {heartRate > 0 && (
          <Text style={[styles.zoneText, { color: zoneColor }]}>{zoneLabel}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  info: {
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  bpmText: {
    ...textStyles.h3,
    fontSize: 22,
    fontVariant: ['tabular-nums'],
  },
  label: {
    ...textStyles.labelSmall,
    fontSize: 10,
    color: colors.textTertiary,
  },
  zoneText: {
    ...textStyles.labelSmall,
    fontSize: 9,
    marginTop: -2,
  },
});
