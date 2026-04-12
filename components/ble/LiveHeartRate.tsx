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
import { colors, spacing, textStyles } from '@/constants/theme';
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
  const maxHR = 220 - age;
  const percent = (heartRate / maxHR) * 100;

  let zoneColor: string = colors.textTertiary;
  let zoneLabel = '---';

  if (heartRate > 0) {
    if (percent < 60) {
      zoneColor = colors.hrZone1;
      zoneLabel = 'Zone 1';
    } else if (percent < 70) {
      zoneColor = colors.hrZone2;
      zoneLabel = 'Zone 2';
    } else if (percent < 80) {
      zoneColor = colors.hrZone3;
      zoneLabel = 'Zone 3';
    } else if (percent < 90) {
      zoneColor = colors.hrZone4;
      zoneLabel = 'Zone 4';
    } else {
      zoneColor = colors.hrZone5;
      zoneLabel = 'Zone 5';
    }
  }

  return (
    <View style={styles.container}>
      <Animated.View style={animatedStyle}>
        <Ionicons name="heart" size={20} color={heartRate > 0 ? zoneColor : colors.textTertiary} />
      </Animated.View>
      <View style={styles.info}>
        <Text style={[styles.bpmText, { color: zoneColor }]}>
          {heartRate > 0 ? heartRate : '--'}
        </Text>
        <Text style={styles.label}>BPM</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  info: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  bpmText: {
    ...textStyles.h4,
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  label: {
    ...textStyles.labelSmall,
    fontSize: 10,
    color: colors.textTertiary,
  },
});
