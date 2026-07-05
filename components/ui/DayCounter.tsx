import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';

interface DayCounterProps {
  /** Epoch ms of the first logged day. Falls back to "Day 1" when absent. */
  startTimestamp?: number;
  total?: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * "DAY 312 / 1095" — the journey motif. 1095 days = the three-year commitment
 * the app is named for; this is a real sequence, so the count carries meaning.
 */
export function DayCounter({ startTimestamp, total = 1095 }: DayCounterProps) {
  const day = startTimestamp
    ? Math.min(total, Math.max(1, Math.floor((Date.now() - startTimestamp) / DAY_MS) + 1))
    : 1;
  const fraction = Math.max(0, Math.min(1, day / total));

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.label}>DAY</Text>
        <Text style={styles.day}>{day}</Text>
        <Text style={styles.total}>/ {total}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  label: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.xs,
    color: colors.textTertiary,
    letterSpacing: 2,
  },
  day: {
    fontFamily: typography.fontFamily.monoBold,
    fontSize: typography.fontSize.xl,
    color: colors.live,
    includeFontPadding: false,
  },
  total: {
    fontFamily: typography.fontFamily.mono,
    fontSize: typography.fontSize.sm,
    color: colors.textTertiary,
  },
  track: {
    height: 3,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundTertiary,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: borderRadius.full,
    backgroundColor: colors.live,
  },
});
