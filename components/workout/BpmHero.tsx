import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  cancelAnimation,
  useReducedMotion,
  Easing,
} from 'react-native-reanimated';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';
import { getHrZone, HrProfile } from '@/utils/hrZones';

const AnimatedView = Animated.View;

interface BpmHeroProps {
  /** Current heart rate in BPM. 0 / undefined renders the idle state. */
  heartRate?: number;
  profile: HrProfile;
  /** Whether a sensor is actively streaming (drives the live dot + idle copy). */
  connected?: boolean;
  /** Small line under the readout, e.g. "Last session" or "Live · Polar H10". */
  subtitle?: string;
  size?: 'lg' | 'md';
}

/** A single ECG cycle (PQRST) scaled into a [0,1] box, then mapped to pixels. */
function buildEcgPath(width: number, height: number, cycles: number): string {
  const mid = height / 2;
  const cycleW = width / cycles;
  // Normalized control points across one beat (x fraction → y fraction, y up = negative).
  const pts: [number, number][] = [
    [0, 0], [0.12, 0], [0.18, -0.06], [0.24, 0], [0.30, 0],
    [0.36, 0.08], [0.42, -0.9], [0.46, 0.35], [0.52, 0],
    [0.70, 0], [0.80, -0.22], [0.90, 0], [1, 0],
  ];
  let d = '';
  for (let c = 0; c < cycles; c++) {
    const x0 = c * cycleW;
    pts.forEach(([fx, fy], i) => {
      const x = x0 + fx * cycleW;
      const y = mid + fy * (height * 0.42);
      d += `${i === 0 && c === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)} `;
    });
  }
  return d.trim();
}

export function BpmHero({
  heartRate = 0,
  profile,
  connected = false,
  subtitle,
  size = 'lg',
}: BpmHeroProps) {
  const reduceMotion = useReducedMotion();
  const zone = getHrZone(heartRate, profile);
  const hasSignal = heartRate > 0;

  const ring = size === 'lg' ? 220 : 160;
  const stroke = size === 'lg' ? 12 : 9;
  const radius = (ring - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const fillFraction = Math.max(0, Math.min(1, zone.percent / 100));

  // Pulse the ring at the actual heart rate (period = 60s / bpm).
  const pulse = useSharedValue(1);
  useEffect(() => {
    cancelAnimation(pulse);
    if (!hasSignal || reduceMotion) {
      pulse.value = 1;
      return;
    }
    const period = Math.max(300, 60000 / heartRate);
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: period * 0.16, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: period * 0.84, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
    );
    return () => cancelAnimation(pulse);
  }, [heartRate, hasSignal, reduceMotion, pulse]);

  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  // Scrolling ECG ribbon.
  const ecgWidth = ring * 2;
  const ecgHeight = size === 'lg' ? 64 : 48;
  const ecgPath = useMemo(() => buildEcgPath(ecgWidth, ecgHeight, 4), [ecgWidth, ecgHeight]);
  const scroll = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(scroll);
    if (!hasSignal || reduceMotion) {
      scroll.value = 0;
      return;
    }
    scroll.value = 0;
    scroll.value = withRepeat(withTiming(-ecgWidth / 2, { duration: 2400, easing: Easing.linear }), -1);
    return () => cancelAnimation(scroll);
  }, [hasSignal, reduceMotion, ecgWidth, scroll]);
  const ecgStyle = useAnimatedStyle(() => ({ transform: [{ translateX: scroll.value }] }));

  const ringColor = hasSignal ? zone.color : colors.border;
  const bpmColor = hasSignal ? colors.textPrimary : colors.textTertiary;

  return (
    <View style={styles.container}>
      <AnimatedView style={[{ width: ring, height: ring }, pulseStyle]}>
        <Svg width={ring} height={ring}>
          <Circle
            cx={ring / 2}
            cy={ring / 2}
            r={radius}
            stroke={colors.backgroundTertiary}
            strokeWidth={stroke}
            fill="none"
          />
          {hasSignal && (
            <Circle
              cx={ring / 2}
              cy={ring / 2}
              r={radius}
              stroke={ringColor}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${circumference * fillFraction} ${circumference}`}
              transform={`rotate(-90 ${ring / 2} ${ring / 2})`}
            />
          )}
        </Svg>
        <View style={styles.ringCenter}>
          <Text style={[styles.bpm, { color: bpmColor, fontSize: size === 'lg' ? 64 : 48 }]}>
            {hasSignal ? heartRate : '--'}
          </Text>
          <Text style={styles.bpmLabel}>BPM</Text>
        </View>
      </AnimatedView>

      {hasSignal ? (
        <View style={[styles.zonePill, { backgroundColor: `${zone.color}26` }]}>
          <View style={[styles.zoneDot, { backgroundColor: zone.color }]} />
          <Text style={[styles.zoneText, { color: zone.color }]}>
            Zone {zone.index} · {zone.label}
          </Text>
        </View>
      ) : (
        <Text style={styles.idleText}>
          {connected ? 'Reading…' : 'No sensor connected'}
        </Text>
      )}

      <View style={[styles.ecgClip, { width: ring, height: ecgHeight }]}>
        <AnimatedView style={[{ width: ecgWidth, height: ecgHeight }, ecgStyle]}>
          <Svg width={ecgWidth} height={ecgHeight}>
            <Path
              d={ecgPath}
              stroke={hasSignal ? ringColor : colors.border}
              strokeWidth={2}
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity={hasSignal ? 0.9 : 0.4}
            />
          </Svg>
        </AnimatedView>
      </View>

      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  ringCenter: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bpm: {
    fontFamily: typography.fontFamily.monoBold,
    color: colors.textPrimary,
    lineHeight: undefined,
    includeFontPadding: false,
  },
  bpmLabel: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.xs,
    color: colors.textTertiary,
    letterSpacing: 2,
    marginTop: -2,
  },
  zonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    marginTop: spacing.lg,
  },
  zoneDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: spacing.sm,
  },
  zoneText: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.sm,
    letterSpacing: 0.3,
  },
  idleText: {
    fontFamily: typography.fontFamily.medium,
    fontSize: typography.fontSize.sm,
    color: colors.textTertiary,
    marginTop: spacing.lg,
  },
  ecgClip: {
    overflow: 'hidden',
    marginTop: spacing.lg,
  },
  subtitle: {
    fontFamily: typography.fontFamily.medium,
    fontSize: typography.fontSize.xs,
    color: colors.textTertiary,
    letterSpacing: 0.5,
    marginTop: spacing.sm,
    textTransform: 'uppercase',
  },
});
